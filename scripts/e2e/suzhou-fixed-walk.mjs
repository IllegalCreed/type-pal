import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { committedRouteReceipt } from './committed-route.mjs'
import { assertConsecutiveRouteSteps } from './fixed-route-plan.mjs'
import { bindFixedInputs } from './fixed-route-receipts.mjs'

const party = (event) => event.kind === 'actor' && event.id === 'party'

function verifyLeg(engine, leg, spec, trace, readBoundary) {
  const { scene, position, ready, dialogue } = readBoundary(trace, leg, spec)
  const replay = committedRouteReceipt({
    ...leg,
    id: spec.id,
    engine,
    trace,
    scene: spec.scene,
    ready,
    inputCount: spec.holds.length * 2,
    end: {
      scene: engine === 'game' ? Number(scene.slice(1)) + 1 : scene,
      position,
      dialog: dialogue,
      runtime: { dialogue },
    },
  })
  assert.deepEqual(replay, leg.replay)
  assertConsecutiveRouteSteps(trace, replay.steps)
  return replay.steps
}

function checkAllMoves(trace, expected) {
  const moves = trace.events.filter(
    (e) =>
      party(e) &&
      e.source === expected[0].source &&
      e.before &&
      !equal(e.before.position, e.state.position),
  )
  assert.deepEqual(
    moves.map((m) => m.order),
    expected.map((s) => s.order),
    'unaccounted movement outside declared route',
  )
  assert.equal(
    new Set(moves.map((e) => e.sceneVisit)).size,
    new Set(expected.map((e) => e.scene)).size,
    'route crossed an unexpected scene boundary',
  )
}

// The same Game run may emit many commands. Reforge names the run once.
export function interactiveRuns(trace, game) {
  const interactive = trace.causes.filter((c) =>
    game
      ? c.phase === 'command' && ['trigger', 'onEnter'].includes(c.channel)
      : c.phase === 'run-started' && c.timing === 'interactive' && c.scope === 'flow',
  )
  return interactive.filter((c, i) => !i || interactive[i - 1].runId !== c.runId)
}

export function verifySuzhouLegs({
  report,
  story,
  fresh,
  routeSpecs,
  restore,
  readBoundary,
  inputs,
  restoredInputs,
}) {
  const delivered = bindFixedInputs({ report, routeSpecs, restore, inputs, restoredInputs })
  const walks = [...routeSpecs, restore].map((spec, i) =>
    verifyLeg(
      report.engine,
      report.route.legs[i],
      spec,
      spec === restore ? fresh : story,
      readBoundary,
    ),
  )
  return { walks, delivered }
}

export function verifySuzhouWalk(report, story, fresh, routeSpecs, restore, readBoundary) {
  const { markers } = report
  const { walks, delivered } = verifySuzhouLegs({
    report,
    story,
    fresh,
    routeSpecs,
    restore,
    readBoundary,
    inputs: story.inputs.filter((edge) => edge.atMs >= markers.start.atMs),
    restoredInputs: fresh.inputs.filter((edge) => edge.atMs >= markers.freshStart.atMs),
  })
  checkAllMoves(story, walks.slice(0, -1).flat())
  checkAllMoves(fresh, walks.at(-1))
  return { walks, delivered }
}
