import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { displayRows } from './inn-ambush-compare.mjs'
import { verifyRuntimeHandoffs } from './runtime-handoff-contract.mjs'
import { cityRoutes } from './side-stories/city-routes.mjs'
import { cityCover } from './suzhou-city-cover.mjs'
import { waitRefresh } from './suzhou-city-exits.mjs'
import { cityMotion, cityRestore } from './suzhou-city-motion.mjs'
import { cityPatrol } from './suzhou-city-patrol.mjs'
import { nativePoseFrame } from './suzhou-street-poses.mjs'
import { verifyStreetReceipts } from './suzhou-street-receipts.mjs'
import {
  directions,
  escort,
  inspectLayers,
  inspectPresence,
  leader,
  member,
  pixel,
  renderPasses,
  sceneActors,
} from './suzhou-world-draws.mjs'

// A transfer can put the same map on both sides of the cut. Keep separate
// visits and never identify the city street by the map number alone.
function submissions(rendered, report) {
  const rows = displayRows(rendered, {
    startAtMs: report.storyStart,
    endAtMs: Math.max(report.storyEnd, rendered.frames.at(-1).atMs),
  })
  const views = []
  let prior
  for (const [i, row] of rows.entries()) {
    assert(!row.effects.battle && !row.cinematic, 'unexpected city encounter')
    if (!row.lit) {
      if (row.effects.held)
        assert(prior && equal(row.world, prior.world), `changed held transition at ${row.id}`)
      else if (!row.painted)
        assert(
          report.engine === 'reforge' &&
            report.phases.some(
              (p) =>
                row.atMs >= p.startedAt &&
                row.atMs <= p.endedAt &&
                (report.choices.some((c) => c.id === p.id) ||
                  report.city.shops.some((s) => s.id === p.id)),
            ) &&
            !row.black,
          `unexplained UI frame at ${row.id}`,
        )
      else {
        const reveal = rows[i + 1]
        const swap =
          rows[i - 1]?.effects.held &&
          rows[i - 1].black &&
          row.world.scene !== prior.world.scene &&
          reveal?.fading &&
          reveal.black &&
          equal(row.world.camera, reveal.world.camera) &&
          row.world.scene === reveal.world.scene
        assert(
          (row.fading || swap) && row.black && !row.slots.length,
          `unexplained black frame at ${row.id}`,
        )
      }
      continue
    }
    assert.equal(row.world.ambience, 'day', 'unexpected city palette')
    if (prior?.world.scene !== row.world.scene) views.push([])
    views.at(-1).push(row)
    prior = row
  }
  const wanted = report.route.legs.filter((l) => l.context === 'story').map((l) => l.scene)
  wanted.push(report.checkpointWorld.scene)
  assert.deepEqual(
    views.map((v) => v[0].world.scene),
    wanted.filter((s, i) => !i || s !== wanted[i - 1]),
    'city scene boundaries',
  )
  return views
}

