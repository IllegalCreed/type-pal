import assert from 'node:assert/strict'
import { memoryDialogue } from './capital-memory-dialogue.mjs'
import { memoryPaths } from './capital-memory-paths.mjs'
import { beat, poses } from './capital-motion.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import { changeRows, leader, member } from './suzhou-world-draws.mjs'

const visits = ['s140', 's141', 's140', 's142', 's143', 's140']
const cameras = { s141: [1184, 272], s142: [320, 784], s143: [736, 448] }
const rows = (views) => views.map((v) => v.row)
const intervals = (frames, test) => changeRows(frames, test).filter(test)
const dissolving = (q) => q.effects.dither != null
const speaking = (q) => q.slots.length > 0
const coincide = (a, b) => assert.equal(a.id, b.id, `out of step at ${a.id} and ${b.id}`)
const actor = (q, id) => q.cast.find((a) => a.id === id)
const level = (frames) => frames.find((q) => !q.fading)
function delay(a, b, steps) {
  assert(a && b)
  assert(
    Math.abs(b.atMs - a.atMs - 100 * steps) < 90,
    `Displayed poses ${a.id}–${b.id}: expected ${steps} beats, saw ${b.atMs - a.atMs}ms`,
  )
}

export function memoryCamera(q) {
  const p = leader(q)?.position
  const aim =
    cameras[q.world.scene] ?? (q.world.scene === 's140' && p ? [p[0] - 160, p[1] - 112] : null)
  return (
    !!aim && q.world.camera.every((n, i) => n === aim[i]) && aim.length === q.world.camera.length
  )
}

// A visibility change synchronizes with a cut, a dissolve, or a different
// actor's pose. Check both endpoints of each exchange against its own clock
// below, including the unlit break inside the final visit to the clearing.
export function memoryPresence(parts) {
  const selected = parts.filter((a) => visits.includes(a[0].world.scene))
  assert.deepEqual(
    selected.map((a) => a[0].world.scene),
    visits,
  )
  const [clearing, web, search, change, bed, returning] = selected
  const roles = new Map()
  const mark = (frames, ...cast) => {
    for (const q of frames) roles.set(q, cast)
  }
  const waves = intervals(clearing, dissolving)
  assert.equal(waves.length, 2, 'two clearing dissolves')
  const [rise, flight] = waves
  const front = clearing.find((q) => q.id > rise.id && !dissolving(q))
  const layerChanges = new Map([[front, [['e2371', 33]]]])
  for (const q of clearing) {
    const silhouette = actor(q, 'e2372')?.frame === 8
    mark([q], 2372, 2374, 2375, ...(q.id >= flight.id ? [2376] : silhouette ? [2371] : []))
  }
  const spoken = intervals(web, speaking)
  assert.equal(spoken.length, 3)
  const rescue = web.find((q) => q.id > spoken[1].id && !speaking(q))
  const release = web.find((q) => q.id > spoken[2].id && actor(q, 'e2380'))
  assert(rescue && release, 'missing web rescue or release')
  for (const q of web)
    mark([q], 2379, 2381, ...(q.id < rescue.id || q.id >= release.id ? [2380] : []))
  mark(search, 2372, 2374, 2375, 2376, 2377, 2378)
  assert.equal(intervals(change, dissolving).length, 1, 'transformation dissolve')
  const flash = change.find(dissolving),
    human = change.find((q) => actor(q, 'e2384'))
  assert(human, 'missing human transformation')
  for (const q of change) mark([q], q.id < flash.id ? 2382 : q.id < human.id ? 2383 : 2384)
  const answer = bed.find((q) => actor(q, 'e2387'))
  assert(answer, 'missing answer at the bedside')
  for (const q of bed) mark([q], 2385, 2388, 2389, q.id < answer.id ? 2386 : 2387)
  const breaks = returning.filter((q, i) => i && q.id > returning[i - 1].id + 1)
  assert.equal(breaks.length, 1, 'missing departure of the search party')
  for (const q of returning)
    mark([q], 2374, 2375, ...(q.id < breaks[0].id ? [2373, 2376, 2377, 2378] : []))
  return { active: (id, q) => roles.get(q)?.includes(Number(id.slice(1))), layerChanges }
}

