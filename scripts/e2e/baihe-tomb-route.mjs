import { BEAD_END, readBeadStart } from './baihe-bead-route.mjs'
import { readBaiheParent as readTombEntry } from './baihe-parent.mjs'

export { readTombEntry }
export function readTombStart(engine, from) {
  return readTombEntry(engine, from, {
    id: '045',
    entry: 'baihe-bead',
    read: readBeadStart,
    end: BEAD_END,
    accepted: {
      game: 'd4c9b66746e45c206571ae9c57ce1f1a8b24a2c215871975a703d4bef587443e',
      reforge: '06a9df0ec94e7a4ffd061d6edbe5a11604015211800c363efb16caa948e2e4cb',
    },
  })
}
const keys = { U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' }
export const tombLeg = (id, scene, start, moves, dest, position, mode = 'ready') => ({
  id,
  scene,
  start,
  holds: moves.split(' ').map((s) => [keys[s[0]], Number(s.slice(1))]),
  completion: { scene: dest, position, mode },
  pressurePlate: scene === dest && mode === 'ready' && id.startsWith('to-e'),
})

export const TOMB_END = { scene: 's065', position: [132, 101], facing: 'down' }
export const TOMB_SCENES = ['s060', 's065'],
  TOMB_MAPS = [55, 57]
export const TOMB_STEP = tombLeg(
  'descent-readback',
  's065',
  TOMB_END.position,
  'D1',
  's065',
  [132, 102],
)
export const TOMB = [
  tombLeg('to-e1141', 's060', [138, 53], 'R2 U3', 's060', [140, 50]),
  tombLeg(
    'to-e1118',
    's060',
    [140, 50],
    'R7 U1 R6 D24 L21 U39 L10 U6 R5 U9 L12 U14 L8 D14',
    's065',
    [111, 34],
  ),
  tombLeg('to-e1288', 's065', [111, 34], 'R3', 's065', [114, 34]),
  tombLeg('to-e1300', 's065', [114, 34], 'D42 R9 U14 R9 U9 L10 U14 R3 D6 R3 U7', 's065', [128, 38]),
  tombLeg('to-e1299', 's065', [128, 38], 'R2 U9 L7', 's065', [123, 29]),
  tombLeg(
    'to-e1284',
    's065',
    [123, 29],
    'R1 D3 R15 D10 R10 D12 R19 D6 L6 D10 L4',
    's065',
    [158, 70],
  ),
  tombLeg('to-e1285', 's065', [158, 70], 'L1 U1 L2 U3 L8', 's065', [147, 66]),
  tombLeg('to-e1286', 's065', [147, 66], 'R2 U6 L2 D2 L9 U6 L1', 's065', [137, 56]),
  tombLeg('to-e1287', 's065', [137, 56], 'R1 D7 R1 D3 R2 L1 D7 L6', 's065', [134, 73]),
  tombLeg('to-e1245', 's065', [134, 73], 'U1 R2 U6 L4 D12 L5 U1', 's060', [122, 62]),
  tombLeg('to-e1142', 's060', [122, 62], 'U1 R4', 's060', [126, 61]),
  tombLeg('to-e1143', 's060', [126, 61], 'L13 D6', 's060', [113, 67]),
  tombLeg('to-e1144', 's060', [113, 67], 'U3 L3 D5 L15 D8 R15 D5 R25 D1 R17', 's060', [152, 83]),
  tombLeg('to-e1125', 's060', [152, 83], 'U1 L44 D11 R5 U2 R11 U5 R2', 's065', [132, 101]),
]
// Admit only the unscripted teams on the two traversals. In particular
// the dialogue-bearing cleaver women must never enter this shortcut.
export const tombBattles = (encounters) => ({
  field: { 60: 39, 65: 39 },
  gameParty: [0, 1, 2],
  roles: ['li-xiaoyao', 'zhao-linger', 'lin-yueru'],
  encounters,
})
export const TOMB_BATTLES = tombBattles([
  [60, 1148, 41603, 69, [[504, 330]], 8, 10],
  [
    65,
    1307,
    41617,
    76,
    [
      [505, 400],
      [505, 400],
    ],
    12,
    24,
  ],
  [65, 1308, 41631, 83, [[436, 340]], 15, 10],
  [60, 1154, 41599, 67, [[407, 450]], 10, 10],
  [
    60,
    1155,
    41611,
    73,
    [
      [433, 360],
      [433, 360],
      [433, 360],
    ],
    0,
    24,
  ],
])
