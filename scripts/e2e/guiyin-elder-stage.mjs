import assert from 'node:assert/strict'
import { hikeSprites, sceneryFrames } from './guiyin-hike-cast.mjs'
import { asset, cameraAt, compact, hasInk } from './story-world-frames.mjs'
import { caveStage, exposure } from './suzhou-cave-stage.mjs'
import { blackoutWindows, leader, sceneActors, windows } from './suzhou-world-draws.mjs'

export function elderCamera(row) {
  const hero = leader(row)
  if (!hero) return false
  const [x, y] = cameraAt(hero.position)
  const [cx, cy] = row.world.camera
  if (cx === x && cy === y) return true
  // Only the view from Ling'er to her fallen companions can pan.
  return (
    row.world.scene === 's067' &&
    hero.asset === 3 &&
    x === 1072 &&
    y === 872 &&
    cx > x &&
    cx <= x + 128 &&
    (cx - x) % 16 === 0 &&
    (cy - y) * 2 === cx - x
  )
}

function visible(id, row, pass, door, returnFrame, changes) {
  switch (id) {
    case 'e1340':
      return pass.order < door
    case 'e1343':
    case 'e1344':
    case 'e1345':
      return pass.order >= door
    case 'e1346':
    case 'e1347':
      return row.id >= returnFrame
    case 'e1492':
      return row.id < changes[1].light
  }
  if (Number(id.slice(1)) >= 1487 && Number(id.slice(1)) <= 1491) return row.id < changes[2].light
}

function cuts(ctx, field, game) {
  const ranges = blackoutWindows(field)
  assert.equal(ranges.length, 3)
  const masked = new Set()
  const changes = ranges.map(({ from, firstBlack, end, to }, i) => {
    const page = ctx.r.pages[[23, 27, 36][i]]
    const previous = field[from - 1],
      light = field[end + 1]
    assert(previous.lit && hasInk(previous) && previous.id >= page.sampledFrame)
    assert(light.lit && !hasInk(light) && !light.dialogueWait)
    assert.deepEqual([light.world.scene, light.world.camera], ['s077', [1056, 864]])
    const outMs = field[firstBlack].atMs - previous.atMs
    const inMs = field[to + 1].atMs - field[end].atMs
    const target = i === 0 ? 1200 : 600
    for (let j = from; j <= to; j++) {
      const row = field[j]
      masked.add(row)
      if (row.black) continue
      const leaving = j < firstBlack
      if (leaving) {
        assert(row.effects.held && !row.painted && hasInk(row))
        assert.deepEqual(row.world, previous.world)
        assert.deepEqual(row.slots, previous.slots)
      } else assert(row.lit && !row.effects.held && !row.dialogueWait && !hasInk(row))
      const fade = row.effects.paletteFade
      if (game) assert.equal(fade, leaving ? 'out' : 'in')
      else {
        const last = field[j - 1].effects.paletteFade
        if (leaving && !fade) {
          assert(!last && row.atMs - previous.atMs < 100)
          assert.equal(row.pixels, previous.pixels)
        } else assert(leaving ? fade > last : fade < last, `broken palette ramp ${row.id}`)
      }
    }
    assert(Math.abs(field[firstBlack].atMs - field[from].atMs - target) < 100, `out ${outMs}`)
    assert(Math.abs(field[to].atMs - field[end].atMs - 600) < 100, `in ${inMs}`)
    return {
      out: field[from].id,
      dark: field[firstBlack].id,
      light: light.id,
      full: field[to + 1].id,
      outMs,
      inMs,
    }
  })
  for (const row of field) {
    exposure(row, game)
    if (!masked.has(row))
      assert(row.lit && !row.fading && !row.backdropBlack, `unplanned dark frame ${row.id}`)
  }
  return changes
}

export function elderStage(ctx, source) {
  const { rows, r, story, fresh, reloaded } = ctx
  const game = r.engine === 'game'
  const combat = rows.filter((q) => q.effects.battle)
  const field = rows.filter((q) => !q.effects.battle)
  const changes = cuts(ctx, field, game)
  const [altar, clinic] = windows(field, [
    ['s067', 'day'],
    ['s077', 'day'],
  ])
  const opening = story.events.filter(
    (e) => e.kind === 'actor' && e.id === 'e1340' && e.before?.visible && !e.state.visible,
  )
  assert.equal(opening.length, 1)
  const returnFrame = altar.find((q) => q.id > combat.at(-1).id)
  assert.deepEqual(
    compact(field.filter((q) => q.lit).map((q) => asset(q.effects.music) || 0)),
    [19, 0, 33],
  )
  const config = { ...source, game, report: r, story, cameraOk: elderCamera }
  const actors = sceneActors(source.scenes)
  const active = (id, row, pass) =>
    visible(id, row, pass, opening[0].order, returnFrame.id, changes)
  const stage = caveStage({ ...config, submissions: rows }, story, [altar, clinic], actors, active)
  const [room, ward] = stage.rooms
  const entrance = room.filter((v) => v.row.id < combat[0].id)
  const aftermath = room.filter((v) => v.row.id >= returnFrame.id)
  const back = fresh
    ? caveStage(config, fresh, [reloaded], actors, (id) => id === 'e1493' || id === 'e1494')
        .rooms[0]
    : []
  for (const q of reloaded) {
    exposure(q, game)
    assert(q.lit && !q.fading && !hasInk(q) && !q.dialogueWait)
    assert.equal(asset(q.effects.music), 33)
  }
  const sprites = hikeSprites(ctx)
  const animate = (trace, visits) =>
    sceneryFrames(
      config,
      visits,
      trace,
      actors,
      sprites,
      (id) => ['e1493', 'e1494'].includes(id) || (+id.slice(1) >= 1348 && +id.slice(1) <= 1356),
    )
  const scenery = [animate(story, stage.rooms)]
  if (fresh) scenery.push(animate(fresh, [back]))
  return {
    entrance,
    aftermath,
    ward,
    back,
    field,
    changes,
    scenery,
    visible: stage.visible,
    overlays: stage.overlays,
  }
}
