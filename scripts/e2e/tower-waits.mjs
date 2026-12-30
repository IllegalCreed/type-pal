import assert from 'node:assert/strict'
import { partyPoseTimers, verifyPartyPoseTimer } from './party-pose-timing.mjs'
import { checkInteractiveWaits } from './suzhou-dialogue-ink.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { bronzeTimers } from './tower-bronze.mjs'

import { wanerTimeline } from './tower-sword.mjs'

// Every 0x09 in these foreground branches executes exactly once. L23351,
// L23353 and L23355 share a repeated author command but remain separate
// waits. A zero frame operand still consumes one field update.
export function towerWaitPlan({ spec, commands }) {
  const ranges = spec.scenePages ?? spec.visits.map((v) => [v.first, v.last, v.scene, v.owner])
  const waits = []
  for (const [first, last, scene, owner = spec.owner] of ranges)
    for (let ip = first; ip <= last; ip++) {
      const c = commands[ip]
      if (c.opcode === 9) waits.push({ scene, owner, ip, beats: c.operands[0] || 1 })
    }
  return waits
}

export function towerWaits(ctx, src) {
  const plan = towerWaitPlan(src)
  if (!plan.length) return []
  const { story, issue } = ctx,
    game = ctx.r.engine === 'game'
  const { scene, owner } = plan[0]
  assert(plan.every((q) => q.scene === scene && q.owner === owner))
  const calls = interactiveRuns(story, game).filter(
    (t) => t.scene === scene && (game ? t.actor === owner : t.author?.entity === `e${owner}`),
  )
  if (game) {
    const ids = new Set(calls.map((c) => c.runId))
    const ops = story.causes.filter((c) => ids.has(c.runId) && c.phase === 'command')
    // The interpreter can encounter the same instruction before and after
    // the preceding dialogue confirmation. Only the latter starts the wait.
    const timers = ops.flatMap((c, i) =>
      c.command.opcode === 9 && ops[i + 1]?.ip !== c.ip ? [i] : [],
    )
    assert.deepEqual(
      timers.map((i) => ops[i].ip),
      plan.map((q) => q.ip),
    )
    for (const [k, j] of timers.entries()) {
      const { ip, beats } = plan[k]
      const now = ops[j],
        next = ops[j + 1]
      assert.deepEqual(
        [next.runId, next.ip, next.tick - now.tick],
        [now.runId, ip + 1, beats],
        `field wait L${ip}`,
      )
    }
  } else {
    assert.equal(calls.length, 1)
    const [run] = calls
    const causes = story.causes.filter((q) => q.phase === 'clock' || q.runId === run.runId)
    const timers = causes.filter(
      (q) => q.phase === 'wait-start' && q.occurrence?.command?.command?.kind === 'wait',
    )
    const ordinary =
      owner === 2407 ? wanerTimeline(causes, plan) : owner === 2429 ? bronzeTimers(plan) : plan
    assert.equal(timers.length, ordinary.length)
    // The recoil can spend the previous pose's late wake on this frame.
    // Bind the authored duration and the remaining host timer separately.
    const holds = partyPoseTimers(story.causes)
    for (const [i, c] of timers.entries()) {
      const { ip, beats } = ordinary[i]
      const actual = c.occurrence.command.command.ms
      verifyPartyPoseTimer(c, holds)
      if (actual !== 100 * beats)
        issue('foreground-wait-duration', null, {
          scene,
          ip,
          expected: 100 * beats,
          actual,
          path: c.occurrence.path,
        })
    }
    // Check registration, deadline and the first eligible expiry even
    // when an authored duration difference is already a review finding.
    assert.equal(
      checkInteractiveWaits({ causes }, [
        [run, timers.map((q) => q.occurrence.command.command.ms / 100)],
      ]),
      ordinary.length,
    )
  }
  return plan.map(({ ip, beats }) => [ip, 100 * beats])
}
