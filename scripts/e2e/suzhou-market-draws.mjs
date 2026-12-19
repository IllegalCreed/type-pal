import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { displayRows } from './inn-ambush-compare.mjs'
import { inspectJinyuanApproach } from './suzhou-jinyuan-draws.mjs'
import { inspectJinyuanGate } from './suzhou-jinyuan-street.mjs'
import { inspectMarketPatrol, marketActors } from './suzhou-market-patrol.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { restoreSpans } from './suzhou-street-poses.mjs'
import { verifyStreetReceipts } from './suzhou-street-receipts.mjs'
import {
  activeWorldTicks,
  compact,
  directions,
  escort,
  inspectLayers,
  inspectPoses,
  inspectPresence,
  leader,
  member,
  pixel,
  renderPasses,
  sceneActors,
  windows,
} from './suzhou-world-draws.mjs'

const gateActors = new Set(['e407', 'e408', 'e409'])
const moving = new Set(['e408', 'e425', 'e429'])
const cast = (row, id) => row.cast.find((a) => a.id === id)
const crew = (row) =>
  [leader(row), cast(row, escort)].map((a) => [...a.position, a.facing, a.frame])
const market = 's023'

// Search turns the party as a group. The addressed directional sprite
// faces the opposite direction and returns to the standing frame.
function meetings({ story, game, report }, street) {
  const seen = new Set()
  const talks = []
  for (const c of story.causes) {
    if (c.scene !== market || seen.has(c.runId)) continue
    if (
      game
        ? c.phase !== 'command' || c.channel !== 'trigger'
        : c.phase !== 'run-started' || c.timing !== 'interactive' || c.author?.channel !== 'trigger'
    )
      continue
    const id = game ? `e${c.actor}` : c.author.entity
    seen.add(c.runId)
    if (game && id === 'e414') {
      assert.equal(c.ip, 5625, 'unexpected market entry')
      continue
    }
    assert(['e426', 'e427', 'e429', 'e437'].includes(id), `unexpected market interaction ${id}`)
    const start = game
      ? story.events.findLast(
          (e) => e.order < c.order && e.kind === 'control' && e.scene === market && !e.state,
        )
      : c
    const stop = story.events.find(
      (e) => e.order > c.order && e.kind === 'control' && e.scene === market && e.state,
    )
    const end = game
      ? stop
      : story.causes.find((v) => v.phase === 'run-ended' && v.runId === c.runId)
    assert(end && stop && end.order <= stop.order, `${id} did not return control`)
    const views = street.filter(({ pass }) => pass.order > start.order && pass.order < end.order)
    assert(views.length, `missing ${id} meeting`)
    const first = views[0].row
    const hero = leader(first)
    const face = directions.indexOf(hero.facing)
    const dir = (face + 2) % 4
    const phase = report.phases[talks.length]
    assert.deepEqual(
      [id, hero.position, hero.facing],
      [`e${phase.owner}`, pixel(phase.position, false), phase.facing],
      'wrong interaction mark',
    )
    assert(start.atMs >= phase.startedAt && start.atMs <= phase.endedAt, 'wrong interaction clock')
    const actor = cast(first, id)
    assert(actor, `invisible ${id} meeting`)
    const party = crew(first)
    assert.deepEqual(
      party.map((a) => a.slice(2)),
      [
        [hero.facing, face * 3],
        [hero.facing, face * 3],
      ],
      `party search pose at ${first.id}`,
    )
    for (const { row } of views) {
      const npc = cast(row, id)
      assert.deepEqual(crew(row), party, `party moved while talking to ${id}`)
      assert.deepEqual(
        [npc?.position, npc?.facing],
        [actor.position, directions[dir]],
        `wrong ${id} greeting at ${row.id}`,
      )
    }
    talks.push({
      id,
      dir,
      point: actor.position,
      at: start.atMs,
      start: start.order,
      end: end.order,
      tick: start.tick,
      frame: first.id,
      party,
    })
  }
  assert.equal(talks.length, report.phases.length, 'missing market interaction')
  return talks
}

