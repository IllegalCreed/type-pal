import assert from 'node:assert/strict'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { caveInputs, caveSource, inspectCaveRecording } from './suzhou-cave-compare.mjs'
import { CAVE_END } from './suzhou-cave-route.mjs'
import { guardianBattle } from './suzhou-guardian-battle.mjs'
import { guardianDialogue } from './suzhou-guardian-dialogue.mjs'
import { auditGuardianDraws } from './suzhou-guardian-draws.mjs'
import { GUARDIAN_END, GUARDIAN_STEP, readGuardianStart } from './suzhou-guardian-route.mjs'
import { guardianMusic, guardianState } from './suzhou-guardian-state.mjs'
import { verifyGuardianWalk } from './suzhou-guardian-walk.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

const fragment = '034'
export async function guardianSource() {
  const source = await caveSource()
  const groups = sourceDialogueGroups(source.commands, [{ scene: 's041', first: 9472, last: 9494 }])
  const battle = sourceDialogueGroups(source.commands, [
    { scene: 's041', first: 42464, last: 42467, initialSlot: 'top' },
  ])
  assert.equal(battle.length, 1)
  return { ...source, groups, taunt: battle[0] }
}

export function inspectGuardianEvidence(ctx, source) {
  const { r, story, steps, side } = ctx
  for (const name of Object.values(caveInputs)) {
    assert(
      r.dependencies.definition.declared.includes(name) && r.hashes[name],
      `missing guardian input ${name}`,
    )
  }
  if (r.engine === 'reforge') verifyWorldCadence(story)
  const state = guardianState(ctx, source)
  const { music, tracks } = guardianMusic(ctx, source)
  const { pages, auto, dialogues } = guardianDialogue(ctx, source)
  const { shared, witnesses, ...cast } = auditGuardianDraws(ctx, source)
  const battle = guardianBattle(ctx, source)
  const points = [
    ...witnesses,
    ...[...pages, auto].map(({ ids, frame }) => ({ id: `page-${ids[0]}`, frame })),
    { id: 'guardian-taunt-clear', frame: auto.clear },
    ...battle.witnesses,
  ].toSorted((a, b) => a.frame - b.frame)
  assert.equal(new Set(points.map((p) => p.id)).size, points.length)
  return {
    shared: { ...shared, state, music, dialogues, ...battle.shared },
    side: {
      ...side,
      steps: steps.steps,
      pages,
      cast,
      state,
      tracks,
      battle: { ...battle.side, pages: [auto] },
      witnesses: points,
    },
  }
}

export async function inspectGuardianRecording(path, engine, source, findings) {
  const ctx = await readSuzhouRecording(path, engine, source, findings, {
    fragment,
    entry: 'suzhou-guardian',
    traceConfig: 'scripts/e2e/suzhou-guardian.config.mts',
    start: CAVE_END,
    end: GUARDIAN_END,
    startEvent: 'serpent-approach-control',
    endEvent: 'guardian-defeated-control',
    freshStep: GUARDIAN_STEP,
    freshFacing: 'right',
    maps: { s041: 'map-131' },
    readStart: readGuardianStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk: verifyGuardianWalk,
  })
  if (engine === 'reforge' && ctx.r.mode !== 'continuous') {
    const { predecessor } = ctx.r
    const prior = await inspectCaveRecording(
      predecessor.report,
      engine,
      await caveSource(),
      findings,
    )
    assert.equal(prior.side.originals[0].sha256, predecessor.reportSha256)
  }
  return inspectGuardianEvidence(ctx, source)
}

export async function compareSuzhouGuardian(gamePath, reforgePath) {
  return compareSuzhouPair(
    fragment,
    gamePath,
    reforgePath,
    await guardianSource(),
    inspectGuardianRecording,
  )
}
