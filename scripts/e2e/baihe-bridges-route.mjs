import { GENERAL_END, readGeneralStart } from './baihe-general-route.mjs'
import { readBaiheParent as readParent } from './baihe-parent.mjs'
export function readBaiheParent(engine, from, id, entry, end, read) {
  return readParent(engine, from, { id, entry, end, read })
}
export const readBridgesStart = (engine, from) =>
  readBaiheParent(engine, from, '048', 'baihe-general', GENERAL_END, readGeneralStart)
export const BRIDGES_END = { scene: 's059', position: [113, 48], facing: 'down' }
export const POOL_CAST = Array.from({ length: 1116 - 983 + 1 }, (_, i) => `e${983 + i}`)
const keys = { U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' }
export function fieldLeg(id, start, moves, position, mode = 'ready', scene = 's059', dest = scene) {
  return {
    id,
    scene,
    start,
    holds: moves.split(' ').map((s) => [keys[s[0]], Number(s.slice(1))]),
    completion: { scene: dest, position, mode },
  }
}
// Each switch is a real control boundary. Re-crossing a used switch must
// leave the next continuous hold intact. Do not enter e1048's four-tile box.
export const BRIDGES_ROUTE = [
  fieldLeg(
    'open-first-bridge',
    GENERAL_END.position,
    'D4 L14 U8 L7 U11 L6 U3 L3 U2 L7 D12',
    [130, 49],
  ),
  fieldLeg(
    'open-third-pair',
    [130, 49],
    'U12 R7 D2 R3 D3 R6 D11 L11 D1 L4 D13 R14 D14 L11 D12 L14 U6 L4 U1 L1 U1 L8 U2 L12 U13 L4 U12 R2 U21 R4 U3 R5 D6',
    [102, 40],
  ),
  // L41090 crosses walls. Loop around the southern spur so e1050 passes
  // behind us before returning from this switch.
  fieldLeg(
    'open-first-pair',
    [102, 40],
    'U6 L5 D3 L4 D20 R9 U2 R8 D4 R4 D2 L3 U2 R9 U10 R1 U2 R1 U9',
    [122, 38],
  ),
  fieldLeg('open-second-pair', [122, 38], 'D10 L2 D11 L11 U4 L7 U9 R5', [107, 46]),
  fieldLeg('open-last-bridge', [107, 46], 'R6 D2', BRIDGES_END.position),
]
export const BRIDGES_STEP = fieldLeg('bridges-readback', BRIDGES_END.position, 'U1', [113, 47])
export const POOL_SOURCES = [
  ...['enemy-pos', 'level-up-exp', 'level-up-magic', 'enemy-objects', 'enemy-teams', 'enemies'].map(
    (k) => `data/extracted/data/${k}.json`,
  ),
  'projects/pal/content/actors.json',
  'projects/pal/content/battle-sprites.json',
]
