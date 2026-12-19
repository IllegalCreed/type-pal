import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { committedRouteReceipt } from './committed-route.mjs'
import { assertConsecutiveRouteSteps, fixedRoutePlan } from './fixed-route-plan.mjs'
import { assertInputLedger, bindStoryPresses } from './input-ledger.mjs'

const party = (event) => event.kind === 'actor' && event.id === 'party'
const context = (spec, restore) => (spec === restore ? 'terminal-restore' : 'story')

// Route holds and menu presses can share arrow keys. Bind them in receiver order on
// each document, before separating movement from dialogue and battle commands.
function bindSession(actions, inputs, holds) {
  const presses = []
  let i = 0
  for (const action of actions) {
    if (action.kind === 'press') {
      presses.push(...inputs.slice(i, i + 2))
      i += 2
      continue
    }
    const edge = inputs[i++]
    assert(edge, `missing native input edge for ${action.routeId}`)
    assert.deepEqual(
      [edge.type, edge.key, edge.repeat, edge.trusted],
      [`key${action.kind}`, action.key, false, true],
      `wrong native input edge for ${action.routeId}`,
    )
    assert(
      Number.isSafeInteger(edge.wallAtMs) &&
        edge.wallAtMs >= action.atMs - 1 &&
        edge.wallAtMs <= action.execution.completedAtMs + 1,
    )
    holds.get(action.routeId).push(edge)
  }
  assert.equal(i, inputs.length, 'unbound physical input')
  for (const [j, edge] of inputs.entries()) {
    assert(Number.isSafeInteger(edge.order) && Number.isFinite(edge.atMs))
    if (j) assert(edge.order > inputs[j - 1].order && edge.atMs >= inputs[j - 1].atMs)
  }
  return bindStoryPresses(actions, presses)
}

function verifyLeg(engine, leg, spec, trace, edges, restore, readBoundary) {
  const plan = fixedRoutePlan(engine, spec)
  assert.deepEqual(leg.inputPlan, plan, `input plan for ${spec.id}`)
  assert.deepEqual(
    [leg.phase, leg.scene, leg.context, leg.moveSources],
    [spec.id, spec.scene, context(spec, restore), [plan.steps[0].source]],
  )
  const { scene, position, ready, dialogue } = readBoundary(trace, leg, spec)
  const replay = committedRouteReceipt({
    ...leg,
    id: spec.id,
    engine,
    trace,
    scene: spec.scene,
    ready,
    inputCount: edges.length,
    end: {
      scene: engine === 'game' ? Number(scene.slice(1)) + 1 : scene,
      position,
      dialog: dialogue,
      runtime: { dialogue },
    },
  })
  assert.deepEqual(replay, leg.replay)
  assert.deepEqual(
    replay.steps.map(({ order: _order, ...step }) => step),
    plan.steps,
  )
  assert.deepEqual(replay.completion, plan.completion)
  assertConsecutiveRouteSteps(trace, replay.steps)
  let cursor = 0
  for (const [i, [key, count]] of spec.holds.entries()) {
    const down = edges[2 * i],
      up = edges[2 * i + 1]
    const steps = replay.steps.slice(cursor, cursor + count)
    assert(
      steps.every((s) => s.key === key && down.order < s.order && s.order < up.order),
      `${spec.id} movement outside native ${key} hold`,
    )
    cursor += count
  }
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
  const { engine, route, actions } = report
  const specs = [...routeSpecs, restore]
  for (const list of [actions, route.inputs]) assertInputLedger(list, { requireReceipts: true })
  assert.equal(route.legs.length, specs.length)
  assert.deepEqual(
    route.inputs,
    actions.filter((a) => a.kind !== 'press'),
  )
  assert.deepEqual(
    route.inputs.map((a) => [a.routeId, a.phase, a.scene, a.context, a.scope, a.kind, a.key]),
    specs.flatMap((s) =>
      s.holds.flatMap(([key]) =>
        ['down', 'up'].map((kind) => [
          s.id,
          s.id,
          s.scene,
          context(s, restore),
          'story',
          kind,
          key,
        ]),
      ),
    ),
  )
  const held = new Map(specs.map((s) => [s.id, []]))
  const body = actions.filter((a) => a.scope === 'story' && a.context !== 'terminal-restore')
  const delivered = bindSession(body, inputs, held)
  const restored = actions.filter((a) => a.context === 'terminal-restore')
  assert.equal(bindSession(restored, restoredInputs, held).size, 0)
  const walks = specs.map((spec, i) =>
    verifyLeg(
      engine,
      route.legs[i],
      spec,
      spec === restore ? fresh : story,
      held.get(spec.id),
      restore,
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
