import assert from 'node:assert/strict'
import {
  BRIDGES_END,
  BRIDGES_ROUTE,
  BRIDGES_STEP,
  readBridgesStart,
} from './baihe-bridges-route.mjs'
import { GENERAL_END } from './baihe-general-route.mjs'
import { skullTiles, tiles } from './baihe-pool-bridges.mjs'
import {
  POOL_BATTLES,
  POOL_END,
  POOL_ROUTE,
  POOL_STEP,
  readPoolStart,
} from './baihe-pool-route.mjs'
import { SKULL_END, SKULL_ROUTE, SKULL_STEP, skullOptions } from './baihe-skull-route.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { verifyCaveTraversal } from './suzhou-cave-walk.mjs'
import { fieldBoundary, interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'

export const bridges = {
  fragment: '049',
  entry: 'baihe-bridges',
  start: GENERAL_END,
  end: BRIDGES_END,
  startEvent: 'pool-arrival-control',
  endEvent: 'last-bridge-control',
  route: BRIDGES_ROUTE,
  freshStep: BRIDGES_STEP,
  freshFacing: 'up',
  lengths: [77, 243, 104, 59, 8],
  readStart: readBridgesStart,
}
export const passage = {
  fragment: '050',
  entry: 'baihe-pool',
  start: BRIDGES_END,
  end: POOL_END,
  startEvent: bridges.endEvent,
  endEvent: 'outside-red-king-control',
  route: POOL_ROUTE,
  freshStep: POOL_STEP,
  freshFacing: 'right',
  lengths: [502],
  readStart: readPoolStart,
}
export const skull = {
  ...skullOptions,
  entry: skullOptions.name,
  end: SKULL_END,
  route: SKULL_ROUTE,
  freshStep: SKULL_STEP,
  lengths: [247, 82, 74],
}

function encounter(r) {
  assert.deepEqual(
    r.encounters.map((f) => f.id),
    ['e1057', 'e1063', 'e1068'],
  )
  const steps = r.route.legs[0].replay.steps
  return r.encounters.map(({ id, position }) => {
    const matches = steps.flatMap((step, i) =>
      continuousGrid(step.to, r.engine).join() === position.join() ? [i + 1] : [],
    )
    assert.equal(matches.length, 1, `ambiguous blood pool step ${id}`)
    assert(
      id === 'e1057' ? [77, 79].includes(matches[0]) : [264, 265, 266].includes(matches[0]),
      `unexpected blood pool contact ${id}`,
    )
    return [Number(id.slice(1)), matches[0]]
  })
}
function quiet(r, story, fresh, spec, base) {
  const game = r.engine === 'game',
    branch = spec === skull
  const { route, freshStep } = spec
  const gates = branch ? skullTiles : tiles
  const readback = (trace, leg, walk) => {
    const i = route.indexOf(walk)
    if (i < 0 || i >= gates.length || i === route.length - 1) return base(trace, leg, walk)
    const next = r.route.legs[i + 1].replay.steps[0],
      last = leg.replay.steps.at(-1)
    const actor = trace.events.findLast(
      (e) => e.kind === 'actor' && e.id === 'party' && e.order < next.order,
    )
    const edge = trace.events.findLast((e) => e.kind === 'control' && e.order < next.order)
    assert.deepEqual(
      [actor.scene, actor.state.position, edge.sceneVisit, edge.state],
      [walk.scene, last.to, actor.sceneVisit, true],
    )
    return { scene: walk.scene, position: last.to, ready: true, dialogue: false }
  }
  const { walks, delivered } = verifySuzhouWalk(r, story, fresh, route, freshStep, readback)
  const counts = walks.map((v) => v.length)
  assert.deepEqual(counts, [...spec.lengths, ...(fresh ? [1] : [])])
  const runs = interactiveRuns(story, game)
  const planned = branch ? [...gates, [1047, 12349], [1047, 12353]] : gates
  assert.deepEqual(
    runs.map((c) =>
      game
        ? [c.scene, c.actor, c.ip]
        : [c.scene, Number(c.author?.entity?.slice(1)), c.author?.behavior],
    ),
    planned.map(([id, ip]) => ['s059', id, game ? ip : 'default']),
  )
  for (const [i] of gates.entries()) {
    const before = walks[i].at(-1).order,
      after = i + 1 < route.length ? walks[i + 1][0].order : story.events.at(-1).order
    assert(before < runs[i].order && runs[i].order < after, 'wrong switch step')
  }
  const talk = game ? 'Space' : 'Enter'
  const inputs = [...delivered]
  assert.deepEqual(
    inputs.map(([a]) => [a.phase, a.key]),
    [
      ...(branch
        ? [
            ['approach-skull', talk],
            ['approach-skull', talk],
          ]
        : []),
      ...(fresh && game ? [['terminal-save', 'F5']] : []),
    ],
  )
  if (branch)
    for (const i of [0, 1]) {
      assert.equal(inputs[i][0].reason, i ? 'inspect-the-empty-skull' : 'collect-two-puppet-worms')
      const down = inputs[i][1]
      assert(down.order > walks[2].at(-1).order && down.order < runs[2 + i].order)
      if (i) assert(down.order > runs[2].order)
    }
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  return { walks, steps: counts, delivered }
}
export function marching(spec, source) {
  const boundary = fieldBoundary(spec.freshStep, spec.freshFacing)
  return {
    ...spec,
    maps: { s059: 'map-076' },
    traceConfig: spec.traceConfig ?? `scripts/e2e/${spec.entry}.config.mts`,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk: (r, story, fresh) =>
      spec === passage
        ? verifyCaveTraversal(r, story, fresh, source, {
            ...spec,
            ...POOL_BATTLES,
            terminal: spec.end,
            gates: [],
            contacts: [encounter(r)],
            triggerOwners: [1063, 1068],
            boundary,
          })
        : quiet(r, story, fresh, spec, boundary),
  }
}
