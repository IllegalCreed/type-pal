import assert from 'node:assert/strict'
import { admitsEventSprite } from './native-actor-passes.mjs'
import { changeRows, leader, pixel } from './suzhou-world-draws.mjs'

// L25182/L25209 are retried in world ticks. The last approach and the
// first ride displacement share a paint. On the last displacement the
// leader already wears the field sprite, while the carrier is still there.
function instructions(src, foot) {
  const { commands, spec } = src
  const ip = spec.bird === 3298 ? 25180 : 25207
  const origin = commands[ip + 2],
    ride = commands[ip + 6]
  assert.deepEqual([origin.opcode, ride.opcode], [0x7a, 0x44])
  const point = ({ operands: [x, y, h] }) => [32 * x + 16 * h, 16 * y + 8 * h]
  const [x, y] = point(origin)
  const [ex, ey] = point(ride)
  assert.deepEqual([ex, ey], pixel(spec.end.position, false))
  assert.equal(ex, x)
  const count = (y - ey) / 4
  const [px, py] = pixel(foot, false)
  const boarding = Math.max(Math.abs(x - px) / 8, Math.abs(y - py) / 4)
  assert.deepEqual([boarding, count], spec.bird === 3298 ? [4, 140] : [4, 168])
  const depart = [8, 10, ...Array(9).fill(12)]
  for (const [i, amount] of depart.entries()) {
    const c = commands[25194 + i]
    assert.deepEqual([c.opcode, c.operands], [108, [65535, 0, 65536 - amount]])
  }
  return { x, y, px, py, boarding, count, ip, depart }
}

function gameCommands(ctx, src, plan, start) {
  const { bird } = src.spec
  const { boarding, count, ip } = plan
  const chain = ctx.story.causes.filter(
    (q) => q.phase === 'command' && q.actor === bird && q.order >= start,
  )
  const ticks = []
  for (let i = 0; i < boarding; i++) {
    const first = !i
    const next = first ? [ip, ip + 1, ip + 2, 25191] : [25192, 25191, ip + 2]
    if (i === boarding - 1) next.push(ip + 3, ip + 4, ip + 5, ip + 6)
    ticks.push(next)
  }
  for (let i = 1; i < count; i++) {
    const next = [...(i === 1 ? [] : [35628]), 35627, ip + 6]
    if (i === count - 1) next.push(ip + 7, ip + 8, ip + 9, ip + 10)
    ticks.push(next)
  }
  for (let j = 25194; j <= 25205; j++) ticks.push([j])
  assert.deepEqual(
    chain.map((q) => [q.tick, q.ip]),
    ticks.flatMap((row, j) => row.map((n) => [chain[0].tick + j, n])),
  )
  for (const q of chain) assert.deepEqual(q.command, src.commands[q.ip])
}
function reforgeCommands(ctx, src, plan, start) {
  const id = `e${src.spec.bird}`
  const actions = ctx.story.causes.filter(
    (q) =>
      q.order >= start &&
      q.phase === 'command' &&
      q.occurrence?.self?.entity === id &&
      q.occurrence.timing === 'auto',
  )
  const flap = { kind: 'animEntity', target: { scene: 's192', entity: id } }
  const wait = { kind: 'wait', ms: 100 }
  const nudge = (d) => ({ kind: 'nudgeEntity', target: flap.target, dx: 0, dy: -d })
  const expected = [
    flap,
    'loop',
    ...Array.from({ length: plan.boarding }, () => [wait, nudge(4), flap]).flat(),
    wait,
    wait,
  ]
  for (const [i, d] of plan.depart.entries()) {
    if (i === 2) expected.push('repeat')
    expected.push(nudge(d), flap, wait)
  }
  expected.push({ kind: 'setEntityState', target: flap.target, state: 0 })
  assert.deepEqual(
    actions.map((q) => q.occurrence.command.command ?? q.occurrence.command.kind),
    expected,
  )
}

// Check writes as well as submitted positions. One dropped mutation and
// a later double advance can yield the right destination and wrong flight.
function writes(ctx, id, plan, game) {
  const { x, y, boarding, count, depart } = plan
  const movement = ctx.story.events.filter(
    (q) =>
      q.kind === 'actor' &&
      q.id === id &&
      q.before &&
      q.state.position.join() !== q.before.position.join(),
  )
  const heights = [...Array(boarding + count).fill(4), ...depart]
  assert.equal(movement.length, heights.length)
  let top = y
  for (const [i, q] of movement.entries()) {
    assert.deepEqual(pixel(q.before.position, game), [x, top])
    top -= heights[i]
    assert.deepEqual(pixel(q.state.position, game), [x, top])
    const ride = i >= boarding && i < boarding + count
    assert.equal(
      q.source,
      game ? (ride ? 'commit:partyRideEventObject' : 'commit:applyRawOpcode') : 'commit:e.pos',
    )
    assert.equal(q.tick, movement[0].tick + i - Number(i >= boarding))
  }
  return top
}

