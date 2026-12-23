import assert from 'node:assert/strict'
import { firstReforgeTimerEpoch } from './runtime-handoff-contract.mjs'
import { inspectArenaDuel } from './suzhou-arena-duel.mjs'
import { originalClock } from './suzhou-city-paths.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { streetCommands } from './suzhou-street-gestures.mjs'
import { continuingWait } from './suzhou-tournament-wait.mjs'

// The second actor has a separate cursor. A 0x24 command on e547 replaces
// it before e549 executes in the same tick, even after several exchanges.
export function arenaCursors(story, commands, payload = suzhouEntry(story, true).payload) {
  const saved = payload.gs.allEventObjects
  const lin = streetCommands(story, 'e547', true)
  const opponent = streetCommands(story, 'e549', true)
  originalClock({ story, commands, scene: 's032' }, 'e547', lin, saved[547])
  let ip = saved[549].autoCursor?.ip ?? Number(saved[549].autoLabel.slice(2))
  const turns = Map.groupBy(lin, (c) => c.tick)
  assert.equal(opponent.length, turns.size, 'missing arena opponent')
  let i = 0
  for (const [tick, calls] of turns) {
    const start = calls.find((c) => c.command.opcode === 36)
    if (start) {
      const [target, entry] = start.command.operands
      assert.equal(target, 550)
      ip = entry
    }
    const act = opponent[i++]
    const op = commands[ip]
    assert.deepEqual(
      [act.tick, act.ip, act.command],
      [tick, ip, op],
      `wrong arena opponent at ${tick}`,
    )
    if (op.op !== 'end' || op.advance) ip++
  }
}

// Resolve 0x06 from the exact automatic slot. A resume may stop at the
// exit gate in place of the next roll, never in the middle of a command.
function rolls(actor, commands) {
  const calls = actor.filter((c) => c.phase === 'command')
  const chance = (ip) => ({ kind: 'chance', percent: commands[ip].operands[0] - 1 })
  const source = new Map([
    ['initial/0/body/2', ['loop', 'while', { kind: 'not', cond: chance(8149) }]],
    ['initial/0/body/46', ['branch', undefined, chance(8162)]],
    ['initial/0/body/47/branch/0', ['branch', undefined, chance(8163)]],
  ])
  for (const [i, event] of calls.entries()) {
    const op = event.occurrence.command
    if (op.command?.kind !== 'wait' || i === calls.length - 1) continue
    const expected = source.get(event.occurrence.path.join('/'))
    if (!expected) continue
    const next = calls[i + 1].occurrence.command
    assert.deepEqual(
      [next.kind, next.mode, next.cond],
      expected,
      `wrong arena roll at ${event.tick}`,
    )
  }
}

// The saved wait may be inside a retry or a nested exchange. Resolve the
// exact instruction through the persisted arms and the resumed run's tree.
function resumedWait(story, actor, saved, occurrence) {
  const { cursor } = saved
  const root = actor[0]
  const start = story.causes.find((c) => c.phase === 'run-started' && c.runId === root.runId)
  assert(start && start.order < root.order && start.scope === 'flow' && start.timing === 'auto')
  assert.deepEqual(
    [start.self, start.stage, start.digest, start.resume],
    [{ scene: 's032', entity: 'e547' }, 'initial', cursor.resume.digest, cursor.resume],
  )
  assert.deepEqual(cursor.at, { kind: 'stage', stage: start.stage })
  assert.equal(cursor.behavior, 'default')
  const path = [start.stage]
  let commands = [root.occurrence.command]
  for (const [i, frame] of cursor.resume.frames.entries()) {
    path.push(frame.index)
    const cmd = commands[frame.index]
    assert.deepEqual(actor[i].occurrence.path, path, 'wrong resumed arena address')
    assert.deepEqual(actor[i].occurrence.command, cmd, 'wrong resumed arena command')
    if (frame.control?.kind === 'branch') {
      assert(cmd.kind === 'branch' && ['then', 'else'].includes(frame.control.arm))
      path.push('branch')
      commands = cmd[frame.control.arm]
    } else if (frame.control?.kind === 'loop') {
      assert(cmd.kind === 'loop' && frame.control.phase === 'body')
      path.push('body')
      commands = cmd.body
    } else {
      assert(!frame.control && cmd.kind === 'leaf' && cmd.command.kind === 'wait')
      assert.equal(i, cursor.resume.frames.length - 1)
      assert.equal(actor[i].occurrence.id, occurrence.id)
    }
  }
  assert.deepEqual(occurrence.path, path, 'missing resumed wait')
}

