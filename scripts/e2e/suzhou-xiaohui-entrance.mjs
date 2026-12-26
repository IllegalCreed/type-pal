import assert from 'node:assert/strict'
import { originalClock } from './suzhou-city-paths.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { streetCommands } from './suzhou-street-gestures.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { verifyStreetReceipts } from './suzhou-street-receipts.mjs'
import { compact, directions, member, pixel } from './suzhou-world-draws.mjs'

const visible = ['e715', 'e716', 'e719']

// The first unmasked paint can land on the tick that finished the fade.
// The scheduler made its decision before that paint. Prove every ineligible
// tick from transfer to park independently of the actor command stream.
function beforeFirstBatch({ report, story }, scene) {
  if (report.mode !== 'continuous' || report.endWorld.scene !== scene) return false
  const tape = story.causes.filter((e) => e.scene === scene)
  if (tape.some((e) => e.phase === 'auto-batch-start')) return false
  const decisions = tape.filter((e) => e.phase === 'auto-event-decision')
  const clocks = tape.filter((e) => e.phase === 'clock')
  const end = report.framePark.native.native.tick
  const first = tape[0]
  assert.equal(first.phase, 'command')
  assert.equal(first.channel, 'trigger')
  assert.equal(first.ip, 9177)
  assert.equal(clocks.length, end - first.tick)
  assert.equal(decisions.length, clocks.length)
  assert.equal(decisions.at(-1)?.mode, 'explore')
  for (const [i, c] of clocks.entries()) {
    const d = decisions[i]
    const tick = first.tick + i + 1
    assert.deepEqual([d.tick, c.tick, c.clock.frameId], [tick, tick, tick])
    assert(d.order < c.order && (i === 0 || d.order > clocks[i - 1].order))
    assert.deepEqual(
      [c.autoEligible, c.clock.autoEligible, d.batchId, d.autoCallId],
      [false, false, null, null],
    )
    assert(d.sceneLoading || d.paletteFade, `unexplained idle cave tick ${tick}`)
  }
  assert(!tape.some((e) => e.phase === 'auto-step' || e.channel === 'auto'))
  assert.equal(story.worldRenders.at(-1).tick, end)
  return true
}

// L_35627 is 0x87 followed by an immediate back edge. The sprites
// have absolute strips (260 and 261: 25 poses, 263: 4 poses).
export function originalFrames(config, story, id, actor, size, scene = 's044') {
  const entry = suzhouEntry(story, true).payload.gs.allEventObjects[actor.id]
  const calls = config.frozenEntrance ? [] : streetCommands(story, id, true)
  if (config.frozenEntrance) {
    const parked = config.report.world.gs.allEventObjects[actor.id]
    for (const state of [entry, parked]) {
      assert.deepEqual([state.autoCursor, state.scriptedFrame], [{ ip: 35627 }, 0], id)
    }
  }
  originalClock({ ...config, scene, story }, id, calls, entry)
  const updates = story.causes.filter(
    (e) => e.scene === scene && e.phase === 'auto-step' && e.actor === actor.id,
  )
  assert.deepEqual(
    updates.map((e) => e.tick),
    calls.filter((e) => e.ip === 35627).map((e) => e.tick),
    `missing cave strip updates ${id}`,
  )
  const start = entry.scriptedFrame
  let i = 0
  return (pass) => {
    while (updates[i]?.order < pass.order) {
      const e = updates[i++]
      assert.deepEqual(
        [e.after.autoFrames, e.after.frame],
        [size, (start + i) % size],
        `cave animation register ${id}`,
      )
    }
    return (start + i) % size
  }
}

// Each restored track includes the fractional time in the current pose.
// Only live, unpaused advances count. A frozen entry still owes frame zero.
export function pageFrames(config, story, advances, id, actor, size, scene = 's044', origin = 0) {
  const entity = config.cave.entities.find((e) => e.id === id)
  const binding = entity.pages.find((p) => p.id === entity.initialPage).animation
  assert.deepEqual(
    [binding.sprite, binding.loop, binding.startAtMs ?? 0],
    [`sprite-${actor.spriteNum}`, true, 100 * origin],
    `cave strip origin ${id}`,
  )
  const saved = suzhouEntry(story, false).payload.sceneRuntime[scene]?.actions?.find(
    (a) => a.entity === id,
  )?.base
  if (story === config.fresh) assert(saved, `missing restored animation ${id}`)
  const updates = advances.get(id) ?? []
  let frame = saved?.stepIndex ?? origin,
    elapsed = saved?.elapsedInStepMs ?? 0,
    i = 0
  assert(frame >= 0 && frame < size && elapsed >= 0 && elapsed < 100)
  return (pass) => {
    while (updates[i]?.begin.order < pass.order) {
      const { begin, end } = updates[i++]
      const key = `cave action ${id} at ${pass.renderId}`
      assert(end.order < pass.order && !end.state.finished, key)
      assert.deepEqual(begin.state.binding, binding, key)
      assert.equal(begin.state.stepIndex, frame, key)
      assert(Math.abs(begin.state.elapsedInStepMs - elapsed) < 1e-6, key)
      elapsed += begin.dtMs
      if (end.state.stepIndex !== frame) {
        frame = (frame + 1) % size
        elapsed -= 100
      }
      assert.equal(end.state.stepIndex, frame, key)
      assert(
        elapsed >= -1e-6 &&
          elapsed <= 100 + 1e-6 &&
          Math.abs(end.state.elapsedInStepMs - elapsed) < 1e-6,
        key,
      )
    }
    return frame
  }
}

function strips(config, source, story, views) {
  const { game } = config
  const advances = game ? null : verifyStreetReceipts(story)
  const result = {}
  for (const [id, a] of source) {
    if (a.autoLabel !== 'L_35627') {
      // The first corridor is still off camera. No pursuit or encounter
      // can displace an enemy into this entrance or the readback step.
      for (const { pass, row } of views) {
        const s = pass.actors.get(id)
        assert.deepEqual(
          [pixel(s.position, game), s.facing],
          [[a.x, a.y], directions[a.direction]],
          `cave position ${id} at ${row.id}`,
        )
      }
      continue
    }
    const size = a.spriteNum === 263 ? 4 : 25
    const next = game
      ? originalFrames(config, story, id, a, size)
      : pageFrames(config, story, advances, id, a, size)
    const frames = []
    for (const v of views) {
      const frame = next(v.pass)
      checkPose(v, game, id, [a.x, a.y], a.direction, frame)
      frames.push(frame)
    }
    if (visible.includes(id)) result[id] = compact(frames, (n) => n)
  }
  for (const { row } of views)
    assert.deepEqual(
      row.cast
        .filter((a) => !member(a.id))
        .map((a) => a.id)
        .sort(),
      visible,
      `cave sprites at ${row.id}`,
    )
  return result
}

export function caveAnimations(config, source, views, restored) {
  const { commands, story, fresh } = config
  assert.deepEqual([commands[35627].opcode, commands[35628].to], [0x87, 'L_35627'])
  const frozenEntrance = config.game && beforeFirstBatch(config, 's044')
  const reveal = strips({ ...config, frozenEntrance }, source, story, views)
  const readback =
    config.report.mode === 'continuous' ? undefined : strips(config, source, fresh, restored)
  for (const id of visible) {
    assert.equal(reveal[id][0], 0, `first cave frame ${id}`)
    if (readback) assert(readback[id].length > 1, `frozen cave readback ${id}`)
  }
  return { reveal, readback }
}
