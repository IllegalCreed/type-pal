import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateBattleRules } from './battle-rules.mjs'
import { battleState, decision } from './battle-trace-fixture.mjs'

test('a round-end poison number cannot substitute for the physical number or appear during the hit', () => {
  const before = battleState(150, 30, 2)
  const hit = battleState(142, 30, 2)
  const tick = battleState(135, 30, 2)
  hit.players[0].poisons = [551]
  tick.players[0].poisons = [551]
  const attack = { ...decision('lantern-a', 'attack', 'hero'), actorSide: 'enemy' }
  const scenario = {
    expected: { ruleDraws: [], actions: [{ rawDamage: 1, effectiveHpLoss: 8 }] },
  }
  const frame = (seq, value, selecting = false) => ({
    kind: 'battle-frame',
    seq,
    order: seq + (selecting ? 3 : 1),
    clockMs: seq * 40,
    atMs: seq * 40,
    payload: {
      turn: selecting ? 2 : 1,
      selecting,
      animation: selecting ? null : attack,
      numbers: [
        {
          numberId: seq,
          tone: 'blue',
          side: 'player',
          slot: 0,
          value,
          right: 244,
          y: 95,
          age: 0,
        },
      ],
    },
  })
  const cast = frame(0, 94)
  cast.payload.animation = { ...attack, kind: 'cast' }
  const strike = frame(1, 1)
  // The preceding spell's number remains visible. The first sampled strike draw can be late.
  strike.payload.numbers[0].age = 1
  strike.payload.numbers.unshift({ ...cast.payload.numbers[0], age: 8 })
  const trace = {
    engine: 'reforge',
    actions: [{ ...attack, before, after: hit, native: { lastAction: { damage: 1 } } }],
    rounds: [{ turn: 1, order: 4, atMs: 110, before: hit, after: tick }],
    randomDraws: [],
    presentations: [cast, strike, frame(3, 7, true)],
  }
  const good = validateBattleRules(trace, scenario)
  assert.equal(good.status, 'passed')
  assert.equal(good.strikes[0].poisonRound.draw.afterRoundMs, 10)
  trace.presentations.splice(2, 0, frame(2, 7))
  assert.deepEqual(
    validateBattleRules(trace, scenario).findings.map(({ rule }) => rule),
    ['extra-blue-number-before-poison-round'],
  )
})
