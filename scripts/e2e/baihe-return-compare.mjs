import assert from 'node:assert/strict'
import { passageSource } from './baihe-passage-compare.mjs'
import { inspectRedKing, redKingSource } from './baihe-red-king-compare.mjs'
import { RED_KING_END } from './baihe-red-king-route.mjs'
import { orbMenu } from './baihe-return-menu.mjs'
import {
  ORB_USES,
  RETURN_END,
  RETURN_PATH,
  RETURN_SCENES,
  RETURN_STEP,
  readReturnStart,
} from './baihe-return-route.mjs'
import { villageStage } from './baihe-return-stage.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { fieldBoundary, interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

export const returnSource = () => passageSource(RETURN_SCENES)
export const readReturnRecording = (path, engine, source, findings) =>
  readSuzhouRecording(path, engine, source, findings, {
    fragment: '052',
    entry: 'baihe-return',
    traceConfig: 'scripts/e2e/baihe-return.config.mts',
    start: RED_KING_END,
    end: RETURN_END,
    startEvent: 'earth-orb-control',
    endEvent: 'back-in-baihe-control',
    freshStep: RETURN_STEP,
    freshFacing: 'right',
    maps: { s059: 'map-076', s064: 'map-054', s061: 'map-052', s054: 'map-059', s049: 'map-046' },
    readStart: readReturnStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk: returnWalk,
  })
export function returnWalk(r, story, fresh) {
  const game = r.engine === 'game'
  const k = verifySuzhouWalk(
    r,
    story,
    fresh,
    [RETURN_PATH],
    RETURN_STEP,
    fieldBoundary(RETURN_STEP, 'right'),
  )
  assert.deepEqual(
    k.walks.map((t) => t.length),
    [114, ...(fresh ? [1] : [])],
  )
  assert.deepEqual(continuousGrid(k.walks[0].at(-1).to, r.engine), [126, 46])
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  const runs = interactiveRuns(story, game)
  if (game)
    assert.deepEqual(
      runs.map((q) => [q.scene, q.actor, q.ip]),
      [
        ['s059', null, 39805],
        ['s064', null, 12512],
        ['s064', null, 39805],
        ['s061', null, 12506],
        ['s061', 1174, 11843],
        ['s054', null, 11107],
        ['s054', null, 39805],
        ['s049', null, 11110],
      ],
    )
  else
    assert.deepEqual(
      runs.map((q) => [q.scene, q.author.entity ?? q.author.slot]),
      [
        ['s059', 'onTeleport'],
        ['s064', 'onEnter'],
        ['s064', 'onTeleport'],
        ['s061', 'onEnter'],
        ['s061', 'e1174'],
        ['s054', 'onEnter'],
        ['s054', 'onTeleport'],
        ['s049', 'onEnter'],
      ],
    )
  assert.deepEqual(
    r.orbUses.map((q) => q.id),
    ORB_USES.map((q) => q.id),
  )
  const phases = ORB_USES.flatMap(({ id }, i) =>
    Array(r.orbUses[i].inputs.length + 1).fill(`use-orb-${id}`),
  )
  assert.deepEqual(
    [...k.delivered.keys()].map((q) => q.phase),
    [...phases, ...(game && fresh ? ['terminal-save'] : [])],
  )
  return { ...k, steps: 114 }
}
export function inspectReturnEvidence(ctx, source) {
  const { r, story, fresh, side } = ctx
  if (r.engine === 'reforge') {
    verifyWorldCadence(story)
    if (fresh) verifyWorldCadence(fresh)
  }
  assert.deepEqual([r.pages, r.battlePages], [[], []])
  const state = orbMenu(ctx, source)
  const { music, formation, cast, witnesses } = villageStage(ctx, source)
  return {
    shared: { steps: ctx.steps.steps, state, music, formation },
    side: {
      ...side,
      steps: ctx.steps.steps,
      pages: [],
      state,
      cast,
      music,
      witnesses,
      battle: { pages: [] },
    },
  }
}
export async function inspectReturn(path, engine, source, findings) {
  const ctx = await readReturnRecording(path, engine, source, findings)
  if (ctx.r.predecessor?.rebuilt) {
    const prior = await inspectRedKing(
      ctx.r.predecessor.report,
      engine,
      await redKingSource(),
      findings,
    )
    assert.equal(prior.side.originals[0].sha256, ctx.r.predecessor.reportSha256)
  }
  return inspectReturnEvidence(ctx, source)
}
export const compareReturn = async (game, reforge) =>
  compareSuzhouPair('052', game, reforge, await returnSource(), inspectReturn)
