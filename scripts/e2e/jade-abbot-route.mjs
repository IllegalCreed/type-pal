import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { HALL_END, readCourtyardStart } from './jade-courtyard-route.mjs'
import { readSuzhouCheckpoint } from './suzhou-checkpoint.mjs'

// Bind the verified hall stop, its fresh readback and the gate checkpoint.
export async function readAbbotStart(engine, from) {
  const report = resolve(from),
    bytes = await readFile(report),
    r = JSON.parse(bytes)
  assert.equal(r.dependencies.definition.entry, 'scripts/e2e/jade-courtyard.mjs')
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
    [engine, '042', 'verify', 'passed', 'passed', true, { ...HALL_END, controlReturned: true }],
  )
  const prior = await readCourtyardStart(engine, r.predecessor.report)
  assert.deepEqual(r.predecessor, prior.predecessor)
  const predecessor = {
    report,
    reportSha256: sha256(bytes),
    sha256: r.checkpoint.sha256,
    rebuilt: true,
  }
  return { predecessor, original: await readSuzhouCheckpoint(predecessor, engine, '042') }
}
export const ABBOT_END = { scene: 's057', position: [72, -2], facing: 'right' }
export const ABBOT_STEP = {
  id: 'vanished-temple-readback',
  scene: 's057',
  start: ABBOT_END.position,
  holds: [['ArrowRight', 1]],
  completion: { scene: 's057', position: [73, -2], mode: 'ready' },
}
export const ABBOT_SCENES = ['s058', 's057']
export const ABBOT_CAST = Array.from({ length: 38 }, (_, i) => `e${945 + i}`)
export const ABBOT_PARTY = ['li-xiaoyao', 'zhao-linger', 'lin-yueru']
// Game verification page-ready clocks plus the shared readable holds and dispatch margin.
export const ABBOT_BEATS = [
  30, 77, 110, 151, 176, 193, 230, 259, 275, 292, 310, 329, 344, 406, 431, 451, 482, 506, 578, 606,
  656, 710, 748, 766, 1312, 1329, 1363, 1393, 1426, 1486, 1538, 1599, 1639, 1660, 1718, 1764, 1786,
  1805, 1850, 1873, 1913, 1960, 2026, 2051, 2070, 2109, 2138, 2155, 2209, 2294, 2313, 2331, 2359,
  2379, 2415, 2458,
]
export function abbotPlan({ turn, selectingPlayerId: actorId, snapshot }) {
  const living = snapshot.enemies.filter((e) => e.alive)
  const target = living.find((e) => e.id === 'enemy-524@1') ?? living[0]
  assert(target && ABBOT_PARTY.includes(actorId))
  const skillId = { 'li-xiaoyao': '349', 'zhao-linger': '327', 'lin-yueru': '340' }[actorId]
  return { turn, actorId, kind: 'cast', skillId, targetSide: 'enemy', targetId: target.id }
}
