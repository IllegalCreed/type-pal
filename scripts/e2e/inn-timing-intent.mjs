import assert from 'node:assert/strict'
import original from '../../data/extracted/events/all.json' with { type: 'json' }
import { verifyOpeningDialogue, verifyOpeningGameDialogue } from './dialogue-execution.mjs'
import { verifyHallMotionCadence } from './hall-motion-cadence.mjs'
import {
  innDepartureTargets,
  verifyInnGamePresentation,
  verifyInnHoldSchedule,
  verifyInnPresentation,
  verifyInnReadyContinuations,
  verifyInnSourceDeparture,
} from './inn-presentation-intent.mjs'
import { verifyReforgeTimerRegistration } from './runtime-handoff-contract.mjs'
import { runtimeWaitHistory } from './runtime-wait-history.mjs'
import { verifyCommandOrigin, verifyRunOrigin } from './script-command-origin.mjs'
import { verifyFiniteScriptRuns } from './script-execution-contract.mjs'
import { authoredTerminalCursor, verifyScriptTerminalReceipt } from './script-terminal-intent.mjs'
import { verifyOpeningWaitReceipt } from './script-wait-receipt.mjs'
import { storyExecutionSpecifications } from './story-execution-specs.mjs'
import { requireTrace } from './trace-refinement.mjs'
import { verifyVisibleTouchTurn } from './visible-touch-turn.mjs'
import { verifyOpeningDrawClocks } from './world-paint-clock.mjs'

const leaf = (event) => event.occurrence?.command?.command
const participants = ['e56', 'e59', 'e60', 'e61']

export function verifyInnExecutionBindings(events) {
  return verifyReception(events).bindings
}

function verifyReception(events) {
  const bindings = verifyFiniteScriptRuns(
    events,
    storyExecutionSpecifications('002')
      .filter(({ scene }) => scene === 's003')
      .map((spec) => ({ ...spec, name: `002 ${spec.name}` })),
  )
  const commands = events.filter(
    (e) => e.phase === 'command' && bindings.some((b) => b.runId === e.runId),
  )
  return { bindings, handoffs: verifyInnWaitRegistrations(events, commands) }
}

// Replay only the reception owners. Other residents may have waits restored
// from earlier scenes, outside this fragment's authority.
function verifyAutomaticWaits(events, timers) {
  const runs = new Set([...timers.values()].map((timer) => timer.runId))
  const history = runtimeWaitHistory(events)
  for (const event of events) {
    if (!runs.has(event.runId) && event.phase !== 'cadence' && event.phase !== 'clock') continue
    if (event.phase === 'runtime-wait-consumed') {
      const timer = timers.get(event.waitId)
      assert(timer, 'unbound automatic consumption')
      verifyCommandOrigin(timer, event)
      assert.equal(event.entity, timer.occurrence.self.entity, 'automatic wait owner changed')
      assert.equal(event.kind, 'command', 'automatic wait kind changed')
      assert.equal(event.durationMs, leaf(timer).ms, 'automatic wait changed authored duration')
      assert(timer.order < event.order, 'automatic consumption precedes its timer')
    }
    history.observe(event)
  }
  // The history rejects duplicate consumption and recomputes each remainder
  // from the preceding deadline or motion receipt, including pause/resume.
  assert.equal(history.consumed.length, timers.size, 'missing automatic consumption')
  return { consumed: history.consumed }
}

