import assert from 'node:assert/strict'
import { POOL_SOURCES } from './baihe-bridges-route.mjs'
import { generalSource, inspectGeneral } from './baihe-general-compare.mjs'
import { passageSource, verifyAdmission } from './baihe-passage-compare.mjs'
import { savedBridges } from './baihe-pool-bridges.mjs'
import { bridges, marching, passage, skull } from './baihe-pool-march.mjs'
import { POOL_BATTLES } from './baihe-pool-route.mjs'
import { poolEntryFrames, poolStage } from './baihe-pool-stage.mjs'
import { tombFormation } from './baihe-tomb-party.mjs'
import { cameraAt, foot } from './story-world-frames.mjs'
import { bindBattleSounds, stock } from './suzhou-battle-contract.mjs'
import { verifyCaveBattles } from './suzhou-cave-battle.mjs'
import { caveInputs } from './suzhou-cave-compare.mjs'
import { caveGains, heroes } from './suzhou-cave-gains.mjs'
import { witness } from './suzhou-cave-stage.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'
export const poolSource = () => passageSource(['s059'])

function travel(ctx, source, spec) {
  const { save, original, story } = ctx
  const before = JSON.parse(original)
  const branch = spec === skull
  const { gs, world } = save
  const {
    position: [col, row],
    facing,
  } = spec.end
  const { roles, gameParty, encounters } = POOL_BATTLES
  savedBridges(source, before, spec !== bridges)
  savedBridges(source, save, true, branch)
  if (gs) {
    const [x, y] = foot([col, row])
    assert.deepEqual(
      [
        gs.wNumScene,
        gs.wNumMusic,
        gs.wNumBattleMusic,
        gs.wNumBattleField,
        gs.nightPalette,
        gs.partyMembers,
        gs.sceneLoading,
        gs.wLayer,
        gs.wScreenWave,
        gs.sWaveProgression,
      ],
      [60, 83, 45, 53, false, gameParty, false, 48, 2, 0],
    )
    assert.deepEqual(gs.party, { x, y, facing })
    assert.deepEqual(gs.camera, { x: cameraAt([x, y])[0], y: cameraAt([x, y])[1] })
  } else {
    assert.deepEqual(save.position, { sceneId: 's059', pos: { col, row, height: 0 }, facing })
    assert.deepEqual(
      [
        world.audio.currentMusic,
        world.ambience,
        world.party.map((a) => a.id),
        world.script.behaviors.scenes.s059.onEnter.cursor.at.kind,
      ],
      ['music.pal.083', 'day', roles, 'completed'],
    )
  }
  if (spec === passage) {
    for (const [, n] of encounters) {
      const actor = gs ? gs.allEventObjects[n] : world.entityLifecycles.s059[`e${n}`]
      assert.equal(gs ? actor.sState : actor.phase, gs ? -2 : 'despawned')
      const remaining = gs ? actor.sVanishTime : actor.remainingTicks
      assert(remaining > 0 && remaining < 800)
    }
    const { notes, ...gains } = caveGains(before, ctx, source, POOL_BATTLES)
    assert.deepEqual(notes, [])
    return gains
  }
  const inventory = stock(before)
  const team = heroes(before, roles, gameParty)
  assert.deepEqual(heroes(save, roles, gameParty), team)
  const cash = gs ? before.gs.dwCash : before.world.money
  assert.deepEqual([story.final.money, gs ? gs.dwCash : world.money], [cash, cash])
  if (branch) {
    const { commands } = source
    const steps = commands.slice(12349, 12356)
    assert.deepEqual(
      steps.map((c) => c.op),
      [
        'setDialogStyleNarration',
        'showDialog',
        'giveItem',
        'end',
        'setDialogStyleNarration',
        'showDialog',
        'end',
      ],
    )
    assert.deepEqual([steps[2].itemId, steps[2].count, steps[3].advance], [152, 2, true])
    const previous = inventory.find((item) => item.itemId === '152')
    if (previous) previous.count += 2
    else inventory.push({ itemId: '152', count: 2 })
    if (gs) assert.equal(gs.allEventObjects[1047].triggerResume.ip, 12353)
    else
      assert.equal(world.script.behaviors.entities.s059.e1047.trigger.cursor.at.stage, 'legacy-002')
  }
  assert.deepEqual(stock(save), stock({ world: { inventory } }))
  return {
    party: roles,
    cash,
    experience: team.map(({ id, level, exp }) => [id, level, exp]),
    received: branch ? [[152, 2]] : [],
  }
}