// At arena readback or departure the automatic actor resumes in a saved wait.
// Its clock and world movement can advance on different refreshes. Bind
// the remaining wait and each subsequent exchange to native submissions.
export function arenaRefreshes(story, ringside, commands, { stop, readback = false } = {}) {
  const clocks = story.causes.filter((c) => c.phase === 'clock' && c.scene === 's032')
  const presented = new Map([...ringside.values()].map((p) => [p.causalFrame.frameId, p]))
  const first = presented.keys().next().value
  assert.deepEqual(
    [...ringside.values()].map((p) => p.causalFrame),
    clocks
      .filter((c) => c.clock.frameId >= first && c.clock.frameId < first + ringside.size)
      .map((c) => c.clock),
    'missing arena refresh',
  )
  const observed = story.causes.filter(
    (c) => c.occurrence?.self?.entity === 'e547' && c.occurrence.timing === 'auto',
  )
  assert(
    !story.causes.some((c) => c.phase === 'command' && c.occurrence?.self?.entity === 'e549'),
    'duplicate arena action',
  )
  const entry = suzhouEntry(story, false)
  const saved = entry.payload.sceneRuntime.s032.automatic.e547
  const held = entry.previousTrace ? continuingWait(story, 's032', 'e547') : null
  const actor = held ? observed.filter((c) => c.order > held.done.order) : observed
  if (held) assert.equal(actor[0].runId, held.done.runId, 'arena run restarted')
  rolls(held ? [held.command, ...actor] : actor, commands)
  const gate = actor.find((c) => c.phase === 'gate-wait')
  const epoch = held ? 0 : firstReforgeTimerEpoch(clocks[0], story.causes)
  const rounds = []
  let ready = held?.done.clock ?? null,
    late = held?.late ?? 0,
    actions = [],
    done
  const run = actor[0].runId
  const groups = Map.groupBy(actor, (c) => c.occurrence.id)
  for (const [id, items] of groups)
    assert.equal(
      items.filter((c) => c.phase === 'command').length,
      1,
      `arena command missing or repeated ${id}`,
    )
  for (const event of actor) {
    if (event.phase !== 'command') continue
    const { clock, occurrence, order } = event
    const key = `arena command ${occurrence.id}`
    assert.equal(event.runId, run, key)
    assert.deepEqual(clock, ready, key)
    const command = occurrence.command.command
    if (!command) continue
    const events = groups.get(occurrence.id)
    done = events.find((c) => c.phase === 'leaf-completed')
    if (!done && stop) {
      // L_7754 disables the warm-up during the last automatic command.
      // An interrupted wait has already painted its round. A cancelled
      // facing command on the same refresh has no new pose to replay.
      const end = actor.at(-1)
      assert(
        end.phase === 'run-ended' &&
          end.aborted &&
          end.runId === run &&
          end.order > stop.order &&
          end.occurrence.id === occurrence.id,
        key,
      )
      assert.deepEqual(end.clock, stop.clock, key)
      if (command.kind === 'wait') {
        const start = events.find((c) => c.phase === 'wait-start')
        const receipt = events.find((c) => c.phase === 'runtime-wait-consumed')
        const abort = events.find((c) => c.phase === 'wait-end')
        assert(start && receipt && abort && command.ms > 0 && command.ms % 100 === 0, key)
        assert(
          order < start.order &&
            start.order < receipt.order &&
            receipt.order < stop.order &&
            stop.order < abort.order &&
            abort.order < end.order,
          key,
        )
        assert.deepEqual(
          [
            start.clock,
            start.ms,
            start.deadline,
            receipt.durationMs,
            receipt.poseElapsedMs ?? 0,
            receipt.waitId,
          ],
          [
            clock,
            command.ms - late,
            clock.now + (command.ms - late),
            command.ms,
            late,
            start.waitId,
          ],
          key,
        )
        assert.deepEqual(
          [abort.waitId, abort.clock, abort.reason, end.resolved],
          [start.waitId, stop.clock, 'abort', false],
          key,
        )
        assert(
          !clocks.some(
            (c) =>
              c.order > start.order &&
              c.order < stop.order &&
              !c.frozen &&
              c.now >= start.deadline &&
              c.clock.frameId !== stop.clock.frameId,
          ),
          key,
        )
        rounds.push({ at: event.atMs, frame: clock.frameId, commands: actions })
      } else {
        assert(
          end.resolved === true &&
            command.kind === 'setEntityFacing' &&
            command.facing === 'down' &&
            !actions.length,
          key,
        )
        assert.deepEqual(clock, stop.clock, key)
      }
      return rounds
    }
    const pending = readback && !done && command.kind === 'wait'
    assert(pending || (done && done.order > order), key)
    const pass = presented.get(clock?.frameId)
    if (pass) assert(order < pass.order, key)
    if (command.kind !== 'wait') {
      assert.deepEqual(done.clock, ready, key)
      if (pass) assert(done.order < pass.order, key)
      assert(
        ['nudgeEntity', 'playSound', 'setEntityFacing', 'setEntityFrame'].includes(command.kind),
        key,
      )
      if (command.kind === 'nudgeEntity' || command.kind === 'playSound') late = 0
      actions.push(command)
      continue
    }
    const begin = events.find((c) => c.phase === 'wait-start')
    const receipt = events.find((c) => c.phase === 'runtime-wait-consumed')
    const end = events.find((c) => c.phase === 'wait-end')
    assert(
      begin &&
        receipt &&
        order < begin.order &&
        begin.order < receipt.order &&
        (pending || (end && receipt.order < end.order && end.order < done.order)),
      key,
    )
    const ms = command.ms
    assert(ms > 0 && ms % 100 === 0, key)
    const initial = ready === null
    if (initial) {
      assert.deepEqual(receipt.resumed, saved.wait, key)
      assert.equal(ms, saved.wait.durationMs, key)
      resumedWait(story, actor, saved, occurrence)
      assert(!actions.length, key)
    }
    const duration = initial ? saved.wait.remainingMs : ms - late
    assert.deepEqual(
      [
        begin.clock,
        begin.ms,
        begin.deadline,
        receipt.durationMs,
        receipt.poseElapsedMs ?? 0,
        receipt.waitId,
      ],
      [clock, duration, (clock?.now ?? 0) + duration, ms, late, begin.waitId],
      key,
    )
    const deadline = begin.deadline + (initial ? epoch : 0)
    const due = clocks.find((q) => q.order > begin.order && !q.frozen && q.now >= deadline)
    // The 028 fresh-context recorder ends during a live wait, while the
    // challenger is still moving. A due refresh without completion is a stall.
    if (pending) {
      assert(
        !initial && !gate && !end && !due && actor.at(-1) === receipt,
        'arena readback stalled',
      )
      assert.deepEqual(
        events.map((c) => c.phase),
        ['command', 'wait-start', 'runtime-wait-consumed'],
        key,
      )
      if (pass) assert(receipt.order < pass.order, key)
      rounds.push({ at: event.atMs, frame: clock.frameId, commands: actions })
      return rounds
    }
    assert(due && due.order < end.order && end.waitId === begin.waitId, key)
    assert.deepEqual(
      [end.clock, end.reason, end.now, done.clock],
      [due.clock, 'deadline', due.now, due.clock],
      key,
    )
    // Each visible animation boundary belongs to an actual presentation.
    // A long authored hold contributes an idle beat without a new draw.
    if (!initial) {
      assert(due.now - deadline < 100, key)
      rounds.push({ at: event.atMs, frame: clock.frameId, commands: actions })
      for (let n = 100; n < ms; n += 100)
        rounds.push({ at: event.atMs, frame: clock.frameId, commands: [] })
    }
    ready = due.clock
    late = due.now - deadline
    if (late >= 100) late = 0
    actions = []
  }
  assert(!readback, 'missing live arena wait')
  assert(!stop, 'missing interrupted warm-up')
  assert(
    gate &&
      done &&
      done.order < gate.order &&
      !actions.length &&
      gate.occurrence.id === done.occurrence.id,
    'arena loop tail',
  )
  assert.deepEqual(ready, gate.clock, 'arena loop held after last wait')
  return rounds
}

