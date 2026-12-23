import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { readSuzhouCheckpoint } from './suzhou-checkpoint.mjs'
import { SERPENT_END } from './suzhou-serpent-route.mjs'

const accepted = {
  game: '2f2e0643773ea2083d027ed0e752e15d4ac437219c74e7b38d3aca61078ad1f4',
  reforge: 'b38fb2aec02f88a54a3a5983232d3599a8a7a410413ea715157b7580586f8f21',
}
export async function readXiaohuiStart(engine, from) {
  const report = resolve(from)
  const bytes = await readFile(report)
  const prior = JSON.parse(bytes)
  const reportSha256 = sha256(bytes)

  const rebuilt = reportSha256 !== accepted[engine]
  if (rebuilt) {
    assert.equal(engine, 'reforge')
    assert.equal(prior.dependencies.definition.entry, 'scripts/e2e/suzhou-serpent.mjs')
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
    [engine, '031', 'verify', 'passed', 'passed', true, { ...SERPENT_END, controlReturned: true }],
  )
  const predecessor = { report, reportSha256, sha256: prior.checkpoint.sha256, rebuilt }
  const original = await readSuzhouCheckpoint(predecessor, engine, '031')
  return { predecessor, original }
}

export const XIAOHUI_SCENES = ['s039', 's042', 's043', 's044']
export const XIAOHUI_END = { scene: 's044', position: [174, 60], facing: 'left' }
const leg = (id, scene, start, holds, next, position, mode = 'ready') => ({
  id,
  scene,
  start,
  holds,
  completion: { scene: next, position, mode },
})
export const XIAOHUI_ROUTE = [
  leg(
    'leave-hill',
    's039',
    [81, 33],
    [
      ['ArrowUp', 1],
      ['ArrowLeft', 2],
      ['ArrowUp', 22],
      ['ArrowLeft', 57],
    ],
    's042',
    [167, 57],
  ),
  leg(
    'visit-zhang',
    's042',
    [167, 57],
    [
      ['ArrowLeft', 19],
      ['ArrowUp', 14],
      ['ArrowLeft', 1],
      ['ArrowUp', 8],
    ],
    's043',
    [62, 20],
  ),
  leg('first-meeting', 's043', [62, 20], [['ArrowUp', 6]], 's043', [62, 14], 'dialogue'),
  leg('leave-zhang', 's043', [62, 14], [['ArrowDown', 8]], 's042', [147, 36]),
  leg(
    'cave-mouth',
    's042',
    [147, 36],
    [
      ['ArrowDown', 5],
      ['ArrowLeft', 16],
      ['ArrowDown', 29],
      ['ArrowLeft', 34],
      ['ArrowUp', 24],
      ['ArrowLeft', 18],
      ['ArrowUp', 15],
      ['ArrowLeft', 22],
    ],
    's042',
    [57, 31],
    'dialogue',
  ),
]
export const XIAOHUI_STEP = leg(
  'cave-readback',
  's044',
  [174, 60],
  [['ArrowLeft', 1]],
  's044',
  [173, 60],
)
XIAOHUI_STEP.poses = [
  ['party', 3],
  ['party-member-1', 3],
]
// Tenths from hillside control. Reading time and native page completion
// are still checked independently, including the elder's retained title.
export const XIAOHUI_BEATS = [
  216, 241, 264, 299, 343, 363, 430, 471, 691, 710, 730, 749, 782, 811, 829, 859,
]
