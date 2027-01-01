import assert from 'node:assert/strict'
import { playCapital } from './capital-quay.mjs'
import { home, porch } from './miao-home.mjs'
import { gathering, runGathering } from './miao-pickups.mjs'
import { forestEntry, woodland } from './miao-road.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const entry = 'miao-gardens'
export const inside = {
  ...branch(home, {
    fragment: '158-return',
    name: 'miao-return',
    endEvent: 'return-to-healer',
    track: 70,
    ranges: [porch, [174, 2868, 2886, 202]],
    legs: [['back-to-room', 'U2', [61, 17], 2916, 's174']],
    visits: [],
    end: point('s174', 61, 17, 'up'),
    step: ['U1', [61, 16], 'up'],
  }),
  entry,
}
// e2921 ends without advancing the cursor. Repeating that search is a
// positive control for the six exhausted pickups on the same hillside.
const fruit = [2921, 'U1 R4', [104, -3], 'right', 28191, 28194, 104, 1, '采得一颗鼠儿果', 'repeat']
export const herbs = gathering(
  home,
  entry,
  '158-herbs',
  'herbs',
  porch,
  70,
  [
    [2917, 'R7 U4', [96, -4], 'up', 28171, 28174, 148, 9, '得到九只蛊'],
    [2919, 'D2 R2', [98, -2], 'right', 28181, 28184, 124, 1, '得一株血海棠'],
    [2920, 'R2', [100, -2], 'right', 28186, 28189, 112, 2, '采得二颗试炼果'],
    fruit,
    [2921, null, ...fruit.slice(2)],
    [2918, 'D3 R1', [105, 0], 'right', 28176, 28179, 127, 2, '采得二株忘魂花'],
    [2923, 'L2 D10', [103, 10], 'down', 28200, 28203, 89, 1, '采得一颗九节菖蒲'],
    [2922, 'L3 D3', [100, 13], 'down', 28195, 28198, 106, 1, '采得一颗龙涎草'],
  ],
  ['U1', [100, 12], 'up'],
)

const mushroom = [38189, 38195, 107, 1, '得灵山仙芝', 'remove']
export const grove = gathering(
  home,
  entry,
  '158-grove',
  'grove',
  porch,
  70,
  [
    [2926, 'R2 D39 L14 U17 L14 U11 R7 U6 R1', [71, 5], 'right', ...mushroom],
    [2924, 'L1', [70, 5], 'left', ...mushroom],
    [2925, 'D3 L3', [67, 8], 'left', ...mushroom],
  ],
  ['R1', [68, 8], 'right'],
)

// L28207, L28212 and L28217 are upper lines with confirmation.
// They do not share the 0x3E timed narration of the other plants.
export const vines = gathering(
  home,
  entry,
  '158-vines',
  'vines',
  porch,
  70,
  [
    [
      2927,
      'R2 D39 L14 U18 L15 U8',
      [62, 13],
      'up',
      28205,
      28209,
      128,
      1,
      '摘得一株紫罂粟',
      'remove',
      1,
    ],
    [
      2928,
      'R1 D12 R2 D2 R1',
      [66, 27],
      'right',
      28210,
      28214,
      126,
      1,
      '摘得一株醍醐香',
      'remove',
      1,
    ],
    [
      2929,
      'L1 U2 L2 U3 R15 D34 R10 D16',
      [88, 72],
      'down',
      28215,
      28219,
      129,
      1,
      '摘得一株鬼枯藤',
      'remove',
      1,
    ],
  ],
  ['U1', [88, 71], 'up'],
)

export const junction = gathering(
  woodland,
  entry,
  '160-garden',
  'garden',
  forestEntry,
  70,
  [
    [3149, 'L8 U3', [121, 13], 'up', 38112, 38118, 106, 1, '摘得龙涎草', 'remove'],
    [3135, 'D15 L6', [115, 28], 'left', 25975, 25978, 102, 1, '摘得一颗蟠果'],
    [3136, 'R3 D4', [118, 32], 'down', 25975, 25978, 102, 1, '摘得一颗蟠果'],
    [
      3146,
      'L4 D18 R15 D13 R7 D2 R9',
      [145, 65],
      'right',
      38126,
      38132,
      127,
      1,
      '摘得忘魂花',
      'remove',
    ],
    [3147, 'L9 U2 L7 U13 L11 D1 L1', [117, 51], 'left', ...mushroom],
    [
      3145,
      'U1 R12 D11 L12 D3 L10 D6 L7 D3 L3',
      [97, 73],
      'left',
      38168,
      38174,
      126,
      1,
      '摘得醍醐香',
      'remove',
    ],
    [
      3148,
      'R3 U3 R7 U6 R10 U3 R12 U11 L18 D5 L13 U11',
      [98, 44],
      'up',
      38147,
      38153,
      89,
      1,
      '获得九节菖蒲',
      'remove',
    ],
  ],
  ['D1', [98, 45], 'down'],
)

export const gardens = [inside, herbs, grove, vines, junction]
if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  const spec = gardens.find((s) => s.fragment === id)
  assert(spec)
  if (spec === inside) await playCapital(spec, args)
  else await runGathering(spec, args)
}
