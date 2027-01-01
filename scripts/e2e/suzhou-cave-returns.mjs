import assert from 'node:assert/strict'
import { nextBeatContact } from './hostile-entry-beat.mjs'
import { asset, cameraAt, foot } from './story-world-frames.mjs'
import { exposure, returnLighting, waveField } from './suzhou-cave-stage.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import { directions, leader } from './suzhou-world-draws.mjs'

// The sampler reads the centre of each 5x5 block. A live pose can change
// during the ramp (e.g. e733 on release). Require monotone light at every
// sample outside an actual change of sprite, including the first full frame.
function changingPose(world, prior, index) {
  const [cx, cy] = world.camera
  const x = cx + (index % 64) * 5 + 2,
    y = cy + Math.floor(index / 64) * 5 + 2
  return world.cast.some(
    ({ id, frame, rect: [left, top, w, h] }) =>
      prior.cast.find((a) => a.id === id)?.frame !== frame &&
      x >= left &&
      x < left + w &&
      y >= top &&
      y < top + h,
  )
}
// A 320-wide row is circularly shifted before sprites. A fixed screen
// sample may therefore see a different map column on the next tick. Use
// the offset of the source column, not the tick id, as its comparison key.
function waveOffset(row, y) {
  const wave = row.effects.fieldMotion?.wave
  assert(wave && wave[0] === 2, 'missing cave wave draw phase')
  const phase = (wave[1] + y) % 32
  const n = (phase % 16) + 1
  const shift = Math.trunc((n * (64 - 4 * n) * wave[0]) / 256)
  return phase < 16 ? shift : -shift
}
function brightness(rows, incoming, key) {
  const pool = incoming && waveField(rows[0].world?.scene)
  const previous = pool ? Array.from({ length: 40 }, () => new Map()) : null
  if (pool) assert(rows[0].black, key)

  assert(new Set(rows.map((row) => row.pixels)).size >= 3, key)
  for (let i = 1; i < rows.length; i++) {
    const b = rows[i]
    let a = rows[i - 1]
    for (let n = 0; n < b.image.luma.length; n++) {
      if (previous && n % 64 === 0) {
        const line = n / 64
        const source = waveOffset(b, 5 * line + 2)
        const seen = previous[line]
        // The entire row was black before its source column was first lit.
        a = seen.get(source) ?? rows[0]
        seen.set(source, b)
      }
      const delta = b.image.luma[n] - a.image.luma[n]
      if (incoming ? delta >= 0 : delta <= 0) continue
      assert(
        incoming && (changingPose(a.world, b.world, n) || changingPose(b.world, a.world, n)),
        key,
      )
    }
  }
}

function background({ effects: fx, cinematic }, game, key, scene, route) {
  assert(!fx.battle && !cinematic && !fx.dither && !fx.shake, key)
  // The held battle output is copied, never recomposed. Game has already
  // restored the field register. Reforge reports the draw, not that register.
  if (waveField(scene)) {
    assert.deepEqual(
      [fx.wave, fx.fieldMotion?.shift, fx.fieldMotion?.wave],
      [game ? 2 : 0, 0, null],
      key,
    )
  } else assert(!fx.wave, key)
  if (game)
    assert.deepEqual([fx.paletteNumber, fx.nightPalette], [0, returnLighting(scene, route)], key)
  else
    assert.deepEqual(fx.tint, returnLighting(scene, route) ? [117, 229, 255] : [255, 255, 255], key)
}