function positions(plan) {
  const { x, y, px, py, boarding, count, depart } = plan
  const list = []
  const add = (a, b, bird, asset, face, visible = true) =>
    list.push([a, b, bird, asset, face, visible])
  const dx = 8 * Math.sign(x - px),
    dy = 4 * Math.sign(y - py)
  for (let i = 1; i < boarding; i++)
    add(
      px + i * dx,
      py + i * dy,
      y - i * 4,
      2,
      dy < 0 ? (dx < 0 ? 'left' : 'up') : dx < 0 ? 'down' : 'right',
    )
  let top = y - 4 * boarding
  for (let i = 1; i <= count; i++) {
    top -= 4
    const last = i === count
    add(x, y - i * 4, top, last ? 2 : 541, last ? 'right' : 'up')
  }
  for (const d of depart) {
    top -= d
    add(x, y - count * 4, top, 2, 'right')
  }
  add(x, y - count * 4, top, 2, 'right', false)
  return list
}

function submitted({ row, pass }, game, id, plan, wing, state) {
  const rider = leader(row)
  const actor = pass.actors.get(id)
  const player = pass.actors.get('party')
  const [x, y] = rider.position
  const [bx, by] = pixel(actor.position, game)
  assert.deepEqual(row.world.camera, [x - 160, y - 112])
  assert.deepEqual(
    [bx, actor.facing, player.facing, player.frame, pixel(player.position, game)],
    [plan.x, 'down', rider.facing, rider.frame, [x, y]],
  )
  if (rider.asset === 541) {
    assert.deepEqual([rider.frame, rider.rect, state.walking], [0, [x - 9, y - 48, 18, 52], false])
  } else {
    assert.equal(rider.asset, 2)
    if (y === plan.y - 4 * plan.count) assert.deepEqual([rider.frame, rider.facing], [9, 'right'])
  }
  const rect = [bx - 66, by - 79, 132, 86]
  const draw = actor.visible && admitsEventSprite(rect, pass.view.camera)
  const s = row.cast.filter((a) => a.id === id)
  assert.deepEqual(
    [actor.drawStatus, actor.geometry?.worldRect],
    [draw ? 'drawn' : 'not-drawn', actor.visible ? rect : undefined],
  )
  if (draw) assert.deepEqual([actor.assetId, actor.frame], [game ? 501 : 'sprite-501', wing])
  else if (!game && actor.visible) assert.equal(actor.viewportCull.frame, wing)
  if (draw && by + 7 > row.world.camera[1]) {
    assert.equal(s.length, 1)
    const [v] = s
    assert.deepEqual(
      [v.position, v.asset, v.rect, v.facing, v.frame, v.drawOrder],
      [[bx, by], 501, rect, 'down', wing, actor.drawOrder],
    )
  } else assert.equal(s.length, 0)
  return [x, y, by, rider.asset, rider.facing, actor.visible]
}

export function ascent(ctx, src, room, run, foot, watch) {
  const id = `e${src.spec.bird}`
  const game = ctx.r.engine === 'game'
  const plan = instructions(src, foot)
  if (game) gameCommands(ctx, src, plan, run.order)
  else reforgeCommands(ctx, src, plan, run.order)
  const final = writes(ctx, id, plan, game)
  const start = room.findLastIndex(
    ({ row }) => leader(row).position.join() === pixel(foot, false).join(),
  )
  assert(start >= 0)
  const contact = room[start].pass.actors.get(id)
  assert.deepEqual(pixel(contact.position, game), [plan.x, plan.y])
  const flight = room.slice(start + 1)
  const phase = contact.frame
  assert(Number.isInteger(phase) && phase >= 0 && phase < 4)
  const samples = changeRows(flight, ({ pass }) => {
    const a = pass.actors.get(id)
    return [a.position, a.visible]
  })
  const expected = positions(plan)
  const arrival = plan.boarding + plan.count - 2
  assert.equal(samples.length, expected.length, 'missing flight steps')
  const points = []
  let index = -1
  const party = ctx.story.events.filter(
    (q) => q.kind === 'actor' && q.id === 'party' && q.state.walking !== undefined,
  )
  let pos = 0
  for (const item of flight) {
    while (party[pos + 1]?.order < item.pass.order) pos++
    const state = party[pos].state
    assert(party[pos].order < item.pass.order)
    const rider = leader(item.row)
    assert.deepEqual([pixel(state.position, game), state.facing], [rider.position, rider.facing])
    if (item === samples[index + 1]) index++
    const actual = submitted(item, game, id, plan, (phase + index + 1) % 4, state)
    assert.deepEqual(
      actual,
      expected[index],
      `e${src.spec.bird} paint ${item.row.id} at step ${index + 1}`,
    )
    if (item === samples[index]) points.push(actual)
    // Once control returns the departing bird can keep a pose over
    // multiple field ticks. Its pose index no longer drives pursuers.
    const beat = index >= arrival ? arrival + item.pass.tick - samples[arrival].pass.tick : index
    watch?.(item.row, beat, (expected[index - 1] ?? actual).slice(0, 2))
  }
  const first = samples[plan.boarding - 1].row
  const last = samples[plan.boarding + plan.count - 2].row
  assert(Math.abs(last.atMs - first.atMs - 100 * (plan.count - 1)) < 150, 'ride duration')
  assert.equal(points.at(-1)[2], final)
  return {
    points,
    phase,
    steps: plan.count,
    first: first.id,
    last: last.id,
    duration: last.atMs - first.atMs,
    departure: samples.at(-1).row.id,
  }
}
