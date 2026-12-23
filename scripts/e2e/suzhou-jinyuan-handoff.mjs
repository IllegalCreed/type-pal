import assert from 'node:assert/strict'

// The initial 140 ms wait precedes three rightward sets of four steps.
// Closing the observer after the key release can reach a later 100 ms
// rest. Bind the active repeat to real commits and its timer, not elapsed
// wall time or a guess from the facing sprite.
function liveProgress(story, calls, wait) {
  const committed = calls.filter((c) => c.phase === 'motion-slot-committed')
  const registered = calls.filter((c) => c.phase === 'motion-slot-registered')
  const completed = committed.length
  assert(completed <= 12 && (completed < 12 || wait), 'e408 left the initial straight')
  assert.equal(registered.length, completed + Number(!wait), 'e408 pending step count')
  for (const [i, entry] of registered.entries()) {
    assert.deepEqual([entry.slot.dir, entry.slot.activationOwnerId], ['right', 'e408'])
    if (i < completed)
      assert.deepEqual([committed[i].slotId, committed[i].tick], [entry.slotId, entry.tick + 1])
  }
  const starts = calls.filter((c) => c.phase === 'wait-start')
  const consumed = calls.filter((c) => c.phase === 'runtime-wait-consumed')
  const ends = calls.filter((c) => c.phase === 'wait-end')
  assert.deepEqual(
    [starts.length, consumed.length, ends.length + Number(Boolean(wait))],
    Array(3).fill(1 + Math.floor(completed / 4)),
  )
  for (const [i, start] of starts.entries()) {
    const duration = [140, 100, 100, 200][i]
    const used = consumed[i],
      end = ends[i]
    assert.deepEqual(
      [
        start.occurrence.command.command.ms,
        start.deadline,
        used.waitId,
        used.durationMs,
        used.remainingMs,
        used.resumed,
      ],
      [duration, start.now + start.ms, start.waitId, duration, start.ms, null],
    )
    if (end)
      assert(
        end.waitId === start.waitId &&
          end.reason === 'deadline' &&
          end.now >= start.deadline &&
          end.order < registered[i * 4].order,
        'e408 woke without its deadline',
      )
    else {
      assert.equal(completed, i * 4)
      assert.deepEqual([wait.kind, wait.durationMs], ['command', duration])
      const clock = story.causes.findLast((e) => e.phase === 'clock')
      assert(
        wait.remainingMs > 0 && Math.abs(start.deadline - clock.now - wait.remainingMs) < 1e-6,
        'wrong e408 live remainder',
      )
    }
  }
  return completed
}

export function childProgress(payload, live) {
  const { entities, automatic } = payload.sceneRuntime.s022
  const { cursor, wait } = automatic.e408
  assert.deepEqual(cursor, payload.world.script.behaviors.entities.s022.e408.auto.cursor)
  const repeat = (iteration) => ({ kind: 'repeat', iteration })
  const completed = live
    ? liveProgress(live.story, live.calls, wait)
    : wait
      ? 0
      : cursor.resume.frames[2]?.control?.iteration - 1
  assert(
    Number.isInteger(completed) && completed >= 0 && (live || completed < 4),
    'invalid e408 repeat',
  )
  const group = Math.floor(completed / 4)
  const path = wait
    ? group === 0
      ? [{ index: 1 }]
      : group === 3
        ? [{ index: 4 }]
        : [{ index: 2, control: repeat(group) }, { index: 1 }]
    : [
        ...(group < 2 ? [{ index: 2, control: repeat(group + 1) }] : []),
        { index: group < 2 ? 0 : 3, control: repeat((completed % 4) + 1) },
        { index: 0 },
      ]
  assert.deepEqual(
    cursor.resume.frames,
    [{ index: 0, control: { kind: 'loop', phase: 'body' } }, ...path],
    'wrong saved e408 continuation',
  )
  const phase = (completed + 1) % 4
  const motion = completed
    ? { gait: { phase: completed + 1, source: 'auto', owner: 'e408' } }
    : { explicitAnimation: 1 }
  const col = 99 + completed / 4
  assert.deepEqual(payload.world.script.entityPos.s022.e408, { col, row: 56, height: 0 })
  assert.deepEqual(entities.e408, { facing: 'right', motion })
  return { completed, wait, col, phase, motion }
}

