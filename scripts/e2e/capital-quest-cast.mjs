import assert from 'node:assert/strict'
import { destination, originalClock, quadrant, walkEvents } from './suzhou-city-paths.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { changeRows, directions, leader, pixel } from './suzhou-world-draws.mjs'
import { actorDraws } from './yangzhou-field-cast.mjs'

const tea = 'e2293'
export function attendant(ctx, src, views, first) {
  const game = ctx.r.engine === 'game'
  const route = src.commands.slice(16181, 16197).flatMap((c, i) => {
    assert([9, 17].includes(c.opcode))
    return c.opcode === 17 ? [{ ip: 16181 + i, to: destination(c.operands) }] : []
  })
  return views.flatMap((view, i) => {
    const story = i ? ctx.fresh : ctx.story,
      start = i ? ctx.save : JSON.parse(ctx.original)
    const waits = walkEvents(story, tea)
    const room = view.rooms
      .filter((r) => r[0].pass.scene === 's131')
      .flat()
      .filter((v) => v.pass.actors.get(tea).visible)
    if (!room.length) {
      assert(!waits.length)
      return []
    }
    const gameState = start.gs?.npcs.find((a) => a.id === 2293) ?? start.gs?.allEventObjects[2293]
    const saved = start.sceneRuntime?.s131?.entities[tea]
    const initial = start.world?.script.entityPos.s131?.[tea]
    if (game) {
      const calls = story.causes.filter(
        (c) => c.phase === 'command' && c.channel === 'auto' && c.actor === 2293,
      )
      originalClock({ commands: src.commands, story, scene: 's131' }, tea, calls, gameState)
      assert(calls.length)
    }
    let pos = game
      ? [gameState.x, gameState.y]
      : initial
        ? pixel([initial.col, initial.row, initial.height], false)
        : [1504, 864]
    let dir = directions.indexOf(gameState?.facing ?? saved?.facing ?? 'left')
    let phase = gameState?.scriptedFrame ?? saved?.motion?.gait?.phase ?? saved?.fixedFrame ?? 0
    const frames = start.sceneRuntime?.s131?.automatic[tea]?.cursor.resume?.frames
    const cursor = frames?.at(-1)?.index ?? 0
    const restored = gameState?.autoCursor?.ip ?? 16181
    const legIndex = game
      ? route.findIndex((p) => p.ip >= restored)
      : (frames?.length === 2 ? 2 : 0) + Math.ceil(cursor / 2)
    let k = 0,
      leg = legIndex < 0 || legIndex === route.length ? 2 : legIndex,
      cross = 0
    for (const v of room) {
      while (waits[k]?.order < v.pass.order) {
        const move = waits[k++]
        const [x, y] = route[leg].to,
          dx = x - pos[0],
          dy = y - pos[1]
        if (game) assert.equal(move.state.autoIp, route[leg].ip)
        assert.deepEqual(pixel(move.before.position, game), pos)
        assert(Math.abs(dx) === 2 * Math.abs(dy) && dy)
        const expected = [pos[0] + Math.sign(dx) * 4, pos[1] + Math.sign(dy) * 2]
        assert.deepEqual(pixel(move.state.position, game), expected, `${tea} at ${move.tick}`)
        pos = expected
        dir = quadrant(dx, dy)
        if (pos[0] === x) {
          leg = leg + 1 === route.length ? 2 : leg + 1
          phase = 0
        } else phase = (phase + 1) % 4
      }
      const visible = checkPose(v, game, tea, pos, dir, dir * 3 + cycle[phase % 4])
      if (visible) cross++
      if (first && v.row.slots.length && visible) {
        assert.deepEqual([pos, dir, phase], [[1184, 848], 0, 0])
        assert.deepEqual(leader(v.row).position, [1136, 856])
      }
    }
    if (first && !i) assert(cross >= 30 && leg >= 3 && k >= 120)
    return [{ moves: k, visible: cross }]
  })
}

