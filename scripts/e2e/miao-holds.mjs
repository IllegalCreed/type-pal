import assert from 'node:assert/strict'
import { actorStage } from './shushan-pillar-script.mjs'
import { hasInk } from './story-world-frames.mjs'
import { checkInteractiveWaits } from './suzhou-dialogue-ink.mjs'

// For straight-line scene entries the step list must preserve the exact
// mix of redraws, partial clears, and world-frame waits from the original.
export function holdPlan(source, entry, last) {
  const { commands } = source
  const stage = actorStage(source, entry)
  const body = [...(stage.entry?.prepare ?? []), ...stage.body]
  const waits = [],
    clears = []
  let ink = false
  for (let ip = entry[2]; ip <= last; ip++) {
    const { opcode, operands } = commands[ip]
    if (opcode === 5 || opcode === 9) {
      const redraw = opcode === 5
      const ms = (operands[redraw ? 1 : 0] || 1) * (redraw ? 60 : 100)
      waits.push({ ip, ms, redraw })
    }
    // Waiting paints the whole world as well. A speech followed by
    // a pose, then a wait, needs its text removed before the new pose.
    if (commands[ip].op === 'showDialog') ink = true
    if (opcode === 5 || opcode === 142 || (opcode === 9 && ink)) clears.push(opcode === 5)
    if ([5, 9, 112, 122, 123, 142].includes(opcode)) ink = false
  }
  assert.deepEqual(
    body.filter((q) => q.kind === 'wait').map((q) => q.ms),
    waits.map((q) => q.ms),
  )
  assert.deepEqual(
    body.flatMap((q, i) => (q.kind === 'clearDialog' ? [body[i + 1]?.kind === 'wait'] : [])),
    clears,
  )
  return waits
}

// A 0x05 makes an uncovered draw and holds for 60 ms. 0x8e only
// replaces the body of the same speaker and owns no redraw timer.
export function checkHolds(ctx, run, waits) {
  const game = ctx.r.engine === 'game'
  const stream = ctx.story.causes.filter((c) => c.runId === run.runId)
  const ops = stream.filter((c) => c.phase === 'command')
  const timers = stream.filter(
    (q) => q.phase === 'wait-start' && q.occurrence?.command.command?.kind === 'wait',
  )
  if (!game) {
    // Check the registered clocks and deadlines of this entire foreground
    // run. A separate run (e.g. the battle in the previous scene) has
    // its own schedule, and its timer cannot satisfy this one.
    const causes = ctx.story.causes.filter((q) => q.phase === 'clock' || q.runId === run.runId)
    checkInteractiveWaits({ causes }, [[run, waits.map((q) => q.ms / 100)]])
  }
  return waits.map(({ ip, ms, redraw }, i) => {
    let start, end
    if (game) {
      const j = ops.findLastIndex((q) => q.ip === ip)
      assert(j >= 0)
      start = ops[j]
      end = ops[j + 1]
      assert.equal(end.ip, ip + 1)
      if (redraw) assert(end.atMs - start.atMs >= ms - 1, `short redraw L${ip}`)
      else assert.equal(end.tick - start.tick, ms / 100, `wrong world beats L${ip}`)
    } else {
      start = timers[i]
      end = stream.find((q) => q.phase === 'wait-end' && q.waitId === start.waitId)
    }
    const held = ctx.rows.filter((r) => start.atMs <= r.atMs && r.atMs < end.atMs)
    assert(held.length && !held.some(hasInk), `missing clear or held dialogue L${ip}`)
    return { ip, ms, first: held[0].id, last: held.at(-1).id }
  })
}
