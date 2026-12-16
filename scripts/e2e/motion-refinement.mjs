import { isDeepStrictEqual as same } from 'node:util'
import { gameNpcDrawEligible } from './game-pose-semantics.mjs'
import { proveReforgeEventCull } from './reforge-viewport-evidence.mjs'
import { checkTransitionTrace, requireTrace } from './trace-refinement.mjs'

const point = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)
const facingBase = { down: 0, left: 3, up: 6, right: 9 }

function movementPath(moves) {
  return moves.map(({ scene, from, to }) => ({ scene, from, to }))
}

function terminalPath(left, right, contract) {
  requireTrace(
    contract?.rule === 'normal-half-step' &&
      point(contract.target) &&
      Object.hasOwn(facingBase, contract.facing) &&
      contract.framesPerDirection === 3,
    'refinement-contract',
    'approved normal-half-step with target and directional layout',
    contract,
    'unknown',
  )
  requireTrace(
    left.length >= 2 && right.length === left.length + 1,
    'subdivision-cardinality',
    [left.length, left.length + 1],
    [left.length, right.length],
  )

  const leftPrefix = movementPath(left.slice(0, -1))
  const rightPrefix = movementPath(right.slice(0, -2))
  requireTrace(same(leftPrefix, rightPrefix), 'exact-movement-prefix', leftPrefix, rightPrefix)
  const last = left.at(-1),
    split = right.slice(-2),
    start = last.from,
    target = contract.target
  requireTrace(
    point(start) && point(last.to) && same(last.to, target),
    'exact-terminal-target',
    target,
    last.to,
  )
  const delta = target.map((n, i) => n - start[i]),
    axis = delta.findIndex((d) => d !== 0)
  requireTrace(
    axis >= 0 && Math.abs(delta[axis]) === 0.5 && delta[1 - axis] === 0,
    'source-half-grid-step',
    'exactly one axis with distance 1/2',
    delta,
  )
  const middle = start.map((n, i) => n + delta[i] * 0.75)
  const actual = movementPath(split)
  requireTrace(
    same(actual, [
      { scene: last.scene, from: start, to: middle },
      { scene: last.scene, from: middle, to: target },
    ]),
    'bounded-uniform-substeps',
    { start, middle, target },
    actual,
  )

  // The half step has exactly one nonzero grid axis.
  const facing = axis === 0 ? (delta[0] < 0 ? 'left' : 'right') : delta[1] < 0 ? 'up' : 'down'
  requireTrace(facing === contract.facing, 'motion-facing', facing, contract.facing)
  return { scene: last.scene, start, facing, sprite: contract.sprite }
}

function checkPose(draw, move, clock, engine, facing, frame) {
  const [col, row] = move.to
  const drawn =
    engine === 'game'
      ? gameNpcDrawEligible([16 * (col - row), 8 * (col + row)], draw.geometry, clock?.view)
      : !proveReforgeEventCull(draw, clock, frame)
  requireTrace(
    same(draw.position, move.to) &&
      draw.facing === facing &&
      draw.visible === true &&
      draw.frame === (drawn ? frame : null) &&
      draw.frameSource === (drawn ? 'drawn' : 'none') &&
      draw.drawStatus === (drawn ? 'drawn' : 'not-drawn') &&
      draw.tick === move.tick,
    'substep-rendered-pose',
    {
      position: move.to,
      facing,
      frame: drawn ? frame : null,
      tick: move.tick,
    },
    draw,
  )
}

function checkDraws(side, engine, move, next, draws, facing, frame) {
  requireTrace(draws.length > 0, 'substep-first-draw', 'actual draw', draws, 'unknown')
  for (const draw of draws) {
    const clock = side.worldRenders.find((candidate) => candidate.renderId === draw.renderId)
    checkPose(draw, move, clock, engine, facing, frame)
  }
  // Arrival is proved by its first draw. Later idle paints lie outside this comparison.
  const end = next ? next.order - 1 : draws[0].order
  const clocks = side.worldRenders.filter((c) => c.order >= move.order && c.order <= end)
  requireTrace(
    clocks.length === draws.length &&
      clocks.every(
        (c, j) =>
          c.scene === move.scene &&
          c.sceneVisit === move.sceneVisit &&
          c.renderId === draws[j].renderId &&
          c.tick === draws[j].tick &&
          c.atMs === draws[j].atMs,
      ),
    'complete-substep-draws',
    clocks.map((c) => c.renderId),
    draws.map((d) => d.renderId),
    'unknown',
  )
}

