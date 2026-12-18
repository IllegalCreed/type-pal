import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'

// L_36477–89, the street dog, independent of the chase in the house.
// A 0x06 hit jumps in the current beat. A miss leaves one whole empty tick.
// Each entry identifies one leaf in the original sequence and its control
// path in the generated loop. Saves can interrupt a repeat or either while.
function idleBark(commands, calls, saved) {
  const idle = ['F0', 200, 'F1', 200]
  const bark = ['F0', 100, 'A', 100, 'A', 100, 'A', 200]
  const chance = (ip) => `p${101 - commands[ip].operands[0]}`
  const words = [
    ...idle,
    chance(36481),
    ...idle,
    100,
    ...bark,
    chance(36487),
    ...bark,
    100,
    'touch',
    100,
  ]
  const path = (...steps) => ['initial', 0, ...steps.flatMap((i) => ['body', i])]
  const yaps = (base, offset) => [
    path(...base, offset),
    path(...base, offset + 1),
    ...[0, 1, 0, 1].map((x) => path(...base, offset + 2, x)),
    path(...base, offset + 3),
    path(...base, offset + 4),
  ]
  const paths = [
    ...[0, 1, 2, 3, 4].map((i) => path(i)),
    ...[0, 1, 2, 3].map((i) => path(4, i)),
    path(5),
    ...yaps([], 6),
    path(11),
    ...yaps([11], 0),
    path(12),
    path(13),
    path(14),
  ]
  const token = (c) => {
    if (c.kind === 'loop' && c.mode === 'while' && c.cond.kind === 'chance')
      return `p${c.cond.percent}`
    if (c.kind === 'wait') return c.ms
    assert.deepEqual(c.target, { scene: 's023', entity: 'e460' }, 'wrong e460 target')
    if (c.kind === 'setEntityFrame') return `F${c.frame}`
    if (c.kind === 'animEntity') return 'A'
    assert(
      c.kind === 'setEntityTriggerActivation' &&
        equal(c.selection, { kind: 'use', value: { on: 'touch', range: 3 } }),
      'wrong e460 touch arm',
    )
    return 'touch'
  }
  const root = calls[0].occurrence
  assert.deepEqual(
    [root.path, root.command.kind, root.command.mode],
    [path(), 'loop', 'forever'],
    'lost e460 outer loop',
  )
  const resume = saved?.cursor.resume.frames
  let allowed = [0]
  if (resume) {
    // Restoring emits the enclosing loops again before the saved leaf.
    const [outer, ...nested] = resume
    assert.equal(outer.index, 0, 'e460 initial root')
    assert.equal(saved.cursor.behavior, 'default')
    if (nested.length) {
      const [head, child, leaf] = nested
      if (head.index === 15)
        allowed = [0] // completed outer loop
      else if (head.index === 8 || (head.index === 11 && child?.index === 2)) {
        // A checkpoint can precede the repeat, stop inside either iteration,
        // or hold the completed body just before its loop settles.
        const [base, control, step] =
          head.index === 8 ? [12, head.control, child] : [21, child.control, leaf]
        const iteration = control?.iteration ?? 1
        assert(iteration === 1 || iteration === 2)
        const index = step?.index ?? 0
        assert(index >= 0 && index <= 2)
        allowed = [base + 2 * (iteration - 1) + index]
      } else if (
        (head.index === 4 && child?.index === 4) ||
        (head.index === 11 && child?.index === 5)
      ) {
        allowed = head.index === 4 ? [5, 9] : [19, 27]
      } else if (!child && head.control?.phase === 'body') {
        assert([4, 11].includes(head.index))
        allowed = head.index === 4 ? [5] : [19]
      } else {
        const place = path(...nested.map((f) => f.index))
        allowed = paths.flatMap((p, i) => (equal(p, place) ? [i] : []))
      }
      assert(allowed.length && allowed[0] != null, 'invalid e460 continuation')
    }
  }
  let seen = false
  for (const { occurrence: o, tick } of calls.slice(1)) {
    const c = o.command.command ?? o.command
    if (c.kind === 'repeat') {
      assert(
        c.count === 2 && [path(8), path(11, 2)].some((p) => equal(o.path, p)),
        'e460 repeat changed',
      )
      continue
    }
    if (!seen && resume && c.kind === 'loop' && o.path.length < paths[allowed[0]].length) {
      const i = o.path.at(-1) === 4 ? 4 : 18
      assert(equal(o.path, paths[i]) && token(c) === words[i], 'wrong e460 resumed odds')
      continue
    }
    const value = token(c)
    seen = true
    allowed = allowed
      .filter((j) => words[j] === value && equal(o.path, paths[j]))
      .flatMap((j) => {
        if (j === 4 || j === 8) return [5, 9]
        if (j === 18 || j === 26) return [19, 27]
        return [(j + 1) % words.length]
      })
    assert(allowed.length, `e460 missed blink or bark at tick ${tick} ${value}`)
  }
  assert(seen, 'empty e460 loop')
}

