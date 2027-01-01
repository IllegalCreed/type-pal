import assert from 'node:assert/strict'
import { flightPath } from './miao-branch-chase.mjs'
import { atNest, nest } from './miao-nest.mjs'
import { compareExit } from './miao-north-compare.mjs'

function contact(ctx, game, src) {
  const { events } = ctx.story
  const from = ctx.steps.stride.landings.get('e3123')
  const moves = flightPath(ctx.story, game, src, 'e3123')
  const route = moves.map((q) => [q.tick - from.tick, ...q.position, q.dir])
  assert.equal(moves.length, game ? 6 : 2)
  for (const [i, q] of moves.entries()) {
    assert.deepEqual(q.party, game ? [360 - i * 8, 644 - i * 4] : [320, 624])
    assert.equal(q.tick - from.tick, game ? i - 5 : i + 1)
  }
  if (!game)
    assert.deepEqual(route, [
      [1, 268, 630, 3],
      [2, 280, 624, 2],
    ])
  const hold = events.find((q) => q.kind === 'control' && !q.state && q.order > from.order)
  assert.deepEqual([from.state.facing, hold.tick - moves.at(-1).tick], ['left', 1])
  return { route, position: from.state.position, source: from.source }
}
export function compareNest(game, reforge) {
  return compareExit(game, reforge, {
    baseSpec: nest,
    build: atNest,
    leg: 0,
    chase: { from: [49, 29], blocker: [328, 624], facing: 'up' },
    enemy: 3123,
    step: 12,
    contact,
    foot: [160, 512, 320, 624, 'left'],
    pushed: [176, 520, 336, 632, 'left'],
    next: [144, 504, 304, 616, 'left'],
    cell: [50, 29],
    counts: [12, 9, 11],
  })
}
