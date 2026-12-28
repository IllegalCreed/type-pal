import assert from 'node:assert/strict'
import { stride, trackFormation } from './baihe-bead-party.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { trailCast } from './guiyin-hike-cast.mjs'
import { clinicPresence } from './guiyin-rescue-compare.mjs'
import { actorRenderPasses } from './native-actor-passes.mjs'
import { asset } from './story-world-frames.mjs'
import { caveBeats, clocks } from './suzhou-cave-party.mjs'
import { caveBattles } from './suzhou-cave-returns.mjs'
import { caveStage, caveTransfers, exposure, witness } from './suzhou-cave-stage.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { directions, pixel, sceneActors, windows } from './suzhou-world-draws.mjs'

// At a saved corner the two companions are still behind the previous
// direction. Do not replace their offsets with a straight line on re-entry.
const corners = {
  '054': [
    [1264, 664],
    [1312, 688],
    [1280, 688],
  ],
  '056': [
    [320, 1520],
    [368, 1544],
    [336, 1544],
  ],
}
const straight = ([x, y], dir, offsets = [0, 1, 2]) =>
  offsets.map((n) => [
    x + (dir === 0 || dir === 1 ? 16 : -16) * n,
    y + (dir === 1 || dir === 2 ? 8 : -8) * n,
  ])
// In a live tunnel crossing, a direction key was released on a committed
// step. Repaints before the next world beat still have that same foot.
function resumedStride(clock, room, fights, entry) {
  const gait = stride(clock, room, fights)
  if (!entry?.previousTrace?.final.actors.party.walking) return gait
  const { receipt, advance } = gait
  const foot = cycle[entry.stepFrame]
  return {
    ...gait,
    advance(order, move) {
      const current = advance(order, move)
      return move || receipt.idle.length || receipt.steps.length ? current : foot
    },
  }
}

