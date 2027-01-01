import assert from 'node:assert/strict'
import { asset, hasInk } from './story-world-frames.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'

const leaf = (c) => c.occurrence.command.command
const name = (n) => `e${n}`

// A verified battle owns the field until its return fade. Game advances the
// global frame counter throughout; Reforge pauses the active auto wait.
function motorClock(ctx, fights, sw, seq) {
  const { story, rows, r } = ctx,
    game = r.engine === 'game'
  const end = seq.at(-1)
  const cuts = fights.filter(
    (f) => f.visit === sw.sceneVisit && f.turn > sw.order && f.turn < end.order,
  )
  if (!cuts.length) return []
  const commands = story.causes.filter(
    (c) => c.sceneVisit === sw.sceneVisit && c.order > sw.order && c.tick <= end.tick,
  )
  const frozen = []
  for (const f of cuts) {
    if (game) {
      const last = rows.find((q) => q.id === f.end)
      const held = commands.filter(
        (c) => c.phase === 'auto-event-decision' && c.tick >= f.tick && c.atMs <= last.atMs,
      )
      assert(held.length > 1 && held[0].order < f.turn)
      const returned = story.worldRenders.find((q) => q.order > f.turn)
      let next = f.tick
      for (const [i, c] of held.entries()) {
        // The battle's held fade-out advances the frame ID without dispatching scene ticks.
        if (held[i - 1]?.mode === 'battle' && c.mode === 'explore') {
          assert(
            returned.sceneVisit === sw.sceneVisit &&
              returned.order < c.order &&
              returned.atMs <= rows.find((q) => q.id === f.firstLight).atMs,
          )
          next = returned.tick + 1
        }
        assert.equal(c.tick, next++)
        assert(
          i === 0
            ? c.mode === 'explore' && !c.paletteFade
            : c.mode === 'battle' || (c.mode === 'explore' && c.paletteFade),
        )
      }
      assert(held.at(-1).paletteFade)
      for (let tick = f.tick; tick < next; tick++) frozen.push(tick)
    } else {
      const lifecycle = commands.filter((c) => c.runId === end.runId)
      // Combat may take control between consecutive door commands or
      // interrupt an already running wait. Bind the exact pending operation.
      const pause = lifecycle.findLast((c) => c.order < f.turn)
      const resume = lifecycle.find((c) => c.order > f.turn)
      assert(pause && resume && pause.tick === f.tick && resume.tick === f.tick)
      const gated = pause.phase === 'gate-wait'
      const key = gated ? 'gateId' : 'waitId'
      assert(Number.isSafeInteger(pause[key]))
      assert.deepEqual(
        [pause.phase, resume.phase],
        gated ? ['gate-wait', 'gate-ready'] : ['wait-pause', 'wait-resume'],
      )
      assert.deepEqual(
        [pause.occurrence, pause[key], pause.runnerId],
        [resume.occurrence, resume[key], resume.runnerId],
      )
      assert.equal(pause.occurrence.self.entity, end.occurrence.self.entity)
      assert.equal(pause.occurrence.timing, 'auto')
      assert(!lifecycle.some((c) => c.order > pause.order && c.order < resume.order))
      assert(
        !commands.some(
          (c) =>
            c.order > pause.order &&
            c.order < resume.order &&
            c.phase === 'cadence' &&
            c.after.tick !== c.before.tick,
        ),
      )
    }
  }
  if (game) {
    const batches = commands.filter((c) => c.phase === 'auto-batch-start' && c.tick > sw.tick)
    assert.deepEqual(
      batches.map((c) => c.tick),
      seq.map((c) => c.tick),
    )
    for (const [i, c] of batches.entries()) assert(c.order < seq[i].order)
  }
  return frozen
}

export function motorPhases(sw, sound, frames, ctx, fights) {
  const seq = [sound, ...frames]
  const frozen = ctx ? motorClock(ctx, fights, sw, seq) : []
  assert.deepEqual(
    seq.map((c) => c.sceneVisit),
    Array(5).fill(sw.sceneVisit),
  )
  assert.deepEqual(
    seq.map((c) => c.tick - sw.tick - frozen.filter((t) => t <= c.tick).length),
    [1, 2, 3, 4, 5],
  )
  assert.deepEqual(
    seq.map((c) => c.order),
    seq.map((c) => c.order).sort((a, b) => a - b),
  )
  assert(sw.order < sound.order)
}