function movement({ story, report, game }, street, visits, phase) {
  const initial = street[0].row
  assert.deepEqual(
    crew(initial),
    [
      [864, 1088, 'up', 6],
      [816, 1112, 'up', 6],
    ],
    'first Suzhou market picture',
  )
  const source = game ? 'commit:tickSceneInput' : 'commit:player.input'
  const moves = story.events.filter(
    (e) =>
      e.scene === market &&
      e.kind === 'actor' &&
      e.id === 'party' &&
      e.source === source &&
      e.before &&
      !equal(e.state.position, e.before.position),
  )
  const steps = report.route.legs
    .filter((x) => x.scene === market && x.context === 'story')
    .flatMap((x) => x.replay.steps)
  assert.deepEqual(
    moves.map((m) => m.order),
    steps.map((s) => s.order),
    'unaccounted market movement',
  )
  const ticks = activeWorldTicks(story, game, market)
  const clock = game
    ? null
    : new Map(
        story.causes
          .filter(
            (c) => c.scene === market && c.phase === 'cadence' && c.after.tick > c.before.tick,
          )
          .map((c) => [c.after.tick, c.order]),
      )
  let previous
  const feet = []
  for (const [i, m] of moves.entries()) {
    const s = steps[i]
    const [x, y] = pixel(m.before.position, game)
    const face = directions.indexOf(m.state.facing)
    assert(ticks.has(m.tick), 'missing movement activation')
    assert.equal(s.key, `Arrow${m.state.facing[0].toUpperCase()}${m.state.facing.slice(1)}`)
    assert.deepEqual(
      pixel(m.state.position, game),
      [x + (face < 2 ? -16 : 16), y + ([0, 3].includes(face) ? 8 : -8)],
      'market direction',
    )
    for (const tick of ticks)
      if (tick > (previous?.tick ?? -1) && tick < m.tick) {
        if (!game && visits.some((v) => v.start < clock.get(tick) && v.end > clock.get(tick)))
          continue
        phase = (phase & 2) ^ 2
      }
    if (!game)
      for (const v of visits)
        if (v.start > (previous?.order ?? 0) && v.start < m.order) phase = (phase & 2) ^ 2
    phase = (phase + 1) % 4
    feet.push(cycle[phase])
    previous = m
  }
  assert.deepEqual(
    compact(street, ({ row }) => leader(row).position),
    [leader(initial).position, ...moves.map((m) => pixel(m.state.position, game))],
    'market camera path',
  )
  let i = -1
  for (const { row, pass } of street) {
    const hero = leader(row),
      follower = cast(row, escort)
    if (i + 1 < moves.length && pass.order > moves[i + 1].order) {
      const m = moves[++i]
      assert.deepEqual(
        [hero.position, hero.facing],
        [pixel(m.state.position, game), m.state.facing],
        `arrival at ${row.id}`,
      )
      assert.equal(pass.tick, m.tick, `missing market landing at ${row.id}`)
      assert.equal(hero.frame % 3, feet[i], `wrong first landing at ${row.id}`)
    }
    const walking =
      i >= 0 &&
      pass.tick === moves[i].tick &&
      !visits.some((v) => v.start > moves[i].order && v.start < pass.order)
    const expected = walking ? feet[i] : 0
    assert.equal(hero.frame % 3, expected, `market party stride at ${row.id}`)
    assert.equal(follower.frame % 3, expected, `market companion stride at ${row.id}`)
  }
  assert.equal(i + 1, moves.length, 'missing market arrival')
  const path = compact(street, ({ row }) => crew(row).map((a) => a.slice(0, 3)))
  return { path, feet }
}

function restore({ fresh, report, game }, source) {
  const steps = report.route.legs
    .filter((x) => x.context === 'terminal-restore')
    .flatMap((x) => x.replay.steps)
  assert.equal(steps.length, 1, 'market fresh step')
  const [s] = steps
  const start = pixel(report.checkpointWorld.position, false)
  const target = pixel(s.to, game)
  const rows = fresh.worldRenders.filter((r) => r.scene === market)
  assert.deepEqual(
    compact(rows, (r) => [r.view.camera.x + 160, r.view.camera.y + 112]),
    [start, target],
    'market restored camera',
  )
  const draws = fresh.events.filter((e) => e.scene === market && e.kind === 'actor-render')
  const party = draws.filter((e) => e.id === 'party')
  assert.deepEqual(
    compact(party, (e) => pixel(e.state.position, game)),
    [start, target],
    'market restored party position',
  )
  assert.equal(party[0].state.facing, report.checkpointWorld.facing, 'market restored facing')
  const after = party.find((e) => e.order > s.order)
  const move = fresh.events.find((e) => e.order === s.order)
  const active = activeWorldTicks(fresh, game, market)
  assert(after && after.tick === move.tick && active.has(move.tick), 'missing fresh stride')
  let phase = game ? fresh.gameRestores[0].payload.gs.walkingFrame.stepFrame : 0
  for (const tick of active) if (tick < move.tick) phase = (phase & 2) ^ 2
  assert.deepEqual(
    [s.key, after.state.facing, after.state.frame],
    ['ArrowRight', 'right', 9 + cycle[(phase + 1) % 4]],
    'wrong fresh stride',
  )
  for (const [id, e] of source) {
    const first = draws.find((d) => d.id === id)
    assert.equal(first?.state.visible, e.sState > 0, `wrong fresh visibility ${id}`)
    if (e.sState <= 0) continue
    const saved = game
      ? fresh.gameRestores[0].payload.gs.allEventObjects[e.id]
      : fresh.restoreCommits[0].payload
    const actor = game ? saved : saved.sceneRuntime.s023.entities[id]
    const cell = game ? null : saved.world.script.entityPos.s023[id]
    const point = game ? [actor.x, actor.y] : pixel([cell.col, cell.row, cell.height], false)
    if (!moving.has(id)) assert.deepEqual(point, [e.x, e.y], `wrong fresh foot ${id}`)
    assert.deepEqual(
      [pixel(first.state.position, game), first.state.facing],
      [point, actor.facing ?? 'down'],
      `wrong fresh actor ${id}`,
    )
    if (marketActors.has(id) && (first.state.frame != null || !game)) {
      const index = game ? (actor.scriptedFrame ?? 0) : (actor.motion?.gait?.phase ?? 0)
      const local = e.nSpriteFrames === 3 ? cycle[index % 4] : 0
      const expected = directions.indexOf(first.state.facing) * e.nSpriteFrames + local
      assert.equal(
        first.state.frame ?? first.state.viewportCull?.frame,
        expected,
        `wrong fresh pose ${id}`,
      )
    }
  }
  restoreSpans(fresh, source, game, market, rows)
  return [start, target, after.state.facing]
}

