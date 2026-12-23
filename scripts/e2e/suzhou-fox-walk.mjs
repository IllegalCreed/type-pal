import assert from 'node:assert/strict'
import { fieldBoundary, interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { FOX_ROUTE, FOX_STEP } from './suzhou-fox-route.mjs'

export function verifyFoxWalk(report, story, fresh) {
  const { walks, delivered } = verifySuzhouWalk(
    report,
    story,
    fresh,
    FOX_ROUTE,
    FOX_STEP,
    fieldBoundary(FOX_STEP, 'left'),
  )
  const game = report.engine === 'game'
  const runs = interactiveRuns(story, game)
  const ids = [671, 670, 770, 771, 772, 773, 761, 760]
  if (game) ids.push(760)
  const entries = [9495, 9185, 9590, 9597, 9606, 9611, 9417, 9498, 9553]
  assert.deepEqual(
    runs.map((e) =>
      game
        ? [e.scene, e.actor, e.ip]
        : [e.scene, e.author.entity, e.author.channel, e.author.behavior],
    ),
    ids.map((id, i) => {
      const scene = id < 700 ? 's041' : 's047'
      return game ? [scene, id, entries[i]] : [scene, `e${id}`, 'trigger', 'default']
    }),
  )
  for (const [i, leg] of (fresh ? walks.slice(0, -1) : walks).entries()) {
    assert(leg.at(-1).order < runs[i].order)
    if (i) assert(leg[0].order > runs[i - 1].order)
  }
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  const confirm = game ? 'Space' : 'Enter'
  const keys = [...delivered.keys()]
  const phases = keys.map((a) => [a.phase, a.key, a.reason])
  const pages = (phase, n) => Array(n).fill([phase, confirm, 'confirm the fully drawn story page'])
  const head = [
    ['inspect-guardian', confirm, 'inspect the fallen guardian'],
    ...pages('fallen-guardian', 1),
    ...pages('maid-plea', 1),
    ...pages('fox-challenge', 11),
  ]
  const tail = [
    ...Array(4).fill(['story-battle', confirm, 'confirm an actually drawn settlement page']),
    ...pages('rescue-agreement', 7),
    ...(game && fresh ? [['terminal-save', 'F5', 'save the untriggered temple state']] : []),
  ]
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
  return { steps: walks.flat(), delivered, menu: menu.map((k) => delivered.get(k)) }
}
