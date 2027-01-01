import assert from 'node:assert/strict'
import { readSide, sideSource } from './baihe-side-evidence.mjs'
import { inspectMarch } from './miao-march-compare.mjs'
import { atNorth, north } from './miao-north.mjs'
import { panCamera } from './miao-pans.mjs'
import { compareSuzhouPair } from './suzhou-recording.mjs'
import { pixel } from './suzhou-world-draws.mjs'

function contact(ctx, game) {
  const { events } = ctx.story
  const from = ctx.steps.stride.landings.get('e3310')
  const moves = events.filter(
    (q) =>
      q.kind === 'actor' &&
      q.id === 'e3310' &&
      q.before &&
      q.before.position.join() !== q.state.position.join(),
  )
  const route = moves.map((q) => [q.tick - from.tick, ...q.state.position, q.state.facing])
  assert.deepEqual(
    route,
    game
      ? [
          [-5, 1464, 548, 'up'],
          [-4, 1472, 544, 'up'],
          [-3, 1480, 540, 'up'],
          [-2, 1488, 536, 'up'],
          [-1, 1480, 540, 'down'],
          [0, 1472, 544, 'down'],
        ]
      : [],
  )
  if (game)
    for (const q of moves) {
      assert.equal(q.source, 'commit:monsterChasePlayer')
      const party = events.findLast(
        (x) => x.kind === 'actor' && x.id === 'party' && x.order < q.order,
      )
      const [x, y] = q.before.position
      const [px, py] = party.state.position
      assert.deepEqual(q.state.position, [x + Math.sign(px - x) * 8, y + Math.sign(py - y) * 4])
    }
  const enemy = events.findLast(
    (q) => q.kind === 'actor' && q.id === 'e3310' && q.order < from.order,
  )
  const hold = events.find((q) => q.kind === 'control' && !q.state && q.order > from.order)
  assert.deepEqual(
    [
      enemy.state.visible,
      enemy.state.state,
      pixel(enemy.state.position, game),
      from.state.facing,
      hold.tick - from.tick,
    ],
    [true, 2, game ? [1472, 544] : [1456, 552], 'down', 1],
  )
  return { route, position: from.state.position, source: from.source }
}

// The encounter may push the party off the exit. Prove the only
// permitted displacement and every rendered recovery step before
// comparing the common route from the original exit onwards.
export async function compareExit(game, reforge, plan) {
  const { baseSpec, build, leg, chase, enemy, step, contact, foot, pushed, next, cell, counts } =
    plan
  const id = baseSpec.fragment
  const base = await sideSource(baseSpec, [])
  return compareSuzhouPair(id, game, reforge, base, async (file, engine, source, findings) => {
    const spec = build(engine)
    const g = engine === 'game'
    if (g) spec.walks[leg].chaseYield = chase
    const src = { ...source, spec, contacts: { [id]: [[enemy, step]] } }
    spec.cameraOk = panCamera(src)
    const ctx = await readSide(file, engine, src, findings)
    const result = inspectMarch(ctx, src)
    const { shared, side } = result
    side.arrival = contact(ctx, g, src)
    const path = shared.paths[0]
    const index = path.findIndex((p) => p.join() === foot.join())
    assert(index >= 0)
    const size = g ? 3 : 1
    assert.deepEqual(path.slice(index, index + size + 1), [
      foot,
      ...(g ? [pushed, foot] : []),
      next,
    ])
    const expected = counts.slice()
    if (g) expected[leg + 1]++
    assert.deepEqual(shared.steps, [...expected, ...(ctx.fresh ? [1] : [])])
    assert.equal(shared.encounters.length, 1)
    const { position, ...fight } = shared.encounters[0]
    assert.deepEqual(position, g ? cell : chase.from)
    side.contact = shared.encounters[0]
    side.departure = path.slice(index, index + size + 1)
    shared.encounters = [{ ...fight, departure: chase.from }]
    shared.steps = shared.steps.map((n, i) => (g && i === leg + 1 ? n - 1 : n))
    shared.paths = [
      path.filter((_, i) => i <= index || i >= index + size),
      ...shared.paths.slice(1),
    ]
    return result
  })
}
export function compareNorth(game, reforge) {
  return compareExit(game, reforge, {
    baseSpec: north,
    build: atNorth,
    leg: 1,
    chase: { from: [80, -12], blocker: [1472, 544], facing: 'down' },
    enemy: 3310,
    step: 22,
    contact,
    foot: [1312, 432, 1472, 544, 'down'],
    pushed: [1328, 424, 1488, 536, 'down'],
    next: [1296, 440, 1456, 552, 'down'],
    cell: [80, -13],
    counts: [9, 13, 19],
  })
}
