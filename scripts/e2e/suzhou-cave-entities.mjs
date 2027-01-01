import assert from 'node:assert/strict'
import { runtimeWaitHistory } from './runtime-wait-history.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { verifyStreetReceipts } from './suzhou-street-receipts.mjs'
import { continuingWait } from './suzhou-tournament-wait.mjs'
import { compact, leader } from './suzhou-world-draws.mjs'
import { originalFrames, pageFrames } from './suzhou-xiaohui-entrance.mjs'

export function stillClock({ trace, commands }, id, actor, updates, size) {
  const saved = suzhouEntry(trace, true).payload.gs.allEventObjects[actor.id]
  let ip = saved.autoCursor.ip,
    frame = saved.scriptedFrame,
    index = 0
  return (pass) => {
    while (updates[index]?.order < pass.order) {
      const e = updates[index++],
        key = `${id} L_${ip} at ${pass.tick}`
      assert.deepEqual(
        [e.occurrence.ip, e.occurrence.command, e.before.ip, e.before.frame],
        [ip, commands[ip], ip, frame],
        key,
      )
      if (ip === 35624) frame = (frame + 1) % size
      ip = ip === 35624 ? 35625 : 35624
      assert.deepEqual([e.after.ip, e.after.frame], [ip, frame], key)
    }
    return frame
  }
}

// A reset/end spends another world beat. In contrast L_35627 jumps and
// executes the next pose on the same beat. Never collapse the two clocks.
export function autoClock(config, scene, id, calls, size) {
  const { trace } = config
  let frame =
    suzhouEntry(trace, false).payload.sceneRuntime[scene]?.entities[id]?.motion.explicitAnimation ??
    0
  let index = 0
  const updates = []
  const loop = {
    kind: 'loop',
    mode: 'forever',
    body: [
      { kind: 'leaf', command: { kind: 'animEntity', target: { scene, entity: id } } },
      { kind: 'leaf', command: { kind: 'wait', ms: 200 } },
    ],
  }
  assert(calls.length, `missing animation ${id}`)
  for (const e of calls) {
    if (e.phase === 'command' && e.occurrence.command.kind === 'loop')
      assert.deepEqual(e.occurrence.command, loop, `two-beat animation ${id}`)

    const cmd = e.occurrence.command.command
    if (e.phase === 'runtime-wait-consumed')
      assert.deepEqual([e.durationMs, cmd.ms], [200, 200], `two-beat wait ${id}`)
    if (e.phase === 'leaf-completed' && cmd?.kind === 'animEntity') {
      assert.deepEqual(cmd.target, { scene, entity: id })
      updates.push(e)
    }
  }
  return (pass) => {
    while (updates[index]?.order < pass.order) {
      index++
      frame++
    }
    return frame % size
  }
}

function receiptGroups(trace, game, sources) {
  if (game)
    return Map.groupBy(
      trace.causes.filter((e) => e.phase === 'auto-step'),
      (e) => `e${e.actor}`,
    )
  const history = runtimeWaitHistory(trace.causes, trace.events)
  const { previousTrace, payload } = suzhouEntry(trace, false)
  if (previousTrace) {
    const { sceneId: scene } = payload.position
    const poses = [...sources.get(scene)]
      .filter(([, actor]) => actor.autoLabel === 'L_35624')
      .map(([id]) => id)
    const saved = payload.sceneRuntime[scene].automatic
    assert.deepEqual(
      Object.keys(saved)
        .filter((id) => saved[id].wait)
        .sort(),
      poses.toSorted(),
      'missing or unexpected cave animation wait',
    )
    for (const id of poses) {
      const { command } = continuingWait(trace, scene, id, history)
      assert.deepEqual(
        command.occurrence.command.command,
        { kind: 'wait', ms: 200 },
        'cave pose timer changed',
      )
    }
  }
  for (const e of trace.causes) {
    history.observe(e)
    if (e.phase === 'runtime-wait-restored') history.restore(e)
    if (e.phase === 'runtime-captured') history.verifyCapture(e)
  }
  return Map.groupBy(
    trace.causes.filter((e) => e.occurrence?.timing === 'auto'),
    (e) => e.occurrence.self.entity,
  )
}

export function caveEntities(config, rooms, sources, active) {
  const { game, trace, commands, fights, definitions } = config
  const receipts = receiptGroups(trace, game, sources)
  const batches = game
    ? Map.groupBy(
        trace.causes.filter((e) => e.phase === 'auto-batch-start'),
        (e) => e.scene,
      )
    : null
  const advances = game ? null : verifyStreetReceipts(trace)
  const contacts = new Map(fights.map((f) => [f.before, f.id]))
  const tracks = new Map()
  const painted = {}
  assert.deepEqual(
    [commands[35624].opcode, commands[35625].resetTo, commands[35627].opcode, commands[35628].to],
    [0x87, 35624, 0x87, 'L_35627'],
  )
  for (const views of rooms) {
    const scene = views[0].pass.scene
    for (const [id, actor] of sources.get(scene)) {
      const label = actor.autoLabel
      if (game && label && views === rooms.find((v) => v[0].pass.scene === scene)) {
        const calls = receipts.get(id) ?? []
        const down = fights.find((f) => f.id === id)
        const live = active(id, views[0].row)
        const expected = live
          ? (batches.get(scene) ?? []).filter((c) => !down || c.order < down.turn)
          : []
        assert.deepEqual(
          calls.map((c) => c.tick),
          expected.map((c) => c.tick),
          `missing active cave beat ${id}`,
        )
      }
      if (label && commands[Number(label.slice(2))].opcode === 0x4c) continue
      if (!tracks.has(id)) {
        if (label === 'L_35627') {
          const size = actor.spriteNum < 262 ? 25 : 4
          tracks.set(
            id,
            game
              ? originalFrames(config, trace, id, actor, size, scene)
              : pageFrames(
                  { ...config, cave: definitions[scene] },
                  trace,
                  advances,
                  id,
                  actor,
                  size,
                  scene,
                ),
          )
        } else if (label === 'L_35624') {
          const size = actor.nSpriteFrames || 11
          const calls = receipts.get(id) ?? []
          tracks.set(
            id,
            game
              ? stillClock(config, id, actor, calls, size)
              : autoClock(config, scene, id, calls, size),
          )
        } else {
          assert(!label, `unhandled cave script ${id}`)
          tracks.set(id, () => actor.currentFrameNum)
        }
      }
      const next = tracks.get(id)
      const frames = []
      for (const view of views) {
        const { row, pass } = view
        if (!active(id, row, pass)) continue
        let dir = actor.direction,
          local = next(pass)
        if (actor.nSpriteFrames && contacts.get(row.id) === id) {
          const [x, y] = leader(row).position
          dir = x > actor.x ? (y > actor.y ? 3 : 2) : y > actor.y ? 0 : 1
          local = 0
        }
        const frame = dir * actor.nSpriteFrames + local
        if (checkPose(view, game, id, [actor.x, actor.y], dir, frame)) frames.push(frame)
      }
      if (frames.length) {
        painted[id] ??= []
        painted[id].push(compact(frames, (n) => n))
      }
    }
  }
  return painted
}
