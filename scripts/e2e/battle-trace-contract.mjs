import { isDeepStrictEqual as same } from 'node:util'
import { validateRecording } from './battle-recording.mjs'
import {
  BattleTraceViolation,
  canonicalSnapshot,
  isRecord,
  isSafeCount,
  isText,
  moveIdentity,
  requireMove,
  requireRound,
  requireSnapshot,
  requireValue,
} from './battle-trace-values.mjs'

export { validateRecording }

const casualtyEffectState = (value) =>
  isRecord(value) && isSafeCount(value.hp) && isSafeCount(value.attack)
const CASUALTY_EFFECT_SOURCE = {
  game: 'game:tickActionFollowup:friend-death-effects',
  reforge: 'reforge:completeCasualtyEffects:apply',
}

const roundState = ({ turn, before, after }) => ({
  turn,
  before: canonicalSnapshot(before),
  after: canonicalSnapshot(after),
})

function equalBusiness(actual, expected, rule, path) {
  requireValue(same(actual, expected), 'business', rule, path, expected, actual)
}

/** The returned projection deliberately excludes timestamps and native overkill damage. */
export function projectBattleBusinessTrace(trace) {
  return {
    start: canonicalSnapshot(trace.start.state),
    commands: trace.commands.map(moveIdentity),
    actions: trace.actions.map((event) => ({
      ...moveIdentity(event),
      before: canonicalSnapshot(event.before),
      after: canonicalSnapshot(event.after),
    })),
    ...(trace.rounds?.length ? { rounds: trace.rounds.map(roundState) } : {}),
    terminal: {
      result: trace.terminal.result,
      settlementCount: trace.terminal.settlementCount,
      after: canonicalSnapshot(trace.terminal.after),
    },
  }
}

export const BATTLE_FOUNDATION_LIMITS = Object.freeze([
  'raw-damage-parity',
  'random-draw-allocation-parity',
  'audio-correctness',
  'complete-animation-conformance',
  'world-encounter-and-save-lifecycle',
])

function checkExpectedTransitions(expected, rounds, effects) {
  let roundIndex = 0
  for (const [i, entry] of expected.actions.entries()) {
    requireMove(entry, `expected.actions[${i}]`, 'oracle', 'execution')
    requireSnapshot(entry.before, `expected.actions[${i}].before`, 'oracle')
    requireSnapshot(entry.after, `expected.actions[${i}].after`, 'oracle')
    const previous = expected.actions[i - 1]
    let preceding = previous?.after ?? expected.start
    const effect = effects.find(({ afterActionIndex }) => afterActionIndex === i - 1)
    if (effect) {
      const target = preceding.players.find(({ id }) => id === effect.targetId)
      requireValue(
        target?.hp === effect.before.hp && effect.after.hp <= target.maxHP,
        'oracle',
        'expected-casualty-effect-health',
        `expected.actions[${i}].before`,
        target,
        effect,
      )
      preceding = {
        ...preceding,
        players: preceding.players.map((member) =>
          member === target ? { ...member, hp: effect.after.hp } : member,
        ),
      }
    }
    if (rounds !== undefined && previous && entry.turn !== previous.turn) {
      const completed = rounds[roundIndex]
      const path = `expected.rounds[${roundIndex++}]`
      requireRound(completed, path, 'oracle')
      requireValue(
        completed.turn === previous.turn &&
          entry.turn === completed.turn + 1 &&
          same(canonicalSnapshot(completed.before), canonicalSnapshot(preceding)),
        'oracle',
        'expected-round-continuity',
        path,
        { turn: previous.turn, before: preceding, nextTurn: previous.turn + 1 },
        { turn: completed.turn, before: completed.before, nextTurn: entry.turn },
      )
      preceding = completed.after
    }
    requireValue(
      same(canonicalSnapshot(entry.before), canonicalSnapshot(preceding)),
      'oracle',
      'expected-action-continuity',
      `expected.actions[${i}].before`,
      preceding,
      entry.before,
    )
  }
  if (rounds !== undefined)
    requireValue(
      rounds.length === roundIndex,
      'oracle',
      'expected-round-count',
      'expected.rounds',
      roundIndex,
      rounds.length,
    )
}