// In Reforge the enemy's post-victory dialog occupies the captured
// background after battle ownership ends. The 1400 ms hold precedes
// the return fade. Game keeps this line in its last battle composite.
function narration(rows, events, closing, request, hidden, route) {
  const key = `cave reward ${request.id}`
  const start = events.find(
    (e) =>
      e.kind === 'script-op' &&
      e.op === 'dialog' &&
      e.atMs > request.menu &&
      e.atMs <= rows[closing + 1].atMs,
  )
  if (!start) return closing
  // The item command can leave a single unmodified battle image on
  // screen before the dialog instruction executes.
  let cursor = closing
  if (rows[closing].atMs < start.atMs) {
    const row = rows[closing]
    background(row, false, key, request.scene, route)
    assert(
      !row.painted && !row.world && !row.fading && !row.black && !row.effects.victoryReturn,
      key,
    )
    assert.deepEqual([row.pixels, row.slots, row.marks], [rows[closing - 1].pixels, [], []], key)
    hidden.add(row)
    cursor++
  }
  const first = rows[cursor]
  const end = events.find((e) => e.kind === 'defeated-script-end' && e.order > start.order)
  assert(
    start.scene === request.scene &&
      end &&
      end.atMs - start.atMs >= 1400 &&
      end.atMs - start.atMs < 1500,
    key,
  )
  const limit = rows.findIndex((q, i) => i >= closing && q.effects.victoryReturn)
  assert(limit > cursor && rows[limit - 1].atMs <= end.atMs && end.atMs <= rows[limit].atMs, key)
  assert.deepEqual(
    first.slots.map((s) => s.ids),
    [start.rows.map((r) => r.text)],
    key,
  )
  for (let i = cursor; i < limit; i++) {
    const row = rows[i]
    background(row, false, key, request.scene, route)
    assert(!row.painted && !row.world && !row.fading && !row.black, key)
    assert.deepEqual(
      [row.slots, row.marks, row.pixels],
      [first.slots, first.marks, first.pixels],
      key,
    )
    hidden.add(row)
  }
  return limit
}

// Both return paths fade through black. A native hostile owns a separate
// curtain in Reforge, so check the actual sampled light on both sides.
function fieldReturn(rows, game, closing, request, hidden, route) {
  const { id, scene, position } = request
  const key = `cave return ${id}`
  const map = rows.findIndex((row, i) => i >= closing && row.painted)
  const first = rows.findIndex((row, i) => i >= map && row.lit)
  const done = rows.findIndex((row, i) => i >= first && !row.fading && !row.effects.victoryReturn)
  assert(closing < map && rows[map].black && map < first && first < done, key)
  const hostile = rows[closing].effects.victoryReturn
  const outMs = rows[map].atMs - rows[closing].atMs
  const inMs = rows[done].atMs - rows[map].atMs
  assert(Math.abs(outMs - 600) < 100 && Math.abs(inMs - 600) < 100, key)
  for (let i = closing; i <= done; i++) {
    const r = rows[i],
      fx = r.effects
    // The held final battle composite can still contain the last loot line.
    const kept = game && i < map ? rows[closing - 1] : null
    assert.deepEqual([r.slots, r.marks], [kept?.slots ?? [], kept?.marks ?? []], key)
    if (i >= map) exposure(r, game, route)
    else background(r, game, key, scene, route)
    if (i < done) hidden.add(r)
    if (i < map) {
      assert(!r.painted && !r.world, key)
      if (game) assert(fx.caller === 41128 && fx.held && fx.paletteFade === 'out', key)
      else assert(hostile ? fx.victoryReturn : fx.held, key)
    } else {
      assert(r.painted && r.black === i < first, key)
      assert.deepEqual([r.world.scene, r.world.camera], [scene, cameraAt(foot(position))], key)
      if (i < done)
        assert(game ? fx.paletteFade === 'in' : hostile ? fx.victoryReturn : r.fading, key)
    }
  }
  brightness(rows.slice(closing, map + 1), false, key)
  brightness(rows.slice(map, done + 1), true, key)
  return { firstLight: rows[first].id, end: rows[done].id, outMs, inMs }
}

