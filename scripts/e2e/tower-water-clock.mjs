import assert from 'node:assert/strict'
import { firstReforgeTimerEpoch, verifyReforgeTimerRegistration } from './runtime-wait-history.mjs'
import { continuingWait } from './suzhou-tournament-wait.mjs'

const root = ['initial', 0]
const outer = (n) => [...root, 'body', n]
const nested = (n) => [...outer(1), 'body', n]
const branch = [...nested(1), 'branch', 0]
const framesAt = (path) =>
  path
    .filter((n) => Number.isInteger(n))
    .map((index, i, a) =>
      i === a.length - 1 ? { index } : { index, control: { kind: 'loop', phase: 'body' } },
    )
const lookup = (tree, path) =>
  path.slice(1).reduce((value, key) => value[key === 'branch' ? 'then' : key], tree)
const follow = (path) =>
  path.length === 6 ? nested(1) : outer(path.at(-1) === 28 ? 0 : path.at(-1) + 1)

// Derive authored holds from the original opcode distances. Reject a
// different stage or opportunity path even when it happens not to be taken.
function compiledProgram({ poses, scene, id, actor }, doc) {
  const entity = doc.entities.find((q) => q.id === id)
  const { col, row, height } = entity.pos
  assert.deepEqual(
    [
      entity.sprite,
      entity.initialPage,
      entity.pages[0].auto,
      entity.facing ?? 'down',
      16 * (col - row),
      8 * (col + row) - 16 * height,
    ],
    ['sprite-490', 'default', 'default', 'down', actor.x, actor.y],
  )
  const { initial, stages } = entity.behaviors.auto.default.flow
  assert.deepEqual([initial, stages.length, stages[0].id], ['initial', 1, 'initial'])
  const loop = (body) => ({ kind: 'loop', mode: 'forever', body })
  const wait = (ms) => ({ kind: 'wait', ms })
  const output = (frame) => ({ kind: 'setEntityFrame', target: { scene, entity: id }, frame })
  const retry = loop([
    wait(100),
    { kind: 'branch', cond: { kind: 'chance', percent: 2 }, then: [{ kind: 'breakLoop' }] },
  ])
  const body = [output(0), retry, wait(100)]
  const at = [...poses.keys(), 36598]
  for (let i = 1; i < poses.size; i++) body.push(output(i), wait(100 * (at[i + 1] - at[i])))
  assert.deepEqual(stages[0].body, [loop(body)], `water cadence, chance or hold ${id}`)
  const compile = (c) =>
    c.kind === 'loop'
      ? loop(c.body.map(compile))
      : c.kind === 'branch'
        ? { ...c, else: [] }
        : { kind: 'leaf', command: c }
  return [compile(loop(body))]
}
function resumePath(saved, tree, frame, id) {
  if (!saved?.wait) {
    if (!saved || saved.cursor.resume.frames.length === 1) {
      assert.equal(frame, 0, `unanchored water pose ${id}`)
      if (saved) assert.deepEqual(saved.cursor.resume.frames, [{ index: 0 }])
      return outer(0)
    }
    const address = saved.cursor.resume.frames
    const path = address.length === 3 ? nested(address[2].index) : outer(address[1].index)
    assert.deepEqual(address, framesAt(path), `restored gate path ${id}`)
    const leaf = lookup(tree, path)
    if (path.length === 6) {
      assert([0, 1].includes(path.at(-1)))
      assert.equal(frame, 0)
    } else {
      assert(leaf.command?.kind === 'setEntityFrame', `water gate must resume requested pose ${id}`)
      assert.equal(frame, (leaf.command.frame + 13) % 14, `gate pose before resume ${id}`)
    }
    return path
  }
  const { cursor, wait } = saved
  const indices = cursor.resume.frames.map((q) => q.index)
  const path = indices.length === 3 ? nested(0) : outer(indices[1])
  assert.deepEqual(cursor.resume.frames, framesAt(path), `water cursor ${id}`)
  assert.deepEqual(
    [cursor.behavior, cursor.at, wait.kind, lookup(tree, path).command],
    [
      'default',
      { kind: 'stage', stage: 'initial' },
      'command',
      { kind: 'wait', ms: wait.durationMs },
    ],
  )
  assert(wait.remainingMs >= 0 && wait.remainingMs <= wait.durationMs)
  assert.equal(frame, path.length === 6 ? 0 : (path.at(-1) - 2) / 2, `water restored pose ${id}`)
  return path
}

