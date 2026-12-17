import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compareBattleRepeats, compareBattleTraces } from './battle-comparison.mjs'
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

test('independent runs prove effective action states while exposing unaccepted native damage', () => {
  const game = recordMedicineBattle('game').trace
  const reforge = recordMedicineBattle('reforge').trace
  assert.equal(validateBattleTrace(game, medicineOracle()).status, 'passed')
  assert.equal(game.start.state.players[0].hp, 50)
  assert.deepEqual(game.start.state.enemies.slice(1), [null, null, null, null])
  const result = compareBattleTraces(game, reforge, medicineOracle())
  assert.equal(result.status, 'passed')
  assert.deepEqual(result.rawActionDifferences, [
    { actionIndex: 1, game: { rawDamage: 42 }, reforge: { rawDamage: 55 }, accepted: false },
  ])
  assert.equal(result.randomObservation.firstValueDifference, null)
  assert(result.notAccepted.includes('raw-damage-parity'))
  assert(result.notAccepted.includes('audio-correctness'))
  assert.equal(result.validations[0].checked.presentations, 2)
})

// Synthetic recorder inputs test the judge. These are not product-mutant execution credit.
for (const [name, options, rule, path] of [
  ['wrong target', { wrongTarget: true }, 'action-semantic', 'actions[0]'],
  ['double item cost', { doubleCost: true }, 'action-after', 'actions[0].after'],
  ['missing real action', { omitAction: true }, 'action-count', 'actions'],
])
  test(`the public verifier rejects ${name}`, () => {
    const game = recordMedicineBattle('game').trace
    const bad = recordMedicineBattle('reforge', options).trace
    const result = compareBattleTraces(game, bad, medicineOracle())
    assert.equal(result.status, 'rejected')
    assert.deepEqual(
      result.findings.map(({ domain, rule: found, path: at }) => ({
        domain,
        rule: found,
        path: at,
      })),
      [{ domain: 'business', rule, path }],
    )
  })

test('same-engine repetition compares random calls and native facts, and rejects self-comparison', () => {
  const first = recordMedicineBattle('game').trace
  const repeat = recordMedicineBattle('game').trace
  assert.equal(compareBattleRepeats(first, repeat, medicineOracle()).status, 'passed')
  const changed = recordMedicineBattle('game', { changedRandom: true }).trace
  const rngVerdict = compareBattleRepeats(first, changed, medicineOracle())
  assertRejection(rngVerdict, 'business', 'repeat-random-draws')
  const nativeChanged = recordMedicineBattle('game', { rawDamage: 43 }).trace
  assertRejection(
    compareBattleRepeats(first, nativeChanged, medicineOracle()),
    'business',
    'repeat-native-actions',
  )
  assertRejection(
    compareBattleRepeats(first, first, medicineOracle()),
    'business',
    'independent-run-identity',
  )
})

