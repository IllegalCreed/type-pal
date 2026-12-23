import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { CAVE_END, CAVE_STEP } from './suzhou-cave-route.mjs'
import { readSuzhouCheckpoint } from './suzhou-checkpoint.mjs'

const accepted = {
  game: '6e02e93a3743642320d39291abdd7402197006d259960fb61ec499c7cc58b83b',
  reforge: 'ecd000f3eefe404cf4ff4aa8d9bf617b89ca4bf225e6013a200b682a99a20e68',
}

export async function readGuardianStart(engine, from) {
  const report = resolve(from)
  const bytes = await readFile(report)
  const prior = JSON.parse(bytes)
  const reportSha256 = sha256(bytes)
  const rebuilt = reportSha256 !== accepted[engine]
  if (rebuilt) {
    assert.equal(engine, 'reforge')
    assert.equal(prior.dependencies.definition.entry, 'scripts/e2e/suzhou-cave.mjs')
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
    [engine, '033', 'verify', 'passed', 'passed', true, { ...CAVE_END, controlReturned: true }],
  )
  const predecessor = { report, reportSha256, sha256: prior.checkpoint.sha256, rebuilt }
  return { predecessor, original: await readSuzhouCheckpoint(predecessor, engine, '033') }
}

export const APPROACH = { ...CAVE_STEP, id: 'approach-guardian' }
export const GUARDIAN_END = { scene: 's041', position: [77, 23], facing: 'left' }
export const GUARDIAN_STEP = {
  id: 'guardian-readback',
  scene: 's041',
  start: GUARDIAN_END.position,
  holds: [['ArrowRight', 1]],
  poses: [
    ['party', 9],
    ['party-member-1', 3],
  ],
  completion: { scene: 's041', position: CAVE_END.position, mode: 'ready' },
}

export function guardianPlan({ turn, selectingPlayerId: actorId, snapshot }) {
  assert.deepEqual(
    snapshot.players.map((p) => p.id),
    ['li-xiaoyao', 'lin-yueru'],
  )
  assert.deepEqual(
    snapshot.enemies.map((e) => e.id),
    ['enemy-486@0'],
  )
  const li = actorId === 'li-xiaoyao'
  if (!li && (turn === 6 || turn === 7)) {
    const targetId = turn === 6 ? actorId : 'li-xiaoyao'
    return { turn, actorId, kind: 'cast', skillId: '298', targetSide: 'player', targetId }
  }
  return {
    turn,
    actorId,
    kind: 'cast',
    skillId: li ? (turn <= 9 ? '349' : '345') : '337',
    targetSide: 'enemy',
    targetId: li ? 'enemy-486@0' : null,
  }
}
