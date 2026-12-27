import { directStoryCommand } from './story-journey.mjs'
import { pursuit } from './yangzhou-pursuit.mjs'
import { askKey, branch, playVisits, point } from './yangzhou-visits.mjs'

const wellMouth = point('s084', 35, 1, 'left')
export const well = {
  ...branch(pursuit, {
    fragment: '077',
    name: 'yangzhou-well',
    endEvent: 'upper-well-landing',
    track: 11,
    // Both stair landings hand off the live gait to scripted nudges.
    // Bind the first real keydown after the roof and after dialogue.
    standing: { 'back-to-the-street': 2, 'upper-well-stairs': 2 },
    end: point('s092', 123, 89, 'up'),
    ranges: [
      [86, 1624, 1634, 93],
      [84, 1573, 1617, 80],
      [92, 1688, 1722, 85],
    ],
    legs: [
      ['back-to-the-street', 'U7 R27 U14 R18 D8 R17 D5 R2', [95, -6], 1625, 's084'],
      [
        'search-the-well',
        'D13 L43 D7 L14 U13 L3',
        [35, 1],
        1609,
        's084',
        'ready',
        point('s092', 35, 3, 'right'),
      ],
      ['upper-well-stairs', 'R15 U13 R8 D11 R26 D13 R12 D8 R10 D11 R14 U7', [123, 89], 1688],
    ],
    visits: [],
    step: ['U1', [123, 88], 'up'],
  }),
  visits: [
    {
      id: 'well-entrance',
      scene: 's092',
      owner: 1609,
      leg: 1,
      first: 15363,
      last: 15373,
      pages: 2,
    },
  ],
}
export function runWell(args = process.argv.slice(2), live) {
  return playVisits(well, args, live, {
    async playLeg({ engine, control, press, advance }, i) {
      if (i !== 1) return false
      await control(wellMouth)
      await press(askKey(engine), 'search e1609')
      await advance('well-entrance', 2, 's092')
      await control(point('s092', 35, 3, 'right'))
      return true
    },
  })
}
if (directStoryCommand(import.meta.url)) await runWell()