function capture(c, id, digest, frame, pending, restore, next) {
  const saved = c.saved.automatic[id]
  assert.equal(c.saved.entities[id].fixedFrame ?? 0, frame, `water captured pose ${id}`)
  assert.deepEqual(saved.cursor, c.cursors[id].auto.cursor)
  assert.equal(saved.cursor.resume.digest, digest)
  const witness = c.waits[id]
  assert.deepEqual(saved.wait ?? null, witness.value)
  if (!saved.wait) {
    assert(!pending && !restore)
    assert.deepEqual(saved.cursor.resume.frames, framesAt(next), `water saved next ${id}`)
  } else if (restore) {
    assert.deepEqual(witness.origin, {
      kind: 'restored',
      snapshotId: restore.snapshotId,
      entity: id,
    })
    assert.deepEqual(saved.wait, restore.value)
  } else {
    const read = pending?.read
    assert(
      read && read.order < c.order && pending.used.order < read.order,
      `missing water timer read ${id}`,
    )
    assert.deepEqual(
      saved.cursor.resume.frames,
      framesAt(pending.command.occurrence.path),
      `captured water path ${id}`,
    )
    assert.deepEqual([witness.origin.kind, witness.origin.waitId], ['timer', pending.used.waitId])
    for (const key of ['remainingMs', 'now', 'deadline', 'pausedRemaining', 'settled'])
      assert.equal(witness.origin.remaining[key], read[key])
    assert.deepEqual(saved.wait, {
      kind: 'command',
      durationMs: pending.used.durationMs,
      remainingMs: read.remainingMs,
    })
    pending.read = null
  }
}

