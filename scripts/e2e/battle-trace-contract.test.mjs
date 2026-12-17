import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateBattleTrace } from './battle-trace-contract.mjs'
import {
  allyStrike,
  assertRejection,
  battleState,
  decision,
  medicineOracle,
  random,
  recordMedicineBattle,
  traceSandbox,
} from './battle-trace-fixture.mjs'

test('the next action can consume deferred healing only with the native effect receipt', () => {
  const start = battleState(5, 30, 2)
  start.players[1].hp = 100
  const dead = battleState(0, 30, 2)
  dead.players[1].hp = 100
  const healed = battleState(0, 30, 2)
  const attack = {
    ...decision('lantern-a', 'attack', 'hero'),
    actorSide: 'enemy',
    before: start,
    after: dead,
  }
  const reply = { ...allyStrike, before: healed, after: battleState(0, 0, 2) }
  const effect = {
    targetId: 'ally',
    before: { hp: 100, attack: 902 },
    after: { hp: 150, attack: 947 },
  }
  const terminal = { result: 'victory', settlementCount: 1, after: battleState(75, 0, 2, 1, 13) }
  // Only the surviving ally earns experience. Recovery revives the hero afterwards.
  terminal.after.players[0].exp = 0
  const fixture = {
    id: 'deferred-casualty',
    random,
    expected: {
      start,
      commands: [allyStrike],
      actions: [attack, reply],
      terminal,
      casualtyDialogue: [{ actionIndex: 0, nextActionIndex: 1 }],
      casualtyEffects: [{ afterActionIndex: 0, ...effect }],
    },
  }
  const observer = traceSandbox('game', fixture.id).__battleEvidence
  const initial = battleState(5, 30, 2)
  initial.players[1].hp = 100
  observer.start(initial, 'battle:start')
  observer.random(0.25, 'rng:queue')
  observer.command({ ...allyStrike, source: 'selection:commit' })
  const down = battleState(0, 30, 2)
  down.players[1].hp = 100
  observer.action({
    ...decision('lantern-a', 'attack', 'hero'),
    actorSide: 'enemy',
    before: initial,
    after: down,
    source: 'action:attack',
  })
  observer.presentation({
    kind: 'battle-casualty-effect',
    source: 'game:tickActionFollowup:friend-death-effects',
    payload: {
      turn: 1,
      targetId: 'ally',
      before: { hp: 100, attack: 902 },
      after: { hp: 150, attack: 947 },
    },
  })
  observer.action({
    ...allyStrike,
    before: battleState(0, 30, 2),
    after: battleState(0, 0, 2),
    source: 'action:attack',
  })
  const recovered = battleState(75, 0, 2, 0, 13)
  recovered.players[1].exp = 1
  observer.terminal({
    result: 'victory',
    settlementCount: 1,
    after: recovered,
    source: 'settlement:commit',
  })
  const trace = observer.read()
  assert.equal(validateBattleTrace(trace, fixture).status, 'passed')
  trace.presentations[0].kind = 'dialogue-draw'
  assertRejection(validateBattleTrace(trace, fixture), 'business', 'casualty-effect-count')
})

test('shared decoded resources keep their global order without granting presentation correctness', () => {
  const { trace } = recordMedicineBattle('game', { resource: true })
  const result = validateBattleTrace(trace, medicineOracle())
  assert.equal(result.status, 'passed')
  assert.deepEqual(trace.resources[0].pixels, [42])
  assert.equal(trace.resources[0].source, undefined)
  assert(trace.resources[0].order < trace.terminal.order)
  assert(result.notAccepted.includes('complete-animation-conformance'))
  trace.resources[0].pixels.pop()
  assertRejection(validateBattleTrace(trace, medicineOracle()), 'integrity', 'resource-frame')
})

