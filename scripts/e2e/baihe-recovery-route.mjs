import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { INGREDIENTS_END, readIngredientsStart } from './baihe-ingredients-route.mjs'
import { sha256 } from './browser-journey.mjs'
import { readSuzhouCheckpoint } from './suzhou-checkpoint.mjs'

// Only the accepted 039 verify reports carry the six-spirit pill checkpoint. The
// separate capture and the fresh-context probe must never advance this chain.
const accepted = {
  game: 'cef1d8510d0eb764078de21b1b01b74873d6f95dda6143c6981418adbebe3ab8',
  reforge: 'ab6de2e90b4c4e3c0a23233f966bf0e6b3ee4ad22d96eb1bf14650747eccdcc9',
}
export async function readRecoveryStart(engine, from) {
  const report = resolve(from)
  const bytes = await readFile(report)
  const reportSha256 = sha256(bytes)
  const rebuilt = reportSha256 !== accepted[engine]
  const r = JSON.parse(bytes)
  if (rebuilt) {
    assert.equal(engine, 'reforge')
    assert.equal(r.dependencies.definition.entry, 'scripts/e2e/baihe-ingredients.mjs')
    const prior = await readIngredientsStart(engine, r.predecessor.report)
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
      '039',
      'verify',
      'passed',
      'passed',
      true,
      { ...INGREDIENTS_END, controlReturned: true },
    ],
  )
  const predecessor = { report, reportSha256, sha256: r.checkpoint.sha256, rebuilt }
  return { predecessor, original: await readSuzhouCheckpoint(predecessor, engine, '039') }
}
const keys = { U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' }
const leg = (id, scene, start, moves, dest, position, mode = 'ready') => ({
  id,
  scene,
  start,
  holds: moves.split(' ').map((s) => [keys[s[0]], Number(s.slice(1))]),
  completion: { scene: dest, position, mode },
})
export const RECOVERY_END = { scene: 's053', position: [82, -7], facing: 'down' }
// L10622 changes the global direction in Game but only Ling’er's slot in
// Reforge. Both leaders still draw frame 0, checked separately on every draw.
export const recoveryEnd = (engine) =>
  engine === 'game' ? { ...RECOVERY_END, facing: 'up' } : RECOVERY_END
export const RECOVERY_ROUTE = [
  leg('enter-clinic', 's052', INGREDIENTS_END.position, 'U5 L4', 's053', [95, 15]),
  leg('face-linger', 's053', [95, 15], 'L10 U20 L3 U2', 's053', [82, -7]),
]
export const RECOVERY_STEP = leg(
  'clinic-trio-readback',
  's053',
  RECOVERY_END.position,
  'D1',
  's053',
  [82, -6],
)
export const RECOVERY_BEATS = [
  159, 186, 214, 269, 331, 356, 407, 438, 492, 551, 607, 660, 683, 708, 771, 810, 841, 864, 888,
  948, 976, 1006, 1045, 1070, 1131, 1192, 1252, 1290,
]
