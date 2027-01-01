import assert from 'node:assert/strict'
import { foot } from './story-world-frames.mjs'
import { compact, directions, leader, member } from './suzhou-world-draws.mjs'

// Contact halts the automatic clock for the conversation. The next two
// 0x09s each resume one instruction. In Game only L35633 turns the guard
// back. L35634 spends its tick returning to it. The initial phase comes
// from the causal log before the conversation, never from a matching frame.
function returnBeat(events, contact, expected) {
  const before = events.findLast((q) => q.atMs < contact.atMs)
  assert(before)
  assert.deepEqual([before.state.auto, before.state.facing], ['L_35633', 'down'])
  const ip = before.state.autoIp
  assert(ip === 35633 || ip === 35634)
  const turn = events.find((q) => q.order > before.order && q.state.facing !== before.state.facing)
  assert(turn)
  assert.deepEqual([turn.state.facing, turn.state.autoIp], [expected, ip])
  const reset = events.find((q) => q.order > turn.order && q.state.facing === 'down')
  assert.equal(reset?.source, 'commit:applyRawOpcode')
  return ip === 35633 ? 1 : 2
}

export function valleyWatch(ctx, src, room) {
  const game = ctx.r.engine === 'game'
  const keys = ctx.recording.events.filter(
    (q) => q.kind === 'scene-route-trigger' && q.owner === 'e3647',
  )
  const events = ctx.story.events.filter(
    (q) => q.kind === 'actor' && q.id === 'e3647' && q.scene === 's214',
  )
  const { commands } = src
  assert.deepEqual([commands[35633].opcode, commands[35633].operands], [15, [0, 0, 0]])
  assert.deepEqual(commands[35634], { op: 'end', reset: true, resetTo: 35633, idleFrames: 0 })
  const calls = src.spec.dali.filter((v) => v.owner === 3647)
  assert.deepEqual(
    calls.map((v) => v.first),
    [31126, 31146],
  )
  assert.equal(keys.length, calls.length)
  const guard = (row) => row.cast.find((a) => a.id === 'e3647')
  const seen = room.map((q) => q.row).filter((q) => guard(q))
  const trail = compact(seen, (q) => [leader(q).position, guard(q).frame])
  const turns = []
  for (const [i, call] of calls.entries()) {
    const [x, y] = foot(call.at.position)
    const direction = x > 1472 ? 'up' : 'left'
    const frame = directions.indexOf(direction) * 3
    const start = i ? 31149 : 31141
    for (const ip of [start, start + 2]) {
      assert.deepEqual([commands[ip].opcode, commands[ip].operands], [110, [16, 65528, 0]])
      assert.deepEqual([commands[ip + 1].opcode, commands[ip + 1].operands], [9, [0, 0, 0]])
    }
    // Reforge hands back authority after the two retreat steps. These
    // are the same two 100ms holds for both stages and both defenders.
    const beat = game ? returnBeat(events, keys[i], direction) : 2
    const first = trail.findIndex(([p, f]) => p[0] === x && p[1] === y && f === frame)
    assert(first > 0)
    const last = [x + 32, y - 16]
    const expected = [
      [[x, y], 0],
      [[x, y], frame],
      [[x + 16, y - 8], frame],
    ]
    if (beat === 2) expected.push([last, frame])
    expected.push([last, 0])
    assert.deepEqual(
      trail.slice(first - 1, first - 1 + expected.length),
      expected,
      `retreat L${start}`,
    )
    turns.push([direction, beat])
  }
  assert.deepEqual(
    compact(seen, (q) => guard(q).frame),
    [0, 3, 0, 6, 0],
  )
  for (const row of seen) {
    const a = guard(row)
    assert.deepEqual([a.asset, a.position, a.facing], [443, [1472, 688], directions[a.frame / 3]])
    if (!row.dialogue) continue
    const [x, y] = leader(row).position
    assert(y < 688)
    assert.equal(a.facing, x > 1472 ? 'up' : 'left')
    for (const p of row.cast.filter((v) => member(v.id))) assert.equal(p.frame % 3, 0)
  }
  return turns
}
