import assert from 'node:assert/strict'
import { fieldClock, runtimeClock } from './suzhou-gate-clock.mjs'
import { checkPose } from './suzhou-street-poses.mjs'

// L36205 advances into the first pose. Each set-frame consumes its own beat,
// including the return through L36213 and L36205 after the last pose.
export function farmerCadence(commands, definition) {
  const first = 36205
  assert(commands[first].advance && commands[first + 8].resetTo === first)
  const durations = [0, 1, 2, 3].map((frame) => {
    const offset = first + 1 + frame * 2
    const set = commands[offset],
      next = commands[offset + 1]
    assert.deepEqual([set.opcode, set.operands[0]], [0x14, frame])
    if (frame === 3) return 300
    assert.equal(next.opcode, 9)
    return 100 * (1 + next.operands[0])
  })
  const actor = definition.entities.find((e) => e.id === 'e795')
  const body = actor.behaviors.auto.default.flow.stages[0].body
  const target = { scene: 's048', entity: 'e795' }
  assert.deepEqual(
    body,
    [
      {
        kind: 'loop',
        mode: 'forever',
        body: durations.flatMap((ms, frame) => [
          { kind: 'setEntityFrame', frame, target },
          { kind: 'wait', ms },
        ]),
      },
    ],
    'farmer loop must follow the original pose holds',
  )
  return durations
}

// An automatic pose carries over the preceding frame's deadline overrun.
// Logging time includes observer latency. Check the first eligible game frame.
function poseWait(causes) {
  const byOrder = new Map(causes.map((c) => [c.order, c]))
  const waits = causes.filter(
    (c) => c.phase === 'wait-start' && c.occurrence?.self?.entity === 'e795',
  )
  const ends = new Map(causes.filter((c) => c.phase === 'wait-end').map((e) => [e.waitId, e]))
  const frames = causes.filter((c) => c.phase === 'clock')
  const interruptions = Map.groupBy(
    causes.filter((c) => c.phase === 'wait-pause' || c.phase === 'wait-resume'),
    (c) => c.waitId,
  )
  return (a, b, duration) => {
    const start = waits.find((c) => a.order < c.order && c.order < b.order)
    assert(start, 'missing farmer timer')
    assert.equal(start.occurrence.command.command.ms, duration)
    assert.equal(start.now, byOrder.get(a.order).clock.now)
    // An item menu can interrupt any member of the loop. Verify each
    // suspended remainder and rebase only this timer's first eligible frame.
    let timer = start
    const events = interruptions.get(start.waitId) ?? []
    for (let i = 0; i < events.length; i += 2) {
      const pause = events[i],
        resume = events[i + 1]
      assert(resume && timer.order < pause.order && pause.order < resume.order)
      assert.deepEqual([pause.phase, resume.phase], ['wait-pause', 'wait-resume'])
      assert.equal(pause.remainingMs, Math.max(0, timer.deadline - pause.now))
      assert.equal(resume.deadline, resume.now + pause.remainingMs)
      assert(
        !frames.some(
          (c) => c.order > timer.order && c.order < pause.order && c.now >= timer.deadline,
        ),
        'farmer stalled before menu',
      )
      timer = resume
    }
    const due = frames.find((c) => c.order > timer.order && c.now >= timer.deadline)
    const end = ends.get(start.waitId)
    assert(end && due && timer.order < end.order && end.order < b.order)
    assert.deepEqual(
      [end.reason, end.clock.frameId, byOrder.get(b.order).clock.frameId],
      ['deadline', due.clock.frameId, due.clock.frameId],
      'farmer must change on the first frame due',
    )
  }
}

export function baiheFarmerClock(config, activeBatches = false) {
  const { game, story, commands, definitions, scenes } = config
  const durations = farmerCadence(commands, definitions.s048)
  const objects = scenes.s048.eventObjects
  const farmer = objects.find((e) => e.id === 795)
  const clock = game ? fieldClock : runtimeClock
  const { initial, updates, batches } = clock(config, story, farmer)
  // Dialogue and menus pause autonomous actors. Count only active batches.
  const beats = game && activeBatches && new Map(batches.map((b, i) => [b.tick, i]))
  const beat = (tick) => (beats ? beats.get(tick) : tick)
  const checkWait = !game && poseWait(story.causes)
  assert(updates.length > 4, 'farmer never completed a cycle')
  for (let i = 1; i < updates.length; i++) {
    const a = updates[i - 1],
      b = updates[i]
    assert.equal(b.frame, (a.frame + 1) % 4)
    if (game) assert.equal((beat(b.tick) - beat(a.tick)) * 100, durations[a.frame])
    else checkWait(a, b, durations[a.frame])
  }
  return { farmer, durations, initial, updates }
}

export function inspectForest(config, views) {
  const { game, scenes } = config
  const { farmer, durations, initial, updates } = baiheFarmerClock(config)
  const deer = scenes.s048.eventObjects.find((e) => e.id === 796)
  let j = 0,
    frame = initial
  const seen = new Set()
  for (const v of views) {
    while (updates[j]?.order < v.pass.order) frame = updates[j++].frame
    if (checkPose(v, game, 'e795', [farmer.x, farmer.y], farmer.direction, frame)) seen.add(frame)
    checkPose(
      v,
      game,
      'e796',
      [deer.x, deer.y],
      deer.direction,
      deer.nSpriteFrames * deer.direction + deer.currentFrameNum,
    )
  }
  assert.deepEqual([...seen].sort(), [0, 1, 2, 3])
  return { durations, initial, updates: updates.length }
}
