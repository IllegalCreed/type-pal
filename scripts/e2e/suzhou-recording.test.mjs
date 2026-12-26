import assert from 'node:assert/strict'
import { test } from 'node:test'
import { verifyChapterMedia } from './suzhou-continuous-context.mjs'
import { compareSuzhouPair, expectedLiveEntry } from './suzhou-recording.mjs'

function compare(game, reforge) {
  const results = { game, reforge }
  return compareSuzhouPair('027', 'game.json', 'reforge.json', {}, (report, engine) => ({
    side: { report, engine, profile: 'verify', revision: 'a'.repeat(40) },
    shared: results[engine],
  }))
}

test('a missing observation is different from witnessing no contacts on either side', async () => {
  const quiet = { contacts: [] }
  assert.equal((await compare(quiet, { contacts: [] })).status, 'passed')
  for (const [left, right] of [
    [{}, quiet],
    [quiet, {}],
  ]) {
    const result = await compare(left, right)
    assert.equal(result.status, 'needs-review')
    assert.deepEqual(result.findings, [
      { issue: 'missing-contacts', engine: left === quiet ? 'reforge' : 'game' },
    ])
  }
})

test('the pair retains the first divergent reward and its position even after a shared prefix', async () => {
  const result = await compare({ gains: [15, 16, 20] }, { gains: [15, 19, 21] })
  assert.deepEqual(result.findings, [{ issue: 'different-gains', index: 1, game: 16, reforge: 19 }])
})

test('a verified checkpoint rebinds only the expected resume digests in both mirrors', () => {
  const proof = { origin: 'a'.repeat(64), current: 'b'.repeat(64), continuations: 1 }
  const resume = { digest: proof.origin, frames: [{ index: 2 }] }
  const auto = { cursor: { behavior: 'route', at: { kind: 'stage', stage: 'walk' }, resume } }
  const entry = {
    world: {
      script: {
        behaviors: { entities: { street: { walker: { auto } } } },
        entityState: { street: { door: 2 } },
      },
    },
    sceneRuntime: { street: { automatic: { walker: auto } } },
  }
  const bytes = Buffer.from(JSON.stringify(entry))
  const actual = JSON.parse(expectedLiveEntry(bytes, proof))
  assert.deepEqual(JSON.parse(bytes), entry)
  assert.equal(expectedLiveEntry(bytes), bytes)
  const updated = { ...resume, digest: proof.current }
  assert.deepEqual(actual.world.script.behaviors.entities.street.walker.auto.cursor.resume, updated)
  assert.deepEqual(actual.sceneRuntime.street.automatic.walker.cursor.resume, updated)
  assert.deepEqual(actual.world.script.entityState, entry.world.script.entityState)
  assert.throws(
    () => expectedLiveEntry(bytes, { ...proof, origin: 'c'.repeat(64) }),
    assert.AssertionError,
  )
  assert.throws(
    () => expectedLiveEntry(bytes, { ...proof, continuations: 2 }),
    assert.AssertionError,
  )
  const bad = JSON.parse(bytes)
  bad.sceneRuntime.street.automatic.walker.cursor.resume.frames[0].index++
  assert.throws(() => expectedLiveEntry(JSON.stringify(bad), proof), assert.AssertionError)
})

test('chapter capture must bind both control marks even if the final scene is correct', () => {
  const spec = {
    startEvent: 'forest-farewell-control',
    start: { scene: 's048', position: [119, 90] },
    endEvent: 'baihe-village-control',
    end: { scene: 's049', position: [120, 84] },
  }
  const media = {
    semanticStart: { event: 'forest-farewell-control', scene: 's048', grid: [119, 90] },
    semanticEnd: { event: 'baihe-village-control', scene: 's049', grid: [120, 84] },
  }
  verifyChapterMedia(media, spec)
  for (const name of ['semanticStart', 'semanticEnd']) {
    const missing = { ...media }
    delete missing[name]
    assert.throws(() => verifyChapterMedia(missing, spec), new RegExp(name))
    for (const field of ['event', 'scene', 'grid']) {
      const changed = structuredClone(media)
      changed[name][field] = media[name === 'semanticEnd' ? 'semanticStart' : 'semanticEnd'][field]
      assert.throws(() => verifyChapterMedia(changed, spec), new RegExp(name))
    }
  }
})
