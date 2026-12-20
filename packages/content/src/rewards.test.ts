import { expect, test, vi } from 'vitest'
import { battleRewardActor } from './__tests__/battle-reward-fixtures.js'
import { deepSnapshot } from './__tests__/value-snapshot.js'
import { instantiate } from './character.js'
import { grantBattleRewards, recoverBattleParty } from './rewards.js'

test('primary experience consumes a threshold, refills a leveled character and keeps the existing skill list', () => {
  const definition = battleRewardActor([10, 15, 30])
  const character = instantiate(definition)
  const skills: string[] = []
  const learned = { hero: skills }
  const report = grantBattleRewards(
    [character],
    learned,
    { hero: definition },
    { hero: [{ level: 2, skillId: 'heal' }] },
    { exp: 20, cash: 7 },
    () => 0,
  )
  expect(character).toMatchObject({
    level: 2,
    exp: 5,
    hp: 110,
    maxHP: 110,
    mp: 38,
    maxMP: 38,
    attack: 34,
    magicAttack: 29,
    defense: 22,
    speed: 42,
    luck: 32,
  })
  expect(skills).toEqual(['heal'])
  expect(report.learned).toEqual([{ characterId: 'hero', skillId: 'heal' }])
  expect(report.levelUps).toMatchObject([
    {
      characterId: 'hero',
      from: 1,
      to: 2,
      before: { ...definition.battler.baseStats },
      after: {
        level: 2,
        hp: 110,
        maxHP: 110,
        mp: 38,
        maxMP: 38,
        attack: 34,
        magicAttack: 29,
        defense: 22,
        speed: 42,
        luck: 32,
      },
    },
  ])
})

test('experience below the level threshold still gives immediate half recovery', () => {
  const definition = battleRewardActor([10, 999])
  const character = instantiate(definition)
  const report = grantBattleRewards(
    [character],
    {},
    { hero: definition },
    {},
    { exp: 3, cash: 0 },
    () => 0,
  )
  expect(character).toMatchObject({ level: 1, exp: 3, hp: 70, mp: 20 })
  expect(report.levelUps).toEqual([])
})

test('世界战后可以先结算经验，再按脚本结束时的缺口半恢复全队', () => {
  const hero = battleRewardActor(null)
  const ally = battleRewardActor(null, 'ally')
  const survivor = { ...instantiate(hero), hp: 41, mp: 11 }
  const fallen = { ...instantiate(ally), hp: 0, maxHP: 99, mp: 3 }
  const party = [survivor, fallen]
  const report = grantBattleRewards(
    party,
    {},
    { hero, ally },
    {},
    { exp: 3, cash: 7, deferRecovery: true },
    () => 0,
  )
  expect(report).toEqual({ exp: 3, cash: 7, levelUps: [], hiddenUps: [], learned: [] })
  expect(party.map(({ exp, hp, mp }) => ({ exp, hp, mp }))).toEqual([
    { exp: 3, hp: 41, mp: 11 },
    { exp: 0, hp: 0, mp: 3 },
  ])

  survivor.mp = 5
  recoverBattleParty(party)
  expect(party.map(({ hp, mp }) => ({ hp, mp }))).toEqual([
    { hp: 70, mp: 17 },
    { hp: 49, mp: 16 },
  ])
})

test('immediate half recovery includes fallen allies while their experience stays unchanged', () => {
  const hero = battleRewardActor(null)
  const ally = battleRewardActor(null, 'ally')
  const survivor = { ...instantiate(hero), hp: 1 }
  const fallen = { ...instantiate(ally), hp: 0 }
  grantBattleRewards([survivor, fallen], {}, { hero, ally }, {}, { exp: 100, cash: 0 }, () => 0)
  expect(survivor).toMatchObject({ exp: 100, hp: 50 })
  expect(fallen).toMatchObject({ exp: 0, hp: 50 })
})

test('settles hidden experience by instance ID even without a primary level increase', () => {
  const definition = battleRewardActor(Array.from({ length: 100 }, () => 10))
  const character = { ...instantiate(definition), id: 'hero-instance' }
  const report = grantBattleRewards(
    [character],
    {},
    { hero: definition },
    {},
    { exp: 5, cash: 0, hiddenCounts: { 'hero-instance': { defense: 2 }, hero: { luck: 1 } } },
    () => 0,
  )
  expect(character).toMatchObject({ level: 1, exp: 5, defense: 21, luck: 30 })
  expect(report.hiddenUps).toEqual([{ characterId: 'hero-instance', stat: 'defense', delta: 1 }])
})

test('reward learning initializes the instance list and deduplicates eligible skills across levels', () => {
  const definition = battleRewardActor()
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
        before: { ...definition.battler.baseStats },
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
  const definition = battleRewardActor(Array.from({ length: 100 }, () => 10))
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
  const definition = battleRewardActor()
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
  const definition = battleRewardActor()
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
  const definition = battleRewardActor([0, 15, 40, 90])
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

test('满级后门槛小到减法不再改变经验时仍结算余数，不消耗随机数', () => {
  const table = Array.from({ length: 100 }, () => 2 ** -80)
  let reads = 0
  // Bound the regression itself even if repeated subtraction makes no progress.
  const guarded = new Proxy(table, {
    get(target, key) {
      if (key === '99' && ++reads > 8) throw new Error('满级经验反复读取同一门槛')
      return Reflect.get(target, key)
    },
  })
  const actor = battleRewardActor(guarded)
  const c = instantiate(actor)
  c.level = 99
  reads = 0
  const report = grantBattleRewards([c], {}, { hero: actor }, {}, { exp: 1, cash: 0 }, () => {
    throw new Error('满级不再掷点')
  })
  expect(c).toMatchObject({ level: 99, exp: 0 })
  expect(report.levelUps).toEqual([])
})

test('任一角色的隐藏成长超限时不提前给另一名角色升级或消耗随机数', () => {
  const table = Array.from({ length: 100 }, () => 1)
  const hero = battleRewardActor(table)
  const ally = battleRewardActor(table, 'ally')
  const party = [instantiate(hero), instantiate(ally)]
  const before = deepSnapshot(party)
  let draws = 0
  expect(() =>
    grantBattleRewards(
      party,
      {},
      { hero, ally },
      {},
      { exp: 32768, cash: 0, hiddenCounts: { ally: { attack: 1 } } },
      () => {
        draws++
        return 0
      },
    ),
  ).toThrow('ally.attack 隐藏成长次数不能超过 65535')
  expect(party).toEqual(before)
  expect(draws).toBe(0)
})