// The contact scan blocks automatic scripts on the landing frame. The next
// two world updates still paint the source while e545 starts the transfer.
function arenaExit(story, ringside, commands) {
  const party = story.events.filter((e) => e.scene === 's032')
  const landing = party.findLast(
    (e) => e.id === 'party' && e.kind === 'actor' && e.source === 'commit:player.input',
  )
  assert(landing, 'missing arena exit landing')
  const lock = party.find((e) => e.kind === 'control' && e.order > landing.order)
  assert.equal(lock?.state, false, 'arena exit control must lock after landing')
  const gate = story.causes.find(
    (c) => c.occurrence?.self?.entity === 'e547' && c.phase === 'gate-wait' && c.order > lock.order,
  )
  const end = story.causes.find((c) => c.phase === 'gate-rejected' && c.gateId === gate?.gateId)
  const exit = story.causes.find(
    (c) => c.phase === 'run-started' && c.timing === 'interactive' && c.author?.entity === 'e545',
  )
  assert.deepEqual(landing.state.position, [102, 11, 0], 'arena exit footprint')
  assert(
    gate &&
      end &&
      exit &&
      gate.order < exit.order &&
      exit.order < end.order &&
      landing.tick === lock.tick &&
      gate.tick === lock.tick,
    'arena exit gate',
  )
  assert(
    !story.causes.some(
      (c) => c.order > gate.order && c.phase === 'command' && c.occurrence?.self?.entity === 'e547',
    ),
    'arena activity after exit gate',
  )
  return arenaRefreshes(story, ringside, commands)
}

export function inspectArenaDeparture(story, commands, game, frames) {
  const ringside = new Map(
    frames.filter((o) => o.pass.scene === 's032').map((v) => [v.row, v.pass]),
  )
  if (game) arenaCursors(story, commands)
  return inspectArenaDuel(
    ringside,
    story,
    commands,
    game,
    true,
    game ? undefined : arenaExit(story, ringside, commands),
  )
}