// Leaving the scene cancels an activation after saving the next command.
// A rejected gate is admissible only for this actor, this cache write and
// the actual scene change, never as a substitute for a battle resumption.
function departure(trace, from, scene, visit, id, activityId, runId) {
  const moves = from.filter(
    (q) =>
      q.sceneVisit === visit &&
      q.phase === 'command' &&
      q.occurrence?.command?.command?.kind === 'loadScene',
  )
  if (!moves.length) return null
  assert.equal(moves.length, 1)
  const move = moves[0]
  let next = scene === 's156' ? 's168' : 's145'
  // Only the return trip inherits L22599 from the end of the reunion.
  // The original e2804 exit to s145 and every cancellation check remain intact.
  if (scene === 's168' && move.occurrence.command.command.scene === 's152') {
    const starts = from.filter((q) => q.phase === 'run-started' && q.runId === move.runId)
    const restores = trace.restoreCommits.filter((q) => q.order < move.order)
    assert.deepEqual([starts.length, restores.length], [1, 1])
    const start = starts[0]
    const saved = restores[0].payload.world.script.behaviors
    const enter = trace.events.find((q) => q.kind === 'scene' && q.order > move.order)
    assert.deepEqual(
      [saved.entities.s168.e2804.trigger.selection, saved.scenes.s152.onEnter.cursor.at.kind],
      [{ kind: 'use', value: 'legacy-001' }, 'completed'],
    )
    assert.deepEqual(
      [
        start.sceneVisit,
        start.author.kind,
        start.author.scene,
        start.author.entity,
        start.author.channel,
        start.author.behavior,
        start.stage,
        start.timing,
      ],
      [
        visit,
        'entity-behavior',
        's168',
        'e2804',
        'trigger',
        'legacy-001',
        'initial',
        'interactive',
      ],
    )
    assert.deepEqual(
      [
        move.occurrence.path,
        move.occurrence.command.command.transition.evidenceId,
        enter.scene,
        enter.sceneVisit,
      ],
      [['initial', 0], 'pal-load-scene-22599', 's152', visit + 1],
    )
    assert(restores[0].order < start.order && start.order < move.order)
    next = 's152'
  }
  assert.deepEqual(
    [move.occurrence.self.entity, move.occurrence.command.command.scene],
    [scene === 's156' ? 'e2521' : 'e2804', next],
  )
  const caches = from.filter(
    (q) => q.phase === 'runtime-stored' && q.destination === 'cache' && q.order > move.order,
  )
  assert.equal(caches.length, 1, `water departure cache ${id}`)
  const cache = caches[0]
  const snapshot = from.find(
    (q) => q.phase === 'runtime-captured' && q.snapshotId === cache.snapshotId,
  )
  assert(snapshot && move.order < snapshot.order && snapshot.order < cache.order)
  assert.deepEqual(cache.saved.automatic[id], snapshot.saved.automatic[id])
  assert.deepEqual(cache.saved.entities[id], snapshot.saved.entities[id], 'water cache pose')
  const exit = trace.causes.filter(
    (q) =>
      q.order > cache.order &&
      ((q.runId === runId && ['gate-rejected', 'wait-end', 'run-ended'].includes(q.phase)) ||
        (q.entity === id && ['auto-aborted', 'auto-error', 'auto-ended'].includes(q.phase))),
  )
  const [stop, cancel, end, error, closed] = exit
  const wait = cache.saved.automatic[id].wait
  const expected = wait ? 'wait-end' : 'gate-rejected'
  assert.deepEqual(
    exit.map((q) => q.phase),
    ['auto-aborted', expected, 'run-ended', 'auto-error', 'auto-ended'],
    `water departure events ${id}`,
  )
  assert.deepEqual(
    [stop.scene, cancel.scene, end.scene, error.scene, closed.scene],
    [scene, scene, next, next, next],
  )
  for (const e of exit) {
    if (wait && e === cancel) {
      assert.equal(e.reason, 'abort', `water timer abort reason ${id}`)
      assert.equal(e.now, stop.clock.now, `water timer abort time ${id}`)
    } else assert(e.aborted === true)
    assert.deepEqual(e.clock, stop.clock)
  }
  assert.deepEqual(
    [
      stop.activationId,
      wait ? cancel.activityId : cancel.signalActivityId,
      end.activityId,
      error.activationId,
      closed.activationId,
    ],
    [activityId, activityId, activityId, activityId, activityId],
  )
  const message = wait ? '脚本等待所属 runner 已取消' : 'script wake gate aborted'
  assert.deepEqual(error.error, { aborted: true, error: `AbortError: ${message}` })
  assert.deepEqual(closed.error, error.error)
  if (wait) {
    const { origin } = snapshot.waits[id]
    assert.deepEqual(
      [origin.kind, origin.waitId, origin.remaining.pausedRemaining, origin.remaining.settled],
      ['timer', cancel.waitId, wait.remainingMs, false],
      `water paused timer origin ${id}`,
    )
    assert.deepEqual(
      [snapshot.clock, cache.clock, cancel.order],
      [stop.clock, stop.clock, stop.order + 1],
      `water timer handoff ${id}`,
    )
    assert(wait.remainingMs > 0 && wait.remainingMs <= wait.durationMs)
  }
  return {
    ...(wait
      ? {
          waitId: cancel.waitId,
          remainingMs: wait.remainingMs,
          stop: stop.order,
          loadFrame: move.clock.frameId,
        }
      : {}),
    load: move.order,
    cache: cache.order,
    snapshot: snapshot.order,
    gateId: cancel.gateId,
    cancel: cancel.order,
    closed: closed.order,
  }
}

