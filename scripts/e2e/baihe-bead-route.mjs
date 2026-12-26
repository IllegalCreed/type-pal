import { readBaiheParent } from './baihe-parent.mjs'
import { PASSAGE_END, readPassageStart } from './baihe-passage-route.mjs'
export const CEMETERY_END = PASSAGE_END
const accepted = {
  game: '974c34ed8489f3b2b4b54d964c7f84505ec5b8d3f31c2adc509fb72959666fb2',
  reforge: '824f0af2396e4cf8d9eb0393edf3179db7cbe8c4ffaaff67518ce41477116566',
}
export const readBeadStart = (engine, from) =>
  readBaiheParent(engine, from, {
    id: '044',
    entry: 'baihe-passage',
    read: readPassageStart,
    end: PASSAGE_END,
    accepted,
  })
const keys = { U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' }
const leg = (id, scene, start, moves, dest, position, mode = 'ready') => ({
  id,
  scene,
  start,
  holds: moves.split(' ').map((s) => [keys[s[0]], Number(s.slice(1))]),
  completion: { scene: dest, position, mode },
})
export const BEAD_END = { scene: 's060', position: [138, 53], facing: 'down' }
export const BEAD_SCENES = ['s064', 's060']
export const BEAD_MAPS = [54, 55]
export const GATE_RETURN = [34, -4]
// Approach the centre of the barrier from the north. The attack throws
// the party back two cells. Match the return from the tomb at the same cell.
const approach =
  'U22 L16 U4 L2 U14 R5 U1 R11 U5 R6 U12 R3 U2 R12 U4 L14 U5 L5 U5 L8 U10 L6 D2 U2 R6 D7 U7 L6 D4 L3 D3 L10 U11 L10 U3 L1 U2 L1 U2 L3 U5 L30 D5 L2 D3 L1 D9 L8 D2 L11 U6 R1 U9 L12 U13 R6 D4 R5 D1'
export const BEAD_LEGS = [
  leg('cemetery-mist', 's064', CEMETERY_END.position, approach, 's064', GATE_RETURN, 'dialogue'),
  leg('pass-the-barrier', 's064', GATE_RETURN, 'D2', 's060', BEAD_END.position),
  leg('return-from-tomb', 's060', BEAD_END.position, 'U1', 's064', GATE_RETURN),
  leg('return-to-tomb', 's064', GATE_RETURN, 'D2', 's060', BEAD_END.position),
]
export const BEAD_STEP = leg('tomb-readback', 's060', BEAD_END.position, 'D1', 's060', [138, 54])
// Columns are owner, IP, formation, HP, cash, exp. The red slimes at
// e1225 have a dedicated onTurnStart script, outside this route.
export const BEAD_BATTLES = {
  field: { 64: 43 },
  gameParty: [0, 1, 2],
  roles: ['li-xiaoyao', 'zhao-linger', 'lin-yueru'],
  encounters: [
    [
      64,
      1222,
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
    [64, 1223, 41609, 72, [[433, 360]], 0, 8],
    [64, 1224, 41609, 72, [[433, 360]], 0, 8],
    [
      64,
      1226,
      41585,
      60,
      [
        [419, 310],
        [419, 310],
        [419, 310],
      ],
      21,
      27,
    ],
    [
      64,
      1227,
      41587,
      61,
      [
        [407, 450],
        [419, 310],
      ],
      17,
      19,
    ],
  ],
}
