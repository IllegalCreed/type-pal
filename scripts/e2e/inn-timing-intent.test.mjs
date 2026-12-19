import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import authorInn from '../../projects/pal/content/scenes/s003.json' with { type: 'json' }
import { verifyInnWaitPlan, verifyInnWaitRegistrations } from './inn-timing-intent.mjs'
import { expectedScriptCommands } from './script-execution-contract.mjs'
import { storyExecutionSpecifications } from './story-execution-specs.mjs'

function consumption(timer, poseElapsedMs) {
  const { runId, activityId, runnerId, scene, sceneVisit, occurrence, clock, waitId } = timer
  return {
    phase: 'runtime-wait-consumed',
    order: timer.order + 1,
    runId,
    activityId,
    runnerId,
    scene,
    sceneVisit,
    occurrence: structuredClone(occurrence),
    clock,
    waitId,
    entity: occurrence.self.entity,
    kind: 'command',
    durationMs: occurrence.command.command.ms,
    remainingMs: timer.ms,
    resumed: null,
    ...(poseElapsedMs === undefined ? {} : { poseElapsedMs }),
  }
}

function verifyRegistrations(events) {
  return verifyInnWaitRegistrations(
    events,
    events.filter((e) => e.phase === 'command'),
  )
}

test('reception wait plan preserves source units, order and every presentation beat', () => {
  const commands = JSON.parse(
    readFileSync(new URL('../../data/extracted/events/all.json', import.meta.url)),
  ).segments[0].commands
  const waits = [290, 291, 293, 295, 296, 298, 301, 303, 308, 312, 323, 331, 343, 346, 348].map(
    (ip) => {
      const command = commands[ip]
      assert.equal(command.op, 'raw')
      if (command.opcode === 5) return { occurrence: { ip, command }, type: 'redraw', ms: 60 }
      if (command.opcode === 0x85)
        return { occurrence: { ip, command }, type: 'delay', ms: command.operands[0] * 80 }
      assert.equal(command.opcode, 9)
      return { occurrence: { ip, command }, type: 'frames', frames: command.operands[0] || 1 }
    },
  )
  const reception = storyExecutionSpecifications('002').find(
    (spec) => spec.terminal === 'inn-trigger-replacement',
  )
  const rf = expectedScriptCommands(reception)
    .map(({ command }) => command.command)
    .filter((command) => command?.kind === 'wait')
  assert.equal(verifyInnWaitPlan(waits, rf).length, waits.length)
  for (const index of [0, 6, 8, 9, 10, 11, 13, 14]) {
    const wrong = structuredClone(rf)
    wrong[index].ms *= 0.4
    assert.throws(() => verifyInnWaitPlan(waits, wrong), /wrong duration/u)
  }
  assert.throws(() => verifyInnWaitPlan(waits, rf.slice(1)), /missing\/added/u)
  const wrongSource = structuredClone(waits)
  wrongSource[0].occurrence.ip++
  assert.throws(() => verifyInnWaitPlan(wrongSource, rf), /source reception wait plan changed/u)
  const wrongOpcode = structuredClone(waits)
  wrongOpcode[0].occurrence.command.opcode = 0x85
  assert.throws(() => verifyInnWaitPlan(wrongOpcode, rf), /source wait opcode differs/u)
})