// Settle on the first eligible gameplay clock. Replay pause boundaries
// rather than using elapsed recording time or inferring a clock from a pose.
export function authoredWater(observation, doc) {
  const { trace, entry, records, scene, id, opportunity, mark, points } = observation
  const tree = compiledProgram(observation, doc)
  const payload = entry.payload,
    sceneData = payload.sceneRuntime[scene]
  const saved = sceneData?.automatic[id]
  const entryPose = sceneData?.entities[id]?.fixedFrame ?? 0
  const live = entry.previousTrace && payload.position.sceneId === scene
  const savedPath = resumePath(saved, tree, entryPose, id)
  assert.deepEqual(
    payload.world.script.behaviors.entities[scene]?.[id]?.auto?.cursor,
    saved?.cursor,
  )
  let frame = entryPose,
    expected = root,
    restored = null,
    carry = null,
    priorBoundary = 0
  const starts = records.filter((q) => q.phase === 'run-started' && q.self?.entity === id)
  assert.equal(starts.length, live ? 0 : 1, `water invocation count ${id}`)
  const inherited = live ? continuingWait(trace, scene, id) : null
  const run = inherited?.command ?? starts[0]
  const digest = live ? saved.cursor.resume.digest : run.digest
  const visit = live ? inherited.done.sceneVisit : run.sceneVisit
  const { runId, runnerId, activityId } = run
  mark(0, frame)
  if (live) {
    assert.deepEqual(inherited.command.occurrence.path, savedPath)
    expected = follow(savedPath)
    priorBoundary = inherited.done.order
    carry = { now: inherited.done.clock.now, late: inherited.late }
  } else {
    const starts = records.filter((q) => q.phase === 'auto-started' && q.entity === id)
    assert.equal(starts.length, 1)
    const auto = starts[0]
    assert(auto.order < run.order && auto.activationId === activityId && auto.sceneVisit === visit)
    assert.deepEqual(
      [run.self, run.author, run.scope, run.stage, run.timing, run.resume],
      [
        { scene, entity: id },
        {
          kind: 'entity-behavior',
          scene,
          entity: id,
          channel: 'auto',
          behavior: 'default',
          sceneSession: auto.sceneSession,
        },
        'flow',
        'initial',
        'auto',
        saved?.cursor.resume ?? null,
      ],
    )
    if (saved) assert.equal(digest, saved.cursor.resume.digest)
    const restores = records.filter((q) => q.phase === 'runtime-wait-restored' && q.entity === id)
    assert.equal(restores.length, saved?.wait ? 1 : 0, `water restoration ${id}`)
    restored = restores[0] ?? null
    if (restored) {
      assert(restored.order < run.order && restored.sceneVisit === visit)
      assert.deepEqual(restored.value, saved.wait)
      const projection = records.filter(
        (q) => q.phase === 'runtime-projection-pose' && q.entity === id,
      )
      assert.equal(projection.length, 1)
      assert.deepEqual(
        [projection[0].snapshotId, projection[0].fixedFrame, projection[0].facing ?? 'down'],
        [restored.snapshotId, frame, 'down'],
      )
    }
  }
  const first = trace.causes.find((q) => q.phase === 'clock')
  let pending = null,
    command = null,
    due = null,
    done = false,
    aborted = false,
    ended = false,
    waits = 0,
    pauses = 0,
    captures = 0
  const gates = []
  const exit = departure(trace, records, scene, visit, id, activityId, runId)
  let resuming = !live && savedPath.length === 6
  let gate = null,
    ready = inherited?.done.clock ?? run.clock
  const seen = new Set()
  const owned = (q) => q.runId === runId || q.occurrence?.self?.entity === id
  const activation = (q) => q.entity === id && ['water-draw', 'auto-aborted'].includes(q.phase)
  const events = trace.causes.filter(
    (q) =>
      q.order > priorBoundary &&
      (q.phase === 'clock' ||
        q.phase === 'cadence' ||
        owned(q) ||
        activation(q) ||
        (q.phase === 'runtime-captured' && q.scene === scene && q.sceneVisit === visit)),
  )
  let last = priorBoundary
  for (const q of events) {
    assert(last < q.order, `water event order ${id}`)
    last = q.order
    if (q.phase === 'cadence') {
      if (gate && gate.start.gateId === exit?.gateId) {
        assert(q.clock.frameId === gate.start.clock.frameId + gate.elapsed + 1)
        assert.equal(q.before.tick, gate.tick)
        assert(q.after.tick === gate.tick || (!q.frozen && q.after.tick === gate.tick + 1))
        gate.elapsed++
        gate.tick = q.after.tick
        if (q.frozen) gate.frozen++
      } else if (gate) {
        assert(
          q.frozen &&
            q.tick === gate.start.tick &&
            q.before.tick === q.after.tick &&
            q.clock.frameId === gate.start.clock.frameId + gate.frozen + 1,
          `water gate advanced ${id}`,
        )
        gate.frozen++
      }
      continue
    }
    if (q.phase === 'clock') {
      if (
        pending &&
        !pending.settled &&
        pending.paused === null &&
        !q.frozen &&
        q.now >= pending.deadline
      ) {
        assert(!due, `missed water deadline ${id}`)
        due = q
      }
      continue
    }
    if (q.phase === 'runtime-captured') {
      // Re-entry can snapshot the root loop before its first body command.
      // Entering this loop does not consume an inherited gate continuation.
      const entering = saved && !saved.wait && command?.occurrence.path.length === 2
      if (entering) {
        assert.equal(command.occurrence.command.kind, 'loop')
        assert.deepEqual(q.clock, command.clock, `water entry clock ${id}`)
        assert.deepEqual(q.saved.automatic[id], saved, `water entry cursor ${id}`)
        assert.deepEqual(q.waits[id], { value: null, origin: null }, `water entry wait ${id}`)
      }
      const next = gate
        ? expected
        : (!command || entering) && saved && !saved.wait
          ? savedPath
          : root
      if (exit?.waitId && q.order === exit.snapshot) {
        assert(
          pending?.read && pending.pause && !pending.settled && !gate && !due && !done,
          `water paused capture ${id}`,
        )
        const { pause, read: remaining } = pending
        assert(
          pending.start.order < exit.load &&
            pause.order > exit.load &&
            pause.clock.frameId === exit.loadFrame &&
            pause.order < remaining.order &&
            remaining.order < q.order &&
            pending.paused === exit.remainingMs &&
            remaining.waitId === exit.waitId,
          `water timer exit window ${id}`,
        )
        assert.deepEqual(remaining.clock, q.clock, `water timer exit read ${id}`)
        exit.read = remaining.order
        exit.pause = pause.order
      }
      capture(q, id, digest, frame, pending, restored, next)
      captures++
      continue
    }
    if (q.phase === 'auto-aborted') {
      assert(!aborted && q.activationId === activityId)
      aborted = true
      continue
    }
    if (q.phase === 'water-draw') {
      assert(command?.occurrence.command.kind === 'branch' && !done, `orphan water chance ${id}`)
      assert.deepEqual(
        [q.scene, q.sceneVisit, q.clock, q.percent],
        [scene, visit, command.clock, 2],
      )
      expected = opportunity(q) ? branch : nested(0)
      points.push([q.order, q.clock.frameId, 'roll', expected.at(-1), expected.length])
      done = true
      continue
    }
    assert.deepEqual(
      [q.runId, q.activityId, q.runnerId],
      [runId, activityId, runnerId],
      `water owner ${id}`,
    )
    if (q.phase === 'run-ended') {
      assert(aborted && q.aborted && !ended, `premature water exit ${id}`)
      ended = true
      continue
    }
    if (q.phase === 'run-started') continue
    if (q.phase === 'wait-end' && q.reason === 'abort') {
      assert(
        exit?.read &&
          exit.waitId === q.waitId &&
          exit.cancel === q.order &&
          aborted &&
          !done &&
          !due &&
          !gate &&
          pending?.used?.waitId === q.waitId &&
          pending.paused === exit.remainingMs &&
          !pending.settled &&
          !pending.read,
        `unbound water timer abort ${id}`,
      )
      assert.deepEqual(
        [q.scene, q.sceneVisit, q.occurrence],
        [scene, visit, pending.command.occurrence],
        `water timer abort owner ${id}`,
      )
      exit.start = pending.start.order
      pending.settled = true
      continue
    }
    assert.deepEqual([q.scene, q.sceneVisit], [scene, visit])
    if (q.phase === 'command') {
      assert(
        !aborted && (!command || done) && !pending && !due,
        `water command before completion ${id}`,
      )
      assert(!gate, `water gate still closed ${id}`)
      assert.deepEqual(q.clock, ready, `delayed water command ${id}`)
      assert(!seen.has(q.occurrence.id), `replayed water command ${id}`)
      seen.add(q.occurrence.id)
      assert.deepEqual(
        [q.occurrence.self, q.occurrence.timing, q.occurrence.path],
        [{ scene, entity: id }, 'auto', expected],
        `water path ${id}`,
      )
      const node = lookup(tree, expected)
      assert.deepEqual(q.occurrence.command, node, `water program ${id}`)
      command = q
      done = false
      if (node.kind === 'loop') {
        if (expected.length === 2) expected = resuming ? outer(1) : savedPath
        else {
          expected = resuming ? savedPath : nested(0)
          resuming = false
        }
        done = true
      } else if (node.kind === 'breakLoop') {
        expected = outer(2)
        done = true
      }
      continue
    }
    assert(command, `unbound water receipt ${id}`)
    assert.deepEqual(q.occurrence, command.occurrence)
    const leaf = command.occurrence.command.command
    // A battle can either pause a live timer or reserve control on the very
    // frame that completed it. The latter blocks the next command only.
    if (q.phase === 'gate-wait') {
      // A winning roll can leave the retry loop immediately before transfer.
      // The gate then belongs to breakLoop, with the outer wait still unstarted.
      const leavingRetry = command.occurrence.command.kind === 'breakLoop'
      if (leavingRetry) {
        assert.deepEqual(command.occurrence.path, branch)
        assert.deepEqual(expected, outer(2))
        assert(
          exit && q.gateId === exit.gateId && q.order < exit.load && frame === 0,
          `water retry exit ${id}`,
        )
      }
      assert(
        !gate &&
          done &&
          !pending &&
          (leaf?.kind === 'wait' || command.occurrence.command.kind === 'branch' || leavingRetry) &&
          q.signalActivityId === activityId &&
          Number.isSafeInteger(q.gateId),
        `water gate owner ${id}`,
      )
      assert.deepEqual(q.clock, ready, `water gate arrived late ${id}`)
      gate = { start: q, frozen: 0, elapsed: 0, tick: q.tick }
      continue
    }
    if (q.phase === 'gate-rejected') {
      assert(
        exit &&
          aborted &&
          gate &&
          q.aborted &&
          gate.start.gateId === q.gateId &&
          q.order === exit.cancel,
        `water cancellation ${id}`,
      )
      assert(
        gate.start.order < exit.snapshot &&
          gate.frozen > 0 &&
          q.clock.frameId === gate.start.clock.frameId + gate.elapsed &&
          q.tick === gate.tick,
        `water cancellation timing ${id}`,
      )
      exit.start = gate.start.order
      exit.frozen = gate.frozen
      exit.elapsed = gate.elapsed
      gate = null
      continue
    }
    if (q.phase === 'gate-ready') {
      assert(
        gate &&
          gate.start.gateId === q.gateId &&
          q.signalActivityId === activityId &&
          q.tick === gate.start.tick,
        `water gate identity ${id}`,
      )
      assert(
        gate.frozen > 0 && q.clock.frameId === gate.start.clock.frameId + gate.frozen,
        `water gate duration ${id}`,
      )
      gates.push([q.gateId, gate.start.order, q.order, gate.frozen])
      ready = q.clock
      gate = null
      continue
    }
    if (q.phase === 'wait-start') {
      assert.deepEqual(q.clock, command.clock, `delayed water timer ${id}`)
      assert(leaf.kind === 'wait' && !pending && !done)
      const early = verifyReforgeTimerRegistration(q, first)
      const deadline = q.deadline + (early ? firstReforgeTimerEpoch(first, trace.causes) : 0)
      pending = { command, start: q, deadline, paused: null, settled: false }
    } else if (q.phase === 'runtime-wait-consumed') {
      assert.equal(leaf.kind, 'wait')
      const late =
        carry?.now === q.clock?.now && carry?.late > 0 && carry.late < 100 ? carry.late : 0
      const elapsed = restored ? 0 : late
      const ms = restored?.value.remainingMs ?? leaf.ms - elapsed
      const origin = restored ? { snapshotId: restored.snapshotId, entity: id } : null
      assert.deepEqual(
        [
          q.entity,
          q.kind,
          q.durationMs,
          q.remainingMs,
          q.poseElapsedMs ?? 0,
          q.stepElapsedMs,
          q.resumed,
          q.origin,
        ],
        [id, 'command', leaf.ms, ms, elapsed, undefined, restored?.value ?? null, origin],
        `water wait ${id}`,
      )
      if (ms === 0) {
        assert(!pending && q.waitId === null && Number.isSafeInteger(q.immediateId))
        pending = { command, settled: true }
      } else {
        assert(pending && !pending.used)
        assert.deepEqual(
          [pending.start.ms, pending.start.waitId, pending.start.clock],
          [ms, q.waitId, q.clock],
        )
      }
      waits++
      pending.used = q
      restored = null
      carry = null
    } else if (q.phase === 'leaf-completed') {
      assert(!done)
      if (leaf.kind === 'setEntityFrame') {
        assert.deepEqual(command.clock, q.clock)
        frame = leaf.frame
        mark(q.order, frame)
      } else {
        assert(leaf.kind === 'wait' && pending?.settled && pending.used, `missing water wake ${id}`)
        assert.deepEqual(q.clock, pending.end?.clock ?? pending.used.clock)
        pending = null
      }
      ready = q.clock
      points.push([q.order, q.clock?.frameId, leaf.kind, frame, leaf.ms ?? null])
      expected = follow(q.occurrence.path)
      done = true
    } else {
      assert(
        pending?.used && q.waitId === pending.used.waitId && q.now === q.clock?.now,
        `unbound water timer ${id} ${q.phase}`,
      )
      if (q.phase === 'wait-pause') {
        assert(pending.paused === null && !due && !pending.settled)
        pending.pause = q
        pending.paused = Math.max(0, pending.deadline - q.now)
        assert.equal(q.remainingMs, pending.paused)
        pauses++
      } else if (q.phase === 'wait-resume') {
        assert(pending.paused !== null && !pending.settled)
        pending.deadline = q.now + pending.paused
        assert.equal(q.deadline, pending.deadline)
        pending.paused = null
      } else if (q.phase === 'wait-end') {
        assert(due && pending.paused === null && !pending.settled, `early water wake ${id}`)
        assert.deepEqual([q.reason, q.clock], ['deadline', due.clock])
        pending.settled = true
        pending.end = q
        carry = { now: q.now, late: q.now - pending.deadline }
        due = null
      } else {
        assert.equal(q.phase, 'wait-remaining')
        const time = pending.settled ? 0 : (pending.paused ?? Math.max(0, pending.deadline - q.now))
        assert.deepEqual(
          [q.deadline, q.pausedRemaining, q.remainingMs, q.settled],
          [pending.deadline, pending.paused, time, pending.settled],
        )
        pending.read = q
      }
    }
  }
  assert.equal(Boolean(exit?.start), aborted, `unbound water departure ${id}`)
  assert(!restored && !due && !gate && aborted === ended, `water timer not closed ${id}`)
  if (!aborted) assert(pending?.used && !pending.settled && !done, `truncated water commands ${id}`)
  else assert(!pending || pending.settled, `live water timer on exit ${id}`)
  return {
    waits,
    gates,
    departure: exit,
    pauses,
    captures,
    entry: [savedPath, entryPose, saved?.wait?.remainingMs ?? null],
    exit: [command?.occurrence.path, frame, aborted],
    live: Boolean(live),
  }
}
