import { directStoryCommand } from './story-journey.mjs'
import { fromCourt } from './yangzhou-street-route.mjs'
import { trial } from './yangzhou-trial.mjs'
import { branch, playVisits, point } from './yangzhou-visits.mjs'

export const passage = {
  ...branch(trial, {
    fragment: '079',
    name: 'yangzhou-passage',
    endEvent: 'li-lands-in-secret-passage',
    end: point('s092', 117, 72, 'down'),
    ranges: [
      [84, 1573, 1617, 80],
      [89, 1648, 1661, 82],
      [90, 1662, 1664, 120],
      [92, 1688, 1722, 85],
    ],
    legs: [
      ['revisit-mansion', `${fromCourt} U28 L9 U3 L20 U10 L1 U12`, [102, 51], 1578, 's089'],
      ['hidden-switch', 'U15', [102, 36], 1660, 's090', 'dialogue'],
      ['hidden-stairs', 'L8 U2', [101, 69], 1663, 's092'],
      ['drop-to-ledge', 'R12', [117, 72], 1691],
    ],
    visits: [],
    step: ['R1', [118, 72], 'right'],
  }),
  visits: [
    {
      id: 'secret-door',
      scene: 's090',
      owner: 1660,
      leg: 1,
      first: 14639,
      last: 14645,
      pages: 1,
      face: 'left',
      touch: true,
    },
  ],
}
export function runPassage(args = process.argv.slice(2), live) {
  return playVisits(passage, args, live)
}
if (directStoryCommand(import.meta.url)) await runPassage()
