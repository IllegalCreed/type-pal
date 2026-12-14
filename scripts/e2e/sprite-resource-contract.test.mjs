import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { parseSpriteChunk } from '../../packages/shared/src/rle.ts'
import { createEvidenceRecorder } from './evidence-recorder.mjs'
import { scopeNpcStoryTrace } from './npc-story-scope.mjs'
import { checkSpriteResources } from './sprite-resource-contract.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
// e344 in s020 selects sprite 2 (li-xiaoyao). This fixture exercises resource
// identity, not the script that makes an entity visible or chooses its frame.
async function capture(t) {
  const frames = parseSpriteChunk(
    gunzipSync(await readFile(new URL('../../data/extracted/data/sprite/2.rle', import.meta.url))),
  )
  const previous = Object.getOwnPropertyDescriptor(globalThis, '__e2eRecordSpriteFrame')
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, '__e2eRecordSpriteFrame', previous)
    else delete globalThis.__e2eRecordSpriteFrame
  })
  const errors = [],
    recorder = createEvidenceRecorder({
      context: () => ({}),
      errors,
      onOverflow: () => assert.fail('unexpected overflow'),
    })
  t.after(() => assert.deepEqual(errors, []))
  const draw = (frame) => globalThis.__e2eRecordSpriteFrame(frame)
  const id = draw(frames[0])
  const trace = {
    resources: structuredClone(recorder.resources()),
    events: [
      { kind: 'actor', id: 'e344', scene: 's020', sceneVisit: 1, order: 1, state: { sprite: 2 } },
      {
        kind: 'actor-render',
        source: 'render:world',
        id: 'e344',
        scene: 's020',
        sceneVisit: 1,
        order: 2,
        state: { frame: 0, drawStatus: 'drawn', frameResourceId: id },
      },
    ],
  }
  return { frames, recorder, draw, id, trace }
}

test('the submitted pixels, frame index and earlier resource must match on both render paths', async (t) => {
  const { trace } = await capture(t)
  assert.equal((await checkSpriteResources(trace, 'game', root)).status, 'proved')
  trace.events[0].state.sprite = 'li-xiaoyao'
  assert.equal((await checkSpriteResources(trace, 'reforge', root)).status, 'proved')
  const omitted = structuredClone(trace)
  omitted.resources = []
  assert.equal((await checkSpriteResources(omitted, 'reforge', root)).status, 'unknown')
  const wrong = structuredClone(trace)
  wrong.events[1].state.frame = 1
  assert.equal(
    (await checkSpriteResources(wrong, 'reforge', root)).witness.rule,
    'draw-resource-pixels',
  )
})

test('a repeated paint crossing the story boundary uses the sprite committed at each draw', async (t) => {
  const { trace } = await capture(t)
  trace.events[0].state.sprite = 'li-xiaoyao'
  Object.assign(trace.events[1], {
    throughOrder: 6,
    renderId: 1,
    throughRenderId: 2,
    atMs: 1,
    tick: 1,
    throughAtMs: 2,
  })
  trace.worldRenders = [
    { order: 3, renderId: 1, scene: 's020', sceneVisit: 1, atMs: 1, tick: 1 },
    { order: 6, renderId: 2, scene: 's020', sceneVisit: 1, atMs: 2, tick: 2 },
  ]
  trace.events.push({
    ...structuredClone(trace.events[0]),
    order: 4,
    state: { sprite: 'li-xiaoyao', behavior: 'changed' },
  })
  trace.events.push({ kind: 'control', order: 7, state: { control: true } })
  const scoped = scopeNpcStoryTrace(trace, { start: { afterOrder: 5 }, end: { afterOrder: 6 } })
  assert.equal(
    (await checkSpriteResources(scoped, 'reforge', root)).status,
    'proved',
    'the continued draw remains valid after an unrelated actor change',
  )
  trace.events[2].state.sprite = 'sprite-21'
  assert.equal(
    (
      await checkSpriteResources(
        scopeNpcStoryTrace(trace, { start: { afterOrder: 5 }, end: { afterOrder: 6 } }),
        'reforge',
        root,
      )
    ).status,
    'rejected',
    'continued draw after sprite change cannot borrow earlier canonical selection',
  )
})

test('the recorder deduplicates equal pixels but cannot reuse stale bytes after mutation', async (t) => {
  const { frames, recorder, draw, id, trace } = await capture(t)
  trace.events[0].state.sprite = 'li-xiaoyao'
  assert.equal(draw(frames[0]), id)
  const duplicate = structuredClone(frames[0])
  assert.equal(draw(duplicate), id)
  assert.equal(recorder.resources().length, 1)
  // Reuse the same typed-array/object identity after corruption; the recorder must not trust its cache.
  frames[0].pixels[0] ^= 1
  const changed = draw(frames[0])
  assert.notEqual(changed, id)
  assert.equal(draw(duplicate), id)
  assert.equal(recorder.resources()[0].pixels[0], trace.resources[0].pixels[0])
  trace.resources = structuredClone(recorder.resources())
  // The new resource and the actor commit must use distinct positions in the ordered trace.
  trace.events[0].order = changed + 1
  trace.events[1].order = changed + 2
  trace.events[1].state.frameResourceId = changed
  assert.equal(
    (await checkSpriteResources(trace, 'reforge', root)).witness.rule,
    'draw-resource-pixels',
  )
})

test('a string indexing the right frame is not a recorded numeric frame number', async (t) => {
  const { trace } = await capture(t)
  trace.events[1].state.frame = '0'
  const result = await checkSpriteResources(trace, 'game', root)
  assert.equal(result.status, 'rejected')
  assert.equal(result.witness.rule, 'draw-frame-index')
})
