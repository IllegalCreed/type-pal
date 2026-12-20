import { expect, test, vi } from 'vitest'
import { actorWithPortraitsAndBattler } from './__tests__/actor-fixtures.js'
import { battleRewardActor } from './__tests__/battle-reward-fixtures.js'
import { deepSnapshot } from './__tests__/value-snapshot.js'
import type { ActorDef } from './actor.js'
import { type CharacterInstance, instantiate } from './character.js'
import { grantBattleRewards, type HiddenCounts } from './rewards.js'
import { validateActors } from './validate.js'

// Run the actual victory award. Tests that exercise many hidden levels start at
// the primary level cap to isolate the draws from ordinary level-up rolls.
function award(
  actor: ActorDef,
  character: CharacterInstance,
  counts: HiddenCounts,
  exp: number,
  rng: () => number,
) {
  return grantBattleRewards(
    [character],
    {},
    { [actor.id]: actor },
    {},
    {
      exp,
      cash: 0,
      hiddenCounts: { [character.id]: counts },
      deferRecovery: true,
    },
    rng,
  ).hiddenUps
}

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
  const ups = award(actor, c, { attack: 1 }, 50000, () => 0)
  expect(ups).toEqual([])
  expect(c.hiddenExp?.attack).toEqual({ exp: 34_464, level: 5 })
  expect(c.attack).toBe(20)
})

test('hidden experience is apportioned by action counts and reported in stat order', () => {
  const expTable = [0, 10, 10, 10, 10]
  const actor = battleRewardActor(expTable)
  const character = instantiate(actor)
  character.level = 99
  // Max HP gets the first roll even though attack precedes it in the counts object.
  const roll = vi.fn(() => 0).mockReturnValueOnce(0.999)
  const report = award(actor, character, { attack: 3, maxHP: 1 }, 20, roll)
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

test('zero hidden counts give primary XP without creating pools or consuming draws', () => {
  const expTable = [0, 101, 20, 100]
  const actor = battleRewardActor(expTable)
  const character = instantiate(actor)
  const before = deepSnapshot(character)
  const nextRandom = vi.fn(() => 0)
  expect(award(actor, character, {}, 100, nextRandom)).toEqual([])
  expect(character).toEqual({ ...before, exp: 100 })
  expect(nextRandom).not.toHaveBeenCalled()
})

test('hidden exp floors before doubling and preserves existing pools without input-count mutation', () => {
  const expTable = [0, 100]
  const actor = battleRewardActor(expTable)
  const character = instantiate(actor)
  character.hiddenExp = { attack: { exp: 1, level: 1 } }
  const counts = { attack: 1, maxHP: 2 }
  const beforeCounts = deepSnapshot(counts)
  const rng = vi.fn(() => 0)
  expect(award(actor, character, counts, 5, rng)).toEqual([])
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
  const actor = battleRewardActor([...table])
  const character = instantiate(actor)
  const before = deepSnapshot(character)
  const rng = vi.fn(() => 0)
  expect(award(actor, character, { attack: 1 }, 32769, rng)).toEqual([])
  expect(character.hiddenExp?.attack).toEqual({ exp: 2, level: 1 })
  const { hiddenExp: _pools, ...rest } = character
  expect(rest).toEqual({ ...before, exp: 32769 })
  expect(rng).not.toHaveBeenCalled()
})

test('每项可独立成长 65535 次，满级后的每一点仍按属性顺序掷出', () => {
  const table = Array.from({ length: 100 }, () => 1)
  const actor = battleRewardActor(table)
  const c = instantiate(actor)
  c.level = 99
  c.hiddenExp = { maxHP: { level: 99, exp: 1 }, attack: { level: 99, exp: 1 } }
  let draws = 0
  const growth = award(actor, c, { maxHP: 1, attack: 1 }, 65534, () =>
    ++draws <= 65535 ? 0 : 0.75,
  )
  expect(growth).toEqual([
    { characterId: 'hero', stat: 'maxHP', delta: 65535 },
    { characterId: 'hero', stat: 'attack', delta: 131070 },
  ])
  expect(c).toMatchObject({
    maxHP: 65635,
    attack: 131100,
    hiddenExp: { maxHP: { level: 99, exp: 0 }, attack: { level: 99, exp: 0 } },
  })
  expect(draws).toBe(131070)
})
