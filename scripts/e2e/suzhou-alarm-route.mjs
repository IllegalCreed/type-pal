import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { readSuzhouCheckpoint } from './suzhou-checkpoint.mjs'
import { EAST_ROOM, TOURNAMENT_SCENES } from './suzhou-tournament-route.mjs'

// The independent readback step in 029 never entered the saved state.
// Only Game can reuse the original bytes after a canonical scene edit.
const gameReceipt = '7266bbdf6221eaf8216bbe9c4d7e53a8df43d1054f509e098f0bc4fb10e7000b'

export async function readAlarmStart(engine, from) {
  const report = resolve(from)
  const bytes = await readFile(report)
  const prior = JSON.parse(bytes)
  const reportSha256 = sha256(bytes)
  const rebuilt = engine === 'reforge'
  if (rebuilt) {
    assert.equal(prior.dependencies.definition.entry, 'scripts/e2e/suzhou-tournament.mjs')
    assert.equal(prior.predecessor.rebuilt, true)
    for (const id of TOURNAMENT_SCENES) {
      const path = `projects/pal/content/scenes/${id}.json`
      assert.equal(prior.hashes[path], sha256(await readFile(resolve(path))))
    }
  } else assert.equal(reportSha256, gameReceipt, '029 verification predecessor required')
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
    [engine, '029', 'verify', 'passed', 'passed', true, { ...EAST_ROOM, controlReturned: true }],
  )
  const predecessor = { report, reportSha256, sha256: prior.checkpoint.sha256, rebuilt }
  const original = await readSuzhouCheckpoint(predecessor, engine, '029')
  return { predecessor, original }
}

export const ALARM_SCENES = ['s038', 's035', 's036', 's034']
export const ALARM_END = { scene: 's034', position: [114, 44], facing: 'down' }
const leg = (id, scene, start, holds, next, position, mode = 'ready') => ({
  id,
  scene,
  start,
  holds,
  completion: { scene: next, position, mode },
})
export const ALARM_ROUTE = [
  leg(
    'leave-east',
    's038',
    [115, 19],
    [
      ['ArrowRight', 2],
      ['ArrowDown', 10],
    ],
    's035',
    [57, -25],
  ),
  leg(
    'to-west',
    's035',
    [57, -25],
    [
      ['ArrowDown', 47],
      ['ArrowRight', 11],
      ['ArrowDown', 16],
    ],
    's036',
    [65, -3],
  ),
  leg(
    'visit-linger',
    's036',
    [65, -3],
    [
      ['ArrowDown', 4],
      ['ArrowRight', 12],
      ['ArrowDown', 6],
      ['ArrowLeft', 4],
    ],
    's036',
    [73, 7],
  ),
  leg(
    'leave-west',
    's036',
    [73, 7],
    [
      ['ArrowRight', 4],
      ['ArrowUp', 6],
      ['ArrowLeft', 11],
      ['ArrowUp', 6],
    ],
    's035',
    [69, 36],
  ),
  leg(
    'visit-yueru',
    's035',
    [69, 36],
    [
      ['ArrowUp', 16],
      ['ArrowLeft', 10],
      ['ArrowUp', 36],
      ['ArrowRight', 13],
    ],
    's035',
    [72, -16],
  ),
  leg(
    'hall-message',
    's035',
    [72, -16],
    [
      ['ArrowDown', 5],
      ['ArrowRight', 21],
      ['ArrowDown', 11],
    ],
    's035',
    [93, 0],
    'dialogue',
  ),
  leg('enter-hall', 's035', [93, 0], [['ArrowRight', 6]], 's034', [94, 49]),
  leg(
    'approach-lin',
    's034',
    [94, 49],
    [
      ['ArrowRight', 20],
      ['ArrowUp', 5],
    ],
    's034',
    [114, 44],
    'dialogue',
  ),
]
export const ALARM_STEP = leg(
  'hall-readback',
  's034',
  [114, 44],
  [['ArrowLeft', 1]],
  's034',
  [113, 44],
)
// Tenths since the controllable east-room frame. Each native page must also
// finish typing and meet the independent minimum reading time.
export const ALARM_BEATS = [
  176, 207, 235, 269, 320, 337, 354, 372, 401, 541, 558, 592, 624, 640, 658, 682, 721, 739, 788,
  841, 860, 879, 905, 939, 973, 989, 1051, 1155, 1181, 1199, 1232, 1261, 1279, 1297, 1314, 1356,
  1405, 1423, 1456, 1485, 1510, 1527,
]
