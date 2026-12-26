import assert from 'node:assert/strict'
import { bossResult, verifyBossVictory } from './baihe-boss-compare.mjs'
import { CRYPT_END } from './baihe-crypt-route.mjs'
import { checkGeneralFilm } from './baihe-general-film.mjs'
import { generalPages, generalWalk } from './baihe-general-pages.mjs'
import {
  GENERAL_END,
  GENERAL_SCENES,
  GENERAL_STEP,
  readGeneralStart,
} from './baihe-general-route.mjs'
import { generalStage, tombEntryFrames } from './baihe-general-stage.mjs'
import { passageSource } from './baihe-passage-compare.mjs'
import { cryptSource, inspectCrypt } from './baihe-tomb-compare.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { presses } from './story-dialogue-paint.mjs'
import { hasInk } from './story-world-frames.mjs'
import { witness } from './suzhou-cave-stage.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

export const generalSource = () =>
  passageSource(GENERAL_SCENES, [
    { scene: 's065', first: 12157, last: 12158, initialSlot: 'top' },
    { scene: 's059', first: 12199, last: 12237, initialSlot: 'top' },
  ])
export function readGeneralRecording(path, engine, source, findings) {
  return readSuzhouRecording(path, engine, source, findings, {
    fragment: '048',
    entry: 'baihe-general',
    traceConfig: 'scripts/e2e/baihe-general.config.mts',
    start: CRYPT_END,
    end: GENERAL_END,
    startEvent: 'general-approach-control',
    endEvent: 'pool-arrival-control',
    freshStep: GENERAL_STEP,
    freshFacing: 'down',
    maps: { s065: 'map-057', s066: 'map-057', s059: 'map-076' },
    readStart: readGeneralStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk: generalWalk,
    projectEntryFrames: tombEntryFrames,
    verifyFilm: checkGeneralFilm,
  })
}
function checkpoint(save) {
  if (!save) return
  const { gs, world } = save
  if (gs) {
    assert.deepEqual(
      [
        gs.wNumScene,
        gs.wNumMusic,
        gs.wNumBattleField,
        gs.nightPalette,
        gs.partyMembers,
        gs.sceneLoading,
        gs.wLayer,
        gs.wScreenWave,
      ],
      [60, 83, 53, false, [0, 1, 2], false, 48, 2],
    )
    assert.deepEqual(gs.party, { x: 1760, y: 1792, facing: 'down' })
    assert.deepEqual(gs.camera, { x: 1600, y: 1680 })
    assert.deepEqual(
      gs.trail,
      Array.from({ length: 5 }, (_, i) => ({ x: 1760 + i * 16, y: 1792 - i * 8, dir: 'down' })),
    )
  } else {
    assert.deepEqual(save.position, {
      sceneId: 's059',
      pos: { col: 167, height: 0, row: 57 },
      facing: 'down',
    })
    const vars = world.script.vars
    assert.deepEqual(
      [
        world.audio.currentMusic,
        world.ambience,
        vars['sys:partyLayer'],
        vars['sys:screenWave'],
        vars['sys:waveProgression'],
        world.script.behaviors.scenes.s059.onEnter.cursor.at.kind,
      ],
      ['music.pal.083', 'day', 6, 2, 0, 'completed'],
    )
    assert.deepEqual(
      save.formation.trail,
      Array.from({ length: 6 }, (_, i) => ({
        pos: { col: 167, height: 0, row: 57 - i },
        dir: 'down',
        ...(i ? {} : { formationSeed: true }),
      })),
    )
  }
  for (const [scene, ids] of [
    ['s059', [983, 984]],
    ['s065', [1302]],
    ['s066', [1336, 1337, 1338]],
  ])
    for (const id of ids)
      assert.equal(
        gs ? gs.allEventObjects[id].sState : world.script.entityState[scene][`e${id}`],
        0,
        `late stand-in ${id}`,
      )
}

