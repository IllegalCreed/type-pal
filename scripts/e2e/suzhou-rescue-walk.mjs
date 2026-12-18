import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { continuousGrid } from './continuous-route.mjs'
import { verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { AFTER_RESCUE, CITY, CITY_STEP, RESCUE_ROUTE } from './suzhou-rescue-route.mjs'

// This parallel branch stops immediately after waking, before the city trigger.
export const sword = { ...AFTER_RESCUE, position: [92, 36], facing: 'right' }
const swordRoute = [
  ...RESCUE_ROUTE.slice(0, -1),
  {
    id: 'approach-sword',
    scene: sword.scene,
    start: AFTER_RESCUE.position,
    holds: [['ArrowRight', 1]],
    completion: { scene: sword.scene, position: sword.position, mode: 'ready' },
  },
]
export const swordReadback = {
  id: 'sword-readback',
  scene: sword.scene,
  start: sword.position,
  holds: [['ArrowLeft', 1]],
  completion: { ...AFTER_RESCUE, mode: 'ready' },
}

const party = (event) => event.kind === 'actor' && event.id === 'party'
// A dialogue may open one tick after the landing commit. Use its actual first page,
// or the observed controllable pose, independently of the frozen completion target.
function readBoundary(trace, leg, spec) {
  if (
    spec.completion.scene === CITY.scene ||
    spec.id === 'sword-readback' ||
    spec.id === 'approach-sword'
  ) {
    const { scene, actors, control, routeReady, routeDialogue } = trace.final
    return {
      scene,
      position: actors.party.position,
      ready: control && routeReady,
      dialogue: routeDialogue,
    }
  }
  const landing = trace.events.findLast((e) => party(e) && e.order <= leg.endOrder)
  if (spec.completion.mode === 'dialogue') {
    const page = trace.pages.find((p) => p.page && p.order > landing.order)
    assert(
      page && !page.control && page.sceneVisit === landing.sceneVisit,
      'missing dialogue at landing',
    )
    assert.deepEqual(page.actors.party.position, landing.state.position)
    return { scene: page.scene, position: page.actors.party.position, ready: false, dialogue: true }
  }
  const control = trace.events.findLast((e) => e.kind === 'control' && e.order <= leg.endOrder)
  assert(control.state && control.sceneVisit === landing.sceneVisit)
  return { scene: landing.scene, position: landing.state.position, ready: true, dialogue: false }
}

function verifyTriggers(report, story, delivered, walks) {
  const gate = report.fragment === '026'
  const game = report.engine === 'game'
  const ask = [...delivered].filter(([a]) => a.reason === 'speak to the bound Lin Yueru')
  assert.equal(ask.length, 1)
  const [[action, key]] = ask
  assert.deepEqual(
    [action.phase, action.scene, key.key],
    [RESCUE_ROUTE[1].id, 's021', game ? 'Space' : 'Enter'],
  )
  const starts = story.causes.filter(
    (e) =>
      e.scene === 's021' &&
      (game
        ? e.phase === 'command' && e.channel === 'trigger'
        : e.phase === 'run-started' &&
          e.timing === 'interactive' &&
          e.scope === 'flow' &&
          e.self?.entity),
  )
  const runs = starts.filter((e, i) => !i || starts[i - 1].runId !== e.runId)
  // Game resumes the e403 script in a new run at L_5951 after the battle.
  if (game)
    assert.deepEqual(
      runs.map((e) => [e.actor, e.ip]),
      [
        [404, 5844],
        [403, 5818],
        [404, 5894],
        [403, 5948],
        [403, 5951],
        [396, 5981],
        ...(gate ? [[394, 6191]] : []),
      ],
    )
  else
    assert.deepEqual(
      runs.map((e) => e.self.entity),
      ['e404', 'e403', 'e404', 'e403', 'e396', ...(gate ? ['e394'] : [])],
    )
  const triggers = game ? runs.filter((e) => e.ip !== 5951) : runs
  const [first, tree, second, rescue, city] = walks
  const before = (order) => story.events.findLast((e) => party(e) && e.order < order)
  const at = before(key.order)
  assert.deepEqual(
    [at.scene, at.state.position, at.state.facing],
    ['s021', tree.at(-1).to, 'right'],
  )
  const ordering = [
    first.at(-1),
    triggers[0],
    tree[0],
    tree.at(-1),
    key,
    triggers[1],
    second[0],
    second.at(-1),
    triggers[2],
    rescue[0],
    rescue.at(-1),
    triggers[3],
    triggers[4],
    city[0],
    ...(gate ? [city.at(-1), triggers[5]] : []),
  ]
  for (let i = 1; i < ordering.length; i++)
    assert(ordering[i - 1].order < ordering[i].order, 'trigger outside route interval')
  const positions = [first, tree, second, rescue, null, city].map((leg) =>
    leg ? continuousGrid(leg.at(-1).to, report.engine) : AFTER_RESCUE.position,
  )
  for (const [i, trigger] of triggers.entries()) {
    const pose = before(trigger.order)
    assert.equal(pose.sceneVisit, trigger.sceneVisit)
    assert.deepEqual(continuousGrid(pose.state.position, report.engine), positions[i])
  }
  return triggers.at(-1)
}

// Account for every change of party position outside input: two cries, rescue and load.
function verifyScriptedMovement(trace, engine, first, gate) {
  const script = trace.events.filter(
    (e) =>
      party(e) &&
      e.order > first.order &&
      e.source !== first.source &&
      e.before &&
      !equal(e.before.position, e.state.position),
  )
  const retreat = [
    [68, -16.5],
    [68, -16],
    [68, -15.5],
    [68, -15],
  ]
  assert.deepEqual(
    script.map((e) => continuousGrid(e.state.position, engine)),
    [
      ...retreat,
      ...retreat,
      [90, 36],
      [90.5, 36],
      AFTER_RESCUE.position,
      ...(gate ? [CITY.position] : []),
    ],
  )
}

// Materialization may still refer to the departing pose. The ready visit, its first
// rendered frame, every later camera and every actual party draw must agree.
function verifyCity(trace, engine, step, entry) {
  const arrivals = trace.events.filter(
    (e) => e.kind === 'scene-lifecycle' && e.phase === 'ready' && e.scene === CITY.scene,
  )
  assert.equal(arrivals.length, 1)
  const [arrival] = arrivals
  if (entry) assert(entry.order < arrival.order)
  const atReady = trace.events.findLast((e) => party(e) && e.order < arrival.order)
  assert.equal(atReady.sceneVisit, arrival.sceneVisit)
  assert.deepEqual(continuousGrid(atReady.state.position, engine), CITY.position)
  const draws = trace.events.filter(
    (e) => e.kind === 'actor-render' && e.id === 'party' && e.scene === CITY.scene,
  )
  const frames = trace.worldRenders.filter((e) => e.scene === CITY.scene)
  assert(frames.length && frames[0].order > arrival.order)
  if (step) assert(frames[0].order < step.order && frames.at(-1).order > step.order)
  for (const frame of frames) {
    const expected =
      step && frame.order > step.order ? CITY_STEP.completion.position : CITY.position
    const [c, r] = expected
    assert.equal(frame.sceneVisit, arrival.sceneVisit)
    assert.deepEqual(frame.view.camera, { x: 16 * (c - r) - 160, y: 8 * (c + r) - 112 })
    const draw = draws.find(
      (e) =>
        e.sceneVisit === frame.sceneVisit &&
        e.renderId <= frame.renderId &&
        e.throughRenderId >= frame.renderId,
    )
    assert(draw, `missing party draw in Suzhou render ${frame.renderId}`)
    assert.deepEqual(
      [continuousGrid(draw.state.position, engine), draw.state.facing, draw.state.drawStatus],
      [expected, CITY.facing, 'drawn'],
    )
  }
  const point = step ? CITY_STEP.completion : CITY
  const { scene, control, routeReady, routeDialogue, actors } = trace.final
  assert.deepEqual(
    [
      scene,
      control,
      routeReady,
      routeDialogue,
      continuousGrid(actors.party.position, engine),
      actors.party.facing,
    ],
    [point.scene, true, true, false, point.position, CITY.facing],
  )
}

export function verifyRescueWalk(report, story, fresh) {
  const { engine } = report
  const gate = report.fragment === '026'
  const { walks, delivered } = verifySuzhouWalk(
    report,
    story,
    fresh,
    gate ? RESCUE_ROUTE : swordRoute,
    gate ? CITY_STEP : swordReadback,
    readBoundary,
  )
  const entry = verifyTriggers(report, story, delivered, walks)
  verifyScriptedMovement(story, engine, walks[0][0], gate)
  if (gate) {
    verifyCity(story, engine, null, entry)
    verifyCity(fresh, engine, walks.at(-1)[0])
  } else {
    assert.deepEqual(
      walks.slice(-2).map((w) => w.length),
      [1, 1],
    )
    for (const [trace, facing] of [
      [story, 'right'],
      [fresh, 'left'],
    ]) {
      assert.equal(trace.final.scene, sword.scene)
      assert.equal(trace.final.actors.party.facing, facing)
      assert(!trace.worldRenders.some((e) => e.scene === CITY.scene))
    }
  }
  return { steps: walks.map((l) => l.length), delivered }
}