// A blocked player can still turn and a pursuer can still advance on
// the same tick. A missing player displacement alone cannot prove that
// contact pre-empted the field clock. Use the chase commit and the real
// held key before the tick, independently of the resulting party frame.
export function stationaryContact(story, lock, id, position) {
  const { sceneVisit, tick } = lock
  const chase = story.events.filter(
    (e) =>
      e.kind === 'actor' &&
      e.id === id &&
      e.sceneVisit === sceneVisit &&
      e.tick === tick &&
      e.source === 'commit:meta.entity.pos' &&
      e.order < lock.order,
  )
  if (!chase.length) return { preempt: true }
  assert.equal(chase.length, 1, 'ambiguous hostile landing')
  const [{ before, state, order }] = chase
  const distance = ([x, y]) => Math.max(Math.abs(x - position[0]), Math.abs(y - position[1]))
  assert(
    distance(before.position) >= 1.5 && distance(state.position) <= 1,
    'illegal post-step contact',
  )
  const beat = story.causes.find(
    (c) =>
      c.phase === 'cadence' &&
      c.sceneVisit === sceneVisit &&
      !c.frozen &&
      c.after.tick === tick &&
      c.before.tick < tick &&
      c.order < order,
  )
  assert(beat, 'missing live contact beat')
  const held = story.inputs.findLast((q) => q.order < beat.order && q.key.startsWith('Arrow'))
  if (!held || held.type === 'keyup') return { preempt: false }
  assert.deepEqual([held.type, held.trusted, held.repeat], ['keydown', true, false])
  const blockedFacing = directions.indexOf(held.key.slice(5).toLowerCase())
  assert(blockedFacing >= 0)
  return { preempt: false, blockedFacing }
}

export function caveBattles(config, rows, events, sources) {
  const { story, game } = config
  const requests = events.filter((e) => e.kind === 'cave-victory-request')
  const hidden = new Set()
  const controls = story.events.filter((e) => e.kind === 'control')
  assert.equal(requests.length, config.report.encounters.length, 'missing victory request')
  const moves = story.events.filter(
    (e) => e.kind === 'actor' && e.id === 'party' && e.source === 'commit:player.input',
  )
  const contacts = events.filter((e) => e.kind === 'cave-contact')
  const starts = rows.flatMap((q, i) =>
    q.effects.battle && !rows[i - 1]?.effects.battle ? [i] : [],
  )
  assert.equal(starts.length, requests.length, 'unexpected cave encounters')
  const fights = requests.map((request, i) => {
    const { id, scene, position, menu } = request
    const entry = starts[i],
      before = rows[entry - 1],
      pass = story.worldRenders.findLast((p) => p.atMs <= before.atMs)
    const closing = rows.findIndex((r, j) => j > entry && !r.effects.battle)
    const key = `battle contact ${id}`
    assert(
      before.lit &&
        !before.fading &&
        !before.slots.length &&
        !before.marks.length &&
        closing > entry,
      key,
    )
    assert(before.atMs <= menu && menu <= rows[closing].atMs, key)
    assert.deepEqual([before.world.scene, leader(before).position], [scene, foot(position)], key)
    const actor = sources.get(scene).get(id)
    const enemy = before.cast.find((a) => a.id === id)
    assert(enemy, key)
    const [x, y] = enemy.position
    const [px, py] = leader(before).position
    assert(Math.abs(x - px) + 2 * Math.abs(y - py) < (actor.triggerMode - 4) * 32 + 16, key)
    const visit = pass.sceneVisit
    const lock = controls.findLast((e) => e.order < pass.order)
    let clock = { preempt: false }
    // A preempting hostile can reserve the next world beat before a
    // further field pass. In that case only accept the untouched prior
    // image and attribute preemption to the lock, never the move.
    if (!game && lock?.state && actor.nSpriteFrames === 0) {
      clock = nextBeatContact({
        story,
        events,
        before,
        next: rows[entry],
        pass,
        request,
        actor,
        prior: lock,
      })
    } else {
      assert(lock?.sceneVisit === visit && !lock.state, key)
    }
    if (!game && !lock.state) {
      const contact = contacts.find((e) => e.id === id)
      assert(contact?.atMs <= before.atMs, key)
      assert.deepEqual([contact.scene, contact.position], [scene, position], key)
      if (contact.enemyTeamId && !moves.some((e) => e.sceneVisit === visit && e.tick === lock.tick))
        clock = stationaryContact(story, lock, id, position)
    }
    for (let k = entry; k < closing; k++) hidden.add(rows[k])
    const fade = game ? closing : narration(rows, events, closing, request, hidden, config.lighting)
    const reveal = fieldReturn(rows, game, fade, request, hidden, config.lighting)
    return {
      id,
      actor,
      visit,
      tick: pass.tick,
      turn: pass.order,
      ...clock,
      before: before.id,
      entry: rows[entry].id,
      closing: rows[closing].id,
      fade: rows[fade].id,
      ...reveal,
    }
  })
  assert.equal(new Set(fights.map((q) => q.id)).size, fights.length, 'repeated cave battle')
  const defeated = new Map(fights.map((f) => [f.id, f.firstLight]))
  const active = (id, row) => !defeated.has(id) || row.id < defeated.get(id)
  return { fights, hidden, active }
}

