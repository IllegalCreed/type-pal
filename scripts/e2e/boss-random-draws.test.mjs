import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assertBossDraws } from './boss-entrances/trace.mjs'

// The seed-4 palace traces start both encounters with these observed values.
// This projection only contains the launches and the draws under test.
const first = { kind: 'rng', value: 0.9236361971125007 }
const second = { kind: 'rng', value: 0.33304587937891483 }
const gameLaunch = { kind: 'script-op', opcode: 7 }
const reforgeLaunch = { kind: 'script-op', op: 'startBattle' }

test('each palace encounter starts a new random sequence', () => {
  for (const [game, launch] of [
    [true, gameLaunch],
    [false, reforgeLaunch],
  ]) {
    assertBossDraws([launch, first, second, launch, first], game, 4)
    assert.throws(() => assertBossDraws([launch, first, launch, second], game, 4), /seeded draw 1/)
    assert.throws(() => assertBossDraws([launch, launch, first], game, 4), /missing boss random/)
  }
})

test('a drop sample belongs to the immediately preceding roll', () => {
  const drop = { kind: 'drop-sample', value: second.value }
  assertBossDraws([gameLaunch, first, second, drop], true, 4)
  assert.throws(() => assertBossDraws([gameLaunch, first, drop], true, 4), /matching random draw/)
  assert.throws(
    () => assertBossDraws([gameLaunch, first, second, drop, drop], true, 4),
    /matching random draw/,
  )
})
