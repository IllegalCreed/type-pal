import assert from 'node:assert/strict'
import test from 'node:test'
import { committedInnMoves, partitionInnMoves } from './inn-navigation.mjs'

function party(order, scene, source, from, to) {
  return {
    order,
    scene,
    kind: 'actor',
    id: 'party',
    source,
    before: { position: from },
    state: { position: to },
  }
}

const exit = party(382, 's001', 'commit:player.input', [60, -14, 0], [60, -13, 0])
const landing = party(900, 's003', 'commit:player.pos', [60, -13, 0], [143, 45, 0])
const walk = party(1226, 's003', 'commit:player.input', [143, 45, 0], [142, 45, 0])
const route = { events: [exit, landing, walk], overflow: false, errors: [] }

test('a failed collector or inferred party movement cannot prove a route', () => {
  assert.throws(() => committedInnMoves({ ...route, overflow: true }, -1), /overflow/)
  assert.throws(
    () => committedInnMoves({ ...route, errors: ['missing commit'] }, -1),
    /collector error/,
  )
  assert.throws(
    () => committedInnMoves({ ...route, events: [{ ...walk, source: 'render' }] }, -1),
    /unobserved/,
  )
  const events = [
    { ...landing, before: null },
    { ...walk, id: 'e56' },
    { ...walk, order: 1227, state: walk.before },
  ]
  assert.deepEqual(committedInnMoves({ ...route, events }, -1), [])
})

test('the start is exclusive and the final ready-scene commit is included', () => {
  const moves = committedInnMoves(route, 381)
  assert.deepEqual(moves, [exit, landing, walk])
  assert.deepEqual(committedInnMoves(route, 382), [landing, walk])
  const { steps, placements } = partitionInnMoves(moves, [
    { scene: 's001', startOrder: 381, endOrder: 901, moveSources: ['commit:player.input'] },
    { scene: 's003', startOrder: 900, endOrder: 1226, moveSources: ['commit:player.input'] },
  ])
  assert.deepEqual(steps, [exit, walk])
  assert.deepEqual(placements, [landing])
})

test('a one-cell opcode placement is not a normal Game step even before the scene event', () => {
  const step = party(160, 's001', 'commit:tickSceneInput', [1344, 288], [1328, 296])
  const placed = party(162, 's001', 'commit:applyRawOpcode', [1328, 296], [1312, 304])
  const leg = {
    scene: 's001',
    startOrder: 159,
    endOrder: 162,
    moveSources: ['commit:tickSceneInput'],
  }
  const events = [step, placed]
  assert.deepEqual(partitionInnMoves(events, [leg]), { steps: [step], placements: [placed] })
  assert.deepEqual(partitionInnMoves([step], [{ ...leg, scene: 's003' }]), {
    steps: [],
    placements: [step],
  })
  assert.deepEqual(partitionInnMoves([step], [{ ...leg, startOrder: 160 }]), {
    steps: [],
    placements: [step],
  })
})

test('missing or unsafe route bounds and non-increasing observation orders cannot hide a move', () => {
  for (const start of [undefined, -2, Number.MAX_SAFE_INTEGER + 1])
    assert.throws(() => committedInnMoves(route, start), /start order/)
  for (const order of [null, -1, 382, 381, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(
      () => committedInnMoves({ ...route, events: [exit, { ...landing, order }] }, 900),
      /evidence order/,
    )
  }
})
