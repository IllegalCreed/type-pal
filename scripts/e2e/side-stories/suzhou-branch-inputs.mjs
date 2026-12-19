import assert from 'node:assert/strict'
import { verifySuzhouLegs } from '../suzhou-fixed-walk.mjs'

// A transfer or a touch-triggered line can finish after the last walking
// tick. Observe the landing and control before the next physical keydown.
function readBoundary(trace, leg, spec) {
  const step = leg.replay.steps.at(-1)
  const party = (e) => e.kind === 'actor' && e.id === 'party'
  const actor = trace.events.findLast((e) => party(e) && e.order <= leg.endOrder)
  assert(step && actor && actor.order >= step.order, `missing arrival for ${spec.id}`)
  const {
    scene,
    sceneVisit,
    state: { position },
  } = actor
  const until =
    trace.inputs.find((e) => e.type === 'keydown' && e.order > step.order)?.order ?? Infinity
  assert(leg.endOrder < until, `late arrival for ${spec.id}`)
  if (spec.completion.mode === 'dialogue') {
    const page = trace.pages.find((p) => p.page && p.order > step.order)
    assert(
      page && page.sceneVisit === sceneVisit && !page.control && page.order < until,
      `missing arrival dialogue for ${spec.id}`,
    )
    assert.deepEqual(page.actors.party.position, position)
    return { scene, position, ready: false, dialogue: true }
  }
  const control = trace.events.findLast((e) => e.kind === 'control' && e.order < until)
  const next = trace.events.findLast((e) => party(e) && e.order < until)
  assert(
    control?.state === true && control.sceneVisit === sceneVisit && next?.sceneVisit === sceneVisit,
    `unconfirmed arrival for ${spec.id}`,
  )
  assert.deepEqual(next.state.position, position)
  return { scene, position, ready: true, dialogue: false }
}

export function branchInputs(report, story, fresh, spec) {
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
  const { delivered } = verifySuzhouLegs({
    report,
    story,
    fresh,
    routeSpecs: spec.walks,
    restore: spec.fresh,
    readBoundary,
    inputs,
    restoredInputs,
  })
  const phases = new Map(report.phases.map((p) => [p.id, p]))
  const presses = new Map(report.phases.map((p) => [p.id, []]))
  for (const [action, edge] of delivered) {
    const phase = phases.get(action.phase)
    assert(phase && phase.scene === action.scene, 'unbound interaction input')
    // The food-stall phase ends on opening its shop. Its receipt continues
    // through the two purchases and Escape.
    const end = phase.id === 'food-stall' ? report.shopClosedAt : phase.endedAt
    assert(phase.startedAt <= edge.atMs && edge.atMs <= end, `input outside ${phase.id}`)
    presses.get(action.phase).push(edge)
  }
  return { presses, keys: inputs.filter((e) => e.type === 'keydown').map((e) => e.key) }
}

// A menu action is evidence only for the drawing it produced. The initial
// list follows the opening Enter, and the last draw precedes Escape.
export function checkShopInputs({ draws, closedAt }, inputs) {
  assert(inputs.length > draws.length, 'missing shop inputs')
  const presses = inputs.slice(-draws.length - 1)
  assert(
    presses[0].key === 'Enter' &&
      presses.at(-1).key === 'Escape' &&
      presses.at(-1).atMs <= closedAt,
    'shop input boundary',
  )
  for (const [i, draw] of draws.entries()) {
    assert(
      draw.atMs > presses[i].atMs && draw.atMs <= presses[i + 1].atMs,
      `shop draw ${i} outside its input window`,
    )
  }
}

// City and market confirmations are the first prompts since loading the save.
// The original interpreter reports its IP. Reforge allocates a fresh token per
// request even when the same character repeats the question.
export function checkPromptInputs({ engine, ip, index, initial, selected, inputs }) {
  const owner = engine === 'game' ? ip : index + 1
  assert.deepEqual(
    [initial.owner, selected.owner, initial.id, selected.id, initial.selectedYes],
    [owner, owner, index + 1, index + 1, false],
    'prompt owner or default changed',
  )
  if (!selected.selectedYes) assert.deepEqual(selected, initial, 'declined prompt receipt changed')
  const toggle = selected.selectedYes ? inputs[1] : null
  const submit = inputs[selected.selectedYes ? 2 : 1]
  assert(
    inputs[0]?.key === 'Enter' &&
      inputs[0].atMs <= initial.atMs &&
      submit?.key === 'Enter' &&
      selected.atMs <= submit.atMs,
    'prompt input order',
  )
  if (selected.selectedYes)
    assert(
      toggle?.key === 'ArrowRight' && initial.atMs <= toggle.atMs && toggle.atMs <= selected.atMs,
      'prompt selection order',
    )
  return submit
}
