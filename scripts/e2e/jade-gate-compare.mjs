import assert from 'node:assert/strict'
import { inspectRecovery, recoverySource } from './baihe-recovery-compare.mjs'
import { recoveryEnd } from './baihe-recovery-route.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { gateParty } from './jade-gate-party.mjs'
import { JADE_END, JADE_STEP, ROAD, readGateStart, TEMPLE_PATH } from './jade-gate-route.mjs'
import { gateStage } from './jade-gate-stage.mjs'
import { gateWalk } from './jade-gate-walk.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { verifyCaveBattles } from './suzhou-cave-battle.mjs'
import { caveInputs, caveSource } from './suzhou-cave-compare.mjs'
import { caveGains } from './suzhou-cave-gains.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

export const gateSource = () =>
  caveSource(TEMPLE_PATH, [
    { scene: 's049', first: 10843, last: 10854, initialSlot: 'top' },
    { scene: 's056', first: 11781, last: 11801, initialSlot: 'top' },
    { scene: 's056', first: 11122, last: 11220 },
  ])

function stateAfter(ctx, source) {
  const { original, save, r, story, fresh } = ctx
  const { world, gs } = save,
    start = JSON.parse(original)
  const { notes, ...gains } = caveGains(start, ctx, source, ROAD)
  assert.deepEqual([gains.cash, gains.learned, notes], [4124, [], []])
  const ids = [927, 929]
  if (r.engine === 'game') {
    assert.deepEqual(
      [gs.wNumScene, gs.wNumMusic, gs.nightPalette, gs.partyMembers, gs.sceneLoading],
      [57, 10, false, [0, 1, 2], false],
    )
    assert.deepEqual(gs.party, { x: 1040, y: 1128, facing: 'up' })
    assert.deepEqual(gs.camera, { x: 880, y: 1016 })
    for (const events of [gs.npcs, gs.allEventObjects]) {
      const a = events.find((n) => n.id === 938)
      assert.deepEqual(
        [a.x, a.y, a.triggerMode, a.sState, a.autoCursor.ip],
        [1216, 1040, 0, 0, 11228],
      )
      assert.equal(events.find((n) => n.id === 939).triggerResume.ip, 11802)
    }
    const distant = gs.allEventObjects[928]
    assert.deepEqual(
      [
        distant.x,
        distant.y,
        distant.sState,
        distant.triggerMode,
        distant.autoCursor.ip,
        distant.scriptedFrame,
      ],
      [256, 1040, 2, 5, 41085, 1],
    )
    for (const i of ids) {
      const a = gs.allEventObjects[i]
      assert(a.sState === -2 && a.sVanishTime > 0 && a.sVanishTime < 800)
    }
    for (const i of [671, 687, 696, 757, 760, 790, 791, 792, 793, 794])
      assert.deepEqual(gs.allEventObjects[i], start.gs.allEventObjects[i], `other quest ${i}`)
  } else {
    assert.deepEqual(save.position, {
      sceneId: 's056',
      pos: { col: 103, row: 38, height: 0 },
      facing: 'up',
    })
    assert.deepEqual(
      [world.audio.currentMusic, world.ambience, world.party.map((x) => x.id)],
      ['music.pal.010', 'day', ROAD.roles],
    )
    const { entityPos, entityState, behaviors } = world.script
    const room = behaviors.entities.s056
    assert.deepEqual(
      [
        entityPos.s056.e938,
        entityState.s056.e938,
        room.e938.triggerActivation.kind,
        room.e938.auto.cursor.at.kind,
        room.e939.trigger.cursor.at.stage,
      ],
      [{ col: 103, row: 27, height: 0 }, 0, 'disabled', 'completed', 'legacy-002'],
    )
    const defeated = world.entityLifecycles.s054
    assert.deepEqual(
      Object.keys(defeated).sort(),
      ids.map((id) => `e${id}`),
    )
    for (const v of Object.values(defeated))
      assert(v.phase === 'despawned' && v.remainingTicks > 0 && v.remainingTicks < 800)
    for (const scene of ['s041', 's042', 's043', 's047']) {
      assert.deepEqual(behaviors.entities[scene], start.world.script.behaviors.entities[scene])
      assert.deepEqual(entityState[scene], start.world.script.entityState[scene])
    }
  }
  for (const t of fresh ? [story, fresh] : [story]) {
    const { control, scene, actors, routeReady, routeDialogue } = t.final
    assert.deepEqual(
      [control, scene, routeReady, routeDialogue, actors.e938.visible, actors.e938.state],
      [true, 's056', true, false, false, 0],
    )
    assert.deepEqual(
      continuousGrid(actors.party.position, r.engine),
      t === story ? JADE_END.position : JADE_STEP.completion.position,
    )
  }
  return gains
}

export async function inspectGate(path, engine, source, findings) {
  const ctx = await readSuzhouRecording(path, engine, source, findings, {
    fragment: '041',
    entry: 'jade-gate',
    traceConfig: 'scripts/e2e/jade-gate.config.mts',
    start: recoveryEnd(engine),
    end: JADE_END,
    startEvent: 'han-family-trio-control',
    endEvent: 'jade-gate-control',
    freshStep: JADE_STEP,
    freshFacing: 'up',
    maps: { s053: 'map-049', s052: 'map-047', s049: 'map-046', s054: 'map-059', s056: 'map-069' },
    readStart: readGateStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk: gateWalk,
  })
  const { r, story, fresh, side, steps } = ctx
  for (const name of Object.values(caveInputs))
    assert(r.dependencies.definition.declared.includes(name) && r.hashes[name], name)
  if (r.predecessor?.rebuilt) {
    const prior = await inspectRecovery(
      r.predecessor.report,
      engine,
      await recoverySource(),
      findings,
    )
    assert.equal(prior.side.originals[0].sha256, r.predecessor.reportSha256)
  }
  if (engine === 'reforge') {
    verifyWorldCadence(story)
    if (fresh) verifyWorldCadence(fresh)
  }
  const state = stateAfter(ctx, source)
  const stage = gateStage(ctx, source)
  const formation = gateParty(ctx, source, stage)
  const { pages, shared, music, cast } = stage
  const { encounters, receipts, witnesses } = verifyCaveBattles(ctx, source, {
    ...ROAD,
    music: 40,
    allies: [
      [0, 180, 180, 57, 66],
      [1, 234, 170, 56, 63],
      [6, 270, 146, 61, 61],
    ],
  })
  return {
    shared: { ...shared, formation, music, encounters, state, steps: steps.steps },
    side: {
      ...side,
      steps: steps.steps,
      cast,
      pages,
      music,
      state,
      battle: { pages: [], receipts },
      witnesses: [...stage.witnesses, ...witnesses].sort((a, b) => a.frame - b.frame),
    },
  }
}
export async function compareJadeGate(game, reforge) {
  return compareSuzhouPair('041', game, reforge, await gateSource(), inspectGate)
}
