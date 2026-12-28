import assert from 'node:assert/strict'
import { walkPoses } from './capital-motion.mjs'
import { objectState } from './mountain-dialogue.mjs'
import { script } from './suzhou-tournament-stage.mjs'

// The three cuts to the clearing share one set of actors. The initial
// pose comes from the original object table, never the candidate drawing.
function opening(ctx, { scenes, commands }) {
  const updates = commands
    .slice(21898, 22339)
    .filter((q) => q.opcode === 73)
    .map((q) => [q.operands[0] - 1, q.operands[1]])
  assert.deepEqual(updates, [
    [2371, 1],
    [2371, 0],
    [2376, 1],
    [2377, 1],
    [2378, 1],
    [2372, 0],
    [2373, 1],
    [2376, 0],
    [2373, 0],
    [2377, 0],
    [2378, 0],
    [2380, 0],
    [2380, 1],
    [2382, 0],
    [2383, 1],
    [2383, 0],
    [2384, 1],
    [2386, 0],
    [2387, 1],
  ])
  const states = new Map(updates)
  const before = JSON.parse(ctx.original)
  const actors = new Map()
  for (const [scene, entry] of Object.entries({
    s140: 21898,
    s141: 22223,
    s142: 22275,
    s143: 22298,
  })) {
    const doc = scenes[scene]
    assert.equal(doc.onEnterLabel, `L_${entry}`)
    for (const e of doc.eventObjects) {
      const { id, sState } = e
      assert.equal(objectState(before, scene, id, sState), sState, `initial e${id}`)
      const end = states.get(id) ?? sState
      assert.equal(objectState(ctx.save, scene, id, sState), end, `saved e${id}`)
      actors.set(id, e)
    }
  }
  assert.equal(actors.size, 19)
  for (const [id, ip] of [
    [2376, 22121],
    [2377, 22370],
    [2378, 22372],
    [2379, 22189],
    [2380, 22193],
    [2382, 22267],
    [2384, 22270],
  ])
    assert.equal(actors.get(id).autoLabel, `L_${ip}`)
  return (id) => {
    const a = actors.get(id)
    return [a.x, a.y, a.direction, a.direction * a.nSpriteFrames + a.currentFrameNum]
  }
}

// 0x10/11 snap to the destination on the last stride. Intermediate
// frames use the actor's own two-wing or three-stride cycle.
function walk(path, op, ip, wing = false, slow = false) {
  const [c, r, h] = op(ip, slow ? 17 : 16)
  const tx = c * 32 + h * 16,
    ty = r * 16 + h * 8
  const [x, y] = path.at(-1)
  const dx = tx - x,
    dy = ty - y
  assert.equal(Math.abs(dx), Math.abs(dy) * 2)
  const d = dx > 0 ? (dy > 0 ? 3 : 2) : dy > 0 ? 0 : 1
  const step = slow ? 4 : 6,
    n = Math.floor(Math.abs(dx) / step)
  const poses = walkPoses(n - 1, x, y, Math.sign(dx) * step, (Math.sign(dy) * step) / 2, d)
  if (wing) for (const [i, p] of poses.entries()) p[3] = 2 * d + ((i + 1) % 2)
  path.push(...poses, [tx, ty, d, d * (wing ? 2 : 3)])
}

// 0x6c moves and animates. 0x87 only beats the wings. 0x0f sets a
// local frame. A cut can interrupt the path between two such commands.
function fly(path, commands, ip, count) {
  const op = script(commands)
  const end = path.length + count
  while (path.length < end) {
    const [x, y, d, f] = path.at(-1)
    const k = commands[ip].opcode
    if (k === 16) walk(path, op, ip, true)
    else if (k === 15) {
      const [direction, frame] = op(ip, k)
      path.push([x, y, direction, 2 * direction + frame])
    } else {
      assert(k === 108 || k === 135, `unexpected wing cue at L_${ip}`)
      const [target, dx, dy] = op(ip, k)
      assert.equal(target, k === 108 ? -1 : 0)
      path.push([x + dx, y + dy, d, 2 * d + 1 - (f % 2)])
    }
    ip++
    if (commands[ip].op === 'goto') {
      assert.equal(commands[ip].to, `L_${ip - 1}`)
      ip--
    }
  }
  assert.equal(path.length, end)
  return path
}

export function memoryPaths(ctx, source) {
  const { commands } = source,
    op = script(commands)
  const pose = opening(ctx, source)
  const frames = commands
    .slice(22341, 22369)
    .filter((q) => q.opcode === 20)
    .map((q) => q.operands[0])
  assert.deepEqual(frames, [1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1, 0])
  assert.deepEqual(op(21929, 36), [2373, 22341, 0])
  assert.deepEqual(op(21949, 22), [2373, 0, 8])
  const breath = [pose(2372), ...[...frames, 8].map((f) => [1408, 1360, 0, f])]
  assert.deepEqual(op(21972, 126), [2372, 33, 0])
  assert.deepEqual(op(21973, 36), [2372, 22118, 0])
  const [target, dx, dy] = op(22118, 125)
  assert.equal(target, -1)
  const [x, y, d, f] = pose(2371)
  const rise = Array.from({ length: op(21974, 9)[0] }, (_, i) => [x + i * dx, y + i * dy, d, f])
  const n = op(21978, 9)[0],
    m = op(21986, 9)[0]
  const length = n + m + [21994, 21996, 21998].reduce((t, ip) => t + op(ip, 9)[0], 0)
  const path = fly([pose(2376)], commands, 22121, length - 1)
  const search = [2377, 2378].map((id, i) => {
    const route = [pose(id)]
    walk(route, op, 22370 + 2 * i)
    return route
  })
  const scholar = [pose(2379)]
  walk(scholar, op, 22189, false, true)
  scholar.push([1376, 400, 1, 3])
  assert.deepEqual(op(22233, 36), [2380, 22191, 0])
  walk(scholar, op, 22191)
  for (const ip of [22245, 22248]) {
    const [id, dx, dy] = op(ip, 125)
    const [actor, direction, frame] = op(ip + 1, 22)
    assert.equal(id, 2380)
    assert.equal(actor, id)
    const [x, y] = scholar.at(-1)
    scholar.push([x + dx, y + dy, direction, 3 * direction + frame])
  }
  scholar.push([1360, 392, 0, 0], [1360, 392, 3, 9])
  const web = [pose(2380)]
  for (let i = 1; i <= 15; i++) web.push([1328, 360, 2, 4 + (i % 2)])
  const [id, sx, sy] = op(22260, 125)
  assert.equal(id, 2381)
  assert.deepEqual(op(22261, 36), [2381, 22200, 0])
  web.push([1328 + sx, 360 + sy, 2, 5])
  fly(web, commands, 22200, op(22262, 9)[0] - 1)
  const fall = fly([pose(2382)], commands, 22267, op(22277, 9)[0])
  return {
    pose,
    breath,
    rise,
    flight: [path.slice(0, n), path.slice(n, n + m), path.slice(n + m)],
    search,
    scholar,
    web,
    fall,
  }
}