function validateScenario(scenario) {
  requireValue(
    isRecord(scenario) && isText(scenario.id) && isRecord(scenario.expected),
    'oracle',
    'scenario-present',
    'scenario',
    'scenario id and independent expected values',
    scenario,
  )
  const expected = scenario.expected
  requireValue(
    isRecord(scenario.random) &&
      isText(scenario.random.algorithm) &&
      isSafeCount(scenario.random.seed) &&
      scenario.random.seed <= 0xffffffff,
    'oracle',
    'expected-random',
    'scenario.random',
    'algorithm and uint32 seed',
    scenario.random,
  )
  requireSnapshot(expected.start, 'expected.start', 'oracle')
  requireValue(
    Array.isArray(expected.commands) &&
      Array.isArray(expected.actions) &&
      expected.actions.length > 0,
    'oracle',
    'expected-sequence',
    'expected',
    'command and nonempty action lists',
    expected,
  )
  for (const [i, entry] of expected.commands.entries())
    requireMove(entry, `expected.commands[${i}]`, 'oracle', 'command')
  const rounds = expected.rounds
  if (rounds !== undefined)
    requireValue(
      Array.isArray(rounds),
      'oracle',
      'expected-rounds',
      'expected.rounds',
      'list',
      rounds,
    )
  const effects = expected.casualtyEffects === undefined ? [] : expected.casualtyEffects
  requireValue(
    Array.isArray(effects) &&
      effects.every(
        (effect, index) =>
          isSafeCount(effect?.afterActionIndex) &&
          (index === 0 || effects[index - 1].afterActionIndex < effect.afterActionIndex) &&
          expected.actions[effect.afterActionIndex + 1] &&
          Array.isArray(expected.casualtyDialogue) &&
          expected.casualtyDialogue.some(
            (dialogue) =>
              dialogue?.actionIndex === effect.afterActionIndex &&
              dialogue.nextActionIndex === effect.afterActionIndex + 1,
          ) &&
          isText(effect.targetId) &&
          casualtyEffectState(effect.before) &&
          casualtyEffectState(effect.after),
      ),
    'oracle',
    'expected-casualty-effects',
    'expected.casualtyEffects',
    'ordered script effects for a declared action, dialogue and next native action',
    effects,
  )
  checkExpectedTransitions(expected, rounds, effects)
  requireValue(
    isRecord(expected.terminal) &&
      isText(expected.terminal.result) &&
      expected.terminal.settlementCount === 1,
    'oracle',
    'expected-terminal',
    'expected.terminal',
    'terminal result and exactly one settlement',
    expected.terminal,
  )
  requireSnapshot(expected.terminal.after, 'expected.terminal.after', 'oracle')
  return { expected, cancellations: cancellationPlan(expected) }
}

const CANCEL_SOURCE = {
  game: {
    players: 'game:handlePlayerTargetSelect:discard-draft',
    enemies: 'game:handleEnemyTargetSelect:discard-draft',
  },
  reforge: {
    players: 'reforge:BattleCommandSelection.advance:target-to-skill',
    enemies: 'reforge:BattleCommandSelection.advance:target-to-menu',
  },
}

// Both selections must belong to one native spell menu. Derive its side from the
// independent plan so that a forged receipt cannot identify its own producer.
function cancellationPlan({ commands, actions }) {
  const plan = []
  for (const [index, command] of commands.entries()) {
    if (!Object.hasOwn(command, 'cancelTargetId')) continue
    const before = actions.find((entry) => same(moveIdentity(entry), moveIdentity(command)))?.before
    const side = ['players', 'enemies'].find(
      (name) =>
        before?.[name].some((unit) => unit?.id === command.targetId) &&
        before[name].some((unit) => unit?.id === command.cancelTargetId),
    )
    requireValue(
      command.kind === 'cast' && isText(command.cancelTargetId) && side,
      'oracle',
      'expected-cancel-target',
      `expected.commands[${index}].cancelTargetId`,
      'a spell action with original and replacement targets on the same side',
      command,
    )
    plan.push({ command, index, side, before })
  }
  return plan
}