test('the exported recording must retain its event types, sequence and numeric state', () => {
  const { trace: original } = recordMedicineBattle()
  assert.equal(validateBattleTrace(original, medicineOracle()).status, 'passed')
  for (const [change, rule] of [
    [
      (trace) => {
        trace.start.kind = 'draw'
      },
      'start-kind',
    ],
    [
      (trace) => {
        trace.start.seq = 1
      },
      'list-sequence',
    ],
    [
      (trace) => {
        delete trace.terminal.seq
      },
      'list-sequence',
    ],
    [
      (trace) => {
        trace.randomDraws[0].kind = 'sound-request'
      },
      'random-draw',
    ],
    [
      (trace) => {
        trace.resources = null
      },
      'resource-list',
    ],
    [
      (trace) => {
        trace.commands[0].turn = 0
      },
      'action-shape',
    ],
    [
      (trace) => {
        delete trace.actions[0].after.players[0].mp
      },
      'player-numbers',
    ],
    [
      (trace) => {
        trace.presentations[0].kind = 1
      },
      'presentation-shape',
    ],
    [
      (trace) => {
        trace.presentations[0].badValue = Number.NaN
      },
      'serializable-fact',
    ],
    [
      (trace) => {
        trace.terminal = null
      },
      'start-terminal-present',
    ],
    [
      (trace) => {
        trace.randomDraws.at(-1).order = 999
      },
      'evidence-order',
    ],
    [
      (trace) => {
        trace.start.state.enemies = trace.start.state.enemies.filter(Boolean)
      },
      'enemy-slots-present',
    ],
  ]) {
    const trace = structuredClone(original)
    change(trace)
    const result = validateBattleTrace(trace, medicineOracle())
    assertRejection(result, 'integrity', rule)
  }
})

test('malformed JSON is rejected before frame arithmetic and event ordering', () => {
  const { trace } = recordMedicineBattle('game', { resource: true })
  const wrongSize = structuredClone(trace)
  wrongSize.resources[0].width = { toString: null }
  assertRejection(validateBattleTrace(wrongSize, medicineOracle()), 'integrity', 'resource-frame')

  const wrongOrder = structuredClone(trace)
  wrongOrder.randomDraws[0].order = { toString: null }
  assertRejection(validateBattleTrace(wrongOrder, medicineOracle()), 'integrity', 'evidence-order')
})

test('matching values with reversed submission causality fail closed', () => {
  const { trace } = recordMedicineBattle()
  const firstCommand = trace.commands[0],
    firstAction = trace.actions[0]
  ;[firstCommand.order, firstAction.order] = [firstAction.order, firstCommand.order]
  // Re-establish a valid chronological envelope; the action still precedes its command.
  const all = [
    trace.start,
    ...trace.commands,
    ...trace.actions,
    ...trace.randomDraws,
    ...trace.presentations,
    trace.terminal,
  ].sort((a, b) => a.order - b.order)
  all.forEach((entry, index) => {
    entry.atMs = index
  })
  trace.commands
    .sort((a, b) => a.order - b.order)
    .forEach((entry, index) => {
      entry.seq = index
    })
  const reorderedOracle = medicineOracle()
  reorderedOracle.expected.commands.reverse()
  const verdict = validateBattleTrace(trace, reorderedOracle)
  assertRejection(verdict, 'integrity', 'action-submission')
})

test('settlement duplication fails the terminal business oracle', () => {
  const result = validateBattleTrace(
    recordMedicineBattle('game', { doubleSettlement: true }).trace,
    medicineOracle(),
  )
  assertRejection(result, 'business', 'terminal-state')
})

test('incomplete expected action states fail as oracle errors', () => {
  const badOracle = medicineOracle()
  delete badOracle.expected.actions[0].after
  const rejected = validateBattleTrace(recordMedicineBattle().trace, badOracle)
  assertRejection(rejected, 'oracle', 'snapshot-present')
  assert.equal(rejected.findings[0].path, 'expected.actions[0].after')
})

test('a cancellation attached to a non-spell command is an oracle error', () => {
  const scenario = medicineOracle()
  scenario.expected.commands[0] = { ...scenario.expected.commands[0], cancelTargetId: 'ally' }
  const verdict = validateBattleTrace(recordMedicineBattle().trace, scenario)
  assertRejection(verdict, 'oracle', 'expected-cancel-target')
  assert.equal(verdict.findings[0].path, 'expected.commands[0].cancelTargetId')
})