// Handoff verification checks timer identity, pauses and consumption.
// Additionally require every authored wait, the first eligible deadline,
// and the mandatory use of an overrun on the next pose in that frame.
function verifyTimers(story, id, trace) {
  const clocks = story.causes.filter((c) => c.phase === 'clock' && !c.frozen)
  const calls = trace.filter(
    (c) => c.phase === 'command' && c.occurrence.command.command?.kind === 'wait',
  )
  const resets = trace.filter((c) => {
    const op = c.occurrence?.command.command
    return (
      c.phase === 'command' &&
      op &&
      ![
        'setEntityFrame',
        'animEntity',
        'setEntityFacing',
        'setEntityTriggerActivation',
        'wait',
      ].includes(op.kind)
    )
  })
  const receipts = trace.filter((c) => c.phase === 'runtime-wait-consumed')
  const events = Map.groupBy(
    trace.filter((c) => c.waitId != null),
    (c) => c.waitId,
  )
  assert.equal(calls.length, receipts.length, `missing wait receipt ${id}`)
  let prior
  for (const [i, e] of calls.entries()) {
    const r = receipts[i],
      next = calls[i + 1]
    const key = `wrong wait ${id} at ${e.tick}`
    // Both authored waits must be whole beats. A 520ms pause starts
    // a new timer and cannot donate a fractional refresh to a pose.
    const duration = e.occurrence.command.command.ms
    const same = prior?.runId === e.runId && prior.frame === e.clock.frameId
    const whole = duration >= 100 && duration % 100 === 0
    const continued =
      same && !resets.some((c) => c.runId === e.runId && prior.order < c.order && c.order < e.order)
    const carry = continued && whole && !r.resumed && prior.late < 100 ? prior.late : 0
    assert.deepEqual(
      [r.occurrence.id, r.durationMs, r.poseElapsedMs ?? 0, r.stepElapsedMs],
      [e.occurrence.id, duration, carry, undefined],
      key,
    )
    prior = undefined
    if (r.waitId === null) {
      assert(r.resumed?.remainingMs === 0, key)
      continue
    }
    const group = events.get(r.waitId)
    const start = group[0]
    assert(start.phase === 'wait-start' && e.order < start.order && start.order < r.order, key)
    const marker =
      group.findLast((q) => q.phase === 'wait-resume' || q.phase === 'wait-pause') ?? start
    const due =
      marker.phase === 'wait-pause'
        ? null
        : clocks.find((v) => v.order > marker.order && v.now >= marker.deadline)
    const end = group.find((c) => c.phase === 'wait-end')
    if (end?.reason === 'deadline') {
      assert(due && due.order < end.order, key)
      assert.deepEqual(
        [end.now, end.clock.frameId, end.runId],
        [due.now, due.clock.frameId, e.runId],
        key,
      )
      if (whole)
        prior = {
          late: due.now - marker.deadline,
          frame: due.clock.frameId,
          runId: e.runId,
          order: end.order,
        }
    } else {
      assert(!due || end?.order < due.order, `stalled timer ${id}`)
      assert(!next || next.runId !== e.runId, key)
    }
  }
}

