import assert from 'node:assert/strict'
import { runtimeWaitHistory } from './runtime-wait-history.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { continuingWait } from './suzhou-tournament-wait.mjs'

const scene = 's048'
function cursor(state) {
  return [state.ip, state.idle, state.position, state.facing, state.frame]
}

// One active batch consumes one of these instructions, including each
// return edge. The farmer resumes the saved wait rather than restarting.
export function fieldClock({ commands }, trace, actor, stop = Infinity) {
  const saved = suzhouEntry(trace, true).payload.gs.allEventObjects[actor.id]
  let { ip, idleFrameCount: idle = 0 } = saved.autoCursor
  let { x, y, facing, scriptedFrame: frame } = saved
  const batches = trace.causes.filter(
    (c) => c.phase === 'auto-batch-start' && c.scene === scene && c.order < stop,
  )
  const calls = trace.causes.filter((c) => c.phase === 'auto-step' && c.actor === actor.id)
  assert.deepEqual(
    calls.map((c) => [c.tick, c.batchId]),
    batches.map((c) => [c.tick, c.batchId]),
    `forest batch e${actor.id}`,
  )
  const updates = []
  for (const [i, c] of calls.entries()) {
    const op = commands[ip],
      key = `forest cursor e${actor.id} L_${ip} at ${c.tick}`
    assert(batches[i].order < c.order && c.order < stop, key)
    assert.deepEqual(
      [c.occurrence.ip, c.occurrence.command, cursor(c.before)],
      [ip, op, [ip, idle, [x, y], facing, frame]],
      key,
    )
    if (op.opcode === 11) {
      x -= 4
      y += 2
      facing = 'down'
      frame = (frame + 1) % 4
    } else if (op.opcode === 0x14) frame = op.operands[0]
    else assert(op.op === 'end' || op.opcode === 9, key)
    if (op.opcode !== 9 || ++idle >= op.operands[0]) {
      idle = 0
      ip = op.resetTo ?? ip + 1
    }
    assert.deepEqual(cursor(c.after), [ip, idle, [x, y], facing, frame], key)
    if (op.opcode === 11 || op.opcode === 0x14)
      updates.push({
        order: c.order,
        tick: c.tick,
        frame: actor.nSpriteFrames === 3 ? cycle[frame] : frame,
      })
  }
  return { initial: saved.scriptedFrame, updates, batches }
}

export function runtimeClock({ definitions }, trace, actor) {
  const id = `e${actor.id}`
  const { previousTrace, payload } = suzhouEntry(trace, false)
  const saved = payload.sceneRuntime[scene]?.entities[id]
  const entity = definitions[scene].entities.find((e) => e.id === id)
  const [loop] = entity.behaviors.auto.default.flow.stages[0].body
  const { body } = loop
  const poses = body.filter((a) => a.kind === 'setEntityFrame')
  assert.deepEqual(
    poses.map((a) => a.frame),
    [0, 1, 2, 3],
    'farmer strip',
  )
  const history = runtimeWaitHistory(trace.causes, trace.events)
  // This trace can start in the clinic yard. Its first clocks belong
  // to the previous visit, before the walk to the farmer and the deer.
  if (previousTrace) {
    const entry = payload.position.sceneId
    for (const [owner, state] of Object.entries(payload.sceneRuntime[entry].automatic)) {
      if (state.wait) continuingWait(trace, entry, owner, history)
    }
  }
  const updates = []
  let index
  for (const e of trace.causes) {
    history.observe(e)
    if (e.phase === 'runtime-wait-restored') history.restore(e)
    if (e.phase === 'runtime-captured') history.verifyCapture(e)
    if (e.phase !== 'command' || e.occurrence?.timing !== 'auto' || e.occurrence.self.entity !== id)
      continue
    const { path, command } = e.occurrence
    if (command.kind === 'loop') continue
    const key = `farmer loop at ${e.order}`
    if (index === undefined) index = saved ? path.at(-1) : 0
    assert.deepEqual(path, ['initial', 0, 'body', index], key)
    assert.deepEqual(command.command, body[index], key)
    if (body[index].kind === 'setEntityFrame')
      updates.push({ order: e.order, frame: body[index].frame })
    index = (index + 1) % body.length
  }
  return { initial: saved?.motion.explicitAnimation ?? actor.currentFrameNum, updates }
}

export function surroundings(config, trace, views) {
  const { game, scenes } = config
  const actors = scenes[scene].eventObjects
  const farmer = actors.find((a) => a.id === 795)
  const other = actors.find((a) => a.id === 796)
  const timing = game ? fieldClock : runtimeClock
  const { initial, updates } = timing(config, trace, farmer)
  let frame = initial,
    j = 0
  if (trace === config.story) assert(updates.length, 'missing farmer cycle')
  for (const v of views) {
    while (updates[j]?.order < v.pass.order) frame = updates[j++].frame
    for (const a of [farmer, other]) {
      const id = `e${a.id}`
      const pose = a === farmer ? frame : a.nSpriteFrames * a.direction + a.currentFrameNum
      assert(!checkPose(v, game, id, [a.x, a.y], a.direction, pose), `unexpected forest cast ${id}`)
    }
  }
  return { initial, updates: updates.length, final: frame }
}