function track(ctx, fights, switches) {
  const { r, recording, story, rows } = ctx
  const events = recording.events.filter((e) => e.kind.startsWith('music-'))
  const intro = r.mode === 'continuous' ? [] : r.engine === 'game' ? [4, -4, 83] : [83]
  const seq = fights.flatMap(() => [-83, 45, 3, 83])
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
  const plates = switches.filter((s) => s.down >= 0)
  const { requests, sounds } = bindBattleSounds(recording.events)
  const triggers = requests.filter((e) => e.asset === 134)
  assert.equal(triggers.length, plates.length)
  const decisions = recording.events.filter(
    (e) => e.asset === 134 && ['sfx-start', 'sfx-duplicate'].includes(e.kind),
  )
  assert.deepEqual(
    decisions.map((e) => e.cue),
    triggers.map((e) => e.cue),
  )
  for (const [j, d] of decisions.entries()) {
    const request = triggers[j]
    assert(d.order > request.order && d.atMs >= request.atMs)
    const prior = sounds.findLast((e) => e.order < request.order)
    if (d.kind === 'sfx-duplicate') {
      assert(prior?.asset === 134 && prior.context === 'running' && prior.frames === 73066)
      assert(request.atMs - prior.atMs < prior.frames / 48, 'late sound suppression')
    } else {
      assert.deepEqual([d.frames, d.context], [73066, 'running'])
    }
  }
  if (!fights.length) assert.equal(requests.length, plates.length)
  const signals = story.causes.filter(
    (c) =>
      c.phase === 'command' &&
      (r.engine === 'game'
        ? c.command?.opcode === 71 && c.command.operands[0] === 134
        : c.occurrence?.command?.command?.asset === 'sound.pal.134'),
  )
  assert.equal(signals.length, plates.length)
  for (const [i, t] of triggers.entries()) {
    const { button, bridges: span } = plates[i]
    const cue = signals[i],
      first = story.causes.find((c) => c.order === span[0].orders[0])
    assert.equal(r.engine === 'game' ? `e${cue.actor}` : cue.occurrence.self.entity, `e${button}`)
    assert(t.atMs >= cue.atMs && t.atMs <= first.atMs, `bridge sound out of sequence ${button}`)
  }
  return {
    music: [83, ...seq],
    switchAudio: decisions.map((e) => [e.cue, e.kind, e.frames ?? null]),
  }
}

export function inspectPoolEvidence(ctx, source, spec) {
  const { r, rows, story, fresh, side, steps } = ctx
  if (spec === passage) {
    for (const path of [...Object.values(caveInputs), ...POOL_SOURCES])
      assert(r.dependencies.definition.declared.includes(path) && r.hashes[path], path)
    verifyAdmission(source, POOL_BATTLES.encounters, [1063, 1068])
  }
  if (r.engine === 'reforge') {
    verifyWorldCadence(story)
    if (fresh) verifyWorldCadence(fresh)
  }
  assert.deepEqual([r.pages, r.battlePages], [[], []])
  const state = travel(ctx, source, spec)
  const { fights, rooms, restored, proof } = poolStage(ctx, source, spec)
  const {
    all: formation,
    timings,
    strides,
  } = tombFormation(ctx, source, rooms, restored, [], fights)
  const { music, switchAudio } = track(ctx, fights, proof.play.switches)
  const { encounters, receipts, witnesses } =
    spec === passage
      ? verifyCaveBattles(ctx, source, {
          ...POOL_BATTLES,
          music: 45,
          allies: [
            [0, 180, 180, 57, 66],
            [1, 234, 170, 56, 63],
            [6, 270, 146, 61, 61],
          ],
        })
      : { encounters: [], receipts: [], witnesses: [] }
  const awards = encounters.map(({ position, leg, ...rest }) => rest)
  const points = [
    witness(rows[0], r.markers.start, spec.startEvent),
    ...proof.play.witnesses,
    ...witnesses,
    ...proof.notes.map((q) => ({ id: q.id, frame: q.frame })),
    witness(rows.at(-1), r.markers.end, spec.endEvent),
  ].sort((a, b) => a.frame - b.frame)
  const switches = proof.play.switches
    .filter((s) => s.down >= 0)
    .map((s) => [s.button, s.bridges.map((b) => b.id)])
  return {
    shared: {
      state,
      music,
      formation,
      steps: steps.steps,
      awards,
      switches,
      text: proof.notes.map((q) => q.text),
    },
    side: {
      ...side,
      steps: steps.steps,
      pages: [],
      cast: { timings, strides, fights, switchAudio, ...proof },
      music,
      state,
      battle: { pages: [], encounters, receipts },
      witnesses: points,
    },
  }
}
async function inspect(path, engine, source, findings, spec) {
  const options = marching(spec, source)
  if (spec === passage) options.projectEntryFrames = poolEntryFrames
  const ctx = await readSuzhouRecording(path, engine, source, findings, options)
  if (ctx.r.predecessor?.rebuilt) {
    const prior = ctx.r.predecessor.report
    const prev =
      spec === bridges
        ? await inspectGeneral(prior, engine, await generalSource(), findings)
        : await inspect(prior, engine, source, findings, spec === passage ? bridges : passage)
    assert.equal(prev.side.originals[0].sha256, ctx.r.predecessor.reportSha256)
  }
  return inspectPoolEvidence(ctx, source, spec)
}
export const inspectBridges = (path, engine, source, findings) =>
  inspect(path, engine, source, findings, bridges)
export const inspectPool = (path, engine, source, findings) =>
  inspect(path, engine, source, findings, passage)
export const inspectSkull = (path, engine, source, findings) =>
  inspect(path, engine, source, findings, skull)
export const compareBridges = async (game, reforge) =>
  compareSuzhouPair(bridges.fragment, game, reforge, await poolSource(), inspectBridges)
export const comparePool = async (game, reforge) =>
  compareSuzhouPair(passage.fragment, game, reforge, await poolSource(), inspectPool)
export const compareSkull = async (game, reforge) =>
  compareSuzhouPair(skull.fragment, game, reforge, await poolSource(), inspectSkull)
