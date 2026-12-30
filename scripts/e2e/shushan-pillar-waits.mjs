import assert from 'node:assert/strict'
import { verifyReforgeTimerRegistration } from './runtime-wait-history.mjs'
import { originalRun } from './shushan-pillar-script.mjs'
import { hasInk } from './story-world-frames.mjs'

// Check 0x09 waits, direct 0x05 redraws and L28721. Other choreography
// (the descent, parallel tracks, fades and movie clocks) has its own receipts.
function waits(commands, first, last, redraw, depth = 0) {
  assert(depth < 3)
  const result = []
  for (let ip = first; ip <= last; ip++) {
    const c = commands[ip]
    if (c.op === 'end') break
    if (c.opcode === 4) result.push(...waits(commands, c.operands[0], 24659, redraw, depth + 1))
    // The fade inside PAL_MakeScene precedes the redraw hold.
    if (redraw && c.opcode === 5) result.push([ip, 60 * Math.max(1, c.operands[1])])
    if (ip === 28721) {
      // 0x80 with scene updates makes 32 passes at FRAME_TIME.
      assert.deepEqual([c.opcode, ...c.operands], [0x80, 0, 0, 0])
      result.push([ip, 3200])
    }
    if (c.opcode === 9) result.push([ip, 100 * Math.max(1, c.operands[0])])
  }
  return result
}

export function waitPlan({ commands, spec }) {
  const regions =
    spec.actor === 'e2399'
      ? [
          ['s145', 23969, 23969, [23967, 23970]],
          ['s169', 24720, 24733, 0],
          ['s145', 23995, 23997, [23993, 24001]],
          ['s145', 24061, 24061, [24060, 24064]],
          ['s145', 24065, 24065, [24064, 24068]],
          ['s145', 24069, 24069, [24068, 24074]],
          ['s145', 24078, 24078, [24077, 24081]],
          ['s153', 24148, 24615, 0],
        ]
      : spec.last
        ? [
            // L25000 is the overlapping cliff walk, already timed as a single sequence.
            ['s150', 25002, 25026, 1],
            ['s151', 24908, 24975, 0],
            ['s173', 27740, 27764, 0],
            ['s174', 27775, 27937, 0],
            ['s193', 28624, 28638, 0],
            ['s194', 28663, 28702, 0],
            ['s195', 28717, 28736, 0],
            ['s196', 28739, 28764, 0],
            ['s197', 28765, 28777, 0],
            ['s198', 28778, 28835, 0],
            ['s199', 28840, 28852, 0],
            ['s177', 27955, 28013, 0],
          ]
        : []
  return regions.map(([scene, first, last, offset]) => ({
    scene,
    first,
    offset,
    entries: waits(commands, first, last, spec.last || scene === 's153' || scene === 's145'),
  }))
}

// Anchor the reunion waits to the two surrounding cues. A camera cut
// can have its own presentation interval earlier in this same run.
function cueOrder(causes, runId, commands, ip) {
  const key = `dlg.${commands[ip].messageIndex}`
  const hits = causes.filter(
    (t) =>
      t.runId === runId &&
      t.phase === 'command' &&
      t.occurrence?.command?.command?.kind === 'dialog' &&
      t.occurrence.command.command.cue.rows.at(-1)?.text === key,
  )
  assert.equal(hits.length, 1, `expected one source cue at L${ip}`)
  return hits[0].order
}
function betweenCues(causes, runId, commands, bounds, timers) {
  const [start, stop] = bounds.map((ip) => cueOrder(causes, runId, commands, ip))
  assert(start < stop)
  return timers.filter((t) => start < t.order && t.order < stop)
}

// A clear screen can still be wrong if two successive turns were committed
// together. Start from the last actually painted pose, apply the original
// turns up to this 0x05, and keep all other actors in place.
function redrawPoses(source, scene, ip, previous, drawn) {
  const { commands, scenes } = source
  const pose = (q) =>
    Object.fromEntries(
      q.cast.map(({ id, asset, facing, frame, position }) => [
        id,
        { asset, facing, frame, position },
      ]),
    )
  const expected = pose(previous)
  const turns = []
  for (let i = ip - 1; i >= 0; i--) {
    const c = commands[i]
    if (c.opcode === 0x04) {
      const sub = originalRun(source, c.operands[0])
      assert.equal(commands[sub.at(-1)].op, 'end')
      turns.unshift(...sub.slice(0, -1))
    } else if (c.opcode === 0x15 || c.opcode === 0x16) turns.unshift(i)
    else break
  }
  for (const i of turns) {
    const {
      opcode,
      operands: [a, b, c],
    } = commands[i]
    assert(opcode === 0x15 || opcode === 0x16)
    const party = opcode === 0x15
    const id = party ? 'party' : `e${a - 1}`
    const actor = expected[id]
    assert(actor, `missing actor ${id}`)
    const direction = party ? a : b
    const frames = party ? 3 : scenes[scene].eventObjects.find((x) => x.id === a - 1).nSpriteFrames
    actor.facing = ['down', 'left', 'up', 'right'][direction]
    actor.frame = direction * frames + (party ? b : c)
  }
  for (const row of drawn) assert.deepEqual(pose(row), expected, `redraw L${ip} frame ${row.id}`)
}