function checkCasualtyEffects(trace, expected) {
  const effects = trace.presentations.filter(({ kind }) => kind === 'battle-casualty-effect')
  const expectedEffects = expected.casualtyEffects ?? []
  equalBusiness(effects.length, expectedEffects.length, 'casualty-effect-count', 'presentations')
  for (const [i, effect] of effects.entries()) {
    const wanted = expectedEffects[i]
    const prior = trace.actions[wanted.afterActionIndex]
    const next = trace.actions[wanted.afterActionIndex + 1]
    const path = `presentations[${effect.seq}]`
    const payload = effect.payload
    requireValue(
      effect.source === CASUALTY_EFFECT_SOURCE[trace.engine] &&
        isRecord(payload) &&
        casualtyEffectState(payload.before) &&
        casualtyEffectState(payload.after),
      'integrity',
      'casualty-effect-producer',
      path,
      CASUALTY_EFFECT_SOURCE[trace.engine],
      effect,
    )
    requireValue(
      payload.turn === prior.turn && prior.order < effect.order && effect.order < next.order,
      'business',
      'casualty-effect-action-order',
      path,
      { turn: prior.turn, after: prior.order, before: next.order },
      effect,
    )
    equalBusiness(
      { targetId: payload.targetId, before: payload.before, after: payload.after },
      { targetId: wanted.targetId, before: wanted.before, after: wanted.after },
      'casualty-effect-state',
      path,
    )
  }
}

function checkRoundBoundaries(trace, expected) {
  if (expected.rounds === undefined) return
  const rounds = trace.rounds ?? []
  equalBusiness(rounds.length, expected.rounds.length, 'round-count', 'rounds')
  for (const [i, entry] of rounds.entries()) {
    const path = `rounds[${i}]`
    const wanted = roundState(expected.rounds[i])
    const observed = roundState(entry)
    equalBusiness(observed.turn, wanted.turn, 'round-turn', `${path}.turn`)
    equalBusiness(observed.before, wanted.before, 'round-before', `${path}.before`)
    equalBusiness(observed.after, wanted.after, 'round-after', `${path}.after`)
    const prior = trace.actions.findLast(({ turn }) => turn === entry.turn)
    const next = trace.actions.find(({ turn }) => turn === entry.turn + 1)
    requireValue(
      prior?.order < entry.order &&
        entry.order < next?.order &&
        trace.commands.every(({ turn, order }) => turn !== entry.turn + 1 || order > entry.order),
      'integrity',
      'round-order',
      path,
      'round end between the previous turn action and next turn input or action',
      entry.order,
    )
  }
}

function checkEnemyAction(entry, i) {
  const enemy = entry.before.enemies.find((enemy) => enemy?.id === entry.actorId)
  requireValue(
    enemy?.alive &&
      (entry.kind !== 'pass' ||
        (entry.native?.inaction === 'incapacitated' &&
          (enemy.statuses.sleep > 0 || enemy.statuses.paralyzed > 0)) ||
        // validateRecording already proved the native skip and its unchanged snapshots.
        entry.native?.inaction === 'scripted-pass'),
    'integrity',
    'enemy-action-producer',
    `actions[${i}]`,
    'one living enemy acting autonomously',
    entry,
  )
}