// Suzhou's automatic scripts start on arrival in 026, before 027 takes
// its first input. Keep only the actors that can have issued a command
// affecting the first walk or turn, with their original recorder stamps.
function childRecords(story, game) {
  const events = story.events.filter(
    (e) => e.id === 'e408' && (e.kind === 'actor' || e.kind === 'actor-render'),
  )
  const calls = story.causes.filter((c) =>
    game
      ? c.channel === 'auto' && c.phase === 'command' && c.actor === 408
      : c.occurrence?.self?.entity === 'e408' &&
        [
          'command',
          'wait-start',
          'wait-end',
          'runtime-wait-consumed',
          'motion-slot-registered',
          'motion-slot-committed',
        ].includes(c.phase),
  )
  const visit = events[0].sceneVisit
  // Game snapshots the outgoing actor table once at the new scene event.
  // It must be a byte-equivalent observation, never an extra move or paint.
  if (game && events.at(-1).scene === 's023') {
    const copy = events.pop()
    const next = story.events.find((e) => e.kind === 'scene' && e.sceneVisit === visit + 1)
    const last = events.findLast((e) => e.kind === 'actor')
    assert.deepEqual(
      [next.scene, copy.kind, copy.sceneVisit, copy.tick, copy.source, copy.before, copy.renderId],
      ['s023', 'actor', visit + 1, next.tick, 'observe:causal', null, null],
    )
    assert(last.order < next.order && next.order < copy.order)
    assert.deepEqual(copy.state, last.state, 'outgoing child changed after scene switch')
  }
  for (const e of [...events, ...calls]) assert.deepEqual([e.scene, e.sceneVisit], ['s022', visit])
  return { events, calls }
}

export function gatePrefix(story, game, save) {
  const { events, calls } = childRecords(story, game)
  const gestures = story.causes.filter(
    (c) =>
      c.phase === 'command' &&
      (game ? c.channel === 'auto' && c.actor === 409 : c.occurrence?.self?.entity === 'e409'),
  )
  const { position, facing, sprite } = events[0].state
  assert.deepEqual([position, facing, sprite], [game ? [688, 1240] : [99, 56, 0], 'right', 79])
  const final = story.final.actors.e408
  if (game) {
    const e = save.gs.allEventObjects[408]
    assert.deepEqual(
      [e.x, e.y, e.facing, e.scriptedFrame, e.autoCursor.ip],
      [...final.position, final.facing, final.frame, final.autoIp],
    )
  } else {
    const { col, phase } = childProgress(save, { story, calls })
    assert.deepEqual(
      [final.position, final.facing, final.frameRendered],
      [[col, 56, 0], 'right', 12 + phase],
    )
  }
  // No data on the street beyond this boundary is read into the prefix.
  return { events, calls, gestures }
}

export function gateOpening(story, game, prefix) {
  const current = childRecords(story, game)
  const calls = [...prefix.calls, ...current.calls]
  const events = [...prefix.events, ...current.events]
  const moves = events.filter((e) => e.kind === 'actor')
  const renders = events.filter((e) => e.kind === 'actor-render')
  const anim = calls.find(
    (c) => c.phase === 'command' && c.occurrence?.command.command?.kind === 'animEntity',
  )
  // Observer orders and visit IDs are local to their section. World ticks
  // and activity IDs span the seam. Do not renumber either input trace.
  const previous = new Set([...prefix.events, ...prefix.calls])
  const before = (a, b) =>
    previous.has(a) === previous.has(b) ? a.order < b.order : previous.has(a)
  assert(prefix.events.at(-1).tick <= current.events[0].tick, 'gate tick reset')
  return { gate: { calls, renders, before, anim }, moves, completed: 0, col: 99, phase: 1 }
}

export function gateWait(calls, issued) {
  const startup = calls.slice(0, calls.indexOf(issued))
  const wait = startup.filter((c) =>
    ['wait-start', 'runtime-wait-consumed', 'wait-end'].includes(c.phase),
  )
  assert.deepEqual(
    wait.map((c) => c.phase),
    ['wait-start', 'runtime-wait-consumed', 'wait-end'],
  )
  const [start, consumed, wake] = wait
  const commands = startup.filter(
    (c) => c.phase === 'command' && c.occurrence.command.kind === 'leaf',
  )
  assert.deepEqual(
    commands.map((c) => c.occurrence.command.command.kind),
    ['animEntity', 'wait'],
  )
  assert.deepEqual(commands[0].occurrence.path, ['initial', 0, 'body', 0])
  assert.deepEqual(start.occurrence.path, ['initial', 0, 'body', 1])
  assert.deepEqual(
    [start.ms, consumed.durationMs, consumed.remainingMs, consumed.resumed],
    [140, 140, 140, null],
  )
  assert.deepEqual([wake.reason, wake.tick], ['deadline', issued.tick])
  assert(wake.now >= start.deadline && start.deadline === start.now + 140)
  for (const c of [...wait, ...commands])
    assert.deepEqual([c.runId, c.activityId], [issued.runId, issued.activityId])
  for (const c of wait)
    assert.deepEqual([c.waitId, c.occurrence.id], [start.waitId, commands[1].occurrence.id])
  return { waitMs: start.ms, resumed: 'live', tick: commands[0].tick }
}
