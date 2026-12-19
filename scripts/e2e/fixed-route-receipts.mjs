import assert from 'node:assert/strict'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { assertInputLedger, bindStoryPresses } from './input-ledger.mjs'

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

function checkPlan(engine, leg, spec, edges, restore) {
  const { replay } = leg
  const plan = fixedRoutePlan(engine, spec)
  assert.deepEqual(leg.inputPlan, plan, `input plan for ${spec.id}`)
  assert.deepEqual(
    [leg.phase, leg.scene, leg.context, leg.moveSources],
    [spec.id, spec.scene, context(spec, restore), [plan.steps[0].source]],
    `route metadata for ${spec.id}`,
  )
  assert.deepEqual(
    replay.steps.map(({ order: _order, ...step }) => step),
    plan.steps,
  )
  assert.deepEqual(replay.completion, plan.completion)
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
}

// Recorded story and restored-page intervals have independent browser clocks.
// The caller verifies scene handoff and any route-specific cadence rules.
export function bindFixedInputs({ report, routeSpecs, restore, inputs, restoredInputs }) {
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
  for (const [i, spec] of specs.entries())
    checkPlan(engine, route.legs[i], spec, held.get(spec.id), restore)
  return delivered
}

// Side stories begin at the initial paint. Other journeys have their own
// start markers and may include inputs after the terminal story boundary.
export function sideStoryInputWindows(report, story, fresh) {
  const inputs = story.inputs.filter(
    (e) => e.atMs >= report.storyStart && e.atMs <= report.storyEnd,
  )
  const restore = report.route.legs.at(-1)
  assert(
    restore?.context === 'terminal-restore' && Number.isSafeInteger(restore.startOrder),
    'missing restore boundary',
  )
  // The new document has its own clock. Earlier keys there belong to loading
  // the terminal save. The route starts only after that restore completed.
  const restoredInputs = fresh.inputs.filter((e) => e.order > restore.startOrder)
  return { inputs, restoredInputs }
}
