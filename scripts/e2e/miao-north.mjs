import assert from 'node:assert/strict'
import { forestFights } from './miao-fights.mjs'
import { lift } from './miao-first-flight.mjs'
import { march, runMarch } from './miao-march.mjs'
import { canopyRange } from './miao-treetops.mjs'
import { directStoryCommand } from './story-journey.mjs'

// The Game chase advances during the forced walk through the hollow.
// It pushes Li one cell up on release. Reforge engages before another
// field step. The two fixed departures rejoin at [80,-12].
export function atNorth(engine) {
  const game = engine === 'game'
  const spec = march(
    lift,
    'miao-north',
    '166',
    'north',
    canopyRange,
    70,
    forestFights(192, [0]),
    [
      [3255, 'R2 U7', [89, -22], [98, -11]],
      [3257, 'D6 L7', [91, -5], [80, -12]],
      [null, game ? 'D7 L4 D9' : 'D6 L4 D9', [76, 3]],
    ],
    'down',
    ['D1', [76, 4], 'down'],
  )
  const arrival = spec.walks[1]
  arrival.landingContact = 'e3310'
  if (game) {
    arrival.completion.position = [80, -13]
    spec.walks[2].start = [80, -13]
  }
  return spec
}
export const north = atNorth('game')

if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  assert.equal(id, north.fragment)
  await runMarch(atNorth(args[args.indexOf('--engine') + 1]), args)
}
