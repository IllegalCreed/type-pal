import assert from 'node:assert/strict'
import { playFieldStory, trailWithVisits } from './mountain-story.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { pass } from './yangzhou-pass.mjs'
import { waitNotice } from './yangzhou-scholar.mjs'
import { askKey, point } from './yangzhou-visits.mjs'

const scene = 's101'
const routes = [[101, 1842, 1878, 98]]
const at = point(scene, 125, 68, 'right')
export const merchant = trailWithVisits(pass, {
  n: 101,
  fragment: '086',
  patrol: [1849, 1853, 12],
  name: 'yangzhou-merchant',
  endEvent: 'recover-merchant-bag',
  track: 35,
  end: at,
  ranges: routes,
  legs: [
    [
      'merchant',
      'L1 D5 L12 U3 L3 U6 L5 U3 L11 U25 L6 D5 L14 U22 L7 D41 R17 D6 R8 D23 L13 U6 R7',
      at.position,
      1844,
    ],
  ],
  visits: [
    {
      id: 'merchant',
      scene,
      leg: 0,
      owner: 1844,
      first: 15780,
      last: 15803,
      pages: 6,
      face: 'right',
    },
    {
      id: 'merchant-again',
      scene,
      leg: 0,
      owner: 1844,
      first: 15804,
      last: 15806,
      pages: 1,
      face: 'right',
      stage: 'legacy-002',
    },
  ],
  step: ['U1', [125, 67], 'up'],
})
export function runMerchant(args = process.argv.slice(2), live) {
  return playFieldStory(
    merchant,
    args,
    live,
    async ({ engine, report, page, press, control, advance }) => {
      const ask = async () => {
        await control(at)
        await press(askKey(engine), 'ask e1844')
      }
      report.beforeSearch = await readTravelKit(page, engine)
      assert(!report.beforeSearch.inventory['271'])
      await ask()
      await advance('merchant', 3)
      await waitNotice(page, '搜得布包')
      await advance('after-search', 2)
      await ask()
      await advance('merchant-again', 1)
      await control(at)
      const actual = await readTravelKit(page, engine)
      assert.deepEqual(actual, {
        ...report.beforeSearch,
        inventory: { ...report.beforeSearch.inventory, 271: 1 },
      })
      return true
    },
  )
}
export const plank = trailWithVisits(merchant, {
  n: 101,
  fragment: '086-plank',
  patrol: [1854, 1853, 2],
  name: 'yangzhou-plank',
  endEvent: 'broken-plank',
  priorFields: ['086'],
  track: 35,
  end: point(scene, 27, 7, 'down'),
  ranges: routes,
  legs: [
    [
      'broken-plank',
      'U7 L13 D1 L23 U4 L3 U4 L19 U7 L5 U10 L10 U5 L5 U29 L20 D4',
      [27, 7],
      1845,
      scene,
      'dialogue',
    ],
  ],
  visits: [
    {
      id: 'broken-plank',
      scene,
      owner: 1845,
      leg: 0,
      first: 21292,
      last: 21295,
      pages: 1,
      touch: true,
      face: 'down',
    },
  ],
  step: ['U1', [27, 6], 'up'],
})
export function runPlank(args = process.argv.slice(2), live) {
  return playFieldStory(plank, args, live)
}

const landing = point(scene, 83, 30, 'up')
export const bridge = trailWithVisits(merchant, {
  n: 101,
  fragment: '087',
  patrol: [1854, 1853, 14],
  name: 'yangzhou-bridge',
  endEvent: 'inside-toad-cave',
  priorFields: ['086'],
  track: 35,
  end: point('s103', 130, 96, 'up'),
  ranges: [...routes, [103, 1904, 1924, 99]],
  legs: [
    // L21296 moves from [80,31] to [81,30] before the first page appears.
    [
      'wounded-woman',
      'U7 L13 D1 L23 U5 L4 U4 L10 U22 R5',
      [81, 30],
      1846,
      scene,
      'dialogue',
      landing,
    ],
    ['cave-first-entry', 'U4', [130, 96], 1843, 's103'],
  ],
  gates: [{ leg: 1, id: 1843, entry: 21394, onEnter: 21561, music: 36 }],
  visits: [
    {
      id: 'wounded-woman',
      scene,
      owner: 1846,
      leg: 0,
      first: 21296,
      last: 21370,
      pages: 13,
      touch: true,
      after: landing,
    },
  ],
  step: ['U1', [130, 95], 'up'],
})
export function runBridge(args = process.argv.slice(2), live) {
  return playFieldStory(bridge, args, live)
}
if (directStoryCommand(import.meta.url)) await runMerchant()
