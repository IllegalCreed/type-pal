import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { continuousGrid } from './continuous-route.mjs'
import { verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { JINYUAN_END, JINYUAN_ROUTE, JINYUAN_STEP } from './suzhou-jinyuan-route.mjs'

const party = (e) => e.kind === 'actor' && e.id === 'party'

function boundary(trace, leg, spec) {
  const actor = trace.events.findLast((e) => party(e) && e.order <= leg.endOrder)
  const {
    scene,
    sceneVisit,
    state: { position },
  } = actor
  assert.equal(scene, spec.completion.scene)
  const dialogue = spec.completion.mode === 'dialogue'
  if (dialogue) {
    const page = trace.pages.find((p) => p.page && p.sceneVisit === sceneVisit)
    assert(page && !page.control && page.order > leg.replay.steps.at(-1).order)
    assert.deepEqual(page.actors.party.position, position)
  } else if (spec === JINYUAN_STEP) {
    assert(trace.final.control && trace.final.routeReady && !trace.final.routeDialogue)
    assert.deepEqual(trace.final.actors.party.position, position)
  } else {
    // The scene materializer and its first control observation can be separate commits.
    const landing = leg.replay.steps.at(-1)
    const next = trace.inputs.find((k) => k.order > landing.order && k.type === 'keydown')
    const control = trace.events.find(
      (e) =>
        e.kind === 'control' && e.state && e.sceneVisit === sceneVisit && e.order > landing.order,
    )
    assert(
      control && control.order < next.order && control.scene === scene,
      'transfer must release input before the next hold',
    )
    const first = trace.events.findLast((e) => party(e) && e.order < next.order)
    assert.deepEqual(first.state.position, position)
  }
  return { scene, position, ready: !dialogue, dialogue }
}

export function verifyJinyuanWalk(report, story, fresh) {
  const { engine } = report
  const game = engine === 'game'
  const { walks, delivered } = verifySuzhouWalk(
    report,
    story,
    fresh,
    JINYUAN_ROUTE,
    JINYUAN_STEP,
    boundary,
  )
  const starts = story.causes.filter((e) =>
    game
      ? e.phase === 'command' && ['trigger', 'onEnter'].includes(e.channel)
      : e.phase === 'run-started' && e.timing === 'interactive' && e.scope === 'flow',
  )
  const runs = starts.filter((e, i) => !i || starts[i - 1].runId !== e.runId)
  const expected = [
    ['s022', 414, 5624],
    ['s023', 453, 6420],
    ['s025', 493, 6523],
    ['s028', 524, 6756],
    ...(game ? [['s028', 524, 6767]] : []),
    ['s026', null, 6781],
  ]
  assert.deepEqual(
    runs.map((e) => (game ? [e.scene, e.actor, e.ip] : [e.scene, e.self?.entity, e.stage])),
    game ? expected : expected.map(([scene, id]) => [scene, id ? `e${id}` : undefined, 'initial']),
  )
  for (const [index, leg] of walks.slice(0, 4).entries()) {
    const landing = leg.at(-1)
    const trigger = runs[index]
    assert(landing.order < trigger.order && (!index || runs[index - 1].order < leg[0].order))
    const pose = story.events.findLast((e) => party(e) && e.order < trigger.order)
    assert.deepEqual(
      [pose.scene, pose.sceneVisit, pose.state.position],
      [trigger.scene, trigger.sceneVisit, landing.to],
    )
  }
  const changes = story.events.filter(
    (e) =>
      party(e) &&
      e.order > walks[0][0].order &&
      e.before &&
      e.source !== walks[0][0].source &&
      !equal(e.before.position, e.state.position),
  )
  const script = changes.map((e) => [e.scene, ...continuousGrid(e.state.position, engine)])
  const room = (...xy) => ['s026', ...xy]
  assert.deepEqual(script, [
    ['s025', 81, 21],
    ['s028', 83, 20],
    ...(game ? [] : [room(83, 20)]),
    room(43, 7),
    room(46, 9),
    ...Array.from({ length: 12 }, (_, i) => room(46 + (i + 1) / 4, 9)),
  ])
  for (const [trace, end, facing] of [
    [story, JINYUAN_END, 'down'],
    [fresh, JINYUAN_STEP.completion, 'left'],
  ]) {
    const { scene, actors, control, routeReady, routeDialogue } = trace.final
    assert.deepEqual(
      [
        scene,
        continuousGrid(actors.party.position, engine),
        actors.party.facing,
        control,
        routeReady,
        routeDialogue,
      ],
      [end.scene, end.position, facing, true, true, false],
    )
  }
  const confirms = [...delivered.keys()].map((a) => [a.phase, a.key])
  const key = game ? 'Space' : 'Enter'
  assert.deepEqual(confirms, [
    ['intervene', key],
    ['intervene', key],
    ['story-battle', 'Enter'],
    ['rescue', key],
    ...Array(5).fill(['banquet', key]),
    ['overnight', key],
    ...Array(3).fill(['farewell', key]),
    ...(game ? [['terminal-save', 'F5']] : []),
  ])
  return { steps: walks.map((a) => a.length), delivered }
}