// Parallel motion continues in the memory scenes. A direct 0x15 or
// 0x16 still owns a visible turn before the next line. Select the target
// from the original instruction, independently of the authored command.
function directTurns(source, scene, ip, drawn) {
  for (let i = ip - 1; i > 0; i--) {
    const c = source.commands[i]
    if (c.opcode !== 0x15 && c.opcode !== 0x16) break
    const [a, b, d] = c.operands
    const player = c.opcode === 0x15
    if (player) assert.equal(d, 0)
    const key = player ? 'party' : `e${a - 1}`
    const direction = player ? a : b
    const count = player
      ? 3
      : source.scenes[scene].eventObjects.find((actor) => actor.id === a - 1).nSpriteFrames
    const target = [
      ['down', 'left', 'up', 'right'][direction],
      direction * count + (player ? b : d),
    ]
    for (const row of drawn) {
      const actor = row.cast.find((p) => p.id === key)
      assert.deepEqual(
        [actor?.facing, actor?.frame],
        target,
        `turn L${i} before L${ip} ${key} frame ${row.id}`,
      )
    }
  }
}

// Opening redraws must also show the completed scene after the reveal.
// L24911/L27746 hold for 60 ms and L28664/L28841 for 120 ms.
function afterReveal(ctx, scene, ip, drawn, start, stop) {
  if (ctx.r.engine !== 'game' || ![24911, 27746, 28664, 28841].includes(ip)) return drawn
  const expected = ip === 28664 || ip === 28841 ? 120 : 60
  const last = drawn.findLast((q) => q.effects.paletteFade != null)
  assert(
    last && last.world?.scene === scene && drawn.some((q) => q.lit && q.fading),
    `missing reveal L${ip}`,
  )
  const held = drawn.filter((q) => q.id > last.id)
  const ms = held.length ? stop - held[0].atMs : 0
  if (ms < expected)
    ctx.issue('missing-post-reveal-delay', last, {
      scene,
      ip,
      expected,
      actual: ms,
      interval: stop - start,
    })
  return held
}

// A wait following a turn is the actor's first opportunity to show the
// new pose. Unrelated automatic actors may continue during 0x09.
function turnInterval(ctx, source, scene, ip, start, stop) {
  if (!source.spec.last || ![0x15, 0x16].includes(source.commands[ip - 1].opcode)) return
  const frames = ctx.rows.filter((q) => q.atMs >= start && q.atMs < stop)
  assert(
    frames.length &&
      frames.every(
        (q) =>
          q.lit && q.world?.scene === scene && !hasInk(q) && !q.slots.length && !q.dialogueWait,
      ),
    `obscured action before L${ip}`,
  )
  directTurns(source, scene, ip, frames)
}

// PAL redraws the world before its delay. A timer alone does not prove
// an intermediate pose reached the screen.
function visibleRedraw(ctx, source, scene, ip, start, stop) {
  const band = ctx.rows.filter((q) => q.atMs >= start && q.atMs < stop)
  const drawn = afterReveal(ctx, scene, ip, band, start, stop)
  if (drawn !== band && !drawn.length) return
  assert(
    drawn.length &&
      drawn.every(
        (q) =>
          q.world?.scene === scene &&
          q.lit &&
          !q.fading &&
          !hasInk(q) &&
          !q.slots.length &&
          !q.dialogueWait,
      ),
    `missing redraw L${ip}`,
  )
  if (scene !== 's145' && scene !== 's153') return directTurns(source, scene, ip, drawn)
  const previous = ctx.rows[drawn[0].id - ctx.rows[0].id - 1]
  assert(previous)
  redrawPoses(source, scene, ip, previous, drawn)
}

