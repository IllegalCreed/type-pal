import assert from 'node:assert/strict'
import test from 'node:test'
import { createSnapshotGraph } from './snapshot-graph.mjs'

test('shared snapshot nodes preserve nested JSON values without copying the unchanged subtrees', () => {
  const graph = createSnapshotGraph(),
    records = []
  const shared = { ordered: { z: 1, a: 2 }, nested: ['ref', { ref: 0 }, null, false, 2, '中文'] }
  for (let i = 0; i < 1000; i++)
    records.push({ order: i, world: { shared, changed: i }, poses: { shared } })
  const packed = records.map(graph.pack),
    decoded = graph.unpack(packed, graph.nodes)
  assert.deepEqual(decoded, records)
  assert.equal(decoded[0].world.shared, decoded[999].world.shared)
  assert(graph.stats().nodes < 2100)
  assert(
    JSON.stringify({ packed, nodes: graph.nodes }).length < JSON.stringify(records).length * 0.7,
  )
})

test('snapshot references must point backwards, without duplicate properties or field collisions', () => {
  const graph = createSnapshotGraph()
  for (const [nodes, error] of [
    [[['a', [{ ref: 0 }]]], /forward snapshot reference/],
    [[['o', [['x', { ref: 1 }]]]], /forward snapshot reference/],
    [[['unknown', []]], /unknown snapshot node/],
    [
      [
        [
          'o',
          [
            ['x', 1],
            ['x', 2],
          ],
        ],
      ],
      /invalid snapshot property/,
    ],
    [[['o', [[3, false]]]], /invalid snapshot property/],
  ])
    assert.throws(() => graph.unpack([], nodes), error)
  assert.throws(() => graph.unpack([{ snapshotRefs: { poses: { ref: 0 } } }], []), /reference/)
  assert.throws(
    () => graph.unpack([{ poses: {}, snapshotRefs: { poses: null } }], []),
    /conflicting/,
  )
  assert.throws(
    () => graph.compactProgress([{ kind: 'progress', before: null, state: { inventory: [] } }]),
    /unsupported progress field/,
  )
})

test('writer and reader both enforce snapshot byte and node limits', () => {
  const shared = { nested: ['中文'] }
  assert.throws(() => createSnapshotGraph({ maxBytes: 2 }).pack({ world: shared }), /capacity/)
  assert.throws(() => createSnapshotGraph({ maxNodes: 1 }).pack({ world: shared }), /capacity/)
  for (const budget of [{ maxBytes: 1 }, { maxNodes: 0 }])
    assert.throws(
      () =>
        createSnapshotGraph(budget).unpack(
          [{ snapshotRefs: { world: { ref: 0 } } }],
          [['o', [['a', 1]]]],
        ),
      /capacity/,
    )
})

test('an own empty object in progress is an addition even if its name is inherited', () => {
  const graph = createSnapshotGraph()
  const changes = graph.compactProgress([
    { kind: 'progress', before: null, state: { hooks: { ['__proto__']: {}, constructor: 0 } } },
  ])
  assert.deepEqual(changes[0].delta.hooks, {
    set: { ['__proto__']: {}, constructor: 0 },
    removed: [],
  })
})

for (const [problem, delta] of [
  ['array delta', []],
  ['null patch', { hooks: null }],
  ['setting and deleting the same key', { persistent: { set: { e83: 1 }, removed: ['e83'] } }],
]) {
  test(`progress decoding rejects ${problem}`, () => {
    assert.throws(
      () => createSnapshotGraph().expandEvents([{ kind: 'progress', delta }]),
      /invalid (compact progress|progress patch)/,
    )
  })
}

test('action frames share track snapshots while preserving each native clock and phase', () => {
  const graph = createSnapshotGraph()
  const clock = { frameId: 7, now: 10 }
  const state = { stepIndex: 1, elapsedInStepMs: 0, binding: { loop: true } }
  const event = {
    engine: 'reforge',
    phase: 'action-frame-start',
    clock,
    installed: [{ entity: 'e946', base: { state } }],
  }
  const advance = { engine: 'reforge', phase: 'action-advance-start', clock, state, inputs: [] }
  const before = structuredClone([event, advance])
  const packed = before.map(graph.pack)
  advance.phase = 'action-advance-end'
  state.elapsedInStepMs = 16.7
  packed.push(graph.pack(advance))
  const result = graph.unpack(packed, graph.nodes)
  assert.deepEqual(result, [...before, advance])
  assert.equal(result[0].installed[0].base.state, result[1].state)
  assert.notEqual(result[1].state, result[2].state)
  assert.deepEqual(graph.unpack([{ ...advance, snapshotRefs: {} }], []), [advance])
  assert.throws(() => graph.unpack([{ ...packed[0], clock }], graph.nodes), /conflicting/)
  assert.throws(() => graph.unpack([{ ...packed[0], engine: 'game' }], graph.nodes), /conflicting/)
})

test('dense actor commits preserve visit boundaries and the last detached state under a delta', () => {
  const g = createSnapshotGraph()
  const page = () => g.pack({ poses: g.poses })
  const position = [1360, 1528]
  g.commitPose('party', { position }, 2)
  g.commitPose('e1148', { frame: 3 }, 3)
  const first = page()
  position[0] += 16
  g.commitPose('e1148', { frame: 0 }, 9)
  const second = page()
  assert.deepEqual(page(), second)
  g.resetPoses()
  g.commitPose('party', { position }, 10)
  const after = page()
  const [old, current, next] = g.unpack([first, second, after], g.nodes)
  const leader = { state: { position: [1360, 1528] }, commitOrder: 2 }
  assert.deepEqual(old.poses, { party: leader, e1148: { state: { frame: 3 }, commitOrder: 3 } })
  assert.deepEqual(current.poses, { party: leader, e1148: { state: { frame: 0 }, commitOrder: 9 } })
  assert.deepEqual(next.poses, { party: { state: { position }, commitOrder: 10 } })
  assert.equal(old.poses.party, current.poses.party)
  const index = second.snapshotRefs.poses.ref
  const [tag, [base, change]] = g.nodes[index]
  assert.equal(tag, 'p')
  for (const [patch, error] of [
    [[{ ref: index }, change], /forward/],
    [[base, change, change], /replacement/],
    [[base, ['e1147', change[1]]], /replacement/],
    [[base, ['e1148', base]], /commit/],
  ]) {
    const corrupt = g.nodes.slice()
    corrupt[index] = ['p', patch]
    assert.throws(() => g.unpack([second], corrupt), error)
  }
})