export function verifyInnWaitRegistrations(events, commands) {
  const waits = commands.filter((event) => leaf(event)?.kind === 'wait')
  const starts = events.filter(
    (event) =>
      event.phase === 'wait-start' &&
      participants.includes(event.occurrence?.self?.entity) &&
      leaf(event)?.kind === 'wait',
  )
  assert.equal(starts.length, waits.length, 'missing/extra actual wait receipt')
  const waitIds = new Set()
  const automatic = new Map()
  for (const command of waits) {
    const receipts = starts.filter(
      (start) => start.runId === command.runId && start.occurrence?.id === command.occurrence.id,
    )
    assert.equal(receipts.length, 1, 'wait command lacks a unique timer registration')
    const [start] = receipts
    assert.deepEqual(start.occurrence, command.occurrence, 'timer command identity differs')
    verifyRunOrigin(command, start)
    assert(command.order < start.order, 'wait command must precede its timer')
    assert(
      Number.isSafeInteger(start.waitId) && start.waitId > 0 && !waitIds.has(start.waitId),
      'invalid or reused wait identifier',
    )
    waitIds.add(start.waitId)
    // Reception starts after the player has walked through the inn. The pre-frame
    // clock exception for a freshly loaded runtime cannot apply here.
    assert(start.clock, 'reception wait requires an active gameplay clock')
    if (start.occurrence.timing === 'auto') {
      assert(start.ms <= leaf(command).ms, 'timer exceeds authored duration')
      automatic.set(start.waitId, start)
    } else assert.equal(start.ms, leaf(command).ms, 'timer differs from authored duration')
    verifyReforgeTimerRegistration(start)
  }
  return verifyAutomaticWaits(events, automatic)
}

/** The two flows are concurrent. Prove which lease owns the terminal from committed
 * selection/cursor snapshots, never from the decision we are trying to validate.
 * A replacement overlapping the final safe point has no precise commit receipt here.
 */
export function verifyInnTriggerTerminal(trace) {
  return verifyTriggerLease(trace, verifyInnExecutionBindings(trace.causes))
}

function verifyTriggerLease(trace, bindings) {
  const trigger = bindings.find((b) => b.command.occurrence.timing === 'interactive')
  const departure = bindings.find(
    (b) => b.command.occurrence.timing === 'auto' && b.command.occurrence.self.entity === 'e56',
  )
  const commands = trace.causes.filter((e) => e.phase === 'command')
  const first = commands.find((e) => e.runId === trigger.runId)
  const terminal = trace.causes.filter(
    (e) => e.phase === 'stage-settled' && e.runId === trigger.runId,
  )
  const endings = trace.causes.filter((e) => e.phase === 'run-ended' && e.runId === trigger.runId)
  assert.equal(terminal.length, 1, 'aunt trigger lacks unique terminal')
  assert.equal(endings.length, 1, 'aunt trigger lacks unique ending')
  const writers = commands.filter((e) => {
    const c = leaf(e)
    return (
      e.order > first.order &&
      c?.target?.scene === 's003' &&
      c.target.entity === 'e56' &&
      (c.kind === 'selectEntityPage' ||
        (c.kind === 'selectEntityBehavior' && c.channel === 'trigger'))
    )
  })
  assert.equal(writers.length, 1, 'aunt trigger has missing/competing selection writer')
  const change = writers[0]
  assert.equal(change.runId, departure.runId, 'aunt replacement is not authored departure')
  assert.deepEqual(leaf(change).selection, { kind: 'use', value: 'greet-after-guests' })
  const next = commands.find((e) => e.runId === change.runId && e.order > change.order)
  assert(next, 'aunt replacement has no own continuation snapshot')
  const slot = (event) => {
    requireTrace(
      event.worldSource === 'observe:causal' && event.world?.script?.behaviors,
      'aunt-terminal-world-snapshot',
      'actual causal world snapshot',
      event.order,
      'unknown',
    )
    return event.world.script.behaviors.entities?.s003?.e56?.trigger ?? {}
  }
  const replaced = { selection: { kind: 'use', value: 'greet-after-guests' } }
  assert.deepEqual(slot(first), {}, 'aunt trigger did not begin with canonical default')
  assert.deepEqual(slot(next), replaced, 'aunt replacement did not clear old cursor')
  let decision
  if (next.order < trigger.command.order) {
    decision = 'stop'
    for (const event of [trigger.command, terminal[0], endings[0]])
      assert.deepEqual(slot(event), replaced, 'stale aunt lease overwrote replacement')
  } else {
    requireTrace(
      endings[0].order < change.order,
      'aunt-replacement-safe-point-order',
      'disjoint replacement/terminal windows',
      { ended: endings[0].order, replacement: change.order, committed: next.order },
      'unknown',
    )
    decision = 'continue'
    const continued = { cursor: { behavior: 'default', at: authoredTerminalCursor(trigger.stage) } }
    for (const event of [terminal[0], endings[0], change])
      assert.deepEqual(
        slot(event),
        continued,
        'current aunt lease did not preserve authored cursor',
      )
  }
  return { decision, replacement: change.order, committed: next.order }
}