const movers = new Set([
  'e408',
  'e410',
  'e411',
  'e425',
  'e429',
  'e466',
  'e467',
  'e480',
  'e521',
  'e536',
  'e547',
  'e549',
])
function nativeCast({ story, game, report }, sources, scenes, views) {
  const passAt = renderPasses(story)
  const events = story.events.filter((e) => e.kind === 'actor')
  const latest = new Map(),
    visible = new Map()
  const saved = game
    ? story.gameRestores[0].payload.gs
    : story.restoreCommits[0].payload.world.script
  const hidden = new Set(),
    actors = new Map(),
    frames = []
  const solo = report.fragment === '028-guard'
  let i = 0,
    overlays = 0
  for (const rows of views) {
    const scene = rows[0].world.scene
    const source = sources.get(scene)
    const cover = cityCover(scenes[scene], report.hashes, game)
    const alive = (id) => {
      const o = source.get(id)
      const state = game
        ? saved.allEventObjects[o.id].sState
        : (saved.entityState[scene]?.[id] ?? o.sState)
      return state > 0 && !hidden.has(id)
    }
    for (const row of rows) {
      const pass = passAt(row)
      while (events[i]?.order < pass.order || events[i]?.renderId === pass.renderId) {
        const e = events[i++]
        latest.set(e.id, e)
        if (
          e.scene === scene &&
          e.before?.visible &&
          !e.state.visible &&
          source.has(e.id) &&
          actors.has(e.id)
        ) {
          assert(['e398', 'e466', 'e467', 'e536'].includes(e.id), `unexpected city exit ${e.id}`)
          hidden.add(e.id)
        }
      }
      const party = leader(row),
        companion = row.cast.find((a) => a.id === escort)
      assert.equal(party?.asset, 2, `missing Li at ${row.id}`)
      assert.equal(companion?.asset, solo ? undefined : 3, `unexpected party at ${row.id}`)
      inspectPresence(row, pass, source, game, alive)
      inspectLayers(row, source, game)
      for (const pose of row.cast) {
        const { id, position, asset, frame, facing } = pose
        const key = `${id} city pose at ${row.id}`
        if (member(id)) {
          assert.equal(Math.floor(frame / 3), directions.indexOf(facing), key)
          continue
        }
        const actor = source.get(id)
        assert(actor && asset === actor.spriteNum, key)
        const event = latest.get(id)
        assert(event?.scene === scene && event.state.visible, key)
        const v = event.state
        const native = nativePoseFrame(v, actor, game)
        assert.deepEqual(
          [position, facing, frame],
          [pixel(v.position, game), v.facing, native],
          key,
        )
        if (!movers.has(id)) assert.deepEqual(position, [actor.x, actor.y], key)
        if (!visible.has(id)) visible.set(id, [])
        visible.get(id).push({ row, pass, pose })
      }
      for (const [id, actor] of source) {
        const s = pass.actors.get(id)
        if (!s?.visible) continue
        if (!movers.has(id))
          assert.deepEqual(
            pixel(s.position, game),
            [actor.x, actor.y],
            `wrong native city position ${id}`,
          )
        if (!actors.has(id)) actors.set(id, [])
        actors.get(id).push({ row, pass, s })
      }
      overlays += cover(row, pass)
      const hero = latest.get('party')?.state
      assert(
        hero?.visible &&
          hero.facing === party.facing &&
          equal(party.position, pixel(hero.position, game)),
        `logical party ${row.id}`,
      )
      frames.push({ row, pass, walking: hero.walking })
    }
  }
  return { frames, actors, visible, overlays, hidden }
}

// A world cadence update can precede a 100ms deadline by one refresh.
// Bind both waits to the landing, then require the very first eligible
// refresh of each command and its presentation on that same frame.
function dogWaits(story, start, contact) {
  const arrival = contact[0].pass
  const step = story.events.findLast(
    (e) =>
      e.order < start.order &&
      e.id === 'party' &&
      e.kind === 'actor' &&
      e.source === 'commit:player.input',
  )
  assert(
    step &&
      step.tick === arrival.tick &&
      start.order < arrival.order &&
      equal(start.clock, arrival.causalFrame),
    'e467 landing clock',
  )
  const calls = story.causes.filter((c) => c.runId === start.runId)
  const commands = calls.filter((c) => c.phase === 'command').slice(0, 5)
  const target = { scene: 's024', entity: 'e467' }
  assert.deepEqual(
    commands.slice(0, 4).map((c) => c.occurrence.command.command),
    [
      { kind: 'faceEntityToParty', target },
      { kind: 'setEntityFrame', target, frame: 0 },
      { kind: 'setEntityTriggerActivation', target, selection: { kind: 'disabled' } },
      { kind: 'wait', ms: 100 },
    ],
    'e467 touch commands',
  )
  assert.equal(commands[4]?.occurrence.command.command.kind, 'dialog', 'e467 first cue')
  const deadline = waitRefresh(story, contact, 'e467')
  const turn = deadline(commands[0], start.clock)
  const cue = deadline(commands[3], turn)
  const frame = contact.find((v) => v.pass.causalFrame.frameId === turn.frameId)
  assert(
    frame && frame.pass.tick === arrival.tick + 1 && commands[3].order < frame.pass.order,
    'e467 turn submission',
  )
  assert.deepEqual(
    [commands[1].clock, commands[2].clock, commands[4].clock, contact.at(-1).pass.causalFrame],
    [turn, turn, cue, cue],
    'e467 command refresh',
  )
  return frame.pass.order
}

