import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { readChapterTwoCheckpoint } from './chapter-two-checkpoint.mjs'
import { readSuzhouCheckpoint } from './suzhou-checkpoint.mjs'
import { FOX_END } from './suzhou-fox-route.mjs'

const accepted = {
  game: '74622b5cf87e46cfcba79dba4a9c9b500829b0e3705fde68ca1e253e2e24b311',
  reforge: 'bce4c58f39065279bf0b9c00d037bb46be3847c5c009e15baebd170487c7f13e',
}

export async function readGateStart(engine, from) {
  const report = resolve(from)
  const bytes = await readFile(report)
  const prior = JSON.parse(bytes)
  const reportSha256 = sha256(bytes)
  if (engine === 'reforge' && prior.name === 'reforge-suzhou-readback')
    return readChapterTwoCheckpoint(engine, from, '035')
  const rebuilt = reportSha256 !== accepted[engine]
  if (rebuilt) {
    assert.equal(engine, 'reforge')
    assert.equal(prior.dependencies.definition.entry, 'scripts/e2e/suzhou-fox.mjs')
  }
  assert.deepEqual(
    [
      prior.engine,
      prior.fragment,
      prior.profile,
      prior.status,
      prior.checks.terminalRestore,
      prior.persistence.freshContext,
      prior.checkpointWorld,
    ],
    [engine, '035', 'verify', 'passed', 'passed', true, { ...FOX_END, controlReturned: true }],
  )
  const predecessor = { report, reportSha256, sha256: prior.checkpoint.sha256, rebuilt }
  return { predecessor, original: await readSuzhouCheckpoint(predecessor, engine, '035') }
}

const keys = { L: 'ArrowLeft', R: 'ArrowRight', U: 'ArrowUp', D: 'ArrowDown' }
const leg = (id, scene, start, moves, dest, position, mode = 'ready') => ({
  id,
  scene,
  start,
  holds: moves.split(' ').map((t) => [keys[t[0]], Number(t.slice(1))]),
  completion: { scene: dest, position, mode },
})

export const GATE_BEATS = [31, 75, 185, 230, 277, 322, 348, 389, 468, 498, 525]
export const GATE_END = { scene: 's048', position: [119, 90], facing: 'down' }
export const GATE_ROUTE = [
  leg('meet-xiaohui', 's047', FOX_END.position, 'L6 D5', 's047', [56, -19]),
  leg('meet-xiaoyu', 's047', [56, -19], 'R1 D15 R24 D4 L1 D27 L7 D7', 's047', [73, 34]),
  leg('check-stone-gate', 's047', [73, 34], 'U7 R5 D20 L1', 's047', [77, 47]),
  leg('leave-the-den', 's047', [77, 47], 'L2', 's048', GATE_END.position, 'dialogue'),
]
export const GATE_STEP = leg('gate-readback', 's048', GATE_END.position, 'D1', 's048', [119, 91])
GATE_STEP.poses = [
  ['party', 0],
  ['party-member-1', 3],
]
