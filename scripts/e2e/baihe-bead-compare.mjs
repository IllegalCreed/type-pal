import assert from 'node:assert/strict'
import { beadChase } from './baihe-bead-chase.mjs'
import { beadStage } from './baihe-bead-draws.mjs'
import { exchange, verifyBeadGear } from './baihe-bead-gear.mjs'
import { beadFormation } from './baihe-bead-party.mjs'
import {
  BEAD_BATTLES,
  BEAD_END,
  BEAD_SCENES,
  BEAD_STEP,
  CEMETERY_END,
  readBeadStart,
} from './baihe-bead-route.mjs'
import { beadWalk } from './baihe-bead-walk.mjs'
import { inspectPassage, passageSource, verifyAdmission } from './baihe-passage-compare.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { verifyCaveBattles } from './suzhou-cave-battle.mjs'
import { caveInputs } from './suzhou-cave-compare.mjs'
import { caveGains } from './suzhou-cave-gains.mjs'
import { witness } from './suzhou-cave-stage.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'
export const beadSource = () =>
  passageSource(BEAD_SCENES, [{ scene: 's064', first: 11995, last: 11998 }])

export async function readBeadRecording(path, engine, source, findings) {
  return readSuzhouRecording(path, engine, source, findings, {
    fragment: '045',
    entry: 'baihe-bead',
    traceConfig: 'scripts/e2e/baihe-bead.config.mts',
    start: CEMETERY_END,
    end: BEAD_END,
    startEvent: 'cemetery-entrance-control',
    endEvent: 'tomb-entrance-control',
    freshStep: BEAD_STEP,
    freshFacing: 'down',
    maps: { s064: 'map-054', s060: 'map-055' },
    readStart: readBeadStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk: (r, t, f) => beadWalk(r, t, f, source),
  })
}
function checkpoint(ctx, source) {
  const { save, original } = ctx
  const { notes, ...gains } = caveGains(JSON.parse(original), ctx, source, {
    ...BEAD_BATTLES,
    accessoryExchange: exchange,
  })
  assert.deepEqual(notes, [])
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
      ],
      [61, 78, 39, false, [0, 1, 2], false, 0],
    )
    assert.deepEqual(gs.party, { x: 1360, y: 1528, facing: 'down' })
    assert.deepEqual(gs.camera, { x: 1200, y: 1416 })
    assert.deepEqual(
      gs.trail,
      Array.from({ length: 5 }, (_, k) => ({ x: 1360 + 16 * k, y: 1528 - 8 * k, dir: 'down' })),
    )
    const actors = gs.allEventObjects
    assert.deepEqual(actors[1219].triggerResume, { ip: 11864 })
    assert.equal(actors[1220].sState, 0)
    assert(
      actors[1222].sState === -2 && actors[1222].sVanishTime > 0 && actors[1222].sVanishTime < 800,
    )
  } else {
    assert.deepEqual(save.position, {
      sceneId: 's060',
      pos: { col: 138, row: 53, height: 0 },
      facing: 'down',
    })
    assert.deepEqual(
      [world.audio.currentMusic, world.ambience, world.party.map((q) => q.id)],
      ['music.pal.078', 'day', BEAD_BATTLES.roles],
    )
    const gate = world.script.entityState.s064
    assert.deepEqual([gate.e1220, gate.e1219, gate['tomb-stairs']], [0, 0, 1])
    const actor = world.entityLifecycles.s064.e1222
    assert(actor.phase === 'despawned' && actor.remainingTicks > 0 && actor.remainingTicks < 800)
    assert.deepEqual(
      save.formation.trail.map((q) => [q.pos.col, q.pos.row, q.pos.height, q.dir]),
      Array.from({ length: 6 }, (_, k) => [138, 53 - k, 0, 'down']),
    )
  }
  return gains
}
function soundtrack(ctx, fights) {
  const { r, recording, rows } = ctx
  const events = recording.events.filter((q) => q.kind.startsWith('music-'))
  const profile = r.mode === 'continuous' ? [] : r.engine === 'game' ? [4, -4, 60] : [60]
  const sequence = [-60, 40, 3, 60, 78, 60, 78]
  assert.deepEqual(
    events.map((e) => [e.kind, e.track, e.context]),
    [...profile, ...sequence].map((n) => [
      n < 0 ? 'music-stop' : 'music-start',
      Math.abs(n),
      'running',
    ]),
  )
  const stop = events[profile.length],
    fight = fights[0]
  const before = rows.find((f) => f.id === fight.before - 1)
  const after = rows.find((f) => f.id === fight.firstLight)
  assert(stop.atMs >= before.atMs && events[profile.length + 1].atMs < r.encounters[0].menu)
  assert(
    events[profile.length + 2].atMs > r.encounters[0].menu &&
      events[profile.length + 3].atMs <= after.atMs,
  )
  return [60, 40, 3, 60, 78, 60, 78]
}
export function inspectBeadEvidence(ctx, source) {
  const { r, story, fresh, steps, rows, side } = ctx
  verifyAdmission(source, BEAD_BATTLES.encounters)
  for (const path of [
    ...Object.values(caveInputs),
    ...['enemy-objects', 'enemy-teams', 'enemies'].map((k) => `data/extracted/data/${k}.json`),
    'projects/pal/content/shared-scripts.json',
  ])
    assert(r.dependencies.definition.declared.includes(path) && r.hashes[path], path)
  if (r.engine === 'reforge') {
    verifyWorldCadence(story)
    if (fresh) verifyWorldCadence(fresh)
  }
  assert.deepEqual(r.battlePages, [])
  const state = checkpoint(ctx, source)
  const gear = verifyBeadGear(ctx, source)
  const stage = beadStage(ctx, source)
  const { pages, vanish, fades, ambient, heard, fights } = stage
  const { all: formation, timings, strides } = beadFormation(ctx, stage)
  const pursuit = beadChase(ctx, stage)
  const music = soundtrack(ctx, fights)
  const { encounters, receipts, witnesses } = verifyCaveBattles(ctx, source, {
    ...BEAD_BATTLES,
    music: 40,
    ambient,
    nextFieldSpeaker: 'e1219',
    allies: [
      [0, 180, 180, 57, 66],
      [1, 234, 170, 56, 63],
      [6, 270, 146, 61, 61],
    ],
  })
  const menu = ['grid', 'leader', 'focus', 'swapped'].map((k) => {
    const at = r.jadeBead[k].atMs
    const row = rows.find((q) => q.atMs >= at)
    assert(
      row.lit &&
        !row.fading &&
        !row.backdropBlack &&
        row.slots.length === 0 &&
        row.world.scene === 's064',
    )
    return { id: `bead-${k}`, frame: row.id }
  })
  const points = [
    witness(rows[0], r.markers.start, 'cemetery-entrance-control'),
    ...witnesses,
    ...menu,
    { id: 'mist-refusal', frame: pages[0].frame },
    { id: 'mist-cleared', frame: vanish.first },
    ...fades.map((f, i) => ({ id: `reveal-${i}`, frame: f.firstLight })),
    witness(rows.at(-1), r.markers.end, 'tomb-entrance-control'),
  ].sort((a, b) => a.frame - b.frame)
  return {
    shared: {
      state,
      gear,
      formation,
      encounters,
      music,
      steps: steps.steps,
      caption: pages[0].ids,
    },
    side: {
      ...side,
      steps: steps.steps,
      pages,
      cast: { timings, strides, vanish, fades, pursuit, heard },
      music,
      state,
      gear,
      battle: { pages: [], receipts },
      witnesses: points,
    },
  }
}
export async function inspectBead(path, engine, source, findings) {
  const ctx = await readBeadRecording(path, engine, source, findings)
  if (ctx.r.predecessor?.rebuilt) {
    const prior = await inspectPassage(
      ctx.r.predecessor.report,
      engine,
      await passageSource(),
      findings,
    )
    assert.equal(prior.side.originals[0].sha256, ctx.r.predecessor.reportSha256)
  }
  return inspectBeadEvidence(ctx, source)
}
export async function compareBead(game, reforge) {
  return compareSuzhouPair('045', game, reforge, await beadSource(), inspectBead)
}
