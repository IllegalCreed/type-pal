import assert from 'node:assert/strict'
import { beadSource, inspectBead } from './baihe-bead-compare.mjs'
import { passageSource, verifyAdmission } from './baihe-passage-compare.mjs'
import { tombChase } from './baihe-tomb-chase.mjs'
import { tombDoors } from './baihe-tomb-doors.mjs'
import { pairedDoorFormation } from './baihe-tomb-occupancy.mjs'
import { tombFormation } from './baihe-tomb-party.mjs'
import { tombStage } from './baihe-tomb-stage.mjs'
import { crypt, tomb, tombWalk } from './baihe-tomb-walk.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { foot, sprite } from './story-world-frames.mjs'
import { verifyCaveBattles } from './suzhou-cave-battle.mjs'
import { caveInputs } from './suzhou-cave-compare.mjs'
import { caveGains } from './suzhou-cave-gains.mjs'
import { witness } from './suzhou-cave-stage.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'
export const tombSource = () => passageSource(['s060', 's065'])
export const cryptSource = tombSource

function verifyFreshDialogue(rows, fresh, marker) {
  const q = rows.find((v) => v.id === marker.frameId)
  assert(q?.lit && q.slots.length === 1 && fresh.final.routeDialogue)
  assert.deepEqual(
    [q.atMs, marker.position, marker.facing, q.world.scene, sprite(q).position, sprite(q).facing],
    [marker.atMs, [496, 296], 'up', 's065', [496, 296], 'up'],
  )
}
export function readTombRecording(path, engine, source, findings, spec) {
  return readSuzhouRecording(path, engine, source, findings, {
    ...spec,
    end: spec.terminal,
    traceConfig: 'scripts/e2e/baihe-tomb.config.mts',
    maps: { s060: 'map-055', s065: 'map-057' },
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk: (r, t, f) => tombWalk(r, t, f, source, spec),
    verifyFreshDialogue,
  })
}
function checkpoint(ctx, source, spec) {
  const { save, original } = ctx
  const { notes, ...gains } = caveGains(JSON.parse(original), ctx, source, spec.battle)
  assert.deepEqual(notes, [])
  const { gs, world } = save
  const {
    position: [col, row],
    facing,
  } = spec.terminal
  if (gs) {
    const [x, y] = foot([col, row])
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
      [66, 78, 39, false, [0, 1, 2], false, 0],
    )
    assert.deepEqual(gs.party, { x, y, facing })
    assert.deepEqual(gs.camera, { x: x - 160, y: y - 112 })
    assert.deepEqual(
      gs.trail,
      Array.from({ length: 5 }, (_, n) => {
        const shift = facing === 'down' ? n : -n - 1
        return { x: x + 16 * shift, y: y - 8 * shift, dir: facing }
      }),
    )
  } else {
    assert.deepEqual(save.position, { sceneId: 's065', pos: { col, row, height: 0 }, facing })
    assert.deepEqual(
      [world.audio.currentMusic, world.ambience, world.party.map((q) => q.id)],
      ['music.pal.078', 'day', spec.battle.roles],
    )
  }
  for (const [scene, id] of spec.battle.encounters) {
    const a = gs ? gs.allEventObjects[id] : world.entityLifecycles[`s0${scene}`][`e${id}`]
    assert.equal(gs ? a.sState : a.phase, gs ? -2 : 'despawned')
    const time = gs ? a.sVanishTime : a.remainingTicks
    assert(time > 0 && time < 800)
  }
  return gains
}
function soundtrack(ctx, fights) {
  const { r, recording, rows } = ctx
  const events = recording.events.filter((e) => e.kind.startsWith('music-'))
  const intro = r.mode === 'continuous' ? [] : r.engine === 'game' ? [4, -4, 78] : [78]
  const seq = fights.flatMap(() => [-78, 40, 3, 78])
  assert.deepEqual(
    events.map((e) => [e.kind, e.track, e.context]),
    [...intro, ...seq].map((n) => [n < 0 ? 'music-stop' : 'music-start', Math.abs(n), 'running']),
  )
  for (const [i, f] of fights.entries()) {
    const [end, start, won, resume] = events.slice(intro.length + 4 * i)
    const menu = r.encounters[i].menu
    assert(end.atMs >= rows.find((q) => q.id === f.before - 1).atMs && start.atMs < menu)
    assert(won.atMs > menu && resume.atMs <= rows.find((q) => q.id === f.firstLight).atMs)
  }
  return [78, ...seq]
}

