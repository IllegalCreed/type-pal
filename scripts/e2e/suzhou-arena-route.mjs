import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { readCheckpointInput } from './evidence-artifact.mjs'
import { JINYUAN_END } from './suzhou-jinyuan-route.mjs'
import { assertFarewellSave } from './suzhou-jinyuan-state.mjs'

const verified = {
  game: 'a9eb54d21984eaa2b2f31be0c6cf8c5d1a2df271f08bc505484ce142ed5fb981',
  reforge: '6c59d985a05913491be5d2e838c9863b1089aed2f987f7470e73f9449e04cec0',
}
export async function readArenaStart(engine, from) {
  const report = resolve(from)
  const bytes = await readFile(report)
  const prior = JSON.parse(bytes)
  const reportSha256 = sha256(bytes)
  const rebuilt = reportSha256 !== verified[engine]
  if (rebuilt) {
    assert.equal(engine, 'reforge')
    assert.equal(prior.dependencies.definition.entry, 'scripts/e2e/suzhou-jinyuan.mjs')
    assert.equal(prior.predecessor.rebuilt, true)
    for (const scene of ['s022', 's023', 's025', 's028', 's026']) {
      const file = `projects/pal/content/scenes/${scene}.json`
      assert.equal(prior.hashes[file], sha256(await readFile(resolve(file))))
    }
  }
  assert.deepEqual(
    [
      prior.engine,
      prior.profile,
      prior.status,
      prior.checks.terminalRestore,
      prior.persistence.freshContext,
      prior.checkpointWorld,
    ],
    [engine, 'verify', 'passed', 'passed', true, { ...JINYUAN_END, controlReturned: true }],
  )
  const predecessor = { report, reportSha256, sha256: prior.checkpoint.sha256, rebuilt }
  const {
    artifacts: [origin, save],
  } = await readCheckpointInput(predecessor, engine, '027')
  assert.equal(origin.sha256, reportSha256)
  const original = await readFile(save.path)
  assert.equal(sha256(original), save.sha256)
  assertFarewellSave(engine, JSON.parse(original))
  return { predecessor, original }
}
export const ARENA_SCENES = ['s026', 's025', 's023', 's032']
export const ARENA_END = { scene: 's032', position: [87, 11], facing: 'left' }
const leg = (id, scene, start, holds, next, position, mode = 'ready') => ({
  id,
  scene,
  start,
  holds,
  completion: { scene: next, position, mode },
})
export const ARENA_ROUTE = [
  leg(
    'approach-bed',
    's026',
    JINYUAN_END.position,
    [
      ['ArrowUp', 8],
      ['ArrowLeft', 8],
    ],
    's026',
    [41, 1],
  ),
  leg(
    'leave-room',
    's026',
    [41, 1],
    [
      ['ArrowRight', 8],
      ['ArrowDown', 11],
    ],
    's025',
    [75, 4],
  ),
  leg(
    'descend-stairs',
    's025',
    [75, 4],
    [
      ['ArrowLeft', 18],
      ['ArrowDown', 5],
      ['ArrowRight', 2],
    ],
    's025',
    [68, 12],
  ),
  leg(
    'leave-inn',
    's025',
    [68, 12],
    [
      ['ArrowRight', 1],
      ['ArrowDown', 5],
      ['ArrowRight', 5],
      ['ArrowDown', 4],
      ['ArrowRight', 9],
    ],
    's023',
    [88, 16],
    'dialogue',
  ),
  leg(
    'go-to-arena',
    's023',
    [89, 16],
    [
      ['ArrowUp', 18],
      ['ArrowLeft', 23],
      ['ArrowDown', 8],
      ['ArrowLeft', 14],
    ],
    's032',
    [97, 11],
  ),
  leg('stop-before-liu', 's032', [97, 11], [['ArrowLeft', 10]], 's032', ARENA_END.position),
]
export const ARENA_STEP = leg(
  'check-arena-trigger',
  's032',
  ARENA_END.position,
  [['ArrowLeft', 1]],
  's032',
  [86, 11],
  'dialogue',
)
// Minimum key deadlines in tenths of a second, relative to the first controllable
// picture. The driver also waits for each page and its native reading time.
export const ARENA_BEATS = [
  36, 55, 118, 137, 279, 318, 337, 366, 403, 422, 442, 458, 483, 527, 558, 587, 610, 629, 648,
]
