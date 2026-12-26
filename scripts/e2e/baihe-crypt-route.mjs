import {
  readTombEntry,
  readTombStart,
  TOMB_END,
  tombBattles,
  tombLeg,
} from './baihe-tomb-route.mjs'
export function readCryptStart(engine, from) {
  return readTombEntry(engine, from, {
    id: '046',
    entry: 'baihe-tomb',
    read: readTombStart,
    end: TOMB_END,
    accepted: {
      game: '65e7160f19548a17a7807433b204a59c1062822215d2d0db8a93e69522f68ba8',
      reforge: '646bbbe8f99c669c0069204cf2c84809e0663b931f5e2721823644f231fc537e',
    },
  })
}
export const CRYPT_END = { scene: 's065', position: [34, 4], facing: 'up' }

export const CRYPT_STEP = tombLeg(
  'crypt-readback',
  's065',
  CRYPT_END.position,
  'U1',
  's065',
  [34, 3],
  'dialogue',
)
export const CRYPT = [
  tombLeg(
    'to-e1292',
    's065',
    [132, 101],
    'D1 L6 U14 L5 D8 L11 U7 L11 U13 L8 U6 L5 U2',
    's065',
    [86, 68],
  ),
  tombLeg('to-e1289', 's065', [86, 68], 'R4 U5 R11 U13 L4 U7', 's065', [97, 43]),
  tombLeg('to-e1295', 's065', [97, 43], 'U2 L5 U6 L6 U10 R5', 's065', [91, 25]),
  tombLeg('to-e1296', 's065', [91, 25], 'U4 L3 U6 L7 U2 L7 D1 L1', 's065', [73, 14]),
  tombLeg('to-e1290', 's065', [73, 14], 'R5 D24 R9', 's065', [87, 38]),
  tombLeg('to-e1243', 's065', [87, 38], 'R2 D9 L8 D6 L6 D9 R3 U2', 's060', [74, 45]),
  tombLeg('to-e1119', 's060', [74, 45], 'L3 D13 R5 D3 R8 U29 R14 U35 L2 D1', 's065', [100, 13]),
  tombLeg(
    'to-e1297',
    's065',
    [100, 13],
    'D2 L8 U7 L30 U5 L4 U5 L3 U13 R5 U11 L8 D4 L11',
    's065',
    [41, -22],
  ),
  tombLeg('to-e1293', 's065', [41, -22], 'R3 D23 R11 D31 L7 U9 R3 U15 L1 U5', 's065', [50, 3]),
  tombLeg('to-e1294', 's065', [50, 3], 'D5 L4 D7 L14 D1', 's065', [32, 16]),
  tombLeg('before-e1302', 's065', [32, 16], 'U1 R2 U11', 's065', [34, 4]),
]
export const CRYPT_BATTLES = tombBattles([
  [
    65,
    1304,
    41615,
    75,
    [
      [504, 330],
      [505, 400],
      [504, 330],
    ],
    22,
    32,
  ],
  [65, 1316, 41599, 67, [[407, 450]], 10, 10],
  [
    65,
    1315,
    41613,
    74,
    [
      [504, 330],
      [505, 400],
      [506, 340],
    ],
    21,
    32,
  ],
  [
    65,
    1314,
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
