import { directStoryCommand } from './story-journey.mjs'
import { bridge } from './yangzhou-merchant.mjs'
import { branch, playVisits, point } from './yangzhou-visits.mjs'

const cave = 's103'
const warning = point(cave, 86, 28, 'right')
const range = [103, 1904, 1924, 99]
const approach = 'U21 L7 U9 R5 U9 L13 U7 L20 U13 R2 U9'
export const warningVisit = branch(bridge, {
  fragment: '088',
  name: 'yangzhou-cave',
  endEvent: 'toad-warning',
  end: warning,
  track: 36,
  ranges: [range],
  legs: [['cave-first-visit', `${approach} L13`, [84, 28], 1908, cave, 'dialogue', warning]],
  visits: [
    {
      id: 'cave-warning',
      scene: cave,
      leg: 0,
      owner: 1908,
      touch: true,
      after: warning,
      first: 21418,
      last: 21474,
      pages: 11,
    },
  ],
  step: ['R1', [87, 28], 'right'],
})
export const warningAgain = branch(warningVisit, {
  fragment: '088-repeat',
  name: 'yangzhou-warning-repeat',
  endEvent: 'warned-again',
  end: warning,
  track: 36,
  ranges: [range],
  legs: [['warning-repeat', 'L2', [84, 28], 1908, cave, 'dialogue', warning]],
  visits: [
    {
      id: 'warned-again',
      scene: cave,
      leg: 0,
      owner: 1908,
      touch: true,
      after: warning,
      first: 21475,
      last: 21483,
      pages: 1,
    },
  ],
  step: ['R1', [87, 28], 'right'],
})
const back = point('s101', 84, 30, 'up')
export const revisit = {
  ...branch(warningVisit, {
    fragment: '089',
    name: 'yangzhou-revisit',
    endEvent: 'toad-mouth',
    end: point(cave, 86, 28, 'left'),
    track: 36,
    ranges: [range, [101, 1842, 1878, 98]],
    legs: [
      // Keep D23 held across the old entrance cell. L21490 and L21492
      // back the party up two cells before L21495 starts the first box.
      [
        'back-to-bridge',
        'R11 D10 L2 D13 R7 D7 R26 D9 L5 D9 R7 D23',
        back.position,
        1904,
        's101',
        'dialogue',
        back,
      ],
      ['cave-return', 'U4', [130, 96], 1843, cave],
      ['toad-approach', `${approach} L11`, [86, 28]],
    ],
    visits: [
      {
        id: 'on-bridge',
        scene: 's101',
        leg: 0,
        owner: 1904,
        touch: true,
        after: back,
        first: 21484,
        last: 21511,
        pages: 3,
      },
    ],
    step: ['R1', [87, 28], 'right'],
  }),
  // e1904 belongs to s103. Its onEnter dialogue is on s101, not a search there.
  contacts: [
    [cave, 1904],
    ['s101', 1843],
  ],
}
export function runWarning(args = process.argv.slice(2), live) {
  return playVisits(warningVisit, args, live)
}
export function runWarningAgain(args = process.argv.slice(2), live) {
  return playVisits(warningAgain, args, live)
}
export function runRevisit(args = process.argv.slice(2), live) {
  return playVisits(revisit, args, live)
}
if (directStoryCommand(import.meta.url)) await runWarning()
