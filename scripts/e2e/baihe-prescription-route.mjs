import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { BAIHE_END, readBaiheStart } from './baihe-arrival-route.mjs'
import { sha256 } from './browser-journey.mjs'
import { readSuzhouCheckpoint } from './suzhou-checkpoint.mjs'

// Only the accepted 037 verify reports carry the village checkpoint. The
// separate capture and the fresh-context probe must never advance this chain.
const accepted = {
  game: '17224c0e548f1b9b952f4ba6d993a8c91a02ed30841e7bf27a40ef8bc8913c91',
  reforge: '644899b3ecbf01eff95ffac32f8a2c36454612f84b7eb4a57820dd13aabd434d',
}
export async function readPrescriptionStart(engine, from) {
  const report = resolve(from)
  const bytes = await readFile(report)
  const reportSha256 = sha256(bytes)
  const rebuilt = reportSha256 !== accepted[engine]
  const r = JSON.parse(bytes)
  if (rebuilt) {
    assert.equal(engine, 'reforge')
    assert.equal(r.dependencies.definition.entry, 'scripts/e2e/baihe-arrival.mjs')
    const prior = await readBaiheStart(engine, r.predecessor.report)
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
    [engine, '037', 'verify', 'passed', 'passed', true, { ...BAIHE_END, controlReturned: true }],
  )
  const predecessor = { report, reportSha256, sha256: r.checkpoint.sha256, rebuilt }
  return { predecessor, original: await readSuzhouCheckpoint(predecessor, engine, '037') }
}
const keys = { U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' }
const leg = (id, scene, start, moves, dest, position, mode = 'ready') => ({
  id,
  scene,
  start,
  holds: moves.split(' ').map((s) => [keys[s[0]], Number(s.slice(1))]),
  completion: { scene: dest, position, mode },
})
export const PRESCRIPTION_END = { scene: 's052', position: [84, 28], facing: 'right' }
export const PRESCRIPTION_ROUTE = [
  // Cross above the patrol in the village. The first three arrivals are all touch triggers.
  leg('cross-baihe', 's049', BAIHE_END.position, 'U9 L28 U47 L17 U21 R19 U13', 's052', [92, 66]),
  leg('enter-clinic', 's052', [92, 66], 'U38 L10 U4 L3', 's053', [95, 15]),
  leg('reach-linger', 's053', [95, 15], 'L10 U20 L3', 's053', [82, -5], 'dialogue'),
  leg('leave-clinic', 's053', [82, -5], 'R3 D19 R11', 's052', [80, 24]),
  leg('face-abao', 's052', [80, 24], 'R2 D4', 's052', [82, 28]),
]
export const PRESCRIPTION_STEP = leg(
  'courtyard-readback',
  's052',
  PRESCRIPTION_END.position,
  'R1',
  's052',
  [85, 28],
)
export const PRESCRIPTION_BEATS = [
  272, 294, 331, 362, 411, 438, 462, 503, 550, 599, 641, 678, 770, 785, 817, 858, 882, 903, 960,
  979, 1017, 1074, 1094, 1128, 1163,
]
