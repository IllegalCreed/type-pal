import { duel, forest } from './capital-duel.mjs'
import { playCapital } from './capital-quay.mjs'
import { bedroom, climb, garden, stairs } from './capital-visit.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const bedside = point('s124', 63, 13, 'up')
export const medicine = {
  ...branch(duel, {
    fragment: '108',
    name: 'capital-medicine',
    endEvent: 'after-spilled-medicine',
    track: 24,
    ranges: [forest, garden, ...stairs, bedroom],
    legs: [
      ['leave-grove', 'D11 R3 D6', [102, 33], 2152, 's108'],
      ['stairs-again', 'D8 L8', [66, 16], 1996, 's122'],
      climb,
      ['return-to-bedroom', 'R10 D20 L2 D3 L10', [67, 19], 2204, 's124', 'dialogue', bedside],
    ],
    visits: [],
    end: bedside,
    step: ['U1', [63, 12], 'up'],
  }),
  actor: 'e2204',
  pages: 24,
}
async function perform({ walk, advance }) {
  for (const leg of medicine.walks) await walk(leg)
  await advance('refuse-medicine', 24, 's124')
}
export const runMedicine = (args = process.argv.slice(2), live) =>
  playCapital(medicine, args, live, perform)
if (directStoryCommand(import.meta.url)) await runMedicine()
