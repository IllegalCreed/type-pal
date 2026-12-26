import assert from 'node:assert/strict'
import {
  animates,
  baiheEvents,
  baihePatrol,
  checkBaiheActor,
  observeBaiheActor,
} from './baihe-background.mjs'
import { recoveryDialogue } from './baihe-recovery-dialogue.mjs'
import { assertStationaryReveal } from './stationary-reveal.mjs'
import { asset, sprite } from './story-world-frames.mjs'
import { caveBeats, clocks } from './suzhou-cave-party.mjs'
import { caveStage, witness } from './suzhou-cave-stage.mjs'
import { cycle, settle } from './suzhou-party-clock.mjs'
import {
  blackoutWindows,
  compact,
  directions,
  escort,
  leader,
  sceneActors,
  windows,
} from './suzhou-world-draws.mjs'

const point = (id, f) => ({ id, frame: f.id })
const empty = (f) => !f.slots.length && !f.marks.length && !f.dialogueWait
const bedside = [1264, 488]
const cameras = [
  [
    [720, 712],
    [1120, 768],
  ],
  [bedside, bedside],
  [bedside, bedside],
]

// The shared visibility mask includes faint pixels (Y <= 7). Keep those
// frames in the spatial checks, but time blackout from the first zero
// submission. Neither dim shoulder may hide a pause or interrupted fade.
function blackInterval(rows, firstBlack, end, fadeMs, tag, trace) {
  const dim = rows.slice(firstBlack, end + 1)
  const peaks = dim.map((f) => Math.max(...f.image.luma))
  const start = peaks.indexOf(0)
  const stop = peaks.lastIndexOf(0) + 1
  assert(start >= 0 && peaks.slice(start, stop).every((v) => v === 0), tag)
  for (let j = 0; j < peaks.length; j++) {
    assert(peaks[j] <= 7 && (dim[j].painted || dim[j].effects.held), tag)
    if (j < start) assert(dim[j].fading && peaks[j] >= peaks[j + 1], tag)
    if (j >= stop) assert(dim[j].fading && peaks[j] >= peaks[j - 1], tag)
  }
  const first = dim[start]
  const next = rows[firstBlack + stop]
  const bright = rows[end + 1]
  const blackMs = next.atMs - first.atMs
  // On a scene load the final fade step and the room upload share a RAF.
  // Pair each painted submission to the actual draw rather than billing the
  // entire synchronous upload to the palette. Still bound the whole gap.
  const shoulder = dim[0]
  if (trace && shoulder.world.scene !== first.world.scene) {
    const draws = trace.causes.filter(
      (c) =>
        c.phase === 'presentation-draw' &&
        c.atMs > rows[firstBlack - 1].atMs &&
        c.atMs <= first.atMs,
    )
    assert.equal(draws.length, start + 1, tag)
    for (const [i, draw] of draws.entries()) {
      const frame = dim[i]
      assert(draw.atMs > rows[firstBlack + i - 1].atMs && draw.atMs <= frame.atMs, tag)
      assert.deepEqual(
        [draw.scene, draw.presentation.color, draw.presentation.value, draw.presentation.now],
        [frame.world.scene, 'black', frame.effects.paletteFade, draw.clock.now],
        tag,
      )
      assert.equal(draw.clock.frameId, draws[0].clock.frameId + i, tag)
    }
    const last = draws.at(-1)
    assert.equal(last.presentation.value, 1, tag)
    assert(last.clock.now - draws[0].clock.now < fadeMs / 20, tag)
    assert(last.clock.realNow - draws[0].clock.realNow < fadeMs / 20, tag)
    assert(first.atMs - shoulder.atMs < 100 && first.effects.blackHold, tag)
  } else assert(first.atMs - shoulder.atMs < fadeMs / 20, tag)
  assert(bright.atMs - next.atMs < 50, tag)
  assert(blackMs > 0 && bright.atMs - first.atMs < 350, `blackout overrun at ${tag}`)
  return {
    zero: first.id,
    nonzero: next.id,
    blackMs,
    dimWindowMs: bright.atMs - dim[0].atMs,
  }
}

