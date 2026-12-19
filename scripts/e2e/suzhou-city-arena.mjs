import assert from 'node:assert/strict'
import { firstReforgeTimerEpoch } from './runtime-handoff-contract.mjs'
import { inspectArenaDuel } from './suzhou-arena-duel.mjs'
import { originalClock } from './suzhou-city-paths.mjs'
import { streetCommands } from './suzhou-street-gestures.mjs'

// The second actor has a separate cursor. A 0x24 command on e547 replaces
// it before e549 executes in the same tick, even after several exchanges.
function arenaCursors(story, commands) {
  const saved = story.gameRestores[0].payload.gs.allEventObjects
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

// On leaving the arena, the automatic actor resumes in a saved wait.
// Its clock and world movement can advance on different refreshes. Bind
// the remaining wait and each subsequent exchange to native submissions.
function arenaRefreshes(story, ringside, commands) {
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
  const actor = story.causes.filter(
    (c) => c.occurrence?.self?.entity === 'e547' && c.occurrence.timing === 'auto',
  )
  assert(
    !story.causes.some((c) => c.phase === 'command' && c.occurrence?.self?.entity === 'e549'),
    'duplicate arena action',
  )
  rolls(actor, commands)
  const gate = actor.find((c) => c.phase === 'gate-wait')
  const saved = story.restoreCommits[0].payload.sceneRuntime.s032.automatic.e547
  const epoch = firstReforgeTimerEpoch(clocks[0], story.causes)
  const rounds = []
  let ready = null,
    late = 0,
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
    assert(done && done.order > order, key)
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
        end &&
        order < begin.order &&
        begin.order < receipt.order &&
        receipt.order < end.order &&
        end.order < done.order,
      key,
    )
    const ms = command.ms
    assert(ms > 0 && ms % 100 === 0, key)
    const initial = ready === null
    if (initial) {
      assert.deepEqual(receipt.resumed, saved.wait, key)
      assert.equal(ms, saved.wait.durationMs, key)
      assert.deepEqual(
        occurrence.path,
        ['initial', 0, 'body', saved.cursor.resume.frames[1].index],
        key,
      )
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
        end.waitId,
      ],
      [clock, duration, (clock?.now ?? 0) + duration, ms, late, begin.waitId, begin.waitId],
      key,
    )
    const deadline = begin.deadline + (initial ? epoch : 0)
    const due = clocks.find((q) => q.order > begin.order && !q.frozen && q.now >= deadline)
    assert(due && due.order < end.order, key)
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