// 伏地罗汉's first-of-kind hook has a single opening sound. Any
// additional turn action would invalidate first-menu victory.
function openingSound(source, events) {
  const commands = Array.from({ length: 4 }, (_, k) => source.commands[42836 + k])
  assert.deepEqual(commands, [
    { op: 'raw', opcode: 145, operands: [0, 0, 0], label: 'L_42836' },
    { op: 'raw', opcode: 71, operands: [245, 0, 0] },
    { op: 'end', advance: true },
    { op: 'end', label: 'L_42839' },
  ])
  const foe = source.enemies.find((e) => e.id === 'enemy-436')
  assert.deepEqual(foe.ai.hooks, {
    turnStart: {
      initial: 'initial',
      states: {
        initial: {
          body: [],
          next: {
            kind: 'branch',
            cond: { kind: 'firstOfKind' },
            then: { kind: 'continue', state: 'state-L_42837' },
            else: { kind: 'stay' },
          },
        },
        'state-L_42837': {
          body: [{ kind: 'playSound', asset: 'sound.pal.245' }],
          next: { kind: 'advance', state: 'state-L_42839' },
        },
        'state-L_42839': { body: [], next: { kind: 'stay' } },
      },
    },
  })
  const sound = events.filter((e) => e.kind.startsWith('sfx-') && e.asset === 245)
  const [request, start] = sound
  assert.deepEqual(
    sound.map((e) => e.kind),
    ['sfx-request', 'sfx-start'],
  )
  assert.deepEqual([start.cue, start.context, start.frames], [request.cue, 'running', 79484])

  const end = events.find((e) => e.kind === 'cave-victory-applied' && e.id === 'e1308')
  const menu = events.findLast((e) => e.kind === 'cave-command-menu' && e.order < end.order)
  const entry = events.findLast((e) => e.kind === 'entry-complete' && e.order < menu.order)
  assert(entry.order < request.order && request.order < menu.order && start.order < end.order)
  return request.cue
}
export function inspectTombEvidence(ctx, source, spec) {
  const { r, story, fresh, steps, rows, side } = ctx
  verifyAdmission(source, spec.battle.encounters)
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
  assert.deepEqual([r.pages, r.battlePages], [[], []])
  const state = checkpoint(ctx, source, spec)
  const stage = tombStage(ctx, source, spec)
  const { fights, stairs, fades, rooms, restored } = stage
  const { ambient, proof, waking } = tombDoors(ctx, stage, spec)
  if (spec === tomb) ambient.add(openingSound(source, ctx.recording.events))
  const {
    all: formation,
    doorSamples,
    timings,
    strides,
  } = tombFormation(ctx, source, rooms, restored, stairs, fights)
  const pursuit = tombChase(ctx, stage)
  const music = soundtrack(ctx, fights)
  const { encounters, receipts, witnesses } = verifyCaveBattles(ctx, source, {
    ...spec.battle,
    music: 40,
    ambient,
    allies: [
      [0, 180, 180, 57, 66],
      [1, 234, 170, 56, 63],
      [6, 270, 146, 61, 61],
    ],
  })
  // A pursuer may reach the outgoing or returning branch. The native
  // pursuit clock, range, owner and step are bound before pairing rewards.
  const awards = spec.battle.encounters.map(([, id]) => {
    const { position, leg, ...reward } = encounters.find((e) => e.id === `e${id}`)
    return reward
  })
  const points = [
    witness(rows[0], r.markers.start, spec.startEvent),
    ...witnesses,
    ...fades.map((f, i) => ({ id: `reveal-${i}`, frame: f.firstLight })),
    witness(rows.at(-1), r.markers.end, spec.endEvent),
  ].sort((a, b) => a.frame - b.frame)
  return {
    doorSamples,
    shared: {
      state,
      formation,
      awards,
      music,
      steps: steps.steps,
      doors: proof.map((q) => [q.plate, q.id]),
    },
    side: {
      ...side,
      steps: steps.steps,
      pages: [],
      cast: { timings, strides, fades, pursuit, proof, waking },
      music,
      state,
      battle: { pages: [], receipts, encounters },
      witnesses: points,
    },
  }
}
async function inspect(path, engine, source, findings, spec) {
  const ctx = await readTombRecording(path, engine, source, findings, spec)
  if (ctx.r.predecessor?.rebuilt) {
    const previous =
      spec === tomb
        ? await inspectBead(ctx.r.predecessor.report, engine, await beadSource(), findings)
        : await inspectTomb(ctx.r.predecessor.report, engine, source, findings)
    assert.equal(previous.side.originals[0].sha256, ctx.r.predecessor.reportSha256)
  }
  return inspectTombEvidence(ctx, source, spec)
}
export const inspectTomb = (path, engine, source, findings) =>
  inspect(path, engine, source, findings, tomb)
export const inspectCrypt = (path, engine, source, findings) =>
  inspect(path, engine, source, findings, crypt)
export async function compareTomb(game, reforge) {
  return compareSuzhouPair(
    '046',
    game,
    reforge,
    await tombSource(),
    inspectTomb,
    pairedDoorFormation,
  )
}
export async function compareCrypt(game, reforge) {
  return compareSuzhouPair('047', game, reforge, await cryptSource(), inspectCrypt)
}
