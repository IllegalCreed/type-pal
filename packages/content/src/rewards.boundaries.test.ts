import { expect, test, vi } from 'vitest'
import { deepSnapshot } from './__tests__/value-snapshot.js'
import type { ActorDef } from './actor.js'
import { instantiate } from './character.js'
import { applyHiddenExp, grantBattleRewards, recoverBattleParty } from './rewards.js'
import { validateActors } from './validate.js'

function actor(expTable: number[] = [0, 10, 20, 100]): ActorDef {
  const value: ActorDef = {
    id: 'hero',
    name: 'name.hero',
    spriteId: 'sprite.hero',
    battler: {
      baseStats: {
        level: 1,
        hp: 40,
        maxHP: 100,
        mp: 10,
        maxMP: 30,
        attack: 30,
        magicAttack: 25,
        defense: 20,
        speed: 40,
        luck: 30,
      },
      initialEquipment: {},
      initialMagic: [],
      battleSprite: 'battle.hero',
      leveling: { expTable },
    },
  }
  expect(validateActors([value])).toEqual([value])
  return value
}

test('reward learning initializes the instance list and deduplicates eligible skills across levels', () => {
  const definition = actor()
  const character = instantiate(definition)
  character.id = 'hero-instance'
  const skills = {
    hero: [
      { level: 1, skillId: 'already-eligible' },
      { level: 2, skillId: 'heal' },
      { level: 2, skillId: 'heal' },
      { level: 3, skillId: 'fire' },
      { level: 4, skillId: 'too-late' },
    ],
  }
  const before = deepSnapshot({ definition, skills })
  const learned: Record<string, string[]> = { outsider: ['untouched'] }
  const rng = vi.fn(() => 0)
  const report = grantBattleRewards(
    [character],
    learned,
    { hero: definition },
    skills,
    { exp: 35, cash: 7 },
    rng,
  )
  expect(learned).toEqual({
    outsider: ['untouched'],
    'hero-instance': ['already-eligible', 'heal', 'fire'],
  })
  expect(character).toEqual({
    ...instantiate(definition),
    id: 'hero-instance',
    level: 3,
    exp: 5,
    hp: 120,
    maxHP: 120,
    mp: 46,
    maxMP: 46,
    attack: 38,
    magicAttack: 33,
    defense: 24,
    speed: 44,
    luck: 34,
  })
  expect(report).toEqual({
    exp: 35,
    cash: 7,
    hiddenUps: [],
    learned: [
      { characterId: 'hero-instance', skillId: 'already-eligible' },
      { characterId: 'hero-instance', skillId: 'heal' },
      { characterId: 'hero-instance', skillId: 'fire' },
    ],
    levelUps: [
      {
        characterId: 'hero-instance',
        from: 1,
        to: 3,
        before: { ...definition.battler!.baseStats },
        after: {
          level: 3,
          hp: 120,
          maxHP: 120,
          mp: 46,
          maxMP: 46,
          attack: 38,
          magicAttack: 33,
          defense: 24,
          speed: 44,
          luck: 34,
        },
      },
    ],
  })
  expect(rng).toHaveBeenCalledTimes(12)
  expect({ definition, skills }).toEqual(before)
})

test('reward level cap consumes thresholds and grants missing skills without growth or random calls', () => {
  const definition = actor(Array.from({ length: 100 }, () => 10))
  const character = instantiate(definition)
  character.level = 99
  character.exp = 3
  const before = deepSnapshot(character)
  const learned = { hero: ['known'] }
  const rng = vi.fn(() => 0)
  expect(
    grantBattleRewards(
      [character],
      learned,
      { hero: definition },
      {
        hero: [
          { level: 7, skillId: 'known' },
          { level: 99, skillId: 'missing' },
        ],
      },
      { exp: 25, cash: 0 },
      rng,
    ),
  ).toEqual({
    exp: 25,
    cash: 0,
    levelUps: [],
    hiddenUps: [],
    learned: [{ characterId: 'hero', skillId: 'missing' }],
  })
  expect(character).toEqual({ ...before, exp: 8, hp: 70, mp: 20 })
  expect(learned).toEqual({ hero: ['known', 'missing'] })
  expect(rng).not.toHaveBeenCalled()
})