test('round evidence distinguishes a poison tick from an incapacitated action and later input', () => {
  const defend = decision('ally', 'defend', null)
  const pass = decision('hero', 'pass', null)
  const finish = { ...allyStrike, turn: 2 }
  const start = battleState(50, 30, 2)
  Object.assign(start.players[0], { statuses: { sleep: 2 }, poisons: [551] })
  const afterRound = structuredClone(start)
  Object.assign(afterRound.players[0], { hp: 43, statuses: { sleep: 1 } })
  const won = structuredClone(afterRound)
  Object.assign(won.enemies[0], { hp: 0, alive: false })
  const fixture = {
    id: 'poisoned-round',
    random,
    expected: {
      start,
      commands: [defend, finish],
      actions: [
        { ...defend, before: start, after: start },
        { ...pass, before: start, after: start },
        { ...finish, before: afterRound, after: won },
      ],
      rounds: [{ turn: 1, before: start, after: afterRound }],
      // 43/150 after the tick. Victory restores 53, half of the 107 missing HP.
      terminal: { result: 'victory', settlementCount: 1, after: battleState(96, 0, 2, 1, 13) },
    },
  }

  // Drive the producer through the events. No recorded field comes from fixture.expected.
  const collect = (engine, clockMs = 100) => {
    const observer = traceSandbox(engine, 'poisoned-round').__battleEvidence
    const current = battleState(50, 30, 2)
    const hero = current.players[0]
    hero.poisons = [551]
    hero.statuses.sleep = 2
    observer.start(current, 'battle:start')
    observer.command({ ...defend, source: 'selection:commit' })
    observer.random(0.25, 'rng:queue')
    observer.action({ ...defend, before: current, after: current, source: 'action:defend' })
    observer.action({
      ...pass,
      before: current,
      after: current,
      native: { inaction: 'incapacitated' },
      source: 'action:incapacitated',
    })
    const slots =
      engine === 'game'
        ? [{ partySlot: 0, poisonSlot: 0, poisonId: 551, scriptEntry: 40862 }]
        : [{ partySlot: 0, poisonId: 551, tickIndex: 0 }]
    const beforeTick = structuredClone(current)
    hero.hp -= 7
    hero.statuses.sleep--
    observer.round({
      turn: 1,
      before: beforeTick,
      after: current,
      clockMs,
      native: { poisonsBefore: slots, poisonsAfter: slots },
      source: 'round:end',
    })
    observer.command({ ...finish, source: 'selection:commit' })
    const beforeStrike = structuredClone(current)
    Object.assign(current.enemies[0], { hp: 0, alive: false })
    observer.action({ ...finish, before: beforeStrike, after: current, source: 'action:attack' })
    hero.hp += 53
    delete hero.statuses.sleep
    delete hero.poisons
    for (const player of current.players) player.exp++
    current.money += 3
    observer.terminal({
      result: 'victory',
      settlementCount: 1,
      after: current,
      source: 'battle:commit',
    })
    return observer.read()
  }
  const game = collect('game')
  const reforge = collect('reforge')
  assert.equal(compareBattleTraces(game, reforge, fixture).status, 'passed')
  const wrongRecovery = structuredClone(reforge)
  wrongRecovery.terminal.after.players[0].hp = 118
  assert.deepEqual(
    compareBattleTraces(game, wrongRecovery, fixture).findings.map(
      ({ domain, rule, recording }) => [domain, rule, recording],
    ),
    [['business', 'terminal-state', 1]],
  )

  const repeat = collect('game', 220)
  assert.equal(compareBattleRepeats(game, repeat, fixture).status, 'passed')
  repeat.rounds[0].native.poisonsAfter = []
  assertRejection(compareBattleRepeats(game, repeat, fixture), 'business', 'repeat-native-rounds')
  const badClock = structuredClone(game)
  badClock.rounds[0].clockMs = -1
  assertRejection(validateBattleTrace(badClock, fixture), 'integrity', 'round-clock')

  const staleTick = structuredClone(reforge)
  staleTick.rounds[0].after.players[0].hp++
  assert.deepEqual(
    compareBattleTraces(game, staleTick, fixture).findings.map(({ domain, rule, path }) => [
      domain,
      rule,
      path,
    ]),
    [['business', 'round-after', 'rounds[0].after']],
  )

  const forgedPass = structuredClone(reforge)
  delete forgedPass.actions[1].native.inaction
  assertRejection(
    compareBattleTraces(game, forgedPass, fixture),
    'integrity',
    'incapacitated-action-producer',
  )

  const outOfOrder = structuredClone(reforge)
  const [round] = outOfOrder.rounds
  const command = outOfOrder.commands[1]
  ;[round.order, command.order] = [command.order, round.order]
  ;[round.atMs, command.atMs] = [command.atMs, round.atMs]
  assertRejection(compareBattleTraces(game, outOfOrder, fixture), 'integrity', 'round-order')
})
