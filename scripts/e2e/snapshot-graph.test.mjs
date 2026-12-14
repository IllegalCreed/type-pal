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