export function caveMusic(config, events, rows, fights) {
  const { game, commands } = config,
    op = script(commands)
  const field = op(9673, 0x43)[0],
    battle = op(9672, 0x45)[0]
  const tracks = events.filter((e) => e.kind.startsWith('music-'))
  const live = config.report.mode === 'continuous'
  const start = live ? -1 : game ? 2 : 0
  const music = [field, ...fights.flatMap(() => [battle, 3, field])]
  const expected = [
    ...(game && !live
      ? [
          ['music-start', 4],
          ['music-stop', 4],
        ]
      : []),
    ...(live ? [] : [['music-start', field]]),
    ...fights.flatMap(() => [
      ['music-stop', field],
      ['music-start', battle],
      ['music-start', 3],
      ['music-start', field],
    ]),
  ]
  assert.deepEqual(
    tracks.map((e) => [e.kind, e.track, e.context]),
    expected.map(([kind, track]) => [kind, track, 'running']),
    'cave music',
  )
  // The field register survives battle. Independently check submission of
  // the actual tracks, including the first unlock of the browser audio context.
  for (const row of rows) assert.equal(asset(row.effects.music), field, `field music at ${row.id}`)
  const first = rows[0],
    at = (id) => rows[id - first.id].atMs
  const unlocked = game
    ? first
    : rows.find((row) => row.lit && leader(row).position[0] < leader(first).position[0] - 16)
  if (!live) assert(tracks[start].atMs <= unlocked.atMs, 'late cave music')
  const gestures = events.filter((e) => e.kind === 'cave-audio-gesture')
  assert.deepEqual(
    gestures.map((e) => e.trusted),
    game || live ? [] : [true],
  )
  if (!game && !live) {
    const firstStep = events.find((e) => e.kind === 'move')
    assert(gestures[0].atMs >= first.atMs && gestures[0].order < firstStep.order)
    assert(tracks[start].order < firstStep.order, 'cave music must start before moving')
  }
  for (const e of events) {
    if (e.kind !== 'sfx-request' && e.kind !== 'sfx-start') continue
    assert(
      fights.some((f) => at(f.entry) <= e.atMs && e.atMs < at(f.closing)),
      'unexpected cave field sound',
    )
  }
  for (const [i, f] of fights.entries()) {
    const [off, song, result, back] = tracks.slice(start + 1 + i * 4)
    const request = config.report.encounters[i]
    assert(
      at(f.before - 1) < off.atMs &&
        off.atMs <= at(f.entry) &&
        off.atMs < song.atMs &&
        song.atMs <= request.menu &&
        request.menu < result.atMs &&
        result.atMs < back.atMs &&
        back.atMs < at(f.firstLight),
      `battle music ${f.id}`,
    )
  }
  return music
}
