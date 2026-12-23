import assert from 'node:assert/strict'
import { cycle } from './suzhou-party-clock.mjs'
import { at, drawn } from './suzhou-tournament-stage.mjs'

// Game tests (event number XOR frame number) & 1 before each 0x7c
// movement. Actor ids here are zero-based. A foreground hide may consume
// the landing before the next paint; require the native landing itself.
export function staggered(story, passes, commands, id) {
  const guest = id === 576
  const key = `e${id}`
  const [x, y] = guest ? [1232, 1288] : id === 623 ? [1552, 1096] : [1568, 1088]
  const [dx, dy, direction, base] = guest ? [8, 4, 'right', 9] : [-8, 4, 'down', 0]
  const total = guest ? 14 : id === 623 ? 20 : 22
  const cmd = story.causes.filter((c) => c.phase === 'command')
  const start = cmd.findLast((c) => c.ip === (guest ? 8340 : 8467))
  const hide = cmd.find((c) => (guest ? c.ip === 8347 : c.actor === id && c.ip === 9044))
  assert(start && hide && start.order < hide.order, `missing ${key} departure`)
  const batches = story.causes.filter(
    (c) => c.phase === 'auto-batch-start' && c.order > start.order && c.order < hide.order,
  )
  const calls = cmd.filter(
    (c) => c.channel === 'auto' && c.actor === id && c.order > start.order && c.order <= hide.order,
  )
  assert.deepEqual(
    calls.map((c) => [c.tick, c.batchId]),
    batches.map((c) => [c.tick, c.batchId]),
    `missing ${key} batch`,
  )
  const screens = Map.groupBy([...passes], ([, p]) => p.tick)
  let step = 0
  const painted = []
  for (const [i, c] of calls.entries()) {
    const ip = guest ? 8456 : id === 624 && i === 0 ? 9042 : step === total ? 9044 : 9043
    const label = `${key} L_${ip} tick ${c.tick}`
    assert.deepEqual([c.ip, c.command], [ip, commands[ip]], label)
    const current = c.poses[key].state
    const local = !guest && step === total ? 0 : step % 4
    assert.deepEqual(
      [current.position, current.facing, current.frame, current.visible],
      [[x + step * dx, y + step * dy], step ? direction : 'left', local, true],
      label,
    )
    const advanced = (ip === 8456 || ip === 9043) && ((c.tick ^ id) & 1) === 0
    if (advanced) step++
    const hidden = c.tick === hide.tick
    const frame = screens.get(c.tick)
    assert.equal(frame?.length, 1, `missing or repeated paint ${label}`)
    const [[row, pass]] = frame
    assert(c.order < pass.order && (!hidden || hide.order < pass.order), label)
    const pose = step
      ? at(x + dx * step, y + dy * step, direction, base + cycle[step % 4])
      : at(x, y, 'left')
    assert.deepEqual(drawn(row, key), hidden ? null : pose, label)
    if (advanced && !hidden) painted.push(row.id)
  }
  assert.equal(step, total, `truncated ${key} walk`)
  const arrived = hide.poses[key].state
  assert.deepEqual(
    [arrived.position, arrived.facing, arrived.visible, arrived.frame],
    [[x + dx * step, y + dy * step], direction, true, guest ? 2 : 0],
    `bad native landing ${key}`,
  )
  const delay = (calls[0].tick ^ id) & 1
  const hiddenLanding = guest && ((hide.tick ^ id) & 1) === 0
  assert.equal(painted.length, total - Number(hiddenLanding), `unpainted ${key} step`)
  if (guest) {
    assert.equal(calls.length, 28)
    const resume = cmd.findLast((c) => c.ip === 8346)
    assert.equal(calls[8].tick, resume.tick + 1)
    assert.equal(hide.tick, resume.tick + 20)
  }
  return {
    delay,
    painted,
    hideTick: hide.tick,
    hiddenLanding,
    landing: [...arrived.position, arrived.facing],
  }
}