function clearing(room, game, paths) {
  const frames = rows(room)
  const [flash, change] = intervals(frames, dissolving)
  const breath = poses(room, game, 'e2372', paths.breath)
  const rise = poses(room, game, 'e2371', paths.rise)
  coincide(breath.at(-1), rise[0])
  for (const [i, n] of [3, 3, 8, 2, 2, 2, 7, 3, 3, 6].entries())
    delay(breath[i + 1], breath[i + 2], n)
  assert(
    frames.some(
      (q) =>
        q.id > breath[11].id &&
        q.id < breath[12].id &&
        q.slots.some(
          (a) => a.speaker === (game ? '酒剑仙∶' : 'name.jiu-jianxian') && a.portrait === null,
        ),
    ),
  )
  beat(breath, 12, 14, 200)
  const start = frames.find((q) => q.id > flash.id && !dissolving(q))
  beat([start, ...rise.slice(1), change], 0, rise.length)
  const moving = frames.find((q) => q.id > change.id && !dissolving(q))
  const flight = poses(room, game, 'e2376', paths.flight[0])
  coincide(flight[0], change)
  beat([moving, ...flight.slice(1)], 0, flight.length - 1)
}
// L22225 opens a 36-tick interval. Game's 0x11 tests the one-based
// object ID against the global clock on every visit, including the first.
// Reforge instead authors a 200ms lead-in on its local timeline.
function approach(causes, start, heads, path) {
  const commands = causes.filter((q) => q.scene === 's141' && q.phase === 'command')
  const waits = commands.filter((q) => q.ip === 22225)
  assert.equal(waits.length, 1)
  const visits = commands.filter((q) => q.ip === 22189)
  let step = 0
  for (const [i, q] of visits.entries()) {
    assert.equal(q.actor, 2379)
    assert.equal(q.tick, waits[0].tick + i + 1)
    assert.deepEqual(q.poses.e2379.state.position, path[step].slice(0, 2))
    assert(step < 16)
    if (((q.actor + 1) & 1) !== (q.tick & 1)) delay(start, heads[++step], i + 1)
  }
  assert.equal(step, 16)
  beat(heads, 1, 16, 200)
}
function rescue(room, game, paths, causes) {
  const frames = rows(room)
  const start = level(frames)
  const voice = intervals(frames, speaking)
  const hush = voice.map((t) => frames.find((q) => q.id > t.id && !speaking(q)))
  const j = poses(room, game, 'e2379', paths.scholar)
  const w = poses(room, game, 'e2380', paths.web)
  const spider = poses(room, game, 'e2381', [
    paths.pose(2381),
    [1320, 356, 3, 7],
    [1316, 354, 3, 6],
  ])
  if (game) approach(causes, start, j, paths.scholar)
  else beat([start, ...j.slice(1, 17)], 0, 16, 200)
  delay(start, j[17], 36)
  delay(j[17], voice[0], 4)
  delay(hush[0], j[18], 5)
  beat(j, 18, 22)
  delay(hush[0], voice[1], 12)
  delay(hush[1], spider[1], 5)
  delay(spider[1], spider[2], 3)
  delay(spider[2], j[23], 1)
  delay(j[23], j[24], 1)
  delay(j[24], voice[2], 1)
  delay(hush[2], j[25], 8)
  delay(j[25], j[26], 1)
  delay(j[26], w[16], 2)
  for (const [i, t] of [1, 2, 8, 12, 13, 19, 23, 24, 30, 34, 35].entries())
    delay(start, w[i + 1], t)
  for (const [i, t] of [1, 5, 6, 12].entries()) delay(hush[0], w[i + 12], t)
  beat(w, 16, w.length - 1)
}
function shape(room, game, paths) {
  const frames = rows(room)
  const fall = poses(room, game, 'e2382', paths.fall)
  beat([level(frames), ...fall.slice(1)], 0, 30)
  const form = (n, dirs) => dirs.map((d) => [480, 896, d, d * n])
  const flash = frames.find(dissolving)
  const wing = poses(room, game, 'e2383', form(1, [0, 1, 3, 0, 1, 2, 3]))
  const human = poses(room, game, 'e2384', form(3, [0, 1, 2, 3, 0]))
  delay(fall.at(-1), flash, 8)
  coincide(wing[0], flash)
  delay(wing[1], wing[2], 6)
  delay(wing[2], wing[3], 6)
  delay(wing[3], wing[4], 7)
  beat([...wing.slice(4), ...human], 0, 7)
}
function medicine(room, game, { pose }) {
  const frames = rows(room)
  const [voice, mother] = intervals(frames, speaking)
  const hush = frames.find((q) => q.id > voice.id && !speaking(q))
  const sick = poses(room, game, 'e2385', [pose(2385), [912, 552, 0, 0]])
  poses(room, game, 'e2386', [pose(2386)])
  const girl = poses(room, game, 'e2387', [pose(2387), [912, 568, 0, 0]])
  const lord = poses(room, game, 'e2388', [pose(2388), [832, 576, 3, 9], pose(2388)])
  const lady = poses(room, game, 'e2389', [pose(2389), [864, 592, 1, 3], pose(2389)])
  for (const i of [1, 2]) coincide(lord[i], lady[i])
  delay(hush, sick[1], 8)
  delay(sick[1], lord[1], 6)
  delay(lord[1], lord[2], 8)
  delay(lord[2], mother, 4)
  delay(girl[0], girl[1], 2)
  delay(
    girl[1],
    frames.find((q) => q.slots.some((a) => a.slot === 'bottom')),
    2,
  )
}
function departure(room, game, paths) {
  const frames = rows(room)
  const first = frames.findIndex((q, i) => i && q.id > frames[i - 1].id + 1)
  const before = room.slice(0, first),
    after = room.slice(first)
  const flight = poses(before, game, 'e2376', paths.flight[2])
  beat([level(frames), ...flight.slice(1)], 0, flight.length - 1)
  for (const [i, plan] of paths.search.entries()) poses(before, game, `e${2377 + i}`, [plan.at(-1)])
  poses(before, game, 'e2373', [paths.pose(2373)])
  poses(before, game, 'e2374', [paths.pose(2374)])
  const lin = poses(before, game, 'e2375', [paths.pose(2375), [1360, 1304, 0, 0]])
  coincide(lin[1], flight[40])
  const master = poses(after, game, 'e2374', [
    [1312, 1296, 0, 0],
    [1312, 1296, 1, 3],
    [1312, 1296, 3, 9],
    [1312, 1296, 1, 3],
  ])
  const friend = poses(
    after,
    game,
    'e2375',
    [0, 1, 3, 1].map((n) => [1364, 1336, n, n]),
  )
  delay(friend[2], master[1], 6)
  return [flight[48], friend[3]]
}
export function memories(ctx, source, rooms, exitPhase) {
  const game = ctx.r.engine === 'game'
  const paths = memoryPaths(ctx, source)
  const [one, web, two, change, bed, three] = rooms
  assert.deepEqual(
    rooms.map((a) => a[0].row.world.scene),
    visits,
  )
  for (const room of [one, two])
    for (const n of [2374, 2375]) poses(room, game, `e${n}`, [paths.pose(n)])
  clearing(one, game, paths)
  rescue(web, game, paths, ctx.story.causes)
  poses(two, game, 'e2372', [paths.breath.at(-1)])
  const start = level(rows(two))
  for (const [i, plan] of [paths.flight[1], ...paths.search].entries()) {
    const p = poses(two, game, `e${2376 + i}`, plan)
    beat([start, ...p.slice(1)], 0, p.length - 1)
  }
  shape(change, game, paths)
  medicine(bed, game, paths)
  const [turn, stop] = departure(three, game, paths)
  const origin = [1344, 1328, 3, 9]
  for (const [i, room] of rooms.entries()) {
    const memory = visits[i] !== 's140'
    for (const { row: q } of room) {
      const fx = q.effects
      assert(!q.cinematic && !fx.battle && !fx.shake && !fx.wave, `unexpected overlay at ${q.id}`)
      if (game) assert.deepEqual([fx.paletteNumber, fx.nightPalette], [memory ? 5 : 0, false])
      else assert.deepEqual(fx.tint, memory ? [255, 230, 102] : [255, 255, 255])
      assert.deepEqual(
        q.cast.filter((a) => member(a.id)).map((a) => [a.id, a.asset]),
        memory ? [] : [['party', 2]],
        `memory party ${q.id}`,
      )
    }
    if (i !== 5) poses(room, game, 'party', [origin])
  }
  // L21898 places Li without stepping. Game carries the settled L21833
  // phase through the memories. Reforge starts a new formation at s140.
  // The camera moves and turns before L22080 consume no walking ticks.
  assert(exitPhase === 0 || exitPhase === 2)
  const stride = game ? exitPhase : 0
  const leaderPath = poses(three, game, 'party', [
    origin,
    [1344, 1328, 0, 0],
    origin,
    [1344, 1328, 1, 3],
    [1336, 1324, 1, 3 + cycle[stride + 1]],
    [1328, 1320, 1, 3],
  ])
  coincide(leaderPath[1], turn)
  coincide(leaderPath[5], stop)
  delay(leaderPath[4], leaderPath[5], 1)
  const op = script(source.commands)
  assert.deepEqual(op(21898, 70), [42, 83, 0])
  assert.deepEqual(op(21899, 21), [3, 0, 0])
  assert.deepEqual(op(22080, 122), [41, 82, 1])
  for (const [ip, x, y] of [
    [22224, 42, 24],
    [22276, 15, 56],
    [22298, 28, 35],
  ])
    assert.deepEqual(op(ip, 127), [x, y, -1])
  for (const ip of [21985, 21993]) assert.deepEqual(op(ip, 127), [0, 0, 0])
  for (const ip of [22223, 22275, 21982, 21990])
    assert.equal(source.commands[ip].paletteIndex, ip > 22000 ? 5 : 0)
  return {
    pages: memoryDialogue(ctx, source, rooms),
    flight: paths.flight.map((p) => p.length),
    rescue: paths.web.length,
    fall: paths.fall.length,
  }
}
