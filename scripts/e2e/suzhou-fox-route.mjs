import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { readSuzhouCheckpoint } from './suzhou-checkpoint.mjs'
import { GUARDIAN_END } from './suzhou-guardian-route.mjs'

const accepted = {
  game: '0795b6bf1cfe0c6f07602faaddbf375e4641068646260dbfa8dc2a22a7a72cdc',
  reforge: '36fcfee1698c646a8ab9b1230fdb957b1208c7c623e6d6b268a5f64eed8b7836',
}

export async function readFoxStart(engine, from) {
  const report = resolve(from)
  const bytes = await readFile(report)
  const prior = JSON.parse(bytes)
  const reportSha256 = sha256(bytes)
  const rebuilt = reportSha256 !== accepted[engine]
  if (rebuilt) {
    assert.equal(engine, 'reforge')
    assert.equal(prior.dependencies.definition.entry, 'scripts/e2e/suzhou-guardian.mjs')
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
    [engine, '034', 'verify', 'passed', 'passed', true, { ...GUARDIAN_END, controlReturned: true }],
  )
  const predecessor = { report, reportSha256, sha256: prior.checkpoint.sha256, rebuilt }
  return { predecessor, original: await readSuzhouCheckpoint(predecessor, engine, '034') }
}

const keys = { L: 'ArrowLeft', R: 'ArrowRight', U: 'ArrowUp', D: 'ArrowDown' }
const leg = (id, scene, start, moves, dest, position, mode = 'ready') => ({
  id,
  scene,
  start,
  holds: moves.split(' ').map((t) => [keys[t[0]], Number(t.slice(1))]),
  completion: { scene: dest, position, mode },
})
export const FOX_END = { scene: 's047', position: [62, -24], facing: 'right' }
export const FOX_ROUTE = [
  leg('inspect-guardian', 's041', [77, 23], 'L1', 's041', [76, 23]),
  leg('enter-fox-den', 's041', [76, 23], 'U1 L7 U3 L2', 's047', [123, 43]),
  // Leave the maids a clear lane. Each touch owns its approach and return of control.
  leg('doorway-flight', 's047', [123, 43], 'L16', 's047', [107, 43]),
  leg('hall-flight', 's047', [107, 43], 'L6', 's047', [101, 43]),
  leg('corridor-flight', 's047', [101, 43], 'R4 D10 L25 U19', 's047', [80, 34]),
  leg('corner-flight', 's047', [80, 34], 'U10 L1', 's047', [79, 24]),
  leg('startled-maid', 's047', [79, 24], 'L1 U10', 's047', [78, 14], 'dialogue'),
  leg(
    'face-fox',
    's047',
    [78, 14],
    'R2 U14 R1 U4 L24 U20 R5',
    's047',
    FOX_END.position,
    'dialogue',
  ),
]
export const FOX_STEP = leg('fox-readback', 's047', FOX_END.position, 'L1', 's047', [61, -24])
FOX_STEP.poses = [
  ['party', 3],
  ['party-member-1', 9],
]
export function foxPlan({ turn, selectingPlayerId: actorId, snapshot }) {
  const li = actorId === 'li-xiaoyao'
  assert(li || actorId === 'lin-yueru')
  const target = snapshot.enemies.find((e) => e.id === 'enemy-469@1' && e.alive)
  assert(target)
  return {
    turn,
    actorId,
    kind: 'cast',
    skillId: li ? '349' : '337',
    targetSide: 'enemy',
    targetId: li ? target.id : null,
  }
}