// L17579 walks from the room in six alternating beats. L17580 turns
// her towards Li before the first word. She stays there across save/load.
function doorway(room, first) {
  const actor = (q) => q.row.cast.find((a) => a.id === 'e2294')
  const shown = room.filter(actor)
  const steps = changeRows(shown, (q) => [actor(q).position, actor(q).frame])
  const expected = first
    ? Array.from({ length: 7 }, (_, n) => [256 + n * 8, 768 + n * 4, 'right', 9 + cycle[n % 4]])
    : []
  expected.push([304, 792, 'down', 0])
  assert.deepEqual(actorDraws(room, 'e2294'), expected)
  if (!first) return expected
  assert.equal(steps.length, 8)
  for (const [k, q] of steps.entries()) {
    const t = k === 0 ? 0 : k === 7 ? 1200 : k * 200 - 100
    assert(Math.abs(q.row.atMs - steps[0].row.atMs - t) < 90, `doorway beat ${k}`)
    assert(!q.row.slots.length)
  }
  const firstInk = shown.find((q) => q.row.slots.length)
  assert(Math.abs(firstInk.row.atMs - steps[0].row.atMs - 1400) < 95)
  const turns = changeRows(room, (q) => [leader(q.row).position, leader(q.row).facing])
  const last = turns.slice(-3)
  assert.deepEqual(
    last.map((q) => [...leader(q.row).position, leader(q.row).facing, leader(q.row).frame]),
    [
      [272, 808, 'down', 0],
      [272, 808, 'right', 9],
      [272, 808, 'up', 6],
    ],
  )
  for (const [i, q] of last.entries())
    assert(Math.abs(steps[0].row.atMs - q.row.atMs - 800 + i * 100) < 90)
  return expected
}
export function household(ctx, src, views, first) {
  const game = ctx.r.engine === 'game'
  const corridor = views[0].rooms.filter((room) => room[0].pass.scene === 's131')
  const lady = doorway(first ? corridor[1] : corridor[0], first)
  const suite = views[0].rooms.find((room) => room[0].pass.scene === 's134')
  const girl = attendant(ctx, src, views, first)
  const family = Object.fromEntries(
    ['e2318', 'e2319', 'e2320', 'e2321'].map((id) => [id, actorDraws(suite, id)]),
  )
  assert.deepEqual(
    family,
    first
      ? {
          e2318: [[480, 272, 'down', 0]],
          e2319: [[432, 296, 'up', 2]],
          e2320: [],
          e2321: [],
        }
      : {
          e2318: [],
          e2319: [],
          e2320: [[512, 304, 'down', 0]],
          e2321: [
            [496, 296, 'right', 9],
            [496, 296, 'down', 0],
            [496, 296, 'right', 9],
            [496, 296, 'down', 0],
          ],
        },
  )
  const { outside, dance, flash } = hallCast(views, src, game, first)
  if (first) assert.deepEqual(actorDraws(views[1].rooms[0], 'e2294'), [[304, 792, 'down', 0]])
  return { shared: { lady, family, outside, dance }, girl, flash }
}

export function hallCast(views, src, game, first) {
  const gate = views[0].rooms.find((room) => room[0].pass.scene === 's100')
  const outside = actorDraws(gate, 'e1823')
  assert.deepEqual(outside, [[944, 1016, 'up', 2], ...(first ? [] : [[944, 1016, 'right', 3]])])
  const flash = [],
    dance = []
  for (const { rooms } of views)
    for (const room of rooms) {
      const scene = room[0].pass.scene
      if (scene === 's130') {
        const frames = actorDraws(room, 'e2267')
        assert(
          frames.length > 2 &&
            frames.every(
              ([x, y, d, f], i) =>
                x === 832 &&
                y === 1104 &&
                d === 'down' &&
                [0, 1].includes(f) &&
                (!i || f !== frames[i - 1][3]),
            ),
        )
        flash.push(frames.length)
        dance.push(...actorDraws(room, 'e2277'))
      }
      if (scene === 's108') for (const q of room) checkPose(q, game, 'e2000', [800, 1408], 3, 9)
    }
  // At the right edge, only e2277 is exposed while descending. Original
  // script resumes at L17127 and paints L17132 on the fourth outward step.
  assert.equal(src.commands[17132].opcode, 20)
  assert.deepEqual(dance, first ? [] : [[960, 1136, 'down', src.commands[17132].operands[0]]])
  return { outside, dance, flash }
}
