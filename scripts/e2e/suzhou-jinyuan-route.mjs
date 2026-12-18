import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { readCheckpointInput } from './evidence-artifact.mjs'
import { CITY } from './suzhou-rescue-route.mjs'

const receipts = {
  game: '9390c5d48245a49897c5c691718c204232722073f0b9201a1e611812d6e4d3c3',
  reforge: 'df10522db31f8f614db7848f773d8ff8fb9deae10a148538a86e093e83f54ecf',
}
export async function readJinyuanStart(engine, from) {
  const report = resolve(from)
  const bytes = await readFile(report)
  const reportSha256 = sha256(bytes)
  const prior = JSON.parse(bytes)
  const rebuilt = reportSha256 !== receipts[engine]
  if (rebuilt) {
    // The scene edits replace suspended automatic continuations. Only an
    // independently rechecked, native 024 → 025 → 026 is eligible here.
    assert.equal(engine, 'reforge')
    assert.equal(prior.dependencies.definition.entry, 'scripts/e2e/suzhou-rescue.mjs')
    assert.equal(prior.persistence.freshContext, true)
    assert.equal(prior.predecessor.rebuilt, true)
  }
  if (engine === 'reforge') {
    for (const id of ['s021', 's022']) {
      const path = `projects/pal/content/scenes/${id}.json`
      assert.equal(prior.hashes[path], sha256(await readFile(resolve(path))))
    }
  }
  assert.deepEqual(
    [prior.engine, prior.profile, prior.checks.terminalRestore, prior.checkpointWorld],
    [engine, 'verify', 'passed', { ...CITY, controlReturned: true }],
  )
  const predecessor = { report, reportSha256, sha256: prior.checkpoint.sha256, rebuilt }
  const {
    artifacts: [origin, save],
  } = await readCheckpointInput(predecessor, engine, '026')
  assert.equal(origin.sha256, reportSha256)
  const original = await readFile(save.path)
  assert.equal(sha256(original), save.sha256)
  return { predecessor, original }
}
export const JINYUAN_SCENES = ['s022', 's023', 's025', 's028', 's026']
export const JINYUAN_END = { scene: 's026', position: [49, 9], facing: 'down' }
const leg = (id, scene, start, holds, next, position, mode = 'ready') => ({
  id,
  scene,
  start,
  holds,
  completion: { scene: next, position, mode },
})
export const JINYUAN_ROUTE = [
  leg('cross-city', 's022', CITY.position, [['ArrowUp', 26]], 's023', [95, 41]),
  leg(
    'enter-inn',
    's023',
    [95, 41],
    [
      ['ArrowUp', 25],
      ['ArrowLeft', 10],
    ],
    's025',
    [81, 21],
  ),
  leg(
    'enter-gambling-house',
    's025',
    [81, 21],
    [
      ['ArrowDown', 3],
      ['ArrowLeft', 17],
      ['ArrowDown', 4],
      ['ArrowLeft', 5],
    ],
    's028',
    [83, 20],
  ),
  leg('stop-thugs', 's028', [83, 20], [['ArrowLeft', 1]], 's028', [82, 20], 'dialogue'),
]
export const JINYUAN_STEP = leg(
  'room-readback',
  's026',
  JINYUAN_END.position,
  [['ArrowLeft', 1]],
  's026',
  [48, 9],
)
// Tenths from control. Match the two original menu/settlement animations
// with physical input deadlines only. All frames and audio remain at 1×.
export const JINYUAN_BEATS = [173, 192, 249, 291, 337, 376, 397, 415, 488, 524, 541, 587]
export const VICTORY_BEATS = { game: 205, reforge: 203, reward: 231 }