function checkStateHistory(side, moves, endOrder, { sprite, facing, scene }) {
  const first = moves[0],
    visit = first.sceneVisit
  const states = side.states.filter((e) => e.order >= first.order && e.order <= endOrder)
  requireTrace(
    states.length >= moves.length &&
      states.every(
        (e) =>
          e.scene === scene &&
          e.sceneVisit === visit &&
          side.sprite(e.state.sprite) === sprite &&
          (e.state.position.length < 3 || e.state.position[2] === 0) &&
          e.state.visible === true &&
          e.state.facing === facing,
      ),
    'subdivision-state-invariants',
    { sprite, height: 0, visible: true, facing },
    states.map((e) => ({ order: e.order, state: e.state })),
  )
}

function bindTerminal(side, engine, path, phases) {
  const { start, facing, scene } = path
  const moves = side.moves.slice(-(phases.length + 1)),
    first = moves[0],
    visit = first.sceneVisit
  requireTrace(
    Number.isSafeInteger(visit) && same(first.to, start),
    'subdivision-entry',
    start,
    first.to,
  )
  requireTrace(
    side.moves.every((m) => m.scene === scene && m.sceneVisit === visit),
    'same-visit-action',
    { scene, visit },
    side.moves.map((m) => [m.scene, m.sceneVisit]),
  )
  requireTrace(
    moves.every((m, i) => Number.isSafeInteger(m.tick) && (!i || m.tick === moves[i - 1].tick + 1)),
    'one-step-per-logical-tick',
    'consecutive logical ticks',
    moves.map((m) => m.tick),
  )
  const windows = moves.map((move, i) => {
    const draws = side.renders.filter(
      (d) =>
        d.order >= move.order &&
        d.order < (moves[i + 1]?.order ?? Infinity) &&
        d.scene === move.scene &&
        d.sceneVisit === visit,
    )
    return i === moves.length - 1 ? draws.slice(0, 1) : draws
  })
  const expected = [0, ...phases].map((f) => facingBase[facing] + f)

  for (const [i, draws] of windows.entries()) {
    checkDraws(side, engine, moves[i], moves[i + 1], draws, facing, expected[i])
  }
  const draws = windows.flat(),
    endOrder = draws.at(-1).order
  requireTrace(
    draws.every(
      (d, i) =>
        Number.isSafeInteger(d.renderId) &&
        Number.isFinite(d.atMs) &&
        (!i || (d.renderId === draws[i - 1].renderId + 1 && d.atMs >= draws[i - 1].atMs)),
    ),
    'substep-draw-order',
    'contiguous actual draws with monotonic time',
    draws.map((d) => [d.renderId, d.atMs]),
  )

  checkStateHistory(side, moves, endOrder, path)
  return {
    moves,
    windows,
    endpointOrder: moves.at(-1).order,
    firstEndpointRenderOrder: endOrder,
  }
}

/** The source ends with one 1/2-cell move. Normal speed covers 3/8 then 1/8.
 * Both draws are required. The caller selects the actor and approved route.
 */
export function checkTerminalSubdivision(game, reforge, contract) {
  let alignment
  const proof = checkTransitionTrace(
    {
      id: 'normal-walk-terminal-subdivision/v1',
      initial: {},
      transitions: {
        compare: () => {
          const path = terminalPath(game.moves, reforge.moves, contract)
          alignment = {
            game: bindTerminal(game, 'game', path, [0]),
            reforge: bindTerminal(reforge, 'reforge', path, [1, 0]),
          }
          return { target: contract.target, prefix: game.moves.length - 1 }
        },
      },
      accept: () => {},
    },
    [{ type: 'compare' }],
  )
  return { ...proof, ...(alignment ? { alignment } : {}) }
}
