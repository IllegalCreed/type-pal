import assert from 'node:assert/strict'
import { test } from 'node:test'
import { verifySelectedRouteHandoff } from './interrupted-route-contract.mjs'

test('a queued motion acknowledgement cannot replace the actual pre-take completion boundary', () => {
  const take = { order: 20, runId: 5 },
    select = { order: 30, runId: 5 },
    release = { order: 50, runId: 5 },
    second = { from: 60 },
    first = { settled: true, lastCommitOrder: 19, to: 40 }
  verifySelectedRouteHandoff(take, select, release, first, second)
  for (const changed of [
    { ...first, lastCommitOrder: 21 }, // Still moving after foreground took ownership.
    { ...first, lastCommitOrder: undefined }, // Acknowledgement without displacement evidence.
    { ...first, to: 51 }, // Old completion survived its foreground release.
  ])
    assert.throws(() => verifySelectedRouteHandoff(take, select, release, changed, second))
  assert.throws(() =>
    verifySelectedRouteHandoff(take, select, { ...release, runId: 6 }, first, second),
  )
  assert.throws(() => verifySelectedRouteHandoff(take, select, release, first, { from: 49 }))
  verifySelectedRouteHandoff(take, select, release, { ...first, settled: false, to: 40 }, second)
  assert.throws(() =>
    verifySelectedRouteHandoff(take, select, release, { ...first, settled: false, to: 29 }, second),
  )
})

test('selection must cancel an unfinished approach before release without another step', () => {
  const first = { settled: false, lastCommitOrder: 19, to: 32 }
  const check = (leg) =>
    verifySelectedRouteHandoff(
      { order: 20, runId: 5 },
      { order: 30, runId: 5 },
      { order: 50, runId: 5 },
      leg,
      { from: 60 },
    )
  check(first)
  assert.throws(() => check({ ...first, to: 51 }), /before release/)
  assert.throws(() => check({ ...first, lastCommitOrder: 21 }), /before take/)
})
