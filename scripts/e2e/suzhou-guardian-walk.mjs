import assert from 'node:assert/strict'
import { fieldBoundary, interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { APPROACH, GUARDIAN_STEP } from './suzhou-guardian-route.mjs'

export function verifyGuardianWalk(report, story, fresh) {
  const { walks, delivered } = verifySuzhouWalk(
    report,
    story,
    fresh,
    [APPROACH],
    GUARDIAN_STEP,
    fieldBoundary(GUARDIAN_STEP, 'right'),
  )
  const game = report.engine === 'game'
  const runs = interactiveRuns(story, game)
  assert.deepEqual(
    runs.map((e) =>
      game
        ? [e.scene, e.actor, e.ip]
        : [e.scene, e.author.entity, e.author.channel, e.author.behavior],
    ),
    game
      ? [
          ['s041', 671, 9472],
          ['s041', 671, 9493],
        ]
      : [['s041', 'e671', 'trigger', 'default']],
  )
  assert(walks[0][0].order < runs[0].order)
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  const confirm = game ? 'Space' : 'Enter'
  const keys = [...delivered.keys()]
  const phases = keys.map((a) => [a.phase, a.key, a.reason])
  const tail = [
    ...Array(7).fill(['story-battle', confirm, 'confirm an actually drawn settlement page']),
    ...(game && fresh ? [['terminal-save', 'F5', 'save the untriggered temple state']] : []),
  ]
  assert.deepEqual(
    phases.slice(0, 4),
    Array(4).fill(['guardian-challenge', confirm, 'confirm the fully drawn story page']),
  )
  assert.deepEqual(phases.slice(-tail.length), tail)
  const menu = keys.slice(4, -tail.length)
  assert(menu.length)
  for (const key of menu)
    assert.deepEqual(
      [key.phase, key.reason],
      ['story-battle', 'select the planned action through the native menu'],
    )
  assert(report.markers.end.atMs > delivered.get(keys.at(game && fresh ? -2 : -1)).atMs)
  return { steps: walks.flat(), delivered, menu: menu.map((k) => delivered.get(k)) }
}