function waypoint(ctx, id, calls) {
  const first = id === 'e410' ? 7267 : id === 'e411' ? 7284 : 7106
  const n = ctx.commands[first].operands[0]
  const delay = 100 * (n + (n % 2 === 0 ? 1 : 0))
  const prefix = id === 'e480' ? [200, 'down', 0, delay] : [delay]
  const take = ({ kind, facing, frame, ms }) =>
    ({ wait: ms, setEntityFacing: facing, setEntityFrame: frame })[kind]
  const loop = calls.find((c) => c.command.mode === 'forever')?.command
  assert(loop, `missing movement loop ${id}`)
  const i = loop.body.findIndex((o) => o.command?.kind === 'moveEntity')
  assert.deepEqual(
    loop.body.slice(i + 1, i + 1 + prefix.length).map((o) => take(o.command)),
    prefix,
    `wrong first waypoint hold ${id}`,
  )
  const arrival = ctx.story.causes.find(
    (c) => c.entity === id && c.phase === 'motion-slot-committed' && c.slot.kind === 'move',
  )
  if (!arrival) return
  const after = calls.filter((c) => c.tick >= arrival.tick).slice(0, prefix.length + 1)
  const expected = [...prefix, undefined]
  let t = arrival.tick
  for (const [j, op] of after.entries()) {
    const value = expected[j]
    assert.equal(take(op.command), value, `wrong waypoint hold ${id}`)
    assert.equal(op.tick, t, `wrong waypoint clock ${id}`)
    if (typeof value === 'number' && value > 0) {
      t += value / 100
      const trace = ctx.story.causes.filter(
        (c) => c.occurrence?.self?.entity === id && c.occurrence?.timing === 'auto',
      )
      const start = trace.find(
        (c) =>
          c.phase === 'wait-start' &&
          c.tick === op.tick &&
          c.occurrence.command.command.ms === value,
      )
      // Serving the party pauses the current wait. A partial beat can
      // span both sides of the visit. Use the first post-resume clock.
      if (
        after[j + 1] &&
        trace.some((c) => c.waitId === start.waitId && c.phase === 'wait-pause')
      ) {
        const resume = trace.findLast((c) => c.waitId === start.waitId && c.phase === 'wait-resume')
        const end = trace.find((c) => c.waitId === start.waitId && c.phase === 'wait-end')
        const leaf = trace.find(
          (c) => c.occurrence.id === start.occurrence.id && c.phase === 'leaf-completed',
        )
        assert(
          resume &&
            end &&
            leaf &&
            resume.order < end.order &&
            end.order < leaf.order &&
            leaf.clock.frameId === end.clock.frameId,
          `late resumed waypoint ${id}`,
        )
        t = leaf.tick
      }
    }
    if (j === prefix.length) assert.equal(op.command.kind, 'moveEntity')
  }
}

