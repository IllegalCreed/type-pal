import assert from 'node:assert/strict'
import { ABBOT_STEP } from './jade-abbot-route.mjs'
import { fieldBoundary, interactiveRuns, verifySuzhouLegs } from './suzhou-fixed-walk.mjs'

export function abbotWalk(report, story, fresh) {
  const game = report.engine === 'game'
  // There is no walk in the hall. Only the new-context restore probe
  // accepts a world movement. Menu arrows must stay inside the battle.
  const { walks, delivered } = verifySuzhouLegs({
    report,
    story,
    fresh,
    routeSpecs: [],
    restore: ABBOT_STEP,
    readBoundary: fieldBoundary(ABBOT_STEP, 'right'),
    inputs: story.inputs.filter((e) => e.atMs >= report.markers.start.atMs),
    restoredInputs: fresh?.inputs.filter((e) => e.atMs >= report.markers.freshStart.atMs) ?? [],
  })
  const inputSource = game ? 'commit:tickSceneInput' : 'commit:player.input'
  const manual = (t) =>
    t.events
      .filter(
        (e) =>
          e.kind === 'actor' &&
          e.id === 'party' &&
          e.source === inputSource &&
          e.before &&
          e.state &&
          e.state.position.join() !== e.before.position.join(),
      )
      .map((e) => e.order)
  assert.deepEqual(manual(story), [])
  if (fresh) {
    assert.deepEqual(
      manual(fresh),
      walks[0].map((s) => s.order),
    )
    assert.deepEqual(interactiveRuns(fresh, game), [])
  }
  const runs = interactiveRuns(story, game)
  if (game) {
    assert.deepEqual(
      runs.map((e) => [e.scene, e.actor ?? null, e.ip]),
      [
        ['s058', 958, 11399],
        ['s058', 958, 11492],
        ['s058', 958, 11536],
        ['s057', null, 11811],
      ],
    )
  } else {
    assert.deepEqual(
      runs.map(({ author: a }) => [
        a.scene,
        a.entity ?? null,
        a.channel ?? a.slot,
        a.behavior ?? a.hook,
      ]),
      [
        ['s058', 'e958', 'trigger', 'default'],
        ['s057', null, 'onEnter', 'default'],
      ],
    )
  }
  const keys = [...delivered.keys()]
  const confirm = game ? 'Space' : 'Enter'
  const pages = (phase, n) => Array(n).fill([phase, confirm, 'confirm the fully drawn story page'])
  const head = [
    ['ask-abbot', confirm, 'ask the abbot about the undead'],
    ...pages('forced-ordination', 18),
    ...Array(3).fill(['forced-ordination', confirm, 'confirm drawn team-28 settlement']),
    ...pages('blocked-exit', 6),
  ]
  const tail = [
    ...Array(9).fill(['story-battle', confirm, 'confirm an actually drawn settlement page']),
    ...pages('reform-the-bead', 25),
    ...pages('release-villagers', 6),
    ...pages('vanished-temple', 1),
    ...(game && fresh ? [['terminal-save', 'F5', 'save the untriggered temple state']] : []),
  ]
  const phases = keys.map((a) => [a.phase, a.key, a.reason])
  assert.deepEqual(phases.slice(0, head.length), head)
  assert.deepEqual(phases.slice(-tail.length), tail)
  const menu = keys.slice(head.length, -tail.length)
  assert(menu.length)
  for (const key of menu)
    assert.deepEqual(
      [key.phase, key.reason],
      ['story-battle', 'select the planned action through the native menu'],
    )
  assert(report.markers.end.atMs > delivered.get(keys.at(game && fresh ? -2 : -1)).atMs)
  return { steps: walks.flat(), delivered, menu: menu.map((key) => delivered.get(key)) }
}
