import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { readRecoveryStart, recoveryEnd } from './baihe-recovery-route.mjs'
import { sha256 } from './browser-journey.mjs'
import { readSuzhouCheckpoint } from './suzhou-checkpoint.mjs'

// Only the accepted 040 verify reports carry the Han family checkpoint. The
// separate capture and the fresh-context probe must never advance this chain.
const accepted = {
  game: '80561f9fd8fa2ec3ab19a5cc258edec61aeba19b507086314121b5bb1bd74412',
  reforge: '7f5d00302dd413913946486cc62f6a5e515f30ad8bc800d8e9d7079c164df831',
}
export async function readGateStart(engine, from) {
  const report = resolve(from)
  const bytes = await readFile(report)
  const reportSha256 = sha256(bytes)
  const rebuilt = reportSha256 !== accepted[engine]
  const r = JSON.parse(bytes)
  if (rebuilt) {
    assert.equal(engine, 'reforge')
    assert.equal(r.dependencies.definition.entry, 'scripts/e2e/baihe-recovery.mjs')
    const prior = await readRecoveryStart(engine, r.predecessor.report)
    assert.deepEqual(r.predecessor, prior.predecessor)
  }
  assert.deepEqual(
    [
      r.engine,
      r.fragment,
      r.profile,
      r.status,
      r.checks.terminalRestore,
      r.persistence.freshContext,
      r.checkpointWorld,
    ],
    [
      engine,
      '040',
      'verify',
      'passed',
      'passed',
      true,
      { ...recoveryEnd(engine), controlReturned: true },
    ],
  )
  const predecessor = { report, reportSha256, sha256: r.checkpoint.sha256, rebuilt }
  return { predecessor, original: await readSuzhouCheckpoint(predecessor, engine, '040') }
}
const keys = { U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' }
const leg = (id, scene, start, moves, dest, position, mode = 'ready') => ({
  id,
  scene,
  start,
  holds: moves.split(' ').map((s) => [keys[s[0]], Number(s.slice(1))]),
  completion: { scene: dest, position, mode },
})
export const TEMPLE_PATH = ['s053', 's052', 's049', 's054', 's056']
export const JADE_END = { scene: 's056', position: [103, 38], facing: 'up' }
export const JADE_ROUTE = [
  leg('leave-clinic', 's053', [82, -7], 'D2 R3 D19 R11', 's052', [80, 24]),
  leg('leave-compound', 's052', [80, 24], 'R1 D4 R11 D39', 's049', [95, -5]),
  leg('face-guard', 's049', [95, -5], 'D12 L27 D3', 's049', [68, 10]),
  leg('cross-bridge', 's049', [68, 10], 'U1 L8', 's054', [133, 79]),
  leg(
    'northwest-fork',
    's054',
    [133, 79],
    'D4 L25 U1 L1 U18 R3 U18 R8 U6 L19 U11 L24 D7 L7 U14 L23',
    's056',
    [160, 68],
  ),
  leg('meet-monk', 's056', [160, 68], 'L9 D5', 's056', [151, 73]),
  leg(
    'reach-gate',
    's056',
    [151, 73],
    'U12 L6 D1 L7 D6 L2 D3 L8 U21 L3 U6 L13 D5 L8 U7 L1 U4',
    's056',
    JADE_END.position,
    'dialogue',
  ),
]
export const JADE_STEP = leg('gate-readback', 's056', JADE_END.position, 'U1', 's056', [103, 37])
export const JADE_BEATS = [
  181, 248, 283, 600, 627, 643, 662, 676, 691, 853, 877, 897, 933, 982, 1027, 1045, 1078, 1099,
  1132, 1163, 1192, 1234, 1256, 1298, 1339, 1351,
]
export const ROAD = {
  field: 12,
  gameParty: [0, 1, 2],
  roles: ['li-xiaoyao', 'zhao-linger', 'lin-yueru'],
  encounters: [
    [
      54,
      929,
      41148,
      6,
      [
        [403, 32],
        [403, 32],
        [403, 32],
      ],
      6,
      6,
    ],
    [
      54,
      928,
      41151,
      7,
      [
        [404, 28],
        [403, 32],
        [404, 28],
        [403, 32],
        [403, 32],
      ],
      14,
      10,
    ],
    [54, 927, 42065, 300, [[489, 900]], 0, 30],
  ],
}