export function auditDoor(ctx, { config, fights }, groups, plate, ip, step, next) {
  const { game, commands } = config
  const door = commands[ip + 2].operands[0] - 1
  const trigger = groups.get(name(plate))
  assert(trigger[0].order > step.order && trigger.at(-1).order < next.order)
  const s = trigger[0].scene
  const motor = groups.get(name(door))
  assert.deepEqual(
    commands.slice(ip, ip + 5).map((q) => [q.opcode, q.operands]),
    [
      [64, [65535, 0, 0]],
      [20, [1, 0, 0]],
      [36, [door + 1, 36518, 0]],
      [73, [door + 1, 1, 0]],
      [73, [door + 2, 0, 0]],
    ],
  )
  const target = { scene: s, entity: name(door) },
    actor = { scene: s, entity: name(plate) }
  let pressed, sw, sound, frames
  if (game) {
    assert.deepEqual(
      trigger.map((c) => [c.ip, c.command]),
      commands.slice(ip, ip + 6).map((q, i) => [ip + i, q]),
    )
    ;[, pressed, sw] = trigger
    const active = motor.filter((q) => q.ip !== 36523)
    assert.deepEqual(
      active.map((c) => [c.ip, c.command]),
      commands.slice(36518, 36523).map((q, i) => [36518 + i, q]),
    )
    ;[sound, ...frames] = active
    const all = ctx.save.gs.allEventObjects
    assert.deepEqual(
      [
        all[plate].triggerMode,
        all[plate].scriptedFrame,
        all[door].sState,
        all[door].scriptedFrame,
        all[door + 1].sState,
      ],
      [0, 1, 1, 4, 0],
    )
  } else {
    const facing = { kind: 'setEntityFacing', facing: 'down' }
    assert.deepEqual(trigger.map(leaf), [
      { kind: 'setEntityTriggerActivation', target: actor, selection: { kind: 'disabled' } },
      { ...facing, target: actor },
      { kind: 'setEntityFrame', target: actor, frame: 1 },
      {
        kind: 'selectEntityBehavior',
        target,
        channel: 'auto',
        selection: { kind: 'use', value: 'legacy-001' },
      },
      { kind: 'setEntityState', target, state: 1 },
      { kind: 'setEntityState', target: { scene: s, entity: name(door + 1) }, state: 0 },
    ])
    ;[, , pressed, sw] = trigger
    const wait = { kind: 'wait', ms: 100 }
    assert.deepEqual(motor.map(leaf).filter(Boolean), [
      wait,
      { kind: 'playSound', asset: 'sound.pal.113' },
      wait,
      ...[1, 2, 3, 4].flatMap((frame) => [
        { ...facing, target },
        { kind: 'setEntityFrame', frame, target },
        wait,
      ]),
    ])
    sound = motor.find((c) => leaf(c)?.kind === 'playSound')
    frames = motor.filter((c) => leaf(c)?.kind === 'setEntityFrame')
    const entities = ctx.save.sceneRuntime[s].entities
    for (const [id, expected] of [
      [door, 4],
      [plate, 1],
    ]) {
      const actor = entities[name(id)]
      assert.deepEqual(
        [actor.facing, actor.fixedFrame, actor.motion.explicitAnimation],
        ['down', expected, expected],
      )
    }
    const states = ctx.save.world.script.entityState[s]
    assert.deepEqual([states[name(door)], states[name(door + 1)]], [1, 0])
  }
  motorPhases(sw, sound, frames, ctx, fights)
  return { plate, door, pressed, sound, frames }
}

