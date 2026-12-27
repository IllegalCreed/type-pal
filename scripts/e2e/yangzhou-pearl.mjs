import assert from 'node:assert/strict'
import { directStoryCommand } from './story-journey.mjs'
import { toad } from './yangzhou-toad.mjs'
import { branch, playVisits, point } from './yangzhou-visits.mjs'

const scene = 's103'
function search(alternate) {
  const legs = [['venom-pearl', 'L1 D1 L2', [82, 29], 1910]]
  const visits = [
    {
      id: 'venom-pearl',
      scene,
      leg: 0,
      owner: 1910,
      first: 21552,
      last: 21557,
      face: 'left',
      pages: 1,
    },
  ]
  if (alternate) {
    visits.push({
      id: 'toad-searched-again',
      scene,
      leg: 0,
      owner: 1910,
      first: 21558,
      last: 21560,
      face: 'left',
      pages: 1,
    })
    legs.push(['other-passage', 'U5 L8', [153, 59], 1906, 's104'])
  } else legs.push(['passage', 'D2 L7 U1 L1', [152, 68], 1905, 's104'])
  return branch(toad, {
    fragment: alternate ? '091-upper' : '091',
    name: alternate ? 'yangzhou-upper-passage' : 'yangzhou-pearl',
    endEvent: alternate ? 'reach-upper-exit' : 'venom-pearl-collected',
    track: 82,
    end: alternate ? point('s104', 153, 59, 'left') : point('s104', 152, 68, 'left'),
    ranges: [
      [103, 1904, 1924, 99],
      [104, 1925, 1963, 100],
    ],
    legs,
    visits,
    step: alternate ? ['L1', [152, 59], 'left'] : ['L1', [151, 68], 'left'],
  })
}
export const pearl = search(false)
export const upperPassage = search(true)
function play(spec, args, live) {
  return playVisits(spec, args, live, {
    check({ before, after }) {
      assert.deepEqual(after, {
        ...before,
        inventory: { ...before.inventory, 262: (before.inventory['262'] ?? 0) + 1 },
      })
    },
  })
}
export function runPearl(args = process.argv.slice(2), live) {
  return play(pearl, args, live)
}
export function runUpperPassage(args = process.argv.slice(2), live) {
  return play(upperPassage, args, live)
}
if (directStoryCommand(import.meta.url)) await runPearl()