function transitions(rows, cuts, game, story) {
  assert.equal(cuts.length, 3)
  for (const [i, f] of rows.entries()) {
    if (!cuts.some((c) => i >= c.from && i <= c.to))
      assert(f.lit && !f.black && !f.fading && !f.backdropBlack, `blackout at ${f.id}`)
  }
  assert.deepEqual(
    compact(rows, (f) => asset(f.effects.music) ?? 0),
    [12, 0, 55],
  )
  return cuts.map(({ from, firstBlack, end, to }, i) => {
    const departure = rows[from - 1],
      first = rows[end + 1],
      full = rows[to + 1]
    const outMs = rows[firstBlack].atMs - rows[from].atMs,
      inMs = full.atMs - first.atMs
    const tag = `transfer ${i}`
    assert(departure.lit && first.lit && full.lit && from < firstBlack && end < to, tag)
    const fadeMs = i === 1 ? 1800 : 600
    assert(Math.abs(outMs - fadeMs) < 100 && Math.abs(inMs - 600) < 100, tag)
    const interval = blackInterval(rows, firstBlack, end, fadeMs, tag, game ? null : story)
    const switched = rows.findIndex(
      (f, j) => j >= firstBlack && f.world?.scene === 's053' && !f.effects.held,
    )
    assert(switched >= firstBlack && switched <= end + 1)
    // Ling’er speaks on the first full-light draw. Compare its native
    // backdrop and verify the portrait and typewriter independently.
    const ramp = rows.slice(switched, to + 2).map((f) => ({ ...f, image: f.backdropImage }))
    assertStationaryReveal(ramp, game)
    for (let j = from - 1; j <= to; j++) {
      const f = rows[j],
        out = j < firstBlack
      if (f.black) continue
      assert.deepEqual(
        [f.world.scene, f.world.camera],
        [i === 0 && out ? 's052' : 's053', cameras[i][Number(!out)]],
        tag,
      )
      if (i && out) {
        assert.equal(f.slots.length, 1)
        assert.deepEqual(f.marks, departure.marks)
      } else assert(empty(f), tag)
      if (f.effects.held) assert.deepEqual(f.cast, departure.cast)
      if (j < from) continue
      if (game) assert.equal(f.effects.paletteFade, out ? 'out' : 'in')
      else {
        const last = rows[j - 1].effects.paletteFade,
          v = f.effects.paletteFade
        assert(
          out ? v > last || (j === from && f.effects.held && v === 0 && last === 0) : v < last,
          `fade direction ${f.id}`,
        )
      }
    }
    return {
      from: rows[from].id,
      firstBlack: rows[firstBlack].id,
      firstLight: first.id,
      end: rows[to].id,
      outMs,
      inMs,
      ...interval,
    }
  })
}

function stage(ctx, source, frames, trace, arrival) {
  const game = ctx.r.engine === 'game'
  const parts = windows(
    frames,
    arrival
      ? [
          ['s052', 'day'],
          ['s053', 'day'],
        ]
      : [['s053', 'day']],
  )
  for (const f of frames) {
    const fx = f.effects
    assert(!fx.battle && !fx.victoryReturn && !f.cinematic && !fx.dither && !fx.shake && !fx.wave)
    if (f.black) continue
    if (game) assert.deepEqual([fx.paletteNumber, fx.nightPalette], [0, false])
    else assert.deepEqual(fx.tint, [255, 255, 255])
  }
  return caveStage(
    { game, scenes: source.scenes, report: ctx.r },
    trace,
    parts,
    sceneActors(source.scenes),
    (id, f) => (id === 'e904' ? Boolean(arrival) && f.id < arrival : undefined),
  )
}

