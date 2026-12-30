import assert from 'node:assert/strict'
import { sprite } from './story-world-frames.mjs'

function nativeTicks(events, id, ip, origin, pause) {
  const attempts = events.filter((e) => e.phase === 'command' && e.actor === id && e.ip === ip)
  const ticks = []
  for (const [i, e] of attempts.entries()) {
    const expected =
      i === 0 ? origin + 1 : i === 1 && pause != null ? pause + 1 : attempts[i - 1].tick + 1
    assert.equal(e.tick, expected, `e${id} L${ip} automatic clock`)
    // PAL retries 0x11 on the other parity. The archive's event number is one-based.
    if (((id + 1) & 1) ^ (e.tick & 1)) ticks.push(e.tick)
  }
  assert.equal(ticks.at(-1), attempts.at(-1)?.tick, 'extra 0x11 retry')
  return { origin, ticks }
}

function authoredTicks(events, scene, key, plan) {
  const p = events.filter(
    (c) =>
      c.phase === 'command' &&
      c.occurrence?.self?.entity === key &&
      c.occurrence.command?.command?.kind === 'moveEntity',
  )
  assert.equal(p.length, 1, `${key} automatic walk`)
  const [move] = p,
    { tick: origin, occurrence } = move
  const [x, y] = plan.at(-1).state
  assert.equal(occurrence.timing, 'auto')
  assert.deepEqual(occurrence.command.command, {
    kind: 'moveEntity',
    target: { scene, entity: key },
    speed: 'slow',
    to: { col: y / 16 + x / 32, row: y / 16 - x / 32, height: 0 },
  })
  const ticks = plan.slice(1).map((_, i) => origin + 1 + 2 * i)
  const arrivals = events.filter(
    (c) =>
      c.runId === move.runId &&
      c.occurrence?.id === occurrence.id &&
      ['move-start', 'move-end'].includes(c.phase),
  )
  assert.deepEqual(
    arrivals.map((c) => [c.phase, c.tick]),
    [
      ['move-start', origin],
      ['move-end', ticks.at(-1)],
    ],
    `${key} automatic arrival`,
  )
  assert(arrivals[1].committed && !arrivals[1].aborted)
  return { origin, ticks }
}

// The first non-black sample can already contain step one. Verify the full
// walk using the native submissions, including those under the entry fade.
export function inspectSlowWalk(ctx, source, part, id, ip, plan) {
  const scene = part[0].world.scene
  const key = `e${id}`
  const actor = source.scenes[scene].eventObjects.find((e) => e.id === id)
  assert.deepEqual([actor.autoLabel, source.commands[ip].opcode], [`L_${ip}`, 0x11])
  const rows = ctx.rows.filter((q) => q.painted && q.world?.scene === scene)
  const passes = ctx.story.worldRenders.filter((p) => p.scene === scene)
  assert.equal(rows.length, passes.length, `${key} submissions`)
  const events = ctx.story.causes.filter(
    (c) => c.scene === scene && c.sceneVisit === passes[0].sceneVisit,
  )
  const lit = rows.findIndex((q) => q.lit)
  const full = rows.findIndex((q) => q.lit && !q.fading)
  assert(lit >= 0 && full >= lit && rows[lit].id === part[0].id, `${key} reveal`)
  const game = ctx.r.engine === 'game'
  const outside = scene === 's177'
  const { origin, ticks } = game
    ? nativeTicks(events, id, ip, passes[0].tick, outside ? passes[full].tick : null)
    : authoredTicks(events, scene, key, plan)
  assert.equal(ticks.length, plan.length - 1, `${key} stride count`)
  if (!game && outside) assert.equal(passes[full].tick, origin, 'healer must wait for the reveal')
  const frames = []
  let step = 0,
    litStep
  for (const [i, q] of rows.entries()) {
    const pass = passes[i]
    if (pass.tick > ticks.at(-1)) break
    assert(
      pass.renderId === passes[0].renderId + i &&
        pass.atMs <= q.atMs &&
        q.atMs < passes[i + 1].atMs,
      `${key} pass ${q.id}`,
    )
    if (pass.tick === ticks[step]) step++
    if (i === lit) litStep = step
    const pose = sprite(q, key)
    assert.deepEqual(
      [pose?.asset, ...(pose?.position ?? []), pose?.facing, pose?.frame],
      [actor.spriteNum, ...plan[step].state],
      `${key} step ${step} frame ${q.id}`,
    )
    frames[step] ??= q.id
  }
  assert.equal(frames.length, plan.length, `${key} missing arrival`)
  assert(Array.from(frames).every(Number.isInteger) && litStep <= 1, `${key} missing entry`)
  if (outside) assert.equal(litStep, game ? origin % 2 : 0, 'healer first visible step')
  return { origin, first: ticks[0], arrival: ticks.at(-1), lit: part[0].id, litStep, frames }
}
