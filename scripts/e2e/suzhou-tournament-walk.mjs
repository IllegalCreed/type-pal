import assert from 'node:assert/strict'
import { ARENA_STEP } from './suzhou-arena-route.mjs'
import { interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { ROOM_STEP } from './suzhou-tournament-route.mjs'

function boundary(trace, leg, spec) {
  if (spec === ROOM_STEP) {
    const { scene, actors, control, routeReady, routeDialogue } = trace.final
    assert(control && routeReady && !routeDialogue)
    return { scene, position: actors.party.position, ready: true, dialogue: false }
  }
  const landing = trace.events.findLast(
    (e) => e.kind === 'actor' && e.id === 'party' && e.order <= leg.endOrder,
  )
  const page = trace.pages.find((p) => p.page && p.order > landing.order)
  assert(page && !page.control && page.sceneVisit === landing.sceneVisit)
  assert.deepEqual(page.actors.party.position, landing.state.position)
  return { scene: page.scene, position: page.actors.party.position, ready: false, dialogue: true }
}

export function verifyTournamentWalk(report, story, fresh) {
  const { walks, delivered } = verifySuzhouWalk(
    report,
    story,
    fresh,
    [ARENA_STEP],
    ROOM_STEP,
    boundary,
  )
  const game = report.engine === 'game'
  const starts = interactiveRuns(story, game)
  const flow = starts.map((e) =>
    game
      ? [e.scene, e.actor, e.ip]
      : [e.scene, e.author.entity ?? null, e.author.behavior ?? e.author.hook],
  )
  assert.deepEqual(
    flow,
    game
      ? [
          ['s032', 550, 7703],
          ['s032', 550, 8024],
          ['s034', null, 8212],
          ['s038', null, 8459],
        ]
      : [
          ['s032', 'e550', 'default'],
          ['s034', null, 'default'],
          ['s038', null, 'default'],
        ],
  )
  assert(walks[0][0].order < starts[0].order)
  if (report.mode !== 'continuous') assert.deepEqual(interactiveRuns(fresh, game), [])
  const confirm = game ? 'Space' : 'Enter'
  const keys = [...delivered.keys()]
  const world = (phase) => [phase, confirm, 'confirm the fully drawn story page']
  const plan = (id, n) => Array(n).fill(world(id))
  const back =
    game && report.mode !== 'continuous'
      ? [['terminal-save', 'F5', 'save the untriggered temple state']]
      : []
  const phases = keys.map((a) => [a.phase, a.key, a.reason])
  assert.deepEqual(phases.slice(0, 40), [
    ...plan('greeting-and-challenge', 35),
    ...Array(5).fill(['story-battle', confirm, 'confirm a fully presented battle page']),
  ])
  const tail = [
    ...Array(4).fill(['story-battle', confirm, 'confirm an actually drawn settlement page']),
    ...plan('announcement', 13),
    ...plan('lin-hall', 42),
    ...plan('east-room', 2),
    ...back,
  ]
  assert.deepEqual(phases.slice(-tail.length), tail)
  const menu = keys.slice(40, -tail.length)
  assert(menu.length > 0)
  for (const action of menu)
    assert.deepEqual(
      [action.phase, action.reason],
      ['story-battle', 'select the planned action through the native menu'],
    )
  const { control, end } = report.markers
  assert(control.atMs <= end.atMs && control.atMs > delivered.get(keys.at(-1 - back.length)).atMs)
  return { steps: walks.flat(), delivered, menu: menu.map((k) => delivered.get(k)) }
}
