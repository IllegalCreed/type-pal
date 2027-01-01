import assert from 'node:assert/strict'

// SSS.MKF: 0x01 consumes a field tick. 0x03 and an accepted nonzero
// target of 0x06 redispatch in this tick. A zero target stays at 0x06.
export function checkWildlifeSource(commands) {
  const raw = (opcode, a = 0, b = 0) => ({ op: 'raw', opcode, operands: [a, b, 0] })
  const page = (ip, expected) => {
    for (const c of expected) {
      const { label, ...op } = commands[ip]
      if (label) assert.equal(label, `L_${ip}`)
      assert.deepEqual(op, c, `wildlife instruction ${ip++}`)
    }
  }
  page(35627, [raw(0x87), { op: 'goto', to: 'L_35627', frameDelay: 0 }])
  page(36606, [
    raw(0x14, 7),
    { op: 'end', advance: true },
    raw(0x14, 6),
    { op: 'end', advance: true },
    raw(6, 20, 36606),
    raw(0x14),
    raw(6, 8),
    { op: 'end', reset: true, resetTo: 36606, idleFrames: 0 },
  ])
}

export function roll(sample, chance, stats) {
  assert(Number.isFinite(sample) && sample >= 0 && sample < 1, 'invalid wildlife random sample')
  const low = sample * 100 < chance
  stats[chance] ??= [0, 0]
  const pair = stats[chance]
  pair[low ? 0 : 1]++
  return low
}

function step(phase, take, commands, rolls) {
  let { ip, frame } = phase
  let occurrence
  for (;;) {
    const c = take('command')
    occurrence = c.occurrence
    assert.equal(c.channel, 'auto')
    assert.deepEqual([c.ip, c.command], [ip, commands[ip]])
    assert.deepEqual([occurrence.ip, occurrence.command], [ip, commands[ip]])
    if (ip === 35628) {
      ip = 35627
      continue
    }
    if (ip === 35627) frame = (frame + 1) % 4
    else if (ip === 36606 || ip === 36608 || ip === 36611) frame = commands[ip].operands[0]
    else if (ip === 36610 || ip === 36612) {
      const q = take('wildlife-roll')
      const [rate, target] = commands[ip].operands
      assert.deepEqual([q.ip, q.rate, q.target], [ip, rate, target])
      assert.deepEqual(q.occurrence, occurrence)
      if (!roll(q.sample, rate - 1, rolls)) {
        if (!target) break
        ip = target
        continue
      }
    } else if (ip === 36613) {
      ip = 36606
      break
    } else assert(ip === 36607 || ip === 36609)
    ip++
    break
  }
  return { ip, frame, occurrence }
}

function phaseOf(gs, actor) {
  const a = gs.allEventObjects[actor.id]
  const local = gs.npcs.find((n) => n.id === actor.id)
  if (local) assert.deepEqual(local, a, 'wildlife room/save mismatch')
  assert.deepEqual(
    [a.id, a.x, a.y, a.spriteNum, a.sState, a.sVanishTime, a.facing, a.autoLabel],
    [actor.id, actor.x, actor.y, actor.spriteNum, actor.sState, 0, 'down', actor.autoLabel],
  )
  const ip = a.autoCursor?.ip
  const frame = a.scriptedFrame
  if (actor.id <= 3299) assert([35627, 35628].includes(ip) && [0, 1, 2, 3].includes(frame))
  else if (actor.sState) {
    const poses = [[0, 6], [7], [7], [6], [6], [6], [0], [0]]
    assert(poses[ip - 36606]?.includes(frame), 'unreachable idle posture')
  } else assert.deepEqual([ip, frame], [actor.id === 3302 ? undefined : 26111, 0])
  return { ip, frame }
}

export function gameIdle({ trace, actor, entry, until, records, commands, rolls }) {
  const id = actor.id
  const batches = records.filter((q) => q.phase === 'auto-batch-start')
  const ends = records.filter((q) => q.phase === 'auto-batch-end')
  assert.equal(ends.length, batches.length)
  const commits = trace.events.filter(
    (q) =>
      q.scene === 's192' &&
      q.kind === 'actor' &&
      q.id === `e${id}` &&
      q.order < until &&
      q.source === 'commit:applyRawOpcode',
  )
  let written = 0
  const phases = ['auto-visit', 'auto-before', 'auto-step', 'wildlife-roll']
  const calls = records.filter(
    (q) =>
      q.actor === id &&
      (phases.includes(q.phase) || (q.phase === 'command' && q.channel === 'auto')),
  )
  const snapshots = trace.saveCaptures.filter((c) => c.order > entry.order && c.order < until)
  const initial = phaseOf(entry.payload.gs, actor)
  const updates = [{ ...initial, order: -1 }]
  let i = 0
  let last = 0
  for (const [j, batch] of batches.entries()) {
    const finish = ends[j]
    assert(batch.commandsReady && batch.npcIds.filter((n) => n === id).length === 1)
    assert.deepEqual([finish.batchId, finish.tick], [batch.batchId, batch.tick])
    assert(last < batch.order && batch.order < finish.order)
    last = finish.order
    const take = (phase) => {
      const c = calls[i++]
      assert.equal(c?.phase, phase, `missing or duplicate ${phase} e${id}`)
      for (const k of ['batchId', 'tick', 'sceneVisit']) assert.equal(c[k], batch[k])
      assert(c.order > batch.order && c.order < finish.order)
      return c
    }
    const visit = take('auto-visit')
    const current = updates.at(-1)
    assert.deepEqual([visit.state, visit.vanish], [actor.sState, 0])
    if (!actor.sState) {
      assert.equal(visit.ip, current.ip ?? null)
      continue
    }
    assert.deepEqual([visit.label, visit.ip], [actor.autoLabel, current.ip])
    const start = take('auto-before')
    const next = (phase) => {
      const c = take(phase)
      assert.deepEqual([c.autoCallId, c.runId], [start.autoCallId, start.runId])
      return c
    }
    const state = step(current, next, commands, rolls)
    const end = next('auto-step')
    assert.deepEqual(start.before, end.before)
    assert.deepEqual(end.occurrence, state.occurrence)
    for (const [actual, expected] of [
      [end.before, current],
      [end.after, state],
    ]) {
      assert.deepEqual([actual.layout, actual.autoFrames], [0, id < 3300 ? 4 : 16])
      assert.deepEqual(
        [actual.ip, actual.frame, actual.position, actual.facing, actual.idle],
        [expected.ip, expected.frame, [actor.x, actor.y], 'down', 0],
      )
    }
    if (state.frame !== current.frame) {
      const write = commits[written++]
      assert(write && write.order > calls[i - 2].order && write.order < end.order)
      assert.deepEqual([write.tick, write.sceneVisit], [batch.tick, batch.sceneVisit])
      for (const [pose, frame] of [
        [write.before, current.frame],
        [write.state, state.frame],
      ]) {
        assert.deepEqual(
          [pose.frame, pose.position, pose.sprite, pose.facing, pose.visible, pose.state],
          [frame, [actor.x, actor.y], actor.spriteNum, 'down', true, actor.sState],
        )
      }
    }
    updates.push({ ip: state.ip, frame: state.frame, order: end.order })
  }
  assert.equal(written, commits.length, 'unbound wildlife commit')
  assert.equal(i, calls.length, `orphan automatic command e${id}`)
  for (const { order, payload } of snapshots) {
    const { ip, frame } = updates.findLast((u) => u.order < order)
    assert.deepEqual(phaseOf(payload.gs, actor), { ip, frame }, `saved cursor e${id}`)
  }
  return updates
}