function dogContact(frames, views, at, id, game, story, start) {
  const first = frames.indexOf(views[0])
  const prior = frames.findLastIndex((x, i) => i < first && !equal(leader(x.row).position, at))
  assert(prior >= 0, 'missing approach to e467')
  const arrival = frames[prior + 1]
  const contact = frames.slice(prior + 1, frames.indexOf(views.at(-1)) + 1)
  const cue = contact.find((x) => x.row.slots.length)
  assert(cue && cue.pass.tick === arrival.pass.tick + 2, 'e467 greeting cadence')
  const opening = contact.slice(0, contact.indexOf(cue) + 1)
  const turn = game
    ? opening.find((x) => x.pass.tick === arrival.pass.tick + 1)?.pass.order
    : dogWaits(story, start, opening)
  assert(turn, 'missing e467 turn')
  for (const { row, pass } of opening) {
    const a = row.cast.find((o) => o.id === id)
    assert.deepEqual(
      [a?.facing, a?.frame],
      pass.order < turn ? ['right', 9] : ['left', 3],
      'e467 landing and turn',
    )
    if (row !== cue.row) assert(!row.slots.length && !row.marks.length, 'e467 early cue')
  }
  return turn
}

function bladeTaken(frames, views, id) {
  const last = frames.findLastIndex((x) => x.row.slots.length)
  const hide = frames[last + 1]
  assert(last >= frames.indexOf(views[0]) && hide, 'missing blade cue or clear')
  for (const [i, { row }] of frames.entries())
    assert.equal(
      row.cast.some((a) => a.id === id),
      i <= last,
      `wrong sword pickup at ${row.id}`,
    )
}

function cityVisits({ story, game, report, scenes }, frames) {
  const seen = new Set(),
    visits = []
  const events = story.events.filter((e) => e.kind === 'control')
  for (const c of story.causes) {
    if (
      game
        ? c.phase !== 'command' || c.channel !== 'trigger'
        : c.phase !== 'run-started' || c.timing !== 'interactive' || c.author?.channel !== 'trigger'
    )
      continue
    if (seen.has(c.runId)) continue
    seen.add(c.runId)
    const id = game ? `e${c.actor}` : c.author.entity
    if (game && c.actor === null && c.ip === 6941 && c.scene === 's023' && c.command.op === 'end')
      continue
    const owner = scenes[c.scene]?.eventObjects.find((a) => `e${a.id}` === id)
    assert(owner, `unknown city trigger ${id}`)
    const auto = owner.triggerMode >= 4
    assert.notEqual(id, 'e460', 'unexpected street-dog contact')
    if (auto && !['e467', 'e492'].includes(id)) continue
    const phase = report.phases[visits.length]
    assert(
      phase && phase.scene === c.scene && `e${phase.owner}` === id && phase.auto === auto,
      `unexpected meeting ${id}`,
    )
    const start = game
      ? events.findLast((e) => e.order < c.order && e.scene === c.scene && !e.state)
      : c
    const stop = events.find((e) => e.order > c.order && e.scene === c.scene && e.state)
    const end = game
      ? stop
      : story.causes.find((v) => v.phase === 'run-ended' && v.runId === c.runId)
    assert(
      start &&
        end &&
        stop &&
        end.order <= stop.order &&
        start.atMs >= phase.startedAt &&
        start.atMs <= phase.endedAt,
      `unbound interaction ${id}`,
    )
    const views = frames.filter((v) => v.pass.order > start.order && v.pass.order < end.order)
    assert(views.length, `missing city visit ${id}`)
    const first = views[0].row,
      hero = leader(first)
    const at = pixel(phase.position, false)
    assert.deepEqual([hero.position, hero.facing], [at, phase.facing], `meeting ${id}`)
    const actor = first.cast.find((a) => a.id === id)
    if (owner.spriteNum) assert(actor, `missing speaker ${id}`)
    const point = actor?.position ?? [owner.x, owner.y]
    const dx = at[0] - point[0],
      dy = at[1] - point[1]
    const dir = auto
      ? dx > 0
        ? dy > 0
          ? 3
          : 2
        : dy > 0
          ? 0
          : 1
      : (directions.indexOf(hero.facing) + 2) % 4
    const crew = first.cast
      .filter((a) => member(a.id))
      .map((a) => [a.id, a.position, a.facing])
      .sort()
    const faces = owner.nSpriteFrames > 0
    const turn = id === 'e467' ? dogContact(frames, views, at, id, game, story, start) : start.order
    if (id === 'e398') bladeTaken(frames, views, id)
    for (const { row, pass } of views) {
      const key = `${id} in frame ${row.id}`
      if (id === 'e492' && !equal(leader(row).position, at)) continue
      assert.deepEqual(
        row.cast
          .filter((a) => member(a.id))
          .map((a) => [a.id, a.position, a.facing])
          .sort(),
        crew,
        `unstable party ${key}`,
      )
      const a = row.cast.find((o) => o.id === id)
      if (!owner.spriteNum) continue
      if (id === 'e398' && !a && !row.slots.length) continue
      assert(a && equal(a.position, point), `speaker moved ${key}`)
      if (faces && pass.order >= turn) {
        assert.deepEqual(
          [a.facing, a.frame],
          [directions[dir], dir * owner.nSpriteFrames],
          `wrong greeting ${key}`,
        )
        if (!auto)
          assert(
            row.cast
              .filter((a) => member(a.id))
              .every((p) => p.facing === phase.facing && p.frame % 3 === 0),
            `party search stance ${key}`,
          )
      }
    }
    visits.push({
      id,
      point,
      dir,
      party: crew,
      start: start.order,
      turn,
      end: end.order,
      at: start.atMs,
      tick: start.tick,
      frame: first.id,
      stopTick: stop.tick,
    })
  }
  assert.equal(visits.length, report.phases.length, 'missing city visit')
  const meetings = cityRoutes[report.fragment].filter((turn) => turn.meet)
  assert.equal(report.actorMeetings?.length ?? 0, meetings.length, 'missing patrol arrival')
  for (const [i, turn] of meetings.entries()) {
    const m = report.actorMeetings[i]
    const index = report.phases.findIndex((p) => p.id === m.phase)
    const v = visits[index],
      p = report.phases[index]
    const key = `wrong arrival e${turn.owner}`
    assert(v && v.id === `e${turn.owner}` && v.point && m.atMs === p.startedAt, key)
    assert.deepEqual(
      [m.id, m.position, m.scene, v.point],
      [turn.owner, turn.meet, p.scene, pixel(turn.meet, false)],
      key,
    )
    const before = frames.findLast((x) => x.pass.order < v.start && x.pass.scene === m.scene)
    const actor = before?.row.cast.find((a) => a.id === v.id)
    assert.deepEqual([actor?.position, actor?.facing], [v.point, m.facing], key)
  }
  return visits
}

