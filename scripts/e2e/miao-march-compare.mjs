import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { compareSide, sideSource } from './baihe-side-evidence.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { forestAudio } from './miao-audio.mjs'
import { upperPursuit } from './miao-branch-chase.mjs'
import { checkLavaPatrols } from './miao-dali-patrol.mjs'
import { hiddenPatrols } from './miao-dali-revive.mjs'
import { checkLavaWaves } from './miao-dali-wave.mjs'
import { fieldGestures } from './miao-field-gestures.mjs'
import { fieldPatrol } from './miao-field-patrol.mjs'
import { travelKit } from './miao-home-compare.mjs'
import { gatePatrol, treeDemon } from './miao-idle-strip.mjs'
import { panCamera, panSamples, partyOrigins, treeRoute, verifyPan } from './miao-pans.mjs'
import { wildlife } from './miao-wildlife.mjs'
import { objectState, result, runOrder } from './mountain-dialogue.mjs'
import { checkProgram } from './shushan-pillar-script.mjs'
import { verifyStoryPartyMotion } from './story-motion-contract.mjs'
import { asset, hasInk } from './story-world-frames.mjs'
import { caveBattles } from './suzhou-cave-returns.mjs'
import { caveStage } from './suzhou-cave-stage.mjs'
import { restoreMusicEvents } from './suzhou-recording.mjs'
import { compact, sceneActors, windows } from './suzhou-world-draws.mjs'
import { inspectTowerBattles } from './tower-battle.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'
import { partyAt } from './yangzhou-field-cast.mjs'