function verifyInnTerminals(trace, bindings) {
  assert.equal(bindings.length, 5, 'reception finite run count differs')
  return bindings.map(({ name, commands: count, command, stage }) => {
    assert(
      ['finishStep', 'releaseEntity'].includes(
        leaf(command)?.kind ?? command.occurrence.command.kind,
      ),
      'reception unclassified final command',
    )
    let decision = 'continue'
    if (command.occurrence.self.entity === 'e56' && command.occurrence.timing === 'interactive') {
      decision = verifyTriggerLease(trace, bindings).decision
    }
    return {
      name,
      commands: count,
      ...verifyScriptTerminalReceipt(command, trace.causes, trace.worldRenders, {
        cursor: authoredTerminalCursor(stage),
        decision,
      }),
    }
  })
}

// Original L285 reception: redraws, two 0x85 delays, then 10/15/8/1 exploration beats.
const sourceWaits = [
  [290, 'redraw', 60],
  [291, 'delay', 320],
  [293, 'redraw', 60],
  [295, 'redraw', 60],
  [296, 'delay', 320],
  [298, 'redraw', 60],
  [301, 'redraw', 60],
  [303, 'redraw', 60],
  [308, 'frames', 10],
  [312, 'frames', 15],
  [323, 'redraw', 60],
  [331, 'redraw', 60],
  [343, 'redraw', 60],
  [346, 'frames', 8],
  [348, 'frames', 1],
]

export function verifyInnWaitPlan(game, reforge) {
  assert.deepEqual(
    game.map((event) => [
      event.occurrence?.ip,
      event.type,
      event.type === 'frames' ? event.frames : event.ms,
    ]),
    sourceWaits,
    'source reception wait plan changed',
  )
  assert.equal(reforge.length, sourceWaits.length, 'reception wait missing/added')
  return game.map((event, index) => {
    const source = event.occurrence.command
    assert.equal(source?.op, 'raw', 'source wait is not a raw instruction')
    assert.equal(
      source.opcode,
      { redraw: 5, delay: 0x85, frames: 9 }[event.type],
      'source wait opcode differs',
    )
    assert.deepEqual(
      source.operands,
      [
        event.type === 'delay'
          ? event.ms / 80
          : event.type === 'frames'
            ? event.occurrence.ip === 348
              ? 0
              : event.frames
            : 0,
        0,
        0,
      ],
      'source wait operands differ',
    )
    const ms =
      event.type === 'frames' ? event.frames * 100 : event.type === 'redraw' ? 100 : event.ms
    assert.equal(reforge[index].ms, ms, `reception wait L${event.occurrence.ip}: wrong duration`)
    return { ip: event.occurrence.ip, ms, game: event.order, reforge: reforge[index].order }
  })
}

