import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compareSuzhouPair } from './suzhou-recording.mjs'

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
