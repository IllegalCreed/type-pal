// Static route candidate. Import rows or use "node tower-routes.mjs" for JSON.
// A foot is the last player-committed tile. A stop follows script movement and
// includes the final heading. Dialogue completion can precede the stop.
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { fieldLeg } from './baihe-bridges-route.mjs'

const face = { R: 'right', L: 'left', U: 'up', D: 'down' }
const delta = { R: [1, 0], L: [-1, 0], U: [0, -1], D: [0, 1] }
const point = ([s, x, y, dir]) => ({ scene: `s${s}`, position: [x, y], facing: face[dir] })
export const ranges = [
  [158, 2644, 2649, 134],
  [161, 2686, 2696, 137],
  [162, 2697, 2703, 138],
  [163, 2704, 2708, 139],
  [164, 2709, 2708, 140],
  [146, 2403, 2405, 141],
  [165, 2709, 2738, 142],
  [166, 2739, 2771, 143],
  [147, 2406, 2426, 144],
  [167, 2772, 2803, 145],
  [148, 2427, 2455, 146],
  [154, 2490, 2516, 147],
  [156, 2521, 2639, 156],
  [168, 2804, 2848, 148],
  [145, 2397, 2402, 74],
]
export const hikeRanges = ranges.map(([s, lo, hi, k]) => [
  `s${s}`,
  lo,
  hi,
  `map-${String(k).padStart(3, '0')}`,
])
function chain(initial, rows) {
  let start = point(initial)
  return rows.map(([id, moves, owner, ip, x, y, after, how = 'touch', prompt]) => {
    let [u, v] = start.position
    let dir
    for (const s of moves.split(' ')) {
      assert(/^[UDLR][1-9]\d*$/u.test(s))
      dir = s[0]
      u += delta[dir][0] * Number(s.slice(1))
      v += delta[dir][1] * Number(s.slice(1))
    }
    assert.deepEqual([u, v], [x, y], id)
    const foot = point([Number(start.scene.slice(1)), x, y, dir])
    const end = after ? point(after) : foot
    const at = prompt ? point(prompt) : how === 'ask' ? foot : end
    const mode = prompt ? 'dialogue' : 'ready'
    const leg = [id, moves, at.position, owner, at.scene, mode, end]
    const walk = fieldLeg(id, start.position, moves, at.position, mode, start.scene, at.scene)
    const result = { id, start, moves, owner, ip, how, foot, end, leg, walk }
    if (!prompt && how !== 'ask') result.hikeLeg = [id, moves, end.scene, end.position]
    start = end
    return result
  })
}
// Each row can feed branch().legs. Use a custom playLeg/afterLeg for story
// prompts, interactive choices, battles, and after-script control checks.
export const main = chain(
  [158, 116, 64, 'L'],
  [
    [
      'leave-disciple',
      'U9',
      2645,
      22647,
      116,
      55,
      [161, 123, 94, 'U'],
      'touch',
      [158, 116, 55, 'U'],
    ],
    // Shift each bend within the same corridor. At the previous bends
    // a random tie on either axis could add e2696 or e2703 to only one run.
    [
      'cross-first-ridge',
      'U23 L34 U29 R8 U33 L2 U6 R8 U1 R10',
      2686,
      22393,
      113,
      2,
      [162, 24, -3, 'R'],
    ],
    ['cross-second-ridge', 'R18 D1 R30 D33 R30 D29 R11', 2698, 22401, 113, 60, [163, 65, 23, 'R']],
    ['fly-into-tower', 'R25 D15 R13 U4 R1', 2705, 22659, 104, 34, [146, 72, -2, 'U']],
    ['answer-guardian', 'U5', 2404, 23623, 72, -7, [146, 72, -6, 'U'], 'touch', [146, 72, -6, 'U']],
    ['enter-upper-maze', 'U18', 2403, 22409, 72, -24, [165, 63, -27, 'U']],
    [
      'first-descent',
      'D26 L30 D10 R5 D6 R5 D7 R7 D18 R17 D14 R5 D6 R5 D2 R8 U14 R6 D5 L1 D13 R20 U2 R8 D10 R37 U21 L15',
      2709,
      22413,
      140,
      53,
      [166, 77, 13, 'L'],
    ],
    [
      'reach-skeleton',
      'D14 R8 D6 L3 D10 R2 D2 R12 U12 R12 D6 L8 D35 R22 D2 R15',
      2739,
      22417,
      137,
      76,
      [147, 120, 25, 'R'],
    ],
    ['take-seven-star-sword', 'L2', 2407, 23340, 118, 25, [147, 120, 26, 'L'], 'ask'],
    [
      'leave-waner',
      'D19 L7 U9 D3 U13 L4 D27 L13 D2 L12 U11 L11 U21 R2 D15 R16 D7 R13 U2 L1 U23 L12 U12 L8 D5 L12 U11 L6 D2 L10 U14 R2',
      2406,
      22421,
      57,
      -10,
      [167, 71, 18, 'R'],
    ],
    [
      'reach-urn-floor',
      'R4 D7 L11 U16 R18 D11 R14 D7 R15 D23 L19 U1 L1 U1 L2 U3 L5 D11 R6 D7 R5 D10 R16 D5 L2 U2 L20 U11 L12 U14 L13 U16 L7 U12 L4 U11',
      2772,
      22425,
      53,
      12,
      [148, 58, -22, 'U'],
    ],
    [
      'free-ghost-king',
      'D9 R22 D6 L7 D4 R3 D15 L7 D3 R26 D12 R22 D35',
      2433,
      23512,
      117,
      62,
      [148, 121, 62, 'L'],
      'ask',
    ],
    [
      'break-bronze-door',
      'L4 U20 L11 U6 L2 D26 L2 D1 L8 U12 L20 U1 L11 U7 L5 U17 L9',
      2429,
      23297,
      49,
      26,
      [148, 53, 26, 'L'],
      'ask',
    ],
    ['cross-bronze-door', 'L6', 2427, 22429, 47, 26, [154, 132, 41, 'L']],
    [
      'ask-thinking-ghost',
      'U11 L15 D21 L7 U4 L2 D10 L21 U24 R3 D1 R3 L2 R9',
      2495,
      23694,
      100,
      34,
      [154, 100, 34, 'L'],
      'ask',
    ],
    [
      'recruit-scholar',
      'L10 U1 L3 D24 R21 U10 R2 D4 R7 U22 R14 U3 L48 D7 L1 D2 R3 D3 L9 U6 L2 U2 L2 U2 L1 U2 R1 U2 L1 U1 L2 U2 R1 U1 R3 U5 L1 U2 R2 U1 R1 U3 L3 U1 L2 U2 R2 U1 R7 U1 R3 D2 R3 D1 R2 U1 R2 U1 R1',
      2493,
      23827,
      90,
      5,
      null,
      'ask',
    ],
    [
      'solve-riddle',
      'L1 D1 L2 D1 L2 U1 L3 U2 L3 D1 L7 D1 L2 D2 R2 D1 R3 D3 L1 D1 L2 D2 R1 D5 L3 D1 L1 D2 R2 D1 R1 D2 L1 D2 R1 D2 R2 D2 R1 D6 R10 U12 R45 D4 L13 D21 L7 U4 L2 D10 L21 U24 R3 D1 R3 L2 R9',
      2495,
      23786,
      100,
      34,
      null,
      'ask',
    ],
    ['cross-ghost-corridor', 'R5', 2491, 22437, 105, 34, [156, 117, 97, 'R']],
    [
      'open-south-bridge',
      'U2 L4 U8 L8 U14 L12 U24 L17 D11 R13 U6 L3 R3 L3 R1 L4',
      2533,
      22573,
      83,
      54,
    ],
    ['open-west-bridge', 'R6 D6 L13 U45 R2 U8 L7 D17 U1 D2 L14 U3 R7 U1', 2526, 22565, 64, 21],
    [
      'open-north-bridge',
      'D1 L7 D3 R4 D3 L17 U13 L12 U22 R6 U5 R4 D5 R21 U8 D2 U1 D2 U5 R6 U4 L9 D10 L9 U4 R1 U10 R15 U5',
      2540,
      22583,
      67,
      -30,
    ],
    [
      'cross-last-bridge',
      'D5 L15 D10 L1 D4 R9 U10 R9 D4 R8 U5 R5 D5 R8 D10 R14 D2 L1 D7 L2 D27 R11 U12 R3 U5 R10 D7 R6 D6 R8 D13 R7 D21 L6 D5 L4 U6 L5 D33 L6 D5 R7',
      2521,
      22441,
      132,
      96,
      [168, 68, 39, 'R'],
    ],
    [
      'before-lower-hall',
      'D1 R30 U7 L8 R2 L2 U1 L2 U7 L4 U8 D1 U2 D1 U3 L9 D1 L7 U19 L1 U4 R3 L3 U4 R12 U4 R3 U6 R3 D15 R4 D11 L4',
      null,
      null,
      85,
      4,
      null,
      'stop',
    ],
  ],
)
export const next = chain(
  [168, 85, 4, 'L'],
  [['enter-lower-hall', 'L1', 2804, 22603, 84, 4, [145, 87, 58, 'L']]],
)[0]
export const byName = Object.fromEntries([...main, next].map((v) => [v.id, v]))
export const branches = {
  // Before s159 L23028 changes the touch script, each disciple has a second line.
  restricted: chain(
    [158, 117, 76, 'U'],
    [
      ['west-disciple', 'L3 U19', 2646, 22870, 114, 57, null, 'ask'],
      ['east-disciple', 'D1 R5 U1', 2647, 22887, 119, 57, null, 'ask'],
      ['denied', 'L1 U2', 2645, 22861, 118, 55, [158, 118, 57, 'D'], 'touch', [158, 118, 55, 'U']],
    ],
  ),
  master: chain(
    [158, 116, 64, 'L'],
    [['master-parting', 'U1 L2', 2648, 23283, 114, 63, null, 'ask']],
  ),
  repeatPermit: chain(
    [161, 123, 94, 'U'],
    [
      ['return-to-master', 'D2', 2687, 22655, 123, 96, [158, 116, 57, 'D']],
      ['permit-no-repeat', 'U2', 2645, 22651, 116, 55, [161, 123, 94, 'U']],
    ],
  ),
  firstPass: chain(
    [162, 24, -3, 'R'],
    [
      ['revisit-first-pass', 'L2', 2697, 22397, 22, -3, [161, 111, 2, 'L']],
      ['return-second-pass', 'R2', 2686, 22393, 113, 2, [162, 24, -3, 'R']],
    ],
  ),
  secondPass: chain(
    [163, 65, 23, 'R'],
    [
      ['revisit-second-pass', 'L3', 2704, 22405, 62, 23, [162, 110, 60, 'L']],
      ['return-last-pass', 'R3', 2698, 22401, 113, 60, [163, 65, 23, 'R']],
    ],
  ),
  skeleton: chain(
    [147, 120, 26, 'L'],
    [['sword-claimed', 'U1 L2', 2407, 23499, 118, 25, null, 'ask']],
  ),
  sealed: chain(
    [148, 58, -22, 'U'],
    [
      [
        'sealed-door',
        'D9 R22 D6 L7 D4 R3 D15 L7 D3 R17 D36 L12 U1 L11 U7 L5 U17 L9',
        2429,
        23294,
        49,
        26,
        null,
        'ask',
      ],
    ],
  ),
  emptyUrn: chain([148, 121, 62, 'L'], [['empty-urn', 'D1 L3', 2433, 23620, 118, 63, null, 'ask']]),
  doorway: chain(
    [154, 132, 41, 'L'],
    [
      ['revisit-open-door', 'R2', 2490, 22433, 134, 41, [148, 49, 26, 'R']],
      ['leave-open-door', 'L2', 2427, 22429, 47, 26, [154, 132, 41, 'L']],
    ],
  ),
  scholarFirst: chain(
    [154, 132, 41, 'L'],
    [
      [
        'busy-scholar',
        'U12 L3 U1 R1 U5 L13 D3 L34 D7 L1 D2 R3 D3 L9 U6 L2 U2 L2 U2 L1 U2 R1 U2 L1 U1 L2 U2 R1 U1 R3 U5 L1 U2 R2 U1 R1 U3 L3 U1 L2 U2 R2 U1 R7 U1 R3 D2 R3 D1 R2 U1 R2 U1 R1',
        2493,
        23808,
        90,
        5,
        null,
        'ask',
      ],
    ],
  ),
  repeatQuestion: chain(
    [154, 100, 34, 'L'],
    [['question-unanswered', 'L1 R1', 2495, 23783, 100, 34, null, 'ask']],
  ),
  hall: chain(
    [145, 87, 58, 'L'],
    [
      ['revisit-lower-maze', 'R2', 2397, 22595, 89, 58, [168, 85, 4, 'R']],
      ['return-to-lower-hall', 'L1', 2804, 22603, 84, 4, [145, 87, 58, 'L']],
    ],
  ),
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify({ main, next, branches, ranges }))
}
