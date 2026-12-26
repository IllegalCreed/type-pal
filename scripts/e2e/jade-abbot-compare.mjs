import assert from 'node:assert/strict'
import { verifyAbbotBattle } from './jade-abbot-battle.mjs'
import { abbotCast, verifyAbbotState } from './jade-abbot-cast.mjs'
import { verifyAbbotPages } from './jade-abbot-pages.mjs'
import { ABBOT_END, ABBOT_SCENES, ABBOT_STEP, readAbbotStart } from './jade-abbot-route.mjs'
import { abbotWalk } from './jade-abbot-walk.mjs'
import { courtyardSource, inspectCourtyard } from './jade-courtyard-compare.mjs'
import { HALL_END } from './jade-courtyard-route.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { caveSource } from './suzhou-cave-compare.mjs'
import { witness } from './suzhou-cave-stage.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

export const abbotSource = () =>
  caveSource(ABBOT_SCENES, [
    { scene: 's058', first: 11399, last: 11755, initialSlot: 'top' },
    { scene: 's057', first: 11811, last: 11818, initialSlot: 'top' },
  ])
export async function readAbbotRecording(path, engine, source, findings) {
  return readSuzhouRecording(path, engine, source, findings, {
    fragment: '043',
    entry: 'jade-abbot',
    traceConfig: 'scripts/e2e/jade-abbot.config.mts',
    start: HALL_END,
    end: ABBOT_END,
    startEvent: 'outside-abbot-control',
    endEvent: 'vanished-temple-control',
    freshStep: ABBOT_STEP,
    freshFacing: 'right',
    maps: { s058: 'map-071', s057: 'map-125' },
    readStart: readAbbotStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk: abbotWalk,
  })
}
export async function inspectAbbot(path, engine, source, findings) {
  const ctx = await readAbbotRecording(path, engine, source, findings)
  const { r } = ctx
  if (r.predecessor?.rebuilt) {
    const prior = await inspectCourtyard(
      r.predecessor.report,
      engine,
      await courtyardSource(),
      findings,
    )
    assert.equal(prior.side.originals[0].sha256, r.predecessor.reportSha256)
  }
  return inspectAbbotEvidence(ctx, source)
}
export function inspectAbbotEvidence(ctx, source) {
  const { r, story, fresh, rows, side } = ctx
  if (r.engine === 'reforge') {
    verifyWorldCadence(story)
    if (fresh) verifyWorldCadence(fresh)
  }
  const { pages, notice, robe } = verifyAbbotPages(ctx, source)
  const { raw, ...robeWindow } = robe
  const { shared, cast } = abbotCast(ctx, source)
  const battle = verifyAbbotBattle(ctx)
  assert.deepEqual(r.battlePages, [])
  verifyAbbotState(ctx)
  const witnesses = [
    witness(rows[0], r.markers.start, 'outside-abbot-control'),
    ...pages.map((p, i) => ({ id: `page-${i}`, frame: p.frame })),
    { id: 'robe', frame: robe.frame },
    { id: 'bead', frame: notice.frame },
    { id: 'temple-vanished', frame: cast.fades.at(-1).first },
    witness(rows.at(-1), r.markers.end, 'vanished-temple-control'),
  ].sort((a, b) => a.frame - b.frame)
  return {
    shared: { ...shared, ...battle, robePixels: raw, pages: pages.map((p) => [p.slot, p.ids]) },
    side: {
      ...side,
      pages,
      cast,
      notice,
      robe: robeWindow,
      witnesses,
      battle: { pages: r.battlePages },
      battles: battle.stages.map((t) => ({
        team: t.team,
        exp: t.exp,
        cash: t.cash,
        actions: t.moves?.length ?? 0,
        rolls: t.rng.length,
      })),
    },
  }
}
export async function compareAbbot(game, reforge) {
  return compareSuzhouPair('043', game, reforge, await abbotSource(), inspectAbbot)
}
