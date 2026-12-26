import assert from 'node:assert/strict'
import { bossResult, verifyBossVictory } from './baihe-boss-compare.mjs'
import { passageSource } from './baihe-passage-compare.mjs'
import { inspectPool, poolSource } from './baihe-pool-compare.mjs'
import { POOL_END } from './baihe-pool-route.mjs'
import { kingPages } from './baihe-red-king-pages.mjs'
import {
  RED_KING_END,
  RED_KING_STEP,
  readRedKingStart,
  WAKE_RED_KING,
} from './baihe-red-king-route.mjs'
import { kingStage } from './baihe-red-king-stage.mjs'
import { checkKingState, KING_SCENES } from './baihe-red-king-state.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { presses } from './story-dialogue-paint.mjs'
import { witness } from './suzhou-cave-stage.mjs'
import { fieldBoundary, interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'
export const redKingSource = () =>
  passageSource(KING_SCENES, [{ scene: 's059', first: 12360, last: 12461 }])
export const readRedKingRecording = (path, engine, source, findings) =>
  readSuzhouRecording(path, engine, source, findings, {
    fragment: '051',
    entry: 'baihe-red-king',
    traceConfig: 'scripts/e2e/baihe-red-king.config.mts',
    start: POOL_END,
    end: RED_KING_END,
    startEvent: 'outside-red-king-control',
    endEvent: 'earth-orb-control',
    freshStep: RED_KING_STEP,
    freshFacing: 'right',
    maps: { s059: 'map-076' },
    readStart: readRedKingStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk: kingWalk,
  })
function kingWalk(r, story, fresh) {
  const k = verifySuzhouWalk(
    r,
    story,
    fresh,
    [WAKE_RED_KING],
    RED_KING_STEP,
    fieldBoundary(RED_KING_STEP, 'right'),
  )
  const game = r.engine === 'game',
    runs = interactiveRuns(story, game)
  if (game)
    assert.deepEqual(
      runs.map((c) => [c.scene, c.actor, c.ip]),
      [
        ['s059', 1048, 12356],
        ['s059', 1048, 12408],
      ],
    )
  else
    assert.deepEqual(
      runs.map(({ author: a }) => [a.scene, a.entity, a.channel, a.behavior]),
      [['s059', 'e1048', 'trigger', 'default']],
    )
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  const keys = [...k.delivered.keys()]
  const key = game ? 'Space' : 'Enter'
  const pages = (phase, count) =>
    Array(count).fill([phase, key, 'confirm the fully drawn story page'])
  assert.deepEqual(
    keys.map((q) => [q.phase, q.key, q.reason]),
    [
      ...pages('red-king-challenge', 6),
      ...Array(r.settlement.length).fill(['story-battle', key, 'confirm drawn boss settlement']),
      ...pages('earth-orb-history', 11),
      ...(game && fresh ? [['terminal-save', 'F5', 'save the untriggered temple state']] : []),
    ],
  )
  assert(r.markers.end.atMs > k.delivered.get(keys.at(game && fresh ? -2 : -1)).atMs)
  return { ...k, steps: k.walks.flat() }
}

function settlement(ctx) {
  const { r, rows } = ctx
  const keys = presses(r, ctx.steps.delivered, 'confirm drawn boss settlement')
  assert.equal(keys.length, r.settlement.length)
  let from = ctx.recording.events.find((e) => e.kind === 'victory-summary-drawn').atMs
  return keys.map((q, i) => {
    const read = r.settlement[i].atMs
    const frame = rows.findLast((f) => f.atMs <= read)
    assert(from <= read && read <= q.atMs && frame.effects.battle)
    assert(frame.atMs >= from, `no submitted settlement before confirmation ${i}`)
    from = q.atMs
    return { id: `settlement-${i}`, frame: frame.id }
  })
}
export function inspectRedKingEvidence(ctx, source) {
  const { r, story, fresh, rows, side } = ctx
  if (r.engine === 'reforge') {
    verifyWorldCadence(story)
    if (fresh) verifyWorldCadence(fresh)
  }
  const state = checkKingState(ctx, source)
  const battle = verifyBossVictory(ctx, 27, source)
  const { pages, notice, shake } = kingPages(ctx, source)
  const { music, formation, cast } = kingStage(ctx, source, notice)
  const points = settlement(ctx)
  const witnesses = [
    witness(rows[0], r.markers.start, 'outside-red-king-control'),
    { id: 'final-rise', frame: cast.rising.frames.at(-1).id },
    ...pages.map((p, i) => ({ id: `page-${i}`, frame: p.frame })),
    ...points,
    { id: 'orb', frame: notice.frame },
    { id: 'quake-end', frame: shake.last },
    witness(rows.at(-1), r.markers.end, 'earth-orb-control'),
  ].sort((a, b) => a.frame - b.frame)
  return {
    shared: {
      state,
      battle: bossResult(ctx, battle),
      formation,
      music,
      pages: pages.map((p) => [p.slot, p.ids]),
      settlements: r.settlement.map((q) => q.kind),
    },
    side: {
      ...side,
      pages,
      notice,
      cast: { ...cast, shake },
      music,
      state,
      witnesses,
      battle: { ...battle, pages: [], settlements: points },
    },
  }
}
export async function inspectRedKing(path, engine, source, findings) {
  const ctx = await readRedKingRecording(path, engine, source, findings)
  if (ctx.r.predecessor?.rebuilt) {
    const prior = await inspectPool(ctx.r.predecessor.report, engine, await poolSource(), findings)
    assert.equal(prior.side.originals[0].sha256, ctx.r.predecessor.reportSha256)
  }
  return inspectRedKingEvidence(ctx, source)
}
export async function compareRedKing(game, reforge) {
  return compareSuzhouPair('051', game, reforge, await redKingSource(), inspectRedKing)
}
