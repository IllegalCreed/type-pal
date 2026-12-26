import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { verifyRuntimeHandoffs } from './runtime-handoff-contract.mjs'
import { displayRows } from './story-world-frames.mjs'
import { cityCover } from './suzhou-city-cover.mjs'
import { cityMotion, cityRestore } from './suzhou-city-motion.mjs'
import { cityPatrol } from './suzhou-city-patrol.mjs'
import { cityVisits } from './suzhou-city-visits.mjs'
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
      inspectLayers(row, source, game, report.hashes)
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
