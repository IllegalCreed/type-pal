import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { PRESCRIPTION_END, readPrescriptionStart } from './baihe-prescription-route.mjs'
import { sha256 } from './browser-journey.mjs'
import { readSuzhouCheckpoint } from './suzhou-checkpoint.mjs'

// Only the accepted 038 verify reports carry the courtyard checkpoint. The
// separate capture and the fresh-context probe must never advance this chain.
const accepted = {
  game: 'a2f57ca47c0995532ba95233edef56e6d61a57550fdbd57d8e0e45e7d69996ea',
  reforge: '6b89de166c29a805684672f1787d540feacd13e46f77355d1216267c18aead57',
}
export async function readIngredientsStart(engine, from) {
  const report = resolve(from)
  const bytes = await readFile(report)
  const reportSha256 = sha256(bytes)
  const rebuilt = reportSha256 !== accepted[engine]
  const r = JSON.parse(bytes)
  if (rebuilt) {
    assert.equal(engine, 'reforge')
    assert.equal(r.dependencies.definition.entry, 'scripts/e2e/baihe-prescription.mjs')
    const prior = await readPrescriptionStart(engine, r.predecessor.report)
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
      '038',
      'verify',
      'passed',
      'passed',
      true,
      { ...PRESCRIPTION_END, controlReturned: true },
    ],
  )
  const predecessor = { report, reportSha256, sha256: r.checkpoint.sha256, rebuilt }
  return { predecessor, original: await readSuzhouCheckpoint(predecessor, engine, '038') }
}
const keys = { U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' }
const leg = (id, scene, start, moves, dest, position, mode = 'ready') => ({
  id,
  scene,
  start,
  holds: moves.split(' ').map((s) => [keys[s[0]], Number(s.slice(1))]),
  completion: { scene: dest, position, mode },
})
export const INGREDIENTS_END = { scene: 's052', position: [83, 29], facing: 'left' }
export const INGREDIENTS_ROUTE = [
  leg('pick-ginkgo', 's052', PRESCRIPTION_END.position, 'D6 L16 D3', 's052', [68, 37]),
  leg('leave-courtyard', 's052', [68, 37], 'R1 D5 R23 D25', 's049', [95, -5]),
  leg('visit-angler', 's049', [95, -5], 'D12 L20 D22 R16 D4 R12 D12 L1', 's051', [52, 5]),
  leg('borrow-rod', 's051', [52, 5], 'L6 U8', 's051', [46, -3]),
  leg('to-river', 's051', [46, -3], 'D8 R8', 's049', [103, 45]),
  leg('fish', 's049', [103, 45], 'D5 L1 D6 L6 D23', 's049', [96, 79]),
  leg('revisit-angler', 's049', [96, 79], 'U23 R6 U6 R1 U4 L1', 's051', [52, 5]),
  leg('return-rod', 's051', [52, 5], 'L6 U8', 's051', [46, -3]),
  leg('to-forest', 's051', [46, -3], 'D8 R8', 's049', [103, 45]),
  leg('enter-forest', 's049', [103, 45], 'D5 R16 D36', 's048', [151, 40]),
  leg('lift-trap', 's048', [151, 40], 'D11 L10 U3 L6 U14 L22 D6 L23 U1 L1', 's048', [89, 39]),
  leg('follow-deer', 's048', [89, 39], 'U1 L14', 's048', [75, 38]),
  leg('reach-bend', 's048', [75, 38], 'L3 U4 L21 U13 R11 U6 L1 U9', 's048', [61, 6]),
  leg('set-trap', 's048', [61, 6], 'L1 U9 R6', 's048', [66, -3]),
  leg('drive-deer', 's048', [66, -3], 'D1 R2', 's048', [68, -2]),
  leg('free-deer', 's048', [68, -2], 'D1 L1 U1', 's048', [67, -2]),
  leg(
    'leave-forest',
    's048',
    [67, -2],
    'L7 D14 R2 D9 L11 D13 R19 D3 R16 D3 R27 U6 R21 D13 R7 D4 R9 U13',
    's049',
    [120, 84],
  ),
  leg('back-to-han', 's049', [120, 84], 'U9 L28 U47 L17 U21 R19 U13', 's052', [92, 66]),
  leg('meet-yueru', 's052', [92, 66], 'U36 L6', 's052', [86, 30], 'dialogue'),
  leg('ask-yueru', 's052', [86, 30], 'U3 L2', 's052', [84, 27]),
  leg('deliver-herbs', 's052', [84, 27], 'D2 L1', 's052', [83, 29]),
]
export const INGREDIENTS_STEP = leg(
  'courtyard-pair-readback',
  's052',
  INGREDIENTS_END.position,
  'R1',
  's052',
  [84, 29],
)
export const INGREDIENTS_BEATS = [282, 329, 352, 379, 749, 1204, 1705, 1758, 1792, 1844, 1885, 1931]