export function inspectWaits(ctx, source, runs, program) {
  const plan = waitPlan(source)
  if (!plan.length) return []
  const game = ctx.r.engine === 'game'
  const causes = ctx.story.causes
  const clocks = causes.filter((c) => c.phase === 'clock')
  const operations = ctx.recording.events.filter((e) => e.kind === 'script-op')
  const checked = []
  for (const { scene, first, offset, entries } of plan) {
    if (game) {
      const ips = new Set(entries.map(([ip]) => ip))
      // A 0x05 that owns a manual page is revisited after confirmation.
      // Only the invocation that actually clears the screen starts its delay.
      const calls = operations.filter(
        (e, i) =>
          e.scene === scene &&
          ips.has(e.ip) &&
          e.opcode === source.commands[e.ip].opcode &&
          (e.opcode === 9 || e.ip === 28721 || (e.opcode === 5 && operations[i + 1]?.ip !== e.ip)),
      )
      assert.deepEqual(
        calls.map((c) => c.ip),
        entries.map((e) => e[0]),
        `${scene} waits L${first}`,
      )
      for (const [i, call] of calls.entries()) {
        const next = operations.find((e) => e.order > call.order && e.ip !== call.ip)
        assert(next && next.atMs > call.atMs, `wait did not advance L${call.ip}`)
        if (call.ip === 28721) {
          assert.equal(next.ip, 28722)
          assert(Math.abs(next.atMs - call.atMs - 3200) < 100, 'night palette transition duration')
        }
        if (call.opcode === 5) {
          assert(next.atMs - call.atMs >= entries[i][1])
          visibleRedraw(ctx, source, scene, call.ip, call.atMs, next.atMs)
        }
        if (call.opcode === 9) turnInterval(ctx, source, scene, call.ip, call.atMs, next.atMs)
        checked.push([scene, call.ip, entries[i][1], next.atMs - call.atMs])
      }
    } else {
      const target =
        scene === 's145' ? (first === 23969 ? 23933 : 23975) : scene === 's150' ? 24998 : first
      const at = program.findIndex(([where, , ip]) => scene === where && target === ip)
      assert(at >= 0)
      const run = runs[at]
      const timers = causes.filter(
        (c) =>
          c.scene === scene &&
          c.runId === run.runId &&
          c.phase === 'wait-start' &&
          c.occurrence?.timing === 'interactive' &&
          (c.occurrence.command?.command?.kind === 'wait' ||
            (scene === 's195' && c.occurrence.command?.command?.kind === 'setAmbience')) &&
          // s198 uses one two-iteration walk for L28811 and L28813.
          (scene === 's198' || c.occurrence.path?.length === 2),
      )
      const active = Array.isArray(offset)
        ? betweenCues(causes, run.runId, source.commands, offset, timers)
        : scene === 's153' || source.spec.last
          ? timers.slice(offset)
          : timers.slice(offset, offset + entries.length)
      assert.equal(active.length, entries.length, `${scene} foreground waits L${first}`)
      for (const [i, t] of active.entries()) {
        const [ip, expected] = entries[i]
        const cmd = t.occurrence.command.command
        if (ip === 28721)
          assert.deepEqual([cmd.kind, cmd.ambience, cmd.fadeMs], ['setAmbience', 'warm', 3200])
        else assert.equal(cmd.kind, 'wait')
        const ms = ip === 28721 ? cmd.fadeMs : cmd.ms
        verifyReforgeTimerRegistration(t, clocks[0])
        const [finish, duplicate] = causes.filter(
          (c) => c.phase === 'wait-end' && c.waitId === t.waitId,
        )
        const due = clocks.find((c) => c.order > t.order && !c.frozen && c.now >= t.deadline)
        assert(finish && !duplicate && due && finish.order > due.order)
        assert.deepEqual(
          [finish.reason, finish.runId, finish.occurrence.id, finish.now, finish.clock.frameId],
          ['deadline', t.runId, t.occurrence.id, due.now, due.clock.frameId],
        )
        assert.equal(t.ms, ms)
        // Anchor the five exit groups once, immediately after the first pair.
        // Without it a due 100 ms timer can cross a second movement tick.
        if (ip === 24561) {
          const aligned = causes.filter(
            (c) => c.phase === 'command' && c.occurrence?.command?.command?.alignWorldCadence,
          )
          assert.deepEqual(
            aligned.map((c) => [c.scene, c.runId, c.occurrence]),
            [['s153', run.runId, t.occurrence]],
            'only L24561 aligns the assembly',
          )
          assert.equal(cmd.alignWorldCadence, true)
          const beat = causes.find((c) => c.order > t.order && c.phase === 'cadence')
          assert.deepEqual(
            [beat?.sceneVisit, beat?.before],
            [t.sceneVisit, { tick: t.tick, accumulator: 0 }],
            'L24561 did not reset the movement clock',
          )
        }
        if (ip === 28721) {
          const following = active[i + 1]
          assert(following?.order > finish.order && entries[i + 1][0] === 28722, 'early L28722')
          const blend = ctx.rows.filter((q) => q.atMs >= t.atMs && q.atMs < finish.atMs)
          const levels = new Set()
          for (const q of blend) {
            const elapsed = q.atMs - t.atMs
            assert(q.lit && q.world.scene === scene && !hasInk(q), `hidden L28721 frame ${q.id}`)
            const tint = q.effects.tint
            const alpha = (tint[0] - 117) / 138
            assert(Math.abs(alpha * 3200 - elapsed) < 100, `L28721 tint clock ${q.id}`)
            levels.add(tint[0])
          }
          assert(levels.size >= 32, 'missing L28721 intermediate colours')
        }
        if (source.commands[ip].opcode === 5)
          visibleRedraw(ctx, source, scene, ip, t.atMs, finish.atMs)
        if (source.commands[ip].opcode === 9)
          turnInterval(ctx, source, scene, ip, t.atMs, finish.atMs)
        checked.push([scene, ip, ms, finish.now - t.now])
        if (ms !== expected)
          ctx.issue('foreground-wait-duration', null, {
            scene,
            ip,
            expected,
            actual: ms,
            path: t.occurrence.path,
          })
      }
    }
  }
  return checked
}