export function auditWake(trace, views, commands, game) {
  const cue = trace.causes.filter(
    (c) =>
      c.phase === 'command' && (game ? c.actor === 1302 : c.occurrence.self?.entity === 'e1302'),
  )
  if (game)
    assert.deepEqual(
      cue.slice(0, 16).map((c) => [c.ip, c.command]),
      commands.slice(12143, 12159).map((op, i) => [12143 + i, op]),
    )
  else assert.equal(leaf(cue[0]).kind, 'stopMusic')
  const changes = cue.filter((c) =>
    game ? c.command?.opcode === 20 : leaf(c)?.kind === 'setEntityFrame',
  )
  assert.deepEqual(
    changes.map((c) => (game ? c.command.operands[0] : leaf(c).frame)),
    [1, 2, 3, 4, 5, 6],
  )
  const line = cue.find((c) => (game ? c.ip === 12158 : leaf(c)?.kind === 'dialog'))
  const times = [cue[0], ...changes, line].map((c) => c.atMs)
  for (let i = 1; i < times.length; i++)
    assert(Math.abs(times[i] - times[i - 1] - 200) < 65, `wake hold ${i}`)
  const drawn = new Set()
  for (const v of views) {
    const { pass, row } = v
    const delta = changes.filter((q) => q.order < pass.order).length
    if (checkPose(v, game, 'e1302', [544, 256], 0, delta)) drawn.add(delta)
    if (pass.order < line.order) assert(!hasInk(row))
    if (pass.order < cue[0].order) assert.equal(asset(row.effects.music), 78)
    else assert.equal(row.effects.music, game ? 0 : null)
  }
  assert.deepEqual([...drawn], [0, 1, 2, 3, 4, 5, 6])
  return times
}
export function tombDoors(ctx, stage, spec) {
  const { story, recording, fresh, steps } = ctx
  const { config, rooms, restored, sources } = stage
  const { game, commands } = config
  const entry = suzhouEntry(story, game).payload
  const groups = Map.groupBy(
    story.causes.filter((c) => c.phase === 'command'),
    (c) => (game ? name(c.actor) : c.occurrence.self?.entity),
  )
  const doors = []
  for (const [i, [plate, ip]] of spec.gates.entries()) {
    if (commands[ip].opcode !== 64) continue
    doors.push(
      auditDoor(ctx, stage, groups, plate, ip, steps.walks[i].at(-1), steps.walks[i + 1][0]),
    )
  }
  const requests = recording.events.filter((e) => e.kind === 'sfx-request' && e.asset === 113)
  const sounds = recording.events.filter((e) => e.kind === 'sfx-start' && e.asset === 113)
  assert.equal(requests.length, doors.length)
  assert.deepEqual(
    sounds.map((e) => [e.cue, e.context, e.frames]),
    requests.map((e) => [e.cue, 'running', 46582]),
  )
  const events = new Map(),
    proof = []
  for (const [i, door] of doors.entries()) {
    const { plate, door: id, pressed, sound, frames } = door
    assert(requests[i].atMs >= sound.atMs && requests[i].atMs < frames[0].atMs)
    events.set(name(plate), [pressed])
    events.set(name(id), frames)
    proof.push({
      plate,
      id,
      tick: pressed.tick,
      sound: sound.tick,
      frames: frames.map((q) => q.tick),
    })
  }
  const still = new Map(
    [...sources].map(([scene, cast]) => [
      scene,
      [...cast].filter(([, actor]) => !actor.autoLabel && actor.sState > 0),
    ]),
  )
  for (const [i, part] of [...rooms, ...restored].entries()) {
    const reload = i >= rooms.length
    for (const view of part) {
      const { pass } = view
      for (const [id, a] of still.get(pass.scene)) {
        if (reload && spec.readback && id === 'e1302') continue
        const changed = events.get(id)
        let frame = game
          ? entry.gs.allEventObjects[a.id].scriptedFrame
          : (entry.sceneRuntime[pass.scene]?.entities[id]?.fixedFrame ?? a.currentFrameNum)
        if (changed) {
          assert.equal(frame, 0, id)
          frame = changed.filter((c) => reload || c.order < pass.order).length
        }
        checkPose(view, game, id, [a.x, a.y], a.direction, frame)
      }
    }
  }
  let waking
  if (fresh && spec.readback) {
    waking = auditWake(fresh, restored[0], commands, game)
    let prior = ''
    for (const { row } of restored[0]) {
      if (!prior && !hasInk(row)) continue
      assert.equal(row.slots.length, 1)
      const caption = row.slots[0].lines.join('')
      assert(caption?.startsWith(prior) && commands[12158].text.startsWith(caption))
      const ready = caption === commands[12158].text
      assert.equal(row.dialogueWait, ready ? 'top' : null)
      const expected = [['text', caption, 44, 26]]
      if (ready) expected.push(['cursor', 0, 252, 26])
      assert.deepEqual(row.marks, expected)
      prior = caption
    }
    assert(prior)
  }
  return { ambient: new Set(requests.map((e) => e.cue)), proof, waking }
}
