import { expect, test, vi } from 'vitest'
import { actorWithPortraitsAndBattler } from './__tests__/actor-fixtures.js'
import { battleRewardActor } from './__tests__/battle-reward-fixtures.js'
import { deepSnapshot } from './__tests__/value-snapshot.js'
import { instantiate } from './character.js'
import { applyHiddenExp } from './rewards.js'
import { validateActors } from './validate.js'

test('有正门槛但未达时也仅保留低 16 位经验（100000 → 34464）', () => {
  const actor = actorWithPortraitsAndBattler('hero', '英雄')
  const battler = actor.battler
  if (!battler) throw new Error('Missing battler fixture')
  battler.baseStats.level = 5
  const table = Array.from({ length: 100 }, (_, index) => (index === 5 ? 1_000_000_000 : 10))
  battler.leveling = { expTable: table }
  validateActors([actor])
  const c = instantiate(actor)
  // High authored thresholds leave the 100,000 award entirely in the pool remainder.
  const ups = applyHiddenExp(c, { attack: 1 }, 50000, table, () => 0)
  expect(ups).toEqual([])
  expect(c.hiddenExp?.attack).toEqual({ exp: 34_464, level: 5 })
  expect(c.attack).toBe(20)
})

test('hidden experience is apportioned by action counts and reported in stat order', () => {
  const expTable = [0, 10, 10, 10, 10]
  const character = instantiate(battleRewardActor(expTable))
  // Max HP gets the first roll even though attack precedes it in the counts object.
  const roll = vi.fn(() => 0).mockReturnValueOnce(0.999)
  const report = applyHiddenExp(character, { attack: 3, maxHP: 1 }, 20, expTable, roll)
  expect(roll).toHaveBeenCalledTimes(4)
  expect(report).toEqual([
    { characterId: 'hero', stat: 'maxHP', delta: 2 },
    { characterId: 'hero', stat: 'attack', delta: 3 },
  ])
  expect(character).toMatchObject({
    attack: 33,
    maxHP: 102,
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
  const expTable = [0, 100]
  const character = instantiate(battleRewardActor(expTable))
  character.hiddenExp = { attack: { exp: 1, level: 1 } }
  const counts = { attack: 1, maxHP: 2 }
  const beforeCounts = deepSnapshot(counts)
  const rng = vi.fn(() => 0)
  expect(applyHiddenExp(character, counts, 5, expTable, rng)).toEqual([])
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
] as const)('hidden exp stops when the threshold is %s and preserves the WORD remainder', (_label, table) => {
  const character = instantiate(battleRewardActor([...table]))
  const before = deepSnapshot(character)
  const rng = vi.fn(() => 0)
  expect(applyHiddenExp(character, { attack: 1 }, 32769, table, rng)).toEqual([])
  expect(character.hiddenExp?.attack).toEqual({ exp: 2, level: 1 })
  const { hiddenExp: _pools, ...rest } = character
  expect(rest).toEqual(before)
  expect(rng).not.toHaveBeenCalled()
})