function reviewedProgram(ctx, src, contacts) {
  const { spec, commands } = src
  const { story, steps, r, recording } = ctx
  const game = r.engine === 'game'
  const { scene } = spec.start
  const plan = [],
    touches = [],
    pans = []
  let count = 0
  const render = (n, ip, at) => touches.push([scene, `e${n}`, [...at, 0], ...(game ? [ip] : [])])
  for (const [index, [n, , foot, release]] of spec.segments.entries()) {
    const walk = steps.walks[index]
    assert.deepEqual(continuousGrid(walk.at(-1).to, r.engine), foot)
    const landing = spec.walks[index].landingContact
    const cross = () => {
      const original = src.scenes[scene].eventObjects.find((e) => e.id === n)
      const ip = Number(original.triggerLabel.slice(2))
      render(n, ip, foot)
      plan.push([scene, n, ip])
      const beats = []
      pans.push({ ip, n, route: treeRoute(commands, ip, foot, release, beats), beats })
    }
    if (landing && n) cross()
    for (const [owner, step] of contacts) {
      if (step <= count || step > count + walk.length) continue
      const [, , ip] = spec.fights.encounters.find(([, id]) => id === owner)
      const at = landing
        ? steps.stride.landings.get(landing).state.position
        : walk[step - count - 1].to
      render(owner, ip, continuousGrid(at, r.engine))
      if (game) plan.push([scene, owner, ip], [scene, owner, ip + 1])
      else if (!src.definitions[scene].entities.find((e) => e.id === `e${owner}`).hostile)
        plan.push([scene, owner, ip])
    }
    count += walk.length
    if (!landing && n) cross()
  }
  assert.deepEqual(
    recording.events
      .filter((e) => e.kind === 'scene-route-trigger')
      .map((e) => [e.scene, e.owner, e.position, ...(game ? [e.ip] : [])]),
    touches,
  )
  const calls = runOrder(ctx, plan)
  for (const [i, entry] of plan.entries()) {
    const [, n, ip] = entry
    if (!spec.fights.encounters.some(([, e]) => n === e))
      checkProgram(ctx, src, [calls[i]], [entry])
    else if (game) {
      const cmds = story.causes.filter((q) => q.runId === calls[i].runId && q.phase === 'command')
      assert.deepEqual(
        cmds.map((c) => c.ip),
        commands[ip].opcode === 7 ? [ip] : [ip, 41127, 41128, 41129],
      )
      for (const c of cmds) assert.deepEqual([c.actor, c.command], [n, commands[c.ip]])
    }
  }
  return pans
}
export function marchMusic(ctx, src, battle) {
  const { r, story, fresh, recording } = ctx
  const { track } = src.spec
  const expected = battle.fights.flatMap((q) => [-track, q.track, 3, track])
  assert.deepEqual(
    recording.events
      .filter((e) => e.kind.startsWith('music-'))
      .map((q) => [q.kind, q.track, q.context]),
    [
      ...restoreMusicEvents(r, track),
      ...expected.map((x) => [x < 0 ? 'music-stop' : 'music-start', Math.abs(x)]),
    ].map((e) => [...e, 'running']),
  )
  const game = r.engine === 'game'
  assert.deepEqual(
    recording.events.filter((e) => e.kind === 'cave-audio-gesture').map((e) => e.trusted),
    !game && fresh ? [true] : [],
  )
  assert.equal((game ? story.gameRestores : story.restoreCommits).length, fresh ? 1 : 0)
  return [track, ...expected]
}
export function marchField(ctx, src, battle, pans, receipts = []) {
  const { story, r, fresh, rows, reloaded } = ctx
  const game = r.engine === 'game'
  const actors = sceneActors(src.scenes)
  const lighting = new Map([[src.spec.start.scene, 'day']])
  const config = { report: r, game, story, lighting }
  const { hidden, fights } = caveBattles(config, rows, ctx.recording.events, actors)
  assert.deepEqual(
    fights.map((q) => q.id),
    battle.contacts.map(([n]) => `e${n}`),
  )
  const { scene } = src.spec.start
  const offsets = new Set(pans.flatMap((p) => p.route.map((t) => t.join())))
  const paths = [],
    timers = []
  let motions
  const views = [story, ...(fresh ? [fresh] : [])].map((trace, i) => {
    if (!game) {
      verifyWorldCadence(trace)
      verifyStoryPartyMotion(partyOrigins(trace))
    }
    const prior = i ? ctx.save : JSON.parse(ctx.original)
    const frames = i ? reloaded : rows.filter((q) => !hidden.has(q))
    for (const q of frames) {
      assert(
        q.lit &&
          !q.black &&
          !q.backdropBlack &&
          !q.fading &&
          !q.effects.shake &&
          !q.cinematic &&
          !q.effects.battle &&
          !q.effects.dither &&
          (q.effects.wave ?? 0) === (scene === 's201' || scene === 's212' ? 2 : 0) &&
          (!hasInk(q) || (!i && receipts.some((p) => p.start <= q.atMs && q.atMs <= p.stop))),
        `unexpected field effect ${q.id}`,
      )
      assert.equal(asset(q.effects.music), src.spec.track)
      if (game) assert.deepEqual([q.effects.paletteNumber, q.effects.nightPalette], [0, false])
      else assert.deepEqual(q.effects.tint, [255, 255, 255])
    }
    // Scripted tree pans are solo. In the vault the leader changes and
    // both party slots stay on screen throughout every field movement.
    const assets = src.spec.fights.gameParty.map((role) => (role === 4 ? 5 : 2))
    if (assets.length > 1) assert.equal(pans.length, 0)
    const pose =
      assets.length === 1
        ? panSamples(trace, frames, game)
        : (row) => [...row.world.camera, ...partyAt(row, assets).flat()]
    const cameraOk = (q) => {
      const p = pose(q)
      const [, , x, y] = p
      return same(q.world.camera, [x - 160, y - 112]) || offsets.has(p.join())
    }
    if (!i)
      motions = pans.map(({ route, ip, beats }) => {
        const { watch, records } = fieldGestures(src, game, ip)
        const path = verifyPan(frames, route, ip, pose, (row, index) => {
          watch(row, beats[index], route[index].slice(2, 4))
        })
        return { ...path, gestures: records }
      })
    const changed = new Map()
    for (const [n] of battle.contacts) {
      const id = `e${n}`
      const seq = trace.events.filter(
        (q) =>
          q.kind === 'actor' && q.id === id && q.before && q.before.visible !== q.state.visible,
      )
      assert.deepEqual(
        seq.map((q) => q.state.visible),
        i && game ? [] : [false],
      )
      if (i && !game) {
        assert(seq[0].order < trace.restoreCommits[0].order)
        assert.equal(prior.world.entityLifecycles[scene][id].phase, 'despawned')
      }
      changed.set(id, seq)
    }
    timers.push(hiddenPatrols(ctx, src, trace, prior, changed))
    const active = (id, _q, pass) => {
      const last = changed.get(id)?.findLast((q) => q.order < pass.order)
      if (last) return last.state.visible
      const phase = prior.world?.entityLifecycles?.[scene]?.[id]?.phase
      if (phase === 'despawned' || (phase === 'awaitingExit' && changed.has(id))) return false
      return objectState(prior, scene, Number(id.slice(1)), actors.get(scene).get(id).sState) > 0
    }
    const view = caveStage(
      { ...src, ...config, story: trace, cameraOk },
      trace,
      windows(frames, [...lighting]),
      actors,
      active,
    )
    if (scene === 's201' || scene === 's212')
      view.patrols = checkLavaPatrols(
        src,
        trace,
        game,
        i ? [] : fights,
        view.rooms,
        actors,
        active,
        changed,
      )
    paths.push(compact(frames, pose))
    return view
  })
  return { views, paths, motions, timers, hidden, fights }
}
export function inspectMarch(ctx, source) {
  if (source.spec.start.scene === 's201' || source.spec.start.scene === 's212')
    checkLavaWaves(ctx, source.spec)
  const { spec } = source
  const { ambient, emitted } = forestAudio(ctx, source, true)
  const src = { ...source, ambient, fieldSounds: [] }
  const { r } = ctx
  assert.deepEqual(
    [r.pages, r.battlePages, r.before, r.after],
    [
      [],
      [],
      travelKit(JSON.parse(ctx.original), spec.fights.gameParty),
      travelKit(ctx.save, spec.fights.gameParty),
    ],
  )
  for (const [a] of ctx.steps.delivered)
    assert(
      ['terminal-save'].includes(a.phase) ||
        a.reason === 'confirm the displayed cave victory settlement',
    )
  const battle = inspectTowerBattles(ctx, src)
  const pans = reviewedProgram(ctx, src, battle.contacts)
  const music = marchMusic(ctx, src, battle)
  const { views, paths, motions, timers, fights } = marchField(ctx, src, battle, pans)
  const animals = spec.start.scene === 's192' ? wildlife(ctx, src, views) : []
  const shared = {
    paths,
    music,
    kit: r.after,
    contacts: battle.contacts,
    encounters: battle.fights,
  }
  return result(
    ctx,
    spec,
    [],
    shared,
    {
      cast: views.map(({ visible, overlays, patrols }) => ({
        visible,
        overlays,
        ...(patrols ? { patrols } : {}),
      })),
      motions,
      ...(timers.some((values) => values.length) ? { timers } : {}),
      music,
      animals,
      ...fieldPatrol(ctx, src, fights),
      ...(spec.fragment === '201' ? { pursuit: treeDemon(ctx, src, fights) } : {}),
      ...(spec.fragment === '205' ? { patrol: gatePatrol(ctx, src, fights) } : {}),
      ...(spec.fragment === '181'
        ? { pursuit: upperPursuit(ctx.story, r.engine === 'game', src) }
        : {}),
      emitted,
      battle: { pages: [], receipts: battle.native, retirements: battle.retired },
    },
    battle.witnesses,
  )
}
export async function compareMarch(spec, game, reforge, contacts) {
  const src = await sideSource(spec, [])
  return compareSide(
    game,
    reforge,
    { ...src, spec: { ...spec, cameraOk: panCamera(src) }, contacts },
    inspectMarch,
  )
}