function checkSkippedAction(trace, entry, i) {
  const actor = entry.before.players.find(({ id }) => id === entry.actorId)
  const incapacitated =
    entry.native?.inaction === 'incapacitated' &&
    (actor?.statuses.sleep > 0 || actor?.statuses.paralyzed > 0)
  const sharedAction =
    entry.native?.inaction === 'cooperative-action' &&
    trace.actions
      .slice(0, i)
      .some(
        ({ turn, kind, actorId }) =>
          turn === entry.turn && kind === 'coop' && actorId !== entry.actorId,
      )
  requireValue(
    actor?.hp > 0 &&
      (incapacitated || sharedAction) &&
      !trace.commands.some(({ actorId, turn }) => actorId === entry.actorId && turn === entry.turn),
    'integrity',
    sharedAction ? 'cooperative-action-producer' : 'incapacitated-action-producer',
    `actions[${i}]`,
    'native inaction of a living incapacitated player or a participant in a completed co-op',
    entry,
  )
}

function checkCleansedAttack(trace, entry, i, expectedAction) {
  const actor = ({ players }) => players.find(({ id }) => id === entry.actorId)
  const priorRound = (trace.rounds ?? []).find(({ turn }) => turn === entry.turn - 1)
  const cleanse = trace.actions
    .slice(0, i)
    .find(
      (action) =>
        action.turn === entry.turn &&
        action.kind === 'item' &&
        action.itemId === '65' &&
        action.actorId !== entry.actorId &&
        action.targetId === entry.actorId &&
        actor(action.before)?.statuses.sleep > 0 &&
        !(actor(action.after)?.statuses.sleep > 0),
    )
  const actorSlot = actor(expectedAction.before)?.slot
  const nativeAttack =
    trace.engine === 'game'
      ? entry.native?.actor?.isEnemy === false &&
        entry.native.actor.idx === actorSlot &&
        entry.native.actor.dex === 0 &&
        entry.native.command?.type === 'attack'
      : entry.native?.lastAction?.side === 'player' &&
        entry.native.lastAction.idx === actorSlot &&
        entry.native.lastAction.kind === 'attack'
  requireValue(
    entry.kind === 'attack' &&
      actorSlot !== undefined &&
      nativeAttack &&
      priorRound &&
      actor(priorRound.after)?.statuses.sleep > 0 &&
      cleanse &&
      priorRound.order < cleanse.order &&
      !trace.commands.some(({ actorId, turn }) => actorId === entry.actorId && turn === entry.turn),
    'integrity',
    'cleansed-attack-producer',
    `actions[${i}]`,
    'native attack queued while asleep, resolved after another actor used Lingxin Talisman',
    entry,
  )
}

function matchesCooperativeFallback(engine, command, entry) {
  return (
    command.kind === 'coop' &&
    entry.kind === 'attack' &&
    command.turn === entry.turn &&
    command.actorId === entry.actorId &&
    command.targetId === entry.targetId &&
    (engine === 'game'
      ? entry.native?.coopFallback === true &&
        String(entry.native.command?.actionId) === command.skillId
      : entry.native?.lastAction?.kind === 'attack') &&
    entry.before.players.some(({ id, statuses }) => id !== entry.actorId && statuses.sleep > 0)
  )
}

function checkSubmissions(trace, expectedActions) {
  const submitted = new Set()
  for (const [i, entry] of trace.actions.entries()) {
    if (entry.actorSide === 'enemy') {
      checkEnemyAction(entry, i)
      continue
    }
    if (entry.kind === 'pass') {
      checkSkippedAction(trace, entry, i)
      continue
    }
    if (expectedActions[i].autoAttackAfterCleanse === true) {
      checkCleansedAttack(trace, entry, i, expectedActions[i])
      continue
    }
    const index = trace.commands.findIndex(
      (command, commandIndex) =>
        !submitted.has(commandIndex) &&
        command.order < entry.order &&
        (same(moveIdentity(command), moveIdentity(entry)) ||
          (expectedActions[i].cooperativeFallback === true &&
            matchesCooperativeFallback(trace.engine, command, entry))),
    )
    requireValue(
      index >= 0,
      'integrity',
      'action-submission',
      `actions[${i}]`,
      'one earlier matching committed command',
      entry,
    )
    submitted.add(index)
  }
}

