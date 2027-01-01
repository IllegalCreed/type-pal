import assert from 'node:assert/strict'
import { forestFights } from './miao-fights.mjs'
import { firstGift } from './miao-first-gift.mjs'
import { march, runMarch } from './miao-march.mjs'
import { canopyRange } from './miao-treetops.mjs'
import { directStoryCommand } from './story-journey.mjs'

// Game advances the flyer while 0x7A owns the party. Its first free
// beat pushes Li west. Reforge suspends hostiles under script authority.
// Commit the same west step there by key, then wait at the same cell.
// Neither ledger is selected from the live position.
export function atPerch(engine) {
  const game = engine === 'game'
  const spec = march(
    firstGift,
    'miao-perch',
    '164',
    'perch',
    canopyRange,
    70,
    forestFights(192, [0]),
    [
      [3251, 'U18 R11 D1 R7', [120, 41], [118, 33]],
      ...(game ? [] : [[null, 'L1', [117, 33]]]),
      [3253, 'R8 U2', [125, 31], [121, 22]],
    ],
    'up',
    ['D1', [121, 23], 'down'],
  )

  const arrival = spec.walks.at(-2)
  arrival.landingContact = 'e3308'
  if (game) {
    arrival.completion.position = [117, 33]
    arrival.cameraCheckpoint = { scene: 's192', x: 1184, y: 1088 }
    spec.walks.at(-1).start = [117, 33]
  }
  return spec
}
export const perch = atPerch('game')

if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  assert.equal(id, perch.fragment)
  await runMarch(atPerch(args[args.indexOf('--engine') + 1]), args)
}