// Follow the native clock on both sides of the door. Idle ticks can
// change the first foot without changing the trail or any input.
function approach({ r, story, steps }, rooms, stop) {
  const game = r.engine === 'game'
  const clock = clocks(story, game, caveBeats(story, game, []))
  // The verified Escape press opens the item menu at the bedside. Reforge
  // stops drawing the stride on that input edge even between two world ticks.
  // This changes the pose, not the gait counter. No further step precedes use.
  const menu = steps.delivered.values().next().value
  assert.equal(menu.key, 'Escape')
  if (!game) {
    const paint = story.worldRenders.find((f) => f.order > menu.order)
    const actor = story.events.findLast(
      (e) => e.kind === 'actor' && e.id === 'party' && e.order < paint.order,
    )
    assert.equal(actor.sceneVisit, paint.sceneVisit)
    assert.deepEqual(
      [actor.scene, actor.state.position, actor.state.facing, actor.state.walking],
      ['s053', [82, -7, 0], 'up', false],
      'bedside menu opened without stopping the party',
    )
  }
  const path = []
  for (const room of rooms) {
    const actions = clock.actions(room[0].pass)
    let j = 0,
      foot = 0
    const views = room.filter(({ row }) => row.id < stop)
    for (const { pass, row } of views) {
      while (actions[j]?.order <= pass.order) {
        const { move } = actions[j++]
        if (!move) {
          clock.phase = settle(clock.phase)
          foot = 0
          continue
        }
        assert.equal(pass.tick, move.tick)
        clock.phase = (clock.phase + 1) % 4
        foot = cycle[clock.phase]
        clock.gait.push(foot)
      }
      if (!game && pass.order > menu.order) foot = 0
      for (const [id, asset] of [
        ['party', 2],
        [escort, 7],
      ]) {
        const c = sprite(row, id)
        assert.deepEqual(
          [c.asset, c.frame],
          [asset, 3 * directions.indexOf(c.facing) + foot],
          `${id} stride ${row.id}`,
        )
      }
    }
    assert(!actions.slice(j).some((a) => a.move))
    path.push(
      compact(views, ({ row }) =>
        [leader(row), sprite(row, escort)].map((a) => [a.position, a.facing]),
      ),
    )
  }
  assert.deepEqual(
    path.map((a) => a.length),
    [10, 36],
  )
  assert.equal(clock.gait.length, 44)
  return { path, gait: clock.gait }
}

function background(ctx, source, rooms, game) {
  const tracks = baihePatrol(
    source,
    ctx,
    (id, a, s) => s !== 's049' && a.sState && !['e904', 'e905', 'e908'].includes(id),
  )
  const events = baiheEvents(ctx.story, game, tracks)
  const stirring = ctx.story.causes.filter((c) => animates(c, game))
  const poses = new Set()
  let i = 0,
    j = 0,
    initial
  for (const room of rooms)
    for (const { pass, row } of room) {
      while (events[i]?.order <= pass.order || events[i]?.renderId === pass.renderId) {
        const e = events[i++]
        observeBaiheActor(tracks.get(e.id), e, game)
      }
      while (stirring[j]?.order < pass.order) j++
      for (const [id, t] of tracks) {
        if (t.scene !== pass.scene) continue
        const { dir, f, drawn, key } = checkBaiheActor(t, row, pass, id, game, source)
        if (id === 'e897') {
          initial ??= (f + j) % 2
          assert.deepEqual([dir, f], [0, (initial + j) % 2], key)
          if (drawn) poses.add(f)
        }
      }
    }
  assert.equal(poses.size, 2)
  return { stirring: j, actors: tracks.size }
}