export function trailParty(ctx, source, stage) {
  const { spec } = source,
    { game } = stage.config
  const clock = clocks(ctx.story, game, caveBeats(ctx.story, game, stage.fights))
  const paths = ctx.steps.walks.map((w) =>
    w.map((s) => ({
      order: s.order,
      pos: pixel(s.to, game),
      dir: directions.indexOf(s.key.slice(5).toLowerCase()),
    })),
  )
  const corner = corners[spec.fragment]
  return trackFormation(ctx, stage, (i) => {
    const again = i === stage.rooms.length
    const at = again ? spec.end : i === 0 ? spec.start : spec.walks[i - 1].completion
    const origin = pixel(at.position, false)
    const dir = at.facing ? directions.indexOf(at.facing) : paths[i - 1].at(-1).dir
    const hallway = again && spec.fragment === '061'
    const park = again && spec.fragment === '065'
    // The tunnel handoff is after a straight walk. Restore the walking
    // trail (three steps back), not the one-cell fan at a teleport.
    const tunnel = (at.scene === 's078' && (again || i === 0)) || (spec.afterSword && i === 0)
    const trailDir = spec.afterSword && i === 0 ? 2 : dir
    const trail = tunnel
      ? straight(origin, trailDir)
          .reverse()
          .map((pos) => ({ pos, dir: trailDir }))
      : hallway || park
        ? paths[i - 1].slice(-3)
        : i === 0 && corner
          ? straight(origin, dir)
              .map((pos) => ({ pos, dir }))
              .reverse()
          : undefined
    const room = again ? stage.restored[0] : stage.rooms[i]
    const initial = tunnel
      ? straight(origin, trailDir, [0, 3])
      : park
        ? [origin, [1680, 776]]
        : hallway
          ? [
              [1264, 1016],
              [1216, 1024],
              [1248, 1024],
            ]
          : i === 0 && corner
            ? corner
            : straight(origin, dir)
    return {
      origin,
      dir,
      initial,
      partySprites: source.plan.fights.gameParty.map((n) => [2, 3, 7][n]),
      rear: hallway ? 2 : dir,
      trail,
      ...source.plan.formation?.(i, again, origin),
      path: again ? paths.at(-1) : i < spec.walks.length ? paths[i] : [],
      gait: again
        ? stride(clocks(ctx.fresh, game, caveBeats(ctx.fresh, game, [])), room)
        : resumedStride(
            clock,
            room,
            stage.fights,
            tunnel ? suzhouEntry(ctx.story, game) : undefined,
          ),
    }
  })
}
function lighting(config, field, source) {
  const { scenes, tracks, gates } = source.plan
  const { spec } = source
  const parts = windows(
    field,
    scenes.map((scene) => [scene, 'day']),
  )
  // L12565 is an immediate field change. It cannot own a fade.
  const n = gates.filter(([, ip]) => ip !== 12565).length
  const ports = gates
    .slice(0, n)
    .map(([, ip], i) => [ip + 1, fixedRoutePlan('game', spec.walks[i]).steps.at(-1).to])
  const { fades, masked } = caveTransfers(config, field, scenes.slice(0, n + 1), ports)
  for (const q of field) {
    exposure(q, config.game)
    assert(!q.slots.length && !q.marks.length && !q.dialogueWait)
    if (masked.has(q) || config.hidden.has(q)) continue
    if (q.effects.held && spec.fragment === '058') {
      const n = field.indexOf(q),
        prior = field[n - 1],
        next = field[n + 1]
      assert.equal(q.world.scene, 's068')
      assert.deepEqual(q.world.camera, [400, 424])
      assert.equal(q.pixels, prior.pixels)
      assert.equal(next.world.scene, 's069')
      assert.deepEqual(next.world.camera, [400, 1736])
      assert.equal(q.effects.paletteFade, null)
      assert(next.atMs - prior.atMs < 265)
      continue
    }
    assert(q.lit && !q.fading && !q.backdropBlack, `unplanned blackout ${String(q.id)}`)
  }
  for (const [i, part] of parts.entries()) {
    for (const q of part)
      assert.equal(asset(q.effects.music), tracks[i], `field music at ${String(q.id)}`)
  }
  return { fades, parts }
}
function trailPresence(spec, sources, fights) {
  const active = (id, row) => {
    if (['s053', 's052', 's049'].includes(row.world.scene)) return clinicPresence(id, true)
    if (spec.fights?.mountain) {
      if (spec.fights.alreadyDefeated.includes(Number(id.slice(1)))) return false
      if (spec.afterSword && id === 'e1882') return false
      if (spec.afterSword && id === 'e1884') return true
    }
    if (id === 'e934' || id === 'e935') return spec.fragment === '054'
    if (row.world.scene === 's077' && Number(id.slice(1)) >= 1487 && Number(id.slice(1)) <= 1492)
      return false
    if (['e927', 'e929'].includes(id)) return false
    if (fights.some((f) => f.id === id && row.id > f.before)) return false
  }
  const alive = (id, row) => active(id, row) ?? sources.get(row.world.scene).get(id).sState > 0
  return { active, alive }
}

// The key was lifted at the cut. Before the first composite the native
// loop may already have received an idle beat. Follow the actual release
// and every native draw, including repaints that preceded the composite.
function tunnelRelease(story, game, head, record, scene = 's078', firstKey = 'ArrowRight') {
  const { previousTrace, startTick, stepFrame } = suzhouEntry(story, game)
  const party = previousTrace?.final.actors.party
  if (!party?.walking) return
  assert.equal(previousTrace.final.tick, startTick)
  const input = story.inputs[0]
  assert.deepEqual([input.type, input.key, input.repeat], ['keydown', firstKey, false])
  const changes = story.events.filter(
    (e) => e.kind === 'actor' && e.id === 'party' && e.order < input.order,
  )
  assert.deepEqual(changes[0].state, party)
  const beats = caveBeats(story, game, []).get(head[0].pass.sceneVisit)
  const idle = beats.filter((e) => e.order < input.order)
  for (const [i, beat] of idle.entries()) assert.equal(beat.tick, startTick + i + 1)
  assert.equal(changes.length, idle.length ? 2 : 1)
  if (idle.length) {
    const stop = changes[1]
    assert.equal(stop.tick, idle[0].tick)
    assert(stop.order > idle[0].order)
    assert.deepEqual(stop.before, party)
    assert.deepEqual(stop.state, { ...party, walking: false })
  }
  const frame = (order) =>
    directions.indexOf(party.facing) * 3 +
    (order < (changes[1]?.order ?? Infinity) ? cycle[stepFrame] : 0)
  const poses = new Map()
  for (const [id, event] of actorRenderPasses(story))
    if (event.id === 'party' && event.order < input.order) poses.set(id, event.state)
  for (const pass of story.worldRenders) {
    if (pass.order >= input.order) break
    const pose = poses.get(pass.renderId)
    assert.deepEqual(
      [pass.scene, pose.position, pose.facing, pose.drawStatus, pose.frameSource, pose.frame],
      [scene, party.position, party.facing, 'drawn', 'drawn', frame(pass.order)],
    )
  }
  for (const { row, pass } of head) {
    assert(pass.order < input.order)
    for (const id of ['party', 'party-member-1']) record(row.id, id, frame(pass.order))
  }
}