// L_35710 retries idle in the very same tick. A hit at L_35711
// immediately paints frame 2. A miss costs one beat before frame 1.
// The long arm returns through L_35723, then both take L_35712–14.
function drink(commands, trace) {
  const frame = (i) => `f${commands[i].operands[0]}`
  const hold = (i) => 100 * (1 + commands[i].operands[0] + Number(commands[i + 1].op === 'end'))
  const chance = (i) => `p${101 - commands[i].operands[0]}`
  // The last 100ms after the while is unconditional. A failed 0x06
  // consumes one idle beat before the second roll, even on zero retries.
  const step = (token, ...path) => [token, ['initial', 0, 'body', ...path]]
  const sequence = [
    step(frame(35709), 0),
    step(100, 1),
    step(chance(35710), 2),
    step(100, 2, 'body', 0),
    step(100, 3),
    step(chance(35711), 4),
    ...[
      frame(35715),
      hold(35716),
      frame(35717),
      hold(35718),
      frame(35719),
      hold(35720),
      frame(35721),
      hold(35722),
    ].map((v, i) => step(v, 4, 'branch', i)),
    step(100, 4, 'branch', 0),
    step(frame(35712), 5),
    step(hold(35713), 6),
  ]
  const outer = trace.find((c) => c.phase === 'command')
  assert.equal(outer.occurrence.command.mode, 'forever', 'missing drink loop')
  let allowed = [0]
  let ready = outer.clock.frameId
  let gate, leaf
  for (const event of trace) {
    if (event === outer) continue
    const {
      occurrence: o,
      tick,
      phase,
      clock: { frameId },
    } = event
    if (phase === 'gate-wait') {
      assert.equal(ready, frameId, 'late drink gate')
      gate = event.gateId
      ready = null
    } else if (phase === 'gate-ready') {
      assert.equal(event.gateId, gate, 'unbound drink gate')
      ready = frameId
      gate = undefined
    } else if (phase === 'wait-end' && event.reason === 'deadline') {
      assert.deepEqual(leaf, [o.id, null], 'wrong drink timer')
      leaf = [o.id, frameId]
    } else if (phase === 'leaf-completed') {
      assert.deepEqual(leaf, [o.id, frameId], 'late drink completion')
      leaf = undefined
      ready = frameId
    }
    if (phase !== 'command') continue
    assert.equal(frameId, ready, 'late drink command')
    const op = o.command.command ?? o.command
    if (o.command.kind === 'leaf') {
      leaf = [o.id, op.kind === 'wait' ? null : frameId]
      ready = null
    }
    let token
    if (op.kind === 'setEntityFrame') {
      assert.deepEqual(op.target, { scene: 's025', entity: 'e482' }, 'wrong drink target')
      token = `f${op.frame}`
    } else if (op.kind === 'wait') token = op.ms
    else {
      assert(
        op.cond?.kind === 'chance' && (op.mode === 'while' || op.kind === 'branch'),
        'wrong drink branch',
      )
      token = `p${op.cond.percent}`
      assert.equal(op.kind, op.cond.percent === 96 ? 'loop' : 'branch', 'wrong drink roll')
    }
    allowed = allowed
      .filter((i) => sequence[i][0] === token && equal(sequence[i][1], o.path))
      .flatMap((i) => {
        if (i === 2 || i === 3) return [3, 4]
        if (i === 5) return [6, 14]
        if (i === 13) return [15]
        return [(i + 1) % sequence.length]
      })
    assert(allowed.length, `wrong e482 drink at ${tick} ${token}`)
  }
  const tail = trace.at(-1)
  const prior = trace.at(-2)
  const cancelled =
    tail.phase === 'run-ended' &&
    prior?.runId === tail.runId &&
    (prior.reason === 'abort' || (prior.phase === 'gate-rejected' && prior.gateId === gate))
  assert(
    cancelled ||
      ['runtime-wait-consumed', 'wait-remaining', 'wait-pause', 'gate-wait'].includes(tail.phase),
    'truncated e482 loop',
  )
}

export function cityCycles(ctx, id, calls) {
  if (!['e410', 'e411', 'e460', 'e480', 'e482'].includes(id)) return
  const { story, commands } = ctx
  const trace = story.causes.filter(
    (c) => c.occurrence?.timing === 'auto' && c.occurrence.self?.entity === id,
  )
  verifyTimers(story, id, trace)
  if (id === 'e482') return drink(commands, trace)
  if (id !== 'e460') return waypoint(ctx, id, calls)
  const groups = Map.groupBy(
    trace.filter((c) => c.phase === 'command'),
    (c) => c.sceneVisit,
  )
  let saved = story.restoreCommits[0].payload.sceneRuntime.s023?.automatic?.e460
  for (const [visit, list] of groups) {
    idleBark(commands, list, saved)
    const terminal = trace.findLast((c) => c.sceneVisit === visit)
    const abort = story.causes.find(
      (c) => c.sceneVisit === visit && c.entity === id && c.phase === 'auto-aborted',
    )
    assert(
      abort || ['runtime-wait-consumed', 'wait-remaining', 'gate-wait'].includes(terminal.phase),
      'stalled e460',
    )
    if (abort)
      saved = story.causes.findLast((c) => c.sceneVisit === visit && c.saved?.automatic?.e460)
        ?.saved.automatic.e460
  }
}