/** These are single source operations, not six separately timed door mutations. */
export function verifyInnAtomicActions(events, draws) {
  const commands = events.filter((event) => event.phase === 'command')
  const result = []
  for (const id of ['e60', 'e61']) {
    const own = commands.filter(
      (event) => event.occurrence?.timing === 'auto' && event.occurrence.self?.entity === id,
    )
    const turns = own.filter(
      (event) => leaf(event)?.kind === 'setEntityFacing' && leaf(event).facing === 'up',
    )
    assert.equal(turns.length, 1, `${id}: missing/duplicate upward turn`)
    const turn = turns[0],
      next = own[own.indexOf(turn) + 1]
    assert.deepEqual(
      leaf(next),
      { frame: 0, kind: 'setEntityFrame', target: { scene: 's003', entity: id } },
      `${id}: turn/frame split`,
    )
    assert.equal(next.clock?.frameId, turn.clock?.frameId, `${id}: pose split across frames`)
    assert(
      !draws.some((draw) => draw.order > turn.order && draw.order < next.order),
      `${id}: intermediate wrong pose drawn`,
    )
    result.push({ actor: id, turn: turn.order, frame: next.order })
  }
  const doors = commands.filter(
    (event) =>
      event.occurrence?.self?.entity === 'e60' &&
      ['e73', 'e74'].includes(leaf(event)?.target?.entity),
  )
  assert.deepEqual(
    doors.map((event) => [leaf(event).target.entity, leaf(event).kind]),
    ['e73', 'e74'].flatMap((id) =>
      ['setEntityState', 'setEntityFacing', 'selectEntityPage'].map((kind) => [id, kind]),
    ),
    'door compound call missing/changed',
  )
  assert(doors[0].clock, 'door call lacks real frame')
  assert(
    doors.every((event) => event.clock?.frameId === doors[0].clock.frameId),
    'door call split across frames',
  )
  assert(
    !draws.some((draw) => draw.order > doors[0].order && draw.order < doors.at(-1).order),
    'half-open compound call drawn',
  )
  result.push({ doors: doors.map((event) => event.order), frameId: doors[0].clock.frameId })
  return result
}

function receptionDraws(trace) {
  assert(
    [...trace.events, ...trace.causes, ...trace.worldRenders, ...trace.pages].some(
      (event) =>
        event.order === trace.renderScope?.throughOrder ||
        event.throughOrder === trace.renderScope?.throughOrder,
    ),
    'story closing boundary has lost its last observation',
  )
  const completed = (trace.worldRenders ?? []).filter(
    (event) =>
      event.scene === 's003' &&
      (!trace.renderScope ||
        (event.order > trace.renderScope.afterOrder &&
          event.order <= trace.renderScope.throughOrder)),
  )
  for (const [index, draw] of completed.entries()) {
    assert(Number.isSafeInteger(draw.renderId), 'draw lacks completed render identity')
    if (index && draw.sceneVisit === completed[index - 1].sceneVisit)
      assert.equal(draw.renderId, completed[index - 1].renderId + 1, 'completed world draw missing')
  }
  verifyOpeningDrawClocks(trace.causes, completed)
  return completed
}