// Inspect both the unmarked entry and the final park with the same source
// clocks and clipping oracle as the route. Static strips may only advance the image index.
// A fight in the final room would require its full prior pursuit history.
export function trailBoundaryFrames(head, report, story, source, _pool, tail) {
  const { spec, plan } = source
  assert(head.every((row) => row.world.scene === spec.start.scene))
  assert(tail.every((row) => row.world.scene === spec.end.scene))
  assert(
    !plan.contacts.some(
      (contacts, index) => contacts.length && plan.scenes[index] === spec.end.scene,
    ),
    'unreplayed terminal pursuit',
  )
  const frames = new Map([...head, ...tail].map((row) => [row.id, new Map()]))
  function record(index, id, frame) {
    const poses = frames.get(index)
    assert(!poses.has(id))
    poses.set(id, frame)
  }
  const game = report.engine === 'game'
  const config = { ...source, game, report, story, onChasePose: record, onStripPose: record }
  const sources = sceneActors(source.scenes)
  const fights = []
  const { active, alive } = trailPresence(spec, sources, fights)
  const { rooms } = caveStage(config, story, [head, tail], sources, active)
  if (spec.afterSword && spec.start.facing === 'up')
    tunnelRelease(story, game, rooms[0], record, 's102', 'ArrowUp')
  if (spec.start.scene === 's078') tunnelRelease(story, game, rooms[0], record)
  trailCast({ r: report, story }, source, { config, sources, rooms, fights, alive })
  return frames
}

export function trailStage(ctx, source) {
  const { r, story, fresh, rows, reloaded, recording } = ctx
  const { spec, plan } = source
  const game = r.engine === 'game',
    config = { ...source, game, report: r, story },
    sources = sceneActors(source.scenes)
  const { fights, hidden } = caveBattles(config, rows, recording.events, sources)
  const field = rows.filter((q) => q.lit || !hidden.has(q))
  const { fades, parts } = lighting({ ...config, hidden }, field, source)
  const base = trailPresence(spec, sources, fights)
  const active = (id, row) => plan.presence?.(id) ?? base.active(id, row)
  const stage = caveStage({ ...config, submissions: rows }, story, parts, sources, active)
  const restored = fresh
    ? caveStage(config, fresh, windows(reloaded, [[spec.end.scene, 'day']]), sources, (id, row) =>
        fights.some((f) => f.id === id) ? false : active(id, row),
      ).rooms
    : []
  for (const q of reloaded) {
    assert(q.lit && !q.fading && !q.backdropBlack && !q.slots.length && !q.marks.length)
    exposure(q, game)
    assert.equal(asset(q.effects.music), plan.tracks.at(-1))
  }
  const full = { ...stage, restored, config, fights, sources, alive: base.alive }
  const cast = (plan.cast ?? trailCast)(ctx, source, full)
  const { all: formation, strides } = trailParty(ctx, source, full)
  if (r.mode === 'continuous' && source.plan.successor) {
    // Bind the actual foot to the phase derived from every earlier step.
    // Share the unadjusted frame numbers so a one-sided lift cannot pass.
    const last = strides.at(-1).steps.at(-1)
    const phase = r.framePark.native.native.stepFrame
    const walking = story.final.actors.party.walking
    if (walking) assert.equal(last.phase, phase)
    formation.at(-1).push({ walking, phase, frames: last.raw })
  }
  const witnesses = [
    witness(rows[0], r.markers.start, spec.startEvent),
    ...fades.map((f, i) => ({ id: `reveal-${String(i + 1)}`, frame: f.firstLight })),
    ...fights.flatMap((f) => [
      { id: `contact-${f.id}`, frame: f.before },
      { id: `return-${f.id}`, frame: f.firstLight },
    ]),
    witness(rows.at(-1), r.markers.end, spec.endEvent),
  ]
  return { ...full, cast, fades, formation, strides, witnesses }
}
