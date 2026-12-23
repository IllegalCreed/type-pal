import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { ARENA_END, ARENA_SCENES } from './suzhou-arena-route.mjs'
import { assertArenaSave } from './suzhou-arena-state.mjs'
import { readSuzhouCheckpoint } from './suzhou-checkpoint.mjs'

// Game can reuse the verified arena save. Reforge suspended automatic
// actors there, so only a current-content native rebuild can precede 029.
const gameReceipt = 'c591efca926b8e9af55a3ae299b160aa1fe9afefe39e684210e8abb4013d0098'

export async function readTournamentStart(engine, from) {
  const report = resolve(from)
  const bytes = await readFile(report)
  const prior = JSON.parse(bytes)
  const reportSha256 = sha256(bytes)
  const rebuilt = engine === 'reforge'
  if (rebuilt) {
    assert.equal(prior.dependencies.definition.entry, 'scripts/e2e/suzhou-arena.mjs')
    assert.equal(prior.predecessor.rebuilt, true)
    for (const scene of ARENA_SCENES) {
      const path = `projects/pal/content/scenes/${scene}.json`
      assert.equal(prior.hashes[path], sha256(await readFile(resolve(path))))
    }
  } else assert.equal(reportSha256, gameReceipt, 'wrong Game 028 predecessor')
  assert.deepEqual(
    [
      prior.engine,
      prior.fragment,
      prior.status,
      prior.profile,
      prior.checks.terminalRestore,
      prior.persistence.freshContext,
      prior.checkpointWorld,
    ],
    [engine, '028', 'passed', 'verify', 'passed', true, { ...ARENA_END, controlReturned: true }],
  )
  const predecessor = { report, reportSha256, sha256: prior.checkpoint.sha256, rebuilt }
  const original = await readSuzhouCheckpoint(predecessor, engine, '028')
  assertArenaSave(engine, JSON.parse(original))
  return { predecessor, original }
}

export const TOURNAMENT_SCENES = ['s032', 's034', 's038']
export const EAST_ROOM = { scene: 's038', position: [115, 19], facing: 'up' }
export const ROOM_STEP = {
  id: 'east-room-readback',
  scene: EAST_ROOM.scene,
  start: EAST_ROOM.position,
  holds: [['ArrowLeft', 1]],
  completion: { scene: EAST_ROOM.scene, position: [114, 19], mode: 'ready' },
}

export function tournamentPlan({ turn, selectingPlayerId: actorId, snapshot }) {
  assert.equal(actorId, 'li-xiaoyao')
  assert.equal(snapshot.enemies.length, 1)
  const [opponent] = snapshot.enemies
  assert.equal(opponent.id, 'enemy-483@0')
  if (turn === 3 || turn === 6)
    return { turn, actorId, kind: 'item', itemId: '101', targetSide: 'player', targetId: actorId }
  return { turn, actorId, kind: 'cast', skillId: '345', targetSide: 'enemy', targetId: opponent.id }
}

// Earliest confirmations in 100 ms beats, measured from the native Game
// approach, including reading time. The sixth battle page dismisses itself.
export const TOURNAMENT_BEATS = [
  18, 49, 77, 94, 139, 191, 209, 235, 261, 288, 426, 461, 516, 563, 593, 639, 686, 744, 792, 815,
  833, 892, 909, 937, 995, 1032, 1054, 1124, 1139, 1186, 1201, 1217, 1271, 1306, 1329, 1351, 1393,
  1429, 1456, 1487, 1907, 1922, 1939, 1969, 2040, 2068, 2086, 2139, 2172, 2206, 2224, 2269, 2285,
  2367, 2386, 2421, 2438, 2500, 2525, 2541, 2591, 2641, 2701, 2718, 2758, 2775, 2806, 2832, 2864,
  2881, 2916, 2953, 2997, 3014, 3032, 3051, 3081, 3105, 3162, 3203, 3220, 3277, 3294, 3344, 3379,
  3395, 3428, 3463, 3530, 3559, 3580, 3632, 3684, 3730, 3747, 3803, 3871,
]