function score(ctx) {
  const {
    recording: { events },
    r,
    film,
  } = ctx
  const music = events
    .filter((e) => e.kind === 'music-start' || e.kind === 'music-stop')
    .map((e) => (e.kind === 'music-start' ? e.track : -e.track))
  const prelude = r.mode === 'continuous' ? [] : r.engine === 'game' ? [4, -4, 78] : [78]
  const play = [-78, 45, 2, -2, 26, 83]
  assert.deepEqual(music, [...prelude, ...play])
  const starts = events.filter((e) => e.kind === 'sfx-start'),
    cues = events.filter((e) => e.kind === 'sfx-request')
  assert.deepEqual(
    cues.map((e) => e.asset),
    [183, 117],
  )
  assert.deepEqual(
    starts.map((e) => [e.cue, e.asset, e.context, e.frames]),
    cues.map((e, i) => [e.cue, e.asset, 'running', i ? 76386 : 102386]),
  )
  assert(Math.abs(cues[1].atMs - film.startAtMs) < 10)
  return play
}
export function rewardPaints(ctx) {
  const { r, steps, rows } = ctx
  const downs = presses(r, steps.delivered, 'confirm drawn boss settlement')
  assert.equal(downs.length, 7)
  const start = rows.findIndex((q) => q.effects.battle),
    end = rows.findLastIndex((q) => q.effects.battle)
  assert(start > 0 && end > start)
  for (const q of rows.slice(start, end + 1))
    assert(q.effects.battle && !hasInk(q), 'stale dialogue during battle')
  const first = rows.findIndex((q) => q.world?.scene === 's066')
  assert(first > end)
  for (const q of rows.slice(end + 1, first))
    assert(
      q.effects.held &&
        !q.black &&
        !q.world &&
        !q.painted &&
        !hasInk(q) &&
        q.image.luma.equals(rows[end].image.luma),
      'exposed pre-collapse stage',
    )
  return downs.map((d, i) => {
    const q = rows.findLast((v) => v.atMs <= d.atMs)
    assert(
      q?.effects.battle &&
        !q.black &&
        q.atMs > (downs[i - 1]?.atMs ?? 0) &&
        r.settlement[i].atMs <= d.atMs,
    )
    return { id: `general-reward-${i}`, frame: q.id }
  })
}

export function inspectGeneralEvidence(ctx, source) {
  const { story, fresh, save, r, rows, side } = ctx
  if (r.engine === 'reforge')
    for (const trace of [story, fresh].filter(Boolean)) verifyWorldCadence(trace)
  const { pages } = generalPages(ctx, source)
  const cast = generalStage(ctx, source)
  const battle = verifyBossVictory(ctx, 26, source)
  checkpoint(save)
  const music = score(ctx)
  const { frameHashes, anchors, first, last, dark } = ctx.film
  const witnesses = [
    witness(rows[0], r.markers.start, 'general-approach-control'),
    ...pages.map((p, i) => ({ id: `page-${i}`, frame: p.frame })),
    ...rewardPaints(ctx),
    ...anchors.map((frame, i) => ({ id: `rng-${i}`, frame })),
    witness(rows.at(-1), r.markers.end, 'pool-arrival-control'),
  ].sort((a, b) => a.frame - b.frame)
  return {
    shared: {
      ...bossResult(ctx, battle),
      pages: pages.map((p) => [p.slot, p.ids]),
      frameHashes,
      formation: cast.formation.all,
      quake: cast.quake,
      flow: cast.landing.flow,
      music,
    },
    side: {
      ...side,
      steps: 1,
      pages,
      cast,
      music,
      film: { first, last, dark, frames: anchors.length },
      battle: { ...battle, pages: [] },
      witnesses,
    },
  }
}
export async function inspectGeneral(path, engine, source, findings) {
  const ctx = await readGeneralRecording(path, engine, source, findings)
  if (ctx.r.predecessor?.rebuilt) {
    const prior = await inspectCrypt(
      ctx.r.predecessor.report,
      engine,
      await cryptSource(),
      findings,
    )
    assert.equal(prior.side.originals[0].sha256, ctx.r.predecessor.reportSha256)
  }
  return inspectGeneralEvidence(ctx, source)
}
export async function compareGeneral(game, reforge) {
  return compareSuzhouPair('048', game, reforge, await generalSource(), inspectGeneral)
}
