import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { readSuzhouCheckpoint } from './suzhou-checkpoint.mjs'
import { encounterEnd } from './suzhou-encounter-route.mjs'

const receipts = {
  game: '79e754dd8c1bf6a57c607e2707b95f84b3876b07d09047a28f5c04c1b837f5d9',
  reforge: '16d9922188ec98a6fd2a587969374748954d535daeeac994020066c0b74d3602',
}
export async function readRescueStart(engine, from) {
  const report = resolve(from)
  const bytes = await readFile(report)
  const reportSha256 = sha256(bytes)
  const prior = JSON.parse(bytes)
  assert.deepEqual(
    [prior.engine, prior.fragment, prior.status, prior.checks.terminalRestore],
    [engine, '025', 'passed', 'passed'],
  )
  assert.deepEqual(prior.checkpointWorld, { ...encounterEnd(engine), controlReturned: true })
  const rebuilt = reportSha256 !== receipts[engine]
  if (rebuilt) {
    // Only a native, same-candidate recovery from the recorded continuous dock
    // may replace the accepted 025. The offline gate replays its full checks.
    assert.equal(engine, 'reforge')
    assert.equal(prior.profile, 'verify')
    assert.equal(prior.dependencies.definition.entry, 'scripts/e2e/suzhou-encounter.mjs')
    assert.equal(prior.persistence.freshContext, true)
    assert.match(prior.predecessor.browserSha256, /^[0-9a-f]{64}$/u)
    for (const name of ['scenes/s021', 'enemies']) {
      const path = `projects/pal/content/${name}.json`
      assert.equal(prior.hashes[path], sha256(await readFile(resolve(path))))
    }
  }
  const predecessor = { report, reportSha256, sha256: prior.checkpoint.sha256, rebuilt }
  const original = await readSuzhouCheckpoint(predecessor, engine, '025')
  return { predecessor, original }
}

export const RESCUE_SCENES = ['s021', 's022']
export const CITY = { scene: 's022', position: [95, 67], facing: 'up' }
export const AFTER_CRY = { scene: 's021', position: [68, -15] }
export const AFTER_RESCUE = { scene: 's021', position: [91, 36] }
const road = (id, start, holds, position, mode = 'dialogue') => ({
  id,
  start,
  scene: 's021',
  holds,
  completion: { scene: 's021', position, mode },
})
const cry = [68, -17],
  tree = [92, 33]
export const RESCUE_ROUTE = [
  road(
    'first-cry',
    [93, 35],
    [
      ['ArrowLeft', 7],
      ['ArrowUp', 13],
      ['ArrowLeft', 18],
      ['ArrowUp', 39],
    ],
    cry,
  ),
  road(
    'ask-yueru',
    AFTER_CRY.position,
    [
      ['ArrowDown', 37],
      ['ArrowRight', 8],
      ['ArrowDown', 11],
      ['ArrowRight', 16],
    ],
    tree,
    'ready',
  ),
  road(
    'second-cry',
    tree,
    [
      ['ArrowLeft', 16],
      ['ArrowUp', 11],
      ['ArrowLeft', 8],
      ['ArrowUp', 39],
    ],
    cry,
  ),
  road(
    'rescue',
    AFTER_CRY.position,
    [
      ['ArrowDown', 37],
      ['ArrowRight', 8],
      ['ArrowDown', 8],
      ['ArrowRight', 14],
    ],
    [90, 30],
  ),
  {
    id: 'enter-suzhou',
    start: AFTER_RESCUE.position,
    scene: 's021',
    holds: [
      ['ArrowLeft', 15],
      ['ArrowUp', 14],
      ['ArrowLeft', 8],
      ['ArrowUp', 45],
    ],
    completion: { scene: CITY.scene, position: CITY.position, mode: 'ready' },
  },
]
export const CITY_STEP = {
  id: 'suzhou-readback',
  start: CITY.position,
  scene: CITY.scene,
  holds: [['ArrowUp', 1]],
  completion: { scene: CITY.scene, position: [95, 66], mode: 'ready' },
}
export function rescuePlan({ turn, selectingPlayerId: actorId, snapshot }) {
  const target = snapshot.enemies.find((e) => e.alive)
  assert(target && ['enemy-454', 'enemy-443'].includes(target.species))
  return {
    turn,
    actorId,
    kind: 'cast',
    skillId: actorId === 'li-xiaoyao' ? '345' : '327',
    targetSide: 'enemy',
    targetId: target.id,
  }
}
// 100 ms from first control. The three self-advancing captions have no keys.
// Each deadline includes the measured Game leg, reading time and input dispatch.
export const RESCUE_BEATS = [
  109, 144, 173, 201, 217, 330, 357, 385, 413, 428, 542, 572, 597, 632, 655, 745, 777, 801, 817,
  830, 1280, 1329, 1350, 1379, 1397, 1448, 1487, 1544, 1562, 1600, 1624, 1740, 1789, 1813, 1833,
  1857, 1897, 1942, 1979, 2003, 2049, 2074, 2099, 2145, 2168,
]

// The pre-gate route ends at the sword. Its readback walks away without entering the city.
export const sword = { ...AFTER_RESCUE, position: [92, 36], facing: 'right' }
export const swordStep = {
  id: 'approach-sword',
  scene: sword.scene,
  start: AFTER_RESCUE.position,
  holds: [['ArrowRight', 1]],
  completion: { scene: sword.scene, position: sword.position, mode: 'ready' },
}

export const swordReadback = {
  id: 'sword-readback',
  scene: sword.scene,
  start: sword.position,
  holds: [['ArrowLeft', 1]],
  completion: { ...AFTER_RESCUE, mode: 'ready' },
}
