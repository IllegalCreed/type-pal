import assert from 'node:assert/strict'
import { mansionRooms } from './capital-letter.mjs'
import { askActor } from './capital-parcel.mjs'
import { playCapital } from './capital-quay.mjs'
import { rescue } from './capital-rescue.mjs'
import { chamber } from './capital-taoist.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { waitNotice } from './yangzhou-scholar.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const bed = point('s119', 53, 20, 'down')
const incense = point('s119', 65, 33, 'left')
const paper = point('s119', 53, 17, 'left')
export const supplies = {
  ...branch(rescue, {
    fragment: '115',
    name: 'capital-supplies',
    endEvent: 'ready-for-ritual',
    track: 53,
    ranges: [...mansionRooms, chamber],
    legs: [
      ['back-to-yard', 'U6 L5', [125, 27], 1809, 's114'],
      ['front-hall', 'L20', [75, 6], 2122, 's118'],
      ['private-chamber', 'D3 L18 U16', [54, 10], 2161, 's119'],
      ['approach-aunt', 'R3 D8 L1', [56, 18], 2185, 's119', 'dialogue'],
      ['aunt-asleep', 'L3 D2', bed.position, 2185],
      ['incense-and-candles', 'R8 D7 R5 D6 L1', incense.position, 2186],
      ['paper-charm', 'R1 U6 L5 U10 L8', paper.position, 2187],
    ],
    visits: [],
    end: paper,
    step: ['R1', [54, 17], 'right'],
  }),
  actor: 'e2185',
  pages: 6,
  extraSources: ['data/extracted/data/items.json'],
}
async function perform(ctx) {
  for (const [i, leg] of supplies.walks.entries()) {
    await ctx.walk(leg)
    if (i === 3) await ctx.advance('aunts-bed', 1, 's119')
    if (i === 4) {
      await askActor(ctx, 'wake-aunt', bed, 2185, 1)
      await askActor(ctx, 'aunt-still-asleep', bed, 2185, 4)
    }
    if (i >= 5) {
      const first = i === 5
      await askActor(ctx, leg.id, first ? incense : paper, first ? 2186 : 2187, 0)
      await waitNotice(ctx.page, first ? '得到檀香、蜡烛' : '得到符纸')
      await ctx.control(first ? incense : paper)
    }
  }
}
function verify({ before, after }) {
  const expected = structuredClone(before)
  for (const id of [81, 82, 83]) expected.inventory[id] = (expected.inventory[id] ?? 0) + 1
  assert.deepEqual(after, expected)
}
export const runSupplies = (args = process.argv.slice(2), live) =>
  playCapital(supplies, args, live, perform, verify)
if (directStoryCommand(import.meta.url)) await runSupplies()