function clinic(room, awake, trio) {
  for (const { row: f, pass } of room) {
    const before = f.id < trio
    for (const [id, pos] of [
      ['e905', [1392, 584]],
      ['e908', [1456, 616]],
      ['e904', [1456, 584]],
    ]) {
      const p = sprite(f, id)
      if (p) assert.deepEqual(p.position, pos)
      if (!before && id === 'e904') assert(!p && !pass.actors.get(id).visible)
      if (before && id === 'e904' && p)
        assert.deepEqual([p.frame, p.facing], [Number(f.id >= awake), 'down'])
      if (id === 'e905' && p)
        assert.deepEqual([p.frame, p.facing], before ? [6, 'up'] : [9, 'right'])
      if (id === 'e908' && before && p) assert.deepEqual([p.frame, p.facing], [3, 'left'])
    }
    if (before && f.slots.length) {
      assert.deepEqual(
        [leader(f).position, leader(f).frame, sprite(f, escort).position, sprite(f, escort).frame],
        [[1424, 600], 6, [1376, 624], 3],
      )
    }
    if (f.id >= awake && before) {
      assert.deepEqual(f.world.camera, bedside)
      assert.deepEqual(
        ['party', escort, 'e904', 'e905', 'e908'].map((id) => sprite(f, id)?.frame),
        [6, 3, 1, 6, 3],
      )
    }
    if (before) assert(!sprite(f, 'party-member-2'))
  }
}
function restored(frames, game) {
  const positions = compact(frames, (f) => leader(f).position)
  assert(frames.some((f) => leader(f).position[0] === 1408 && leader(f).frame % 3 > 0))
  assert.deepEqual(positions, [
    [1424, 600],
    [1408, 608],
  ])
  for (const f of frames) {
    assert(empty(f) && f.lit && !f.fading && !f.backdropBlack)
    const moving = leader(f).position[0] === 1408
    const foot = leader(f).frame % 3
    if (!moving) assert.equal(foot, 0)
    const expected = [
      [2, moving ? [1408, 608] : [1424, 600], moving || !game ? 'down' : 'up', foot],
      [3, [1408, 608], 'up', 6 + foot],
      [7, moving ? [1440, 608] : [1392, 616], 'up', 6 + foot],
      [91, [1392, 584], 'right', 9],
      [138, [1456, 616], 'right', 9],
    ]
    assert.equal(f.cast.length, 5)
    assert.deepEqual(
      ['party', escort, 'party-member-2', 'e905', 'e908'].map((id) => {
        const a = sprite(f, id)
        return [a.asset, a.position, a.facing, a.frame]
      }),
      expected,
      `restored frame ${f.id}`,
    )
  }
}
export function recoveryDraws(ctx, source) {
  const { r, rows, story, fresh, reloaded } = ctx
  const game = r.engine === 'game',
    cuts = blackoutWindows(rows)
  const fades = transitions(rows, cuts, game, story)
  const witnesses = [
    witness(rows[0], r.markers.start, 'six-spirit-pill-control'),
    point(
      'courtyard-first-step',
      rows.find((f) => leader(f).position[0] !== 864),
    ),
  ]
  const { dialogues, pages, turns, message } = recoveryDialogue(ctx, source, cuts, witnesses)
  const { rooms, visible, overlays } = stage(ctx, source, rows, story, fades[2].firstLight)
  const { path, gait } = approach(ctx, rooms, fades[2].firstLight)
  const ambient = background(ctx, source, rooms, game)
  clinic(rooms[1], fades[1].firstLight, fades[2].firstLight)
  if (fresh) {
    stage(ctx, source, reloaded, fresh)
    restored(reloaded, game)
  }
  for (const [i, cut] of cuts.entries()) witnesses.push(point(`reveal-${i}`, rows[cut.to + 1]))
  witnesses.push(witness(rows.at(-1), r.markers.end, 'han-family-trio-control'))
  witnesses.sort((a, b) => a.frame - b.frame)
  return {
    shared: { path, dialogues, poses: turns.map((x) => x.slots) },
    pages,
    turns,
    message,
    ambient,
    gait,
    visible,
    overlays,
    witnesses,
    fades,
  }
}
