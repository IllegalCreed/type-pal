import assert from 'node:assert/strict'
import { test } from 'node:test'
import { battleFoundationScenario } from './battle-foundation-scenarios.mjs'
import { validateBattleRules } from './battle-rules.mjs'

// Slice at the bloodworm's first physical hit. Use the real roster, but specify
// damage independently: 1 on the hit, 7 immediately and 7 at the end of the round.
function poisonStrike() {
  const before = battleFoundationScenario('equivalent-poison').expected.start
  const hit = structuredClone(before)
  hit.players[0].hp = 142
  hit.players[0].poisons = [551]
  const tick = structuredClone(hit)
  tick.players[0].hp = 135
  const attack = { actorId: 'bloodworm', kind: 'attack', targetId: 'li-xiaoyao' }
  const frame = (seq, value, turn = 1) => ({
    kind: 'battle-frame',
    source: 'reforge:BattleSession.render',
    seq,
    order: seq + (turn === 2 ? 2 : 1),
    clockMs: seq * 40,
    atMs: seq * 40,
    payload: {
      turn,
      phase: turn === 2 ? 'selectAction' : 'performAction',
      panels: [],
      players: [{ slot: 0, x: 240, y: 170 }],
      enemies: [{ slot: 0, fading: false }],
      settlement: null,
      selecting: false,
      animation: turn === 1 ? attack : null,
      numbers: [
        { numberId: seq, tone: 'blue', side: 'player', slot: 0, value, right: 246, y: 95, age: 0 },
      ],
    },
  })
  // A previously observed number can linger when the first sampled strike is already a tick old.
  const earlier = frame(0, 94)
  earlier.payload.animation = { ...attack, kind: 'cast' }
  const strike = frame(1, 1)
  strike.payload.numbers[0].age = 1
  strike.payload.numbers.unshift({ ...earlier.payload.numbers[0], age: 8 })
  const trace = {
    engine: 'reforge',
    actions: [
      {
        ...attack,
        turn: 1,
        actorSide: 'enemy',
        order: 0,
        before,
        after: hit,
        native: {
          lastAction: {
            kind: 'attack',
            side: 'enemy',
            idx: 0,
            targetPlayerIdx: 0,
            blocked: false,
            damage: 1,
          },
          actionLog: ['enemy-406 攻击 li-xiaoyao 造成 1'],
        },
      },
    ],
    rounds: [{ turn: 1, order: 4, atMs: 110, before: hit, after: tick }],
    randomDraws: [],
    presentations: [earlier, strike, frame(3, 7, 2)],
  }
  const scenario = { expected: { ruleDraws: [], actions: [{ rawDamage: 1, effectiveHpLoss: 8 }] } }
  return { trace, scenario, frame }
}

test('the native hit must identify the correct slot even when the log and drawn amount agree', () => {
  const { trace, scenario } = poisonStrike()
  assert.equal(validateBattleRules(trace, scenario).status, 'passed')
  trace.actions[0].native.lastAction.targetPlayerIdx = 1
  assert.deepEqual(
    validateBattleRules(trace, scenario).findings.map(({ rule }) => rule),
    ['physical-raw-damage'],
  )
})

test('a round-end poison number cannot substitute for the physical number or appear during the hit', () => {
  const { trace, scenario, frame } = poisonStrike()
  const good = validateBattleRules(trace, scenario)
  assert.equal(good.status, 'passed')
  assert.equal(good.strikes[0].poisonRound.draw.afterRoundMs, 10)
  trace.presentations.splice(2, 0, frame(2, 7))
  assert.deepEqual(
    validateBattleRules(trace, scenario).findings.map(({ rule }) => rule),
    ['extra-blue-number-before-poison-round'],
  )
})