// e492 interrupts a live footstep. The landing pose must survive the
// whole warning, followed by exactly two steps back into the inn.
function doorStride(frames, visits, gait) {
  const [visit] = visits
  assert.deepEqual([visits.length, visit.id], [1, 'e492'])
  const [arrival, first, last] = gait.slice(-3)
  const cycle = [9, 10, 9, 11, 9, 10]
  assert(
    [0, 1, 2, 3].some((i) => equal(cycle.slice(i, i + 3), [arrival, first, last])),
    'broken exit stride',
  )
  const cue = frames.filter(({ row }) => row.slots.length)
  assert(cue.length, 'missing inn warning')
  for (const { row, pass } of cue) {
    const actor = leader(row)
    assert(pass.order > visit.start && pass.order < visit.end, 'warning outside exit trigger')
    assert.deepEqual(
      [row.world.scene, actor.position, actor.facing, actor.frame],
      ['s025', [992, 832], 'right', arrival],
      `wrong inn warning pose at ${row.id}`,
    )
  }
  return { arrival, first: cue[0].row.id, last: cue.at(-1).row.id }
}

export function inspectCityDraws({ report, rendered, story, fresh, commands, scenes }) {
  const game = report.engine === 'game'
  const advances = game ? null : verifyStreetReceipts(story)
  if (!game) verifyStreetReceipts(fresh)
  const ctx = { report, story, fresh, commands, scenes, game }
  const sources = sceneActors(scenes)
  const views = submissions(rendered, report)
  const audit = nativeCast(ctx, sources, scenes, views)
  const visits = cityVisits(ctx, audit.frames)
  const { motion, gait, arrival, detours } = cityMotion(ctx, views, audit.frames, visits)
  const patrol = cityPatrol(ctx, audit, sources, visits, advances)
  const restored = cityRestore(ctx, sources, audit.hidden)
  const meetings = visits.map((v) => [
    v.id,
    v.point,
    v.dir,
    v.id === 'e398'
      ? v.party.map(([id, p, f]) => [id, id === escort ? 'checkpoint' : p, f])
      : v.party,
  ])
  const visible = Object.fromEntries([...audit.visible].map(([id, rows]) => [id, rows.length]))
  return {
    shared: {
      motion,
      meetings,
      restored,
      exits: patrol.exits,
      streetDog: patrol.streetDog?.path ?? [],
    },
    visits,
    timers: game ? undefined : [story, fresh].map((r) => verifyRuntimeHandoffs(r).consumed.length),
    arrival,
    detours,
    visible,
    patrol,
    gait,
    ...(report.fragment === '028-guard' ? { door: doorStride(audit.frames, visits, gait) } : {}),
    overlays: audit.overlays,
  }
}