function checkCancellations(trace, planned) {
  const cancelled = trace.presentations.filter(({ kind }) => kind === 'target-cancel')
  equalBusiness(cancelled.length, planned.length, 'target-cancel-count', 'presentations')
  for (const [i, { command, index, side, before }] of planned.entries()) {
    const event = cancelled[i]
    const path = `target-cancel[${i}]`
    const { state, ...facts } = event.payload ?? {}
    equalBusiness(
      facts,
      {
        turn: command.turn,
        actorId: command.actorId,
        targetId: command.cancelTargetId,
        skillId: command.skillId,
        commandCount: index,
        pending: false,
      },
      'target-cancel',
      path,
    )
    const source = CANCEL_SOURCE[trace.engine][side]
    requireValue(
      event.source === source,
      'integrity',
      'target-cancel-source',
      path,
      source,
      event.source,
    )
    requireSnapshot(state, path)
    equalBusiness(canonicalSnapshot(state), canonicalSnapshot(before), 'target-cancel-state', path)
    requireValue(
      event.order < trace.commands[index].order &&
        (index === 0 || event.order > trace.commands[index - 1].order),
      'integrity',
      'target-cancel-order',
      path,
      'native target cancellation between the previous and replacement commits',
      event.order,
    )
  }
}

function assertBusinessConformance(trace, expected, planned) {
  const actual = projectBattleBusinessTrace(trace)
  equalBusiness(actual.start, canonicalSnapshot(expected.start), 'initial-state', 'start')
  equalBusiness(actual.commands.length, expected.commands.length, 'command-count', 'commands')
  for (const [i, entry] of actual.commands.entries())
    equalBusiness(entry, moveIdentity(expected.commands[i]), 'command-semantic', `commands[${i}]`)
  equalBusiness(actual.actions.length, expected.actions.length, 'action-count', 'actions')
  for (const [i, entry] of actual.actions.entries()) {
    equalBusiness(
      moveIdentity(entry),
      moveIdentity(expected.actions[i]),
      'action-semantic',
      `actions[${i}]`,
    )
    equalBusiness(
      entry.before,
      canonicalSnapshot(expected.actions[i].before),
      'action-before',
      `actions[${i}].before`,
    )
    equalBusiness(
      entry.after,
      canonicalSnapshot(expected.actions[i].after),
      'action-after',
      `actions[${i}].after`,
    )
    if (expected.actions[i].guard)
      equalBusiness(
        trace.actions[i].guard,
        expected.actions[i].guard,
        'guard-state',
        `actions[${i}]`,
      )
  }
  checkCasualtyEffects(trace, expected)
  checkRoundBoundaries(trace, expected)
  equalBusiness(
    actual.terminal,
    {
      result: expected.terminal.result,
      settlementCount: expected.terminal.settlementCount,
      after: canonicalSnapshot(expected.terminal.after),
    },
    'terminal-state',
    'terminal',
  )
  checkSubmissions(trace, expected.actions)
  checkCancellations(trace, planned)
}

/** Validate actual facts and a complete independent oracle; missing fields never become zeros. */
export function validateBattleTrace(trace, scenario) {
  const base = { kind: 'battle-trace-verdict', scenarioId: scenario?.id, engine: trace?.engine }
  try {
    const { expected, cancellations } = validateScenario(scenario)
    validateRecording(trace, scenario)
    assertBusinessConformance(trace, expected, cancellations)
    return {
      ...base,
      status: 'passed',
      findings: [],
      checked: {
        commands: trace.commands.length,
        actions: trace.actions.length,
        ...(trace.rounds?.length ? { rounds: trace.rounds.length } : {}),
        randomDraws: trace.randomDraws.length,
        presentations: trace.presentations.length,
        ...(trace.audioEvents?.length ? { audioEvents: trace.audioEvents.length } : {}),
      },
      notAccepted: [...BATTLE_FOUNDATION_LIMITS],
    }
  } catch (error) {
    if (!(error instanceof BattleTraceViolation)) throw error
    return {
      ...base,
      status: 'rejected',
      findings: [error.finding],
      notAccepted: [...BATTLE_FOUNDATION_LIMITS],
    }
  }
}