// A Reforge choice reuses the preceding canvas. Only the two scrolls
// may change. Bind the held frames to the actual No and Yes submissions.
function marketViews(rows, ctx) {
  const { game, report, story } = ctx
  const unpainted = rows.filter((r) => !r.painted)
  if (!game && report.choices.length) {
    const [choice] = report.choices
    const first = unpainted[0],
      last = unpainted.at(-1)
    assert(first && last && report.choices.length === 1, 'missing market confirmation')
    const before = rows.find((r) => r.id === first.id - 1)
    const after = rows.find((r) => r.id === last.id + 1)
    assert(
      before?.lit && after?.lit && before.world.scene === market && after.world.scene === market,
      'missing choice backdrop',
    )
    assert.equal(unpainted.length, last.id - first.id + 1, 'broken choice interval')
    assert(
      before.atMs < choice.default.atMs &&
        choice.default.atMs < choice.yes.atMs &&
        choice.yes.atMs <= last.atMs,
      'unbound market confirmation',
    )
    assert(
      !story.worldRenders.some((p) => p.atMs > before.atMs && p.atMs <= last.atMs),
      'world advanced under choice',
    )
    for (const r of unpainted) {
      assert(!r.black && !r.fading && !r.world, 'lost choice canvas')
      let changed = 0
      for (const [i, value] of r.image.luma.entries())
        if (before.image.luma[i] !== value) {
          const x = i % 64,
            y = Math.floor(i / 64)
          assert(x >= 26 && x <= 51 && y >= 20 && y <= 27, `changed choice backdrop at ${r.id}`)
          changed++
        }
      assert(changed > 0, 'missing choice ink')
    }
  } else {
    assert.equal(unpainted.length, Number(game), 'extra market frame')
    if (game)
      assert(unpainted[0].effects.held && unpainted[0].world?.scene === 's022', 'missing gate hold')
  }
  assert(!rows.some((r) => r.black || r.effects.battle || r.cinematic), 'unexpected dark market')
  return windows(
    rows.filter((r) => game || r.painted),
    [
      ['s022', 'day'],
      [market, 'day'],
    ],
  )
}

export function inspectMarketDraws({ report, rendered, story, fresh, commands, scenes }) {
  const game = report.engine === 'game'
  if (!game) {
    verifyStreetReceipts(story)
    verifyStreetReceipts(fresh)
  }
  const ctx = { report, story, fresh, commands, game }
  const rows = displayRows(rendered, {
    startAtMs: report.storyStart,
    endAtMs: Math.max(report.storyEnd, rendered.frames.at(-1).atMs),
  })
  const parts = marketViews(rows, ctx)
  const sources = sceneActors(scenes)
  const passAt = renderPasses(story)
  const actors = [],
    scenery = []
  const views = parts.map((frames, i) => {
    const source = sources.get(frames[0].world.scene)
    const acting = i ? marketActors : gateActors
    actors.push([...new Set(frames.flatMap((r) => r.cast.map((a) => a.id)))].sort())
    scenery.push(
      compact(frames, (r) =>
        r.cast
          .filter((a) => !member(a.id) && !acting.has(a.id))
          .map((a) => [a.id, ...a.position, a.frame, a.facing]),
      ),
    )
    return frames.map((row) => {
      assert(leader(row) && cast(row, escort), `missing companion at ${row.id}`)
      const pass = passAt(row)
      inspectPresence(row, pass, source, game, () => undefined)
      inspectLayers(row, source, game)
      inspectPoses(row, source, commands, acting, moving)
      return { pass, row }
    })
  })
  const [gate] = parts
  const approach = inspectJinyuanApproach(gate, story, game)
  const entrance = inspectJinyuanGate(gate, commands, story, game)
  const street = views[1]
  const visits = meetings(ctx, street)
  const { path, feet } = movement(ctx, street, visits, approach.next)
  const patrol = inspectMarketPatrol(ctx, sources.get(market), visits, street)
  const restored = restore(ctx, sources.get(market))
  const meetingsSeen = visits.map((v) => [v.id, v.point, v.dir, v.party])
  return {
    shared: { approach: approach.motion, path, scenery, meetings: meetingsSeen, restored },
    actors,
    entrance,
    patrol,
    gait: [approach.gait, feet],
    visits,
  }
}