/** A bounded timing receipt, not a waiver for movement or pose findings. Those remain independent. */
export function compareInnTimingIntent(
  game,
  reforge,
  renders,
  moves,
  states,
  position,
  continuous = false,
) {
  const result = {
    status: 'needs-review',
    fixedWaits: [],
    automaticWaits: [],
    dialogues: [],
    errors: [],
  }
  try {
    const a = (game.causes ?? []).filter((event) => event.scene === 's003')
    const b = (reforge.causes ?? []).filter((event) => event.scene === 's003')
    assert(a.length && b.length, 'missing inn causal receipts; record current runners')
    const gameDraws = receptionDraws(game)
    const reforgeDraws = receptionDraws(reforge)
    const { bindings, handoffs } = verifyReception(b)
    result.terminals = verifyInnTerminals(reforge, bindings)
    const left = a.filter((event) => event.phase === 'wait-start')
    const right = b.filter(
      (event) =>
        event.phase === 'wait-start' &&
        participants.includes(event.occurrence?.self?.entity) &&
        leaf(event)?.kind === 'wait',
    )
    const foreground = right.filter(
      (event) =>
        event.occurrence.self.entity === 'e56' && event.occurrence.timing === 'interactive',
    )
    result.fixedWaits = verifyInnWaitPlan(left, foreground)
    result.settledWaitGates = []
    for (const [starts, events, completed, runtime] of [
      [left, a, gameDraws],
      [right, b, reforgeDraws, handoffs],
    ])
      for (const start of starts) {
        const receipt = verifyOpeningWaitReceipt(start, events, completed, undefined, runtime)
        if (receipt.wakeGate) {
          const { gate, ready, take, release, taken, released, after } = receipt.wakeGate
          result.settledWaitGates.push({
            runId: start.runId,
            occurrence: start.occurrence.id,
            waitId: start.waitId,
            gate: gate.order,
            ready: ready.order,
            take: take.order,
            release: release.order,
            taken: taken.order,
            released: released.order,
            firstReleaseDraw: after.order,
          })
        }
      }
    for (const [index, wait] of result.fixedWaits.entries()) {
      // Before anyone leaves the reception, each pause belongs to exactly the same presented pose.
      if (index >= 7) break
      wait.poses = {}
      for (const id of ['e54', 'e55', 'e56']) {
        const l = renders(game, id, 's003').find((event) => event.order > wait.game)
        const r = renders(reforge, id, 's003').find((event) => event.order > wait.reforge)
        assert(l && r, `reception L${wait.ip}: missing actual pose`)
        const pose = (event) => [event.position, event.facing, event.frame, event.visible]
        assert.deepEqual(pose(l), pose(r), `reception L${wait.ip}: ${id} pose differs`)
        wait.poses[id] = { game: l.order, reforge: r.order, pose: pose(l) }
      }
    }
    result.automaticWaits = right
      .filter((event) => event.occurrence.timing === 'auto')
      .map((event) => ({
        actor: event.occurrence.self.entity,
        order: event.order,
        ms: event.ms,
        deadline: event.deadline,
      }))
    result.atomicActions = verifyInnAtomicActions(b, reforgeDraws)
    result.motionCadence = verifyHallMotionCadence(reforge, moves, renders, {
      actors: participants,
      routes: 14,
    })
    result.dialogues = verifyOpeningDialogue(
      b,
      reforgeDraws,
      reforge.pages.filter((event) => event.page),
    )
    result.gameDialogueInputs = verifyOpeningGameDialogue(a)
    const sourceTurns = a.filter(
      (event) => event.phase === 'command' && event.actor === 56 && event.ip === 285,
    )
    const turns = b.filter(
      (event) =>
        event.phase === 'command' &&
        event.occurrence?.self?.entity === 'e56' &&
        leaf(event)?.kind === 'faceEntityToParty',
    )
    assert.equal(sourceTurns.length, 1, '002 lacks its unique source contact')
    assert.equal(turns.length, 1, '002 lacks its unique authored turn')
    const [sourceCall] = sourceTurns
    const [command] = turns
    assert.deepEqual(sourceCall.command, original.segments[0].commands[285])
    result.touchTurn = verifyVisibleTouchTurn(game, reforge, {
      sourceCall,
      command,
      actor: 'e56',
      layout: 3,
      renders,
      position,
      requireGate: continuous,
    })
    result.readyContinuations = verifyInnReadyContinuations(reforge, moves, result.touchTurn)
    result.sourceDeparture = verifyInnSourceDeparture(game, moves, states, position)
    assert.deepEqual(
      result.motionCadence.filter((event) => event.actor === 'e56').map((event) => event.to),
      innDepartureTargets,
      'authored departure differs from the six approved source waypoints',
    )
    result.gamePresentation = verifyInnGamePresentation(game, renders, states, position)
    result.presentation = verifyInnPresentation(
      reforge,
      renders,
      moves,
      result.motionCadence,
      result.touchTurn,
    )
    result.holdSchedule = verifyInnHoldSchedule(reforge, result)
    result.status = 'passed'
  } catch (error) {
    result.errors.push(error.message)
  }
  return result
}
