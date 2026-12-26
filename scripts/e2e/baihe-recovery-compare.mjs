import assert from 'node:assert/strict'
import { ingredientsSource, inspectIngredients } from './baihe-ingredients-compare.mjs'
import { INGREDIENTS_END } from './baihe-ingredients-route.mjs'
import { prescriptionSource } from './baihe-prescription-compare.mjs'
import { recoveryDraws } from './baihe-recovery-draws.mjs'
import { RECOVERY_STEP, readRecoveryStart, recoveryEnd } from './baihe-recovery-route.mjs'
import { recoveryState, verifyWalk } from './baihe-recovery-state.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { asset } from './story-world-frames.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

export async function recoverySource() {
  const source = await prescriptionSource()
  const groups = sourceDialogueGroups(source.commands, [
    { scene: 's053', first: 10466, last: 10627 },
  ])
  assert.equal(groups.length, 28)
  return { ...source, groups }
}

export async function inspectRecovery(path, engine, source, findings) {
  const ctx = await readSuzhouRecording(path, engine, source, findings, {
    fragment: '040',
    entry: 'baihe-recovery',
    traceConfig: 'scripts/e2e/baihe-recovery.config.mts',
    start: INGREDIENTS_END,
    end: recoveryEnd(engine),
    startEvent: 'six-spirit-pill-control',
    endEvent: 'han-family-trio-control',
    freshStep: RECOVERY_STEP,
    freshFacing: 'down',
    maps: { s049: 'map-046', s052: 'map-047', s053: 'map-049' },
    readStart: readRecoveryStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk,
  })
  const { r, story, fresh, recording, side, steps } = ctx
  if (r.predecessor?.rebuilt) {
    const prior = await inspectIngredients(
      r.predecessor.report,
      engine,
      await ingredientsSource(),
      findings,
    )
    assert.equal(prior.side.originals[0].sha256, r.predecessor.reportSha256)
  }
  if (engine === 'reforge') {
    verifyWorldCadence(story)
    if (fresh) verifyWorldCadence(fresh)
  }
  const state = recoveryState(ctx)
  const tracks = recording.events.filter(
    (e) => e.kind.startsWith('music-') || e.kind.startsWith('sfx-'),
  )
  const intro =
    engine === 'game'
      ? [
          ['music-start', 4],
          ['music-stop', 4],
        ]
      : []
  assert.deepEqual(
    tracks.map((e) => [e.kind, e.track, e.context]),
    [...intro, ['music-start', 12], ['music-stop', 12], ['music-start', 55]].map((p) => [
      ...p,
      'running',
    ]),
  )
  assert.equal(asset(ctx.rows[0].effects.music), 12)
  assert.equal(asset(ctx.rows.at(-1).effects.music), 55)
  const { shared, ...visual } = recoveryDraws(ctx, source)
  return {
    shared: { ...shared, state },
    side: { ...side, ...visual, state, steps: steps.steps, tracks, battle: { pages: [] } },
  }
}
export async function compareBaiheRecovery(game, reforge) {
  return compareSuzhouPair('040', game, reforge, await recoverySource(), inspectRecovery)
}
