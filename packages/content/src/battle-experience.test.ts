import { expect, test, vi } from 'vitest'
import { battleRewardActor } from './__tests__/battle-reward-fixtures.js'
import { deepSnapshot } from './__tests__/value-snapshot.js'
import { instantiate } from './character.js'
import { applyHiddenExp, applyLevelGrowth } from './rewards.js'

test('explicit level growth still uses upper random draws at level 99', () => {
  const target = {
    level: 99,
    maxHP: 100,
    maxMP: 30,
    attack: 30,
    magicAttack: 25,
    defense: 20,
    speed: 40,
    luck: 30,
  }
  const nextRandom = vi.fn(() => 0.999)
  expect(applyLevelGrowth(target, 1, nextRandom)).toEqual({
    level: 0,
    maxHP: 17,
    maxMP: 13,
    attack: 5,
    magicAttack: 5,
    defense: 3,
    speed: 3,
    luck: 2,
  })
  expect(target).toEqual({
    level: 99,
    maxHP: 117,
    maxMP: 43,
    attack: 35,
    magicAttack: 30,
    defense: 23,
    speed: 43,
    luck: 32,
  })
  expect(nextRandom).toHaveBeenCalledTimes(6)
})

test('explicit level growth caps all seven stats even on a minimum draw', () => {
  const target = {
    level: 99,
    maxHP: 998,
    maxMP: 998,
    attack: 998,
    magicAttack: 998,
    defense: 998,
    speed: 998,
    luck: 998,
  }
  expect(applyLevelGrowth(target, 1, () => 0)).toEqual({
    level: 0,
    maxHP: 1,
    maxMP: 1,
    attack: 1,
    magicAttack: 1,
    defense: 1,
    speed: 1,
    luck: 1,
  })
  expect(target).toEqual({
    level: 99,
    maxHP: 999,
    maxMP: 999,
    attack: 999,
    magicAttack: 999,
    defense: 999,
    speed: 999,
    luck: 999,
  })
})

test('hidden experience is apportioned by action counts and reported in stat order', () => {
  const character = instantiate(battleRewardActor())
  const expTable = Array.from({ length: 100 }, () => 10)
  const report = applyHiddenExp(character, { attack: 3, maxHP: 1 }, 20, expTable, () => 0)
  expect(report).toEqual([
    { characterId: 'hero', stat: 'maxHP', delta: 1 },
    { characterId: 'hero', stat: 'attack', delta: 3 },
  ])
  expect(character).toMatchObject({
    attack: 33,
    maxHP: 101,
    hiddenExp: {
      attack: { level: 4, exp: 0 },
      maxHP: { level: 2, exp: 0 },
    },
  })
})

test('zero hidden action counts leave the character and random source untouched', () => {
  const expTable = [0, 10, 20, 100]
  const character = instantiate(battleRewardActor(expTable))
  const before = deepSnapshot(character)
  const nextRandom = vi.fn(() => 0)
  expect(applyHiddenExp(character, {}, 100, expTable, nextRandom)).toEqual([])
  expect(character).toEqual(before)
  expect(nextRandom).not.toHaveBeenCalled()
})

test('hidden exp floors before doubling and preserves existing pools without input-count mutation', () => {
  const character = instantiate(battleRewardActor())
  character.hiddenExp = { attack: { exp: 1, level: 1 } }
  const counts = { attack: 1, maxHP: 2 }
  const beforeCounts = deepSnapshot(counts)
  const rng = vi.fn(() => 0)
  expect(applyHiddenExp(character, counts, 5, [0, 100], rng)).toEqual([])
  expect(character.hiddenExp).toEqual({
    maxHP: { exp: 6, level: 1 },
    maxMP: { exp: 0, level: 1 },
    attack: { exp: 3, level: 1 },
    magicAttack: { exp: 0, level: 1 },
    defense: { exp: 0, level: 1 },
    speed: { exp: 0, level: 1 },
    luck: { exp: 0, level: 1 },
  })
  expect(counts).toEqual(beforeCounts)
  expect(rng).not.toHaveBeenCalled()
})

test.each([
  ['absent', [0]],
  ['zero', [0, 0]],
] as const)('hidden exp stops at an %s threshold and preserves the WORD remainder', (_label, table) => {
  const character = instantiate(battleRewardActor())
  const before = deepSnapshot(character)
  const rng = vi.fn(() => 0)
  expect(applyHiddenExp(character, { attack: 1 }, 32769, table, rng)).toEqual([])
  expect(character.hiddenExp?.attack).toEqual({ exp: 2, level: 1 })
  const { hiddenExp: _pools, ...rest } = character
  expect(rest).toEqual(before)
  expect(rng).not.toHaveBeenCalled()
})