test('reward upgrade without a levelUp registry never creates an empty learned-skills entry', () => {
  const definition = actor()
  const character = instantiate(definition)
  const learned = {}
  const report = grantBattleRewards(
    [character],
    learned,
    { hero: definition },
    {},
    { exp: 10, cash: 0 },
    () => 0,
  )
  expect(character.level).toBe(2)
  expect(character.exp).toBe(0)
  expect(report.levelUps.map(({ to }) => to)).toEqual([2])
  expect(report.learned).toEqual([])
  expect(learned).toEqual({})
})

test('hidden HP and MP growth refills the actor who levels up before deferred recovery', () => {
  const definition = actor()
  const leveled = instantiate(definition)
  leveled.exp = 1
  const hiddenOnly = { ...instantiate(definition), id: 'hero-ally' }
  for (const character of [leveled, hiddenOnly]) {
    character.hiddenExp = {
      maxHP: { exp: 2, level: 1 },
      maxMP: { exp: 2, level: 1 },
    }
  }

  const rng = vi.fn(() => 0)
  const counts = { maxHP: 1, maxMP: 1 }
  const report = grantBattleRewards(
    [leveled, hiddenOnly],
    {},
    { hero: definition },
    {},
    { exp: 9, cash: 0, hiddenCounts: { hero: counts, 'hero-ally': counts }, deferRecovery: true },
    rng,
  )

  expect(report.levelUps).toMatchObject([
    { characterId: 'hero', from: 1, to: 2, after: { hp: 110, maxHP: 110, mp: 38, maxMP: 38 } },
  ])
  expect(report.hiddenUps).toEqual([
    { characterId: 'hero', stat: 'maxHP', delta: 1 },
    { characterId: 'hero', stat: 'maxMP', delta: 1 },
    { characterId: 'hero-ally', stat: 'maxHP', delta: 1 },
    { characterId: 'hero-ally', stat: 'maxMP', delta: 1 },
  ])
  expect(leveled).toMatchObject({ level: 2, hp: 111, maxHP: 111, mp: 39, maxMP: 39 })
  expect(hiddenOnly).toMatchObject({ level: 1, hp: 40, maxHP: 101, mp: 10, maxMP: 31 })
  expect(rng).toHaveBeenCalledTimes(10)

  recoverBattleParty([leveled, hiddenOnly])
  expect(leveled).toMatchObject({ hp: 111, mp: 39 })
  expect(hiddenOnly).toMatchObject({ hp: 70, mp: 20 })
})

test('missing hidden pools keep the template level across primary XP awards', () => {
  const definition = actor([0, 15, 40, 90])
  const character = instantiate(definition)
  const actors = { hero: definition }
  const rng = () => 0
  grantBattleRewards([character], {}, actors, {}, { exp: 20, cash: 0 }, rng)
  expect(character).toMatchObject({ level: 2, exp: 5 })
  expect(character.hiddenExp).toBeUndefined()

  const result = grantBattleRewards(
    [character],
    {},
    actors,
    {},
    { exp: 52, cash: 0, hiddenCounts: { hero: { maxMP: 19, magicAttack: 8 } } },
    rng,
  )

  expect(result.hiddenUps).toEqual([
    { characterId: 'hero', stat: 'maxMP', delta: 2 },
    { characterId: 'hero', stat: 'magicAttack', delta: 1 },
  ])
  expect(character).toMatchObject({
    level: 3,
    exp: 17,
    mp: 48,
    maxMP: 48,
    hiddenExp: {
      maxMP: { exp: 17, level: 3 },
      magicAttack: { exp: 15, level: 2 },
      defense: { exp: 0, level: 1 },
    },
  })
})

test('hidden exp floors before doubling and preserves existing pools without input-count mutation', () => {
  const character = instantiate(actor())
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
  const character = instantiate(actor())
  const before = deepSnapshot(character)
  const rng = vi.fn(() => 0)
  expect(applyHiddenExp(character, { attack: 1 }, 32769, table, rng)).toEqual([])
  expect(character.hiddenExp?.attack).toEqual({ exp: 2, level: 1 })
  const { hiddenExp: _pools, ...rest } = character
  expect(rest).toEqual(before)
  expect(rng).not.toHaveBeenCalled()
})
