import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { ALARM_END, ALARM_SCENES } from './suzhou-alarm-route.mjs'
import { readSuzhouCheckpoint } from './suzhou-checkpoint.mjs'

const accepted = {
  game: '2efdcda8d3425e8e396681486bfb0edf3613e821ca74a01f04b07cc2f0bd7d5c',
  reforge: '6049bfd2f80769d06cca41112e3d327c71156132a22778b0ada1e749696b5bbc',
}
export async function readSerpentStart(engine, from) {
  const report = resolve(from)
  const bytes = await readFile(report)
  const prior = JSON.parse(bytes)
  const reportSha256 = sha256(bytes)
  const rebuilt = reportSha256 !== accepted[engine]
  if (rebuilt) {
    assert.equal(engine, 'reforge')
    assert.equal(prior.dependencies.definition.entry, 'scripts/e2e/suzhou-alarm.mjs')
    assert.equal(prior.predecessor.rebuilt, true)
    for (const id of ALARM_SCENES) {
      const path = `projects/pal/content/scenes/${id}.json`
      assert.equal(prior.hashes[path], sha256(await readFile(resolve(path))))
    }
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
    [engine, '030', 'verify', 'passed', 'passed', true, { ...ALARM_END, controlReturned: true }],
  )
  const predecessor = { report, reportSha256, sha256: prior.checkpoint.sha256, rebuilt }
  const original = await readSuzhouCheckpoint(predecessor, engine, '030')
  return { predecessor, original }
}

export const SERPENT_SCENES = ['s034', 's035', 's036', 's037', 's039']
export const SERPENT_END = { scene: 's039', position: [81, 33], facing: 'up' }
const leg = (id, scene, start, holds, next, position, mode = 'ready') => ({
  id,
  scene,
  start,
  holds,
  completion: { scene: next, position, mode },
})
export const SERPENT_ROUTE = [
  leg(
    'to-garden',
    's034',
    [114, 44],
    [
      ['ArrowDown', 5],
      ['ArrowLeft', 21],
    ],
    's035',
    [96, 1],
    'ready',
  ),
  leg(
    'to-yueru',
    's035',
    [96, 1],
    [
      ['ArrowUp', 1],
      ['ArrowLeft', 1],
      ['ArrowUp', 6],
      ['ArrowLeft', 18],
      ['ArrowDown', 28],
      ['ArrowLeft', 8],
      ['ArrowDown', 1],
    ],
    's035',
    [69, 23],
    'dialogue',
  ),
  leg(
    'to-serpent',
    's036',
    [65, -3],
    [
      ['ArrowDown', 4],
      ['ArrowRight', 12],
      ['ArrowDown', 5],
    ],
    's036',
    [77, 6],
    'dialogue',
  ),
  leg(
    'meet-partner',
    's039',
    [112, 11],
    [
      ['ArrowDown', 45],
      ['ArrowLeft', 31],
      ['ArrowUp', 23],
    ],
    's039',
    [81, 33],
    'dialogue',
  ),
]
export const SERPENT_STEP = leg(
  'hillside-readback',
  's039',
  [81, 33],
  [['ArrowLeft', 1]],
  's039',
  [80, 33],
)
SERPENT_STEP.poses = [
  ['party', 3],
  ['party-member-1', 6],
]
// Tenths since the controllable front hall frame. Each native page must also
// finish typing and meet the independent minimum reading time.
export const SERPENT_BEATS = [
  126, 155, 172, 188, 245, 269, 286, 373, 388, 403, 510, 557, 590, 606, 669, 709, 763, 781, 802,
  819, 856, 921, 939, 978, 1031, 1059, 1122, 1151, 1191, 1229, 1377, 1396, 1448, 1487, 1508, 1526,
  1587, 1610, 1626, 1669, 1689, 1759, 1830, 1850, 1886,
]