test('every executed reception wait has one registration with the same occurrence and actual clock', () => {
  const flow = authorInn.entities.find((entity) => entity.id === 'e60').behaviors.auto['legacy-003']
    .flow
  let now = 500
  const events = flow.stages[0].body.flatMap((command, index) => {
    const occurrence = {
      id: index + 1,
      self: { scene: 's003', entity: 'e60' },
      timing: 'auto',
      path: [flow.initial, index],
      command: command.kind === 'finishStep' ? command : { kind: 'leaf', command },
    }
    const invocation = { scene: 's003', sceneVisit: 3, runId: 1, activityId: 2, runnerId: 3 }
    const commandEvent = { phase: 'command', order: index * 3, ...invocation, occurrence }
    if (command.kind !== 'wait') return [commandEvent]
    const timer = {
      phase: 'wait-start',
      waitId: index + 1,
      order: index * 3 + 1,
      ...invocation,
      occurrence: structuredClone(occurrence),
      now,
      clock: { now },
      ms: command.ms,
      deadline: now + command.ms,
    }
    now = timer.deadline
    return [commandEvent, timer, consumption(timer)]
  })
  const first = events.findIndex((e) => e.phase === 'wait-start')
  assert(first > 0)
  verifyRegistrations(events)
  assert.throws(
    () => verifyRegistrations(events.toSpliced(first, 1)),
    /missing\/extra actual wait receipt/u,
  )
  assert.throws(
    () => verifyRegistrations([...events, structuredClone(events[first])]),
    /missing\/extra actual wait receipt/u,
  )
  const differentRunner = structuredClone(events)
  differentRunner.find((event) => event.phase === 'runtime-wait-consumed').runnerId++
  assert.throws(() => verifyRegistrations(differentRunner), /runnerId/u)
  function change(fields, failure) {
    const copy = structuredClone(events)
    Object.assign(copy[first], fields)
    assert.throws(() => verifyRegistrations(copy), failure)
  }
  change({ now: -500 }, /not its actual gameplay clock/u)
  change({ occurrence: { ...events[first].occurrence, id: 9999 } }, /unique timer registration/u)
  change(
    { occurrence: { ...events[first].occurrence, timing: 'interactive' } },
    /timer command identity/u,
  )
  change({ clock: null, now: undefined }, /active gameplay clock/u)
  change({ ms: events[first].ms + 1, deadline: events[first].deadline + 1 }, /authored duration/u)
  change({ deadline: events[first].deadline + 1 }, /timer deadline/u)
  change({ order: events[first - 1].order }, /precede its timer/u)
  const second = events.findIndex((e, i) => i > first && e.phase === 'wait-start')
  assert(second > first)
  change({ waitId: events[second].waitId }, /wait identifier/u)
})

test('the aunt’s next pose keeps the second deadline only with her own late first beat', () => {
  const { flow } = authorInn.entities.find((e) => e.id === 'e56').behaviors.auto['legacy-006']
  const owner = { scene: 's003', sceneVisit: 3, runId: 35, runnerId: 36, activityId: 34 }
  const first = { frameId: 3377, now: 500 }
  const late = { frameId: 3384, now: 616.5 }
  const command = (index, order, clock) => ({
    ...owner,
    clock,
    order,
    phase: 'command',
    occurrence: {
      id: index + 1,
      self: { scene: 's003', entity: 'e56' },
      timing: 'auto',
      path: [flow.initial, index],
      command: { kind: 'leaf', command: flow.stages[0].body[index] },
    },
  })
  const start = (source, waitId, ms, deadline) => ({
    ...source,
    order: source.order + 1,
    phase: 'wait-start',
    now: source.clock.now,
    waitId,
    ms,
    deadline,
  })
  const a = command(15, 1, first)
  const b = command(17, 7, late)
  const timer = start(a, 300, 100, 600)
  const next = start(b, 303, 83.5, 700)
  const events = [
    a,
    timer,
    consumption(timer),
    { phase: 'cadence', order: 4, clock: late, stepMs: 100 },
    { ...a, order: 5, phase: 'wait-end', waitId: 300, reason: 'deadline', clock: late, now: 616.5 },
    command(16, 6, late),
    b,
    next,
    consumption(next, 16.5),
  ]
  verifyRegistrations(events)
  assert.throws(() => verifyRegistrations(events.slice(0, -1)), /missing automatic consumption/u)
  const drift = structuredClone(events)
  Object.assign(drift.at(-2), { ms: 82.5, deadline: 699 })
  Object.assign(drift.at(-1), { remainingMs: 82.5, poseElapsedMs: 17.5 })
  assert.throws(() => verifyRegistrations(drift), /pose carry differs/u)
})
