import { describe, expect, test } from 'vitest'
import {
  calcBaseDamage,
  calcMagicDamage,
  calcPhysicalAttackDamage,
  getEnemyDexterity,
  getPlayerActualDexterity,
  magicDefenseDivisor,
} from './battle-formulas.js'

const ZERO = { wind: 0, thunder: 0, water: 0, fire: 0, earth: 0 }

describe('calcBaseDamage (fight.c:131-171)', () => {
  test('atk>def / 中间段 / 0 段 / SHORT 溢出', () => {
    expect(calcBaseDamage(100, 50)).toBe(120) // 200-80+.5 → 120
    expect(calcBaseDamage(50, 70)).toBe(8) // 50-42+.5 → 8
    expect(calcBaseDamage(50, 50)).toBe(20) // 中间段 50-30+.5 → 20
    expect(calcBaseDamage(60, 100)).toBe(0) // 60>60 false → 0
    expect(calcBaseDamage(65535, 0)).toBe(-2) // 131070 经 SHORT cast → -2
  })
})

describe('calcPhysicalAttackDamage (fight.c:253-285)', () => {
  test('resist 1/2/3/0', () => {
    expect(calcPhysicalAttackDamage(100, 50, 1)).toBe(120)
    expect(calcPhysicalAttackDamage(100, 50, 2)).toBe(60)
    expect(calcPhysicalAttackDamage(100, 50, 3)).toBe(40)
    expect(calcPhysicalAttackDamage(100, 50, 0)).toBe(120) // 0 不除
    expect(calcPhysicalAttackDamage(10, 100, 2)).toBe(0)
  })
})

describe('calcMagicDamage (fight.c:174-249)', () => {
  const base = {
    magStr: 100,
    def: 50,
    poisonRes: 0,
    resistMult: 10,
    fieldEffect: ZERO,
    elemRes: ZERO,
    rngFactor: 1.0,
  }
  test('非元素 base/4+magicBase', () => {
    expect(calcMagicDamage({ ...base, magicData: { baseDamage: 50, elemental: 0 } })).toBe(80)
  })
  test('元素 wind 无抗无场 → ×2', () => {
    expect(calcMagicDamage({ ...base, magicData: { baseDamage: 50, elemental: 1 } })).toBe(160)
  })
  test('半抗 50 → 减半;满抗 100 → 免疫 0', () => {
    expect(
      calcMagicDamage({
        ...base,
        elemRes: { ...ZERO, wind: 50 },
        magicData: { baseDamage: 50, elemental: 1 },
      }),
    ).toBe(80)
    expect(
      calcMagicDamage({
        ...base,
        elemRes: { ...ZERO, wind: 100 },
        magicData: { baseDamage: 50, elemental: 1 },
      }),
    ).toBe(0)
  })
  test.each([
    [1, 144],
    [2, 128],
    [3, 112],
    [4, 96],
    [5, 80],
  ])('element %i uses its own resistance slot', (elemental, damage) => {
    expect(
      calcMagicDamage({
        ...base,
        elemRes: { wind: 10, thunder: 20, water: 30, fire: 40, earth: 50 },
        magicData: { baseDamage: 50, elemental },
      }),
    ).toBe(damage)
  })
  test('毒系(elem=6)走 poisonRes 非 elemRes(对齐 fight.c:189-192)', () => {
    // oracle: elem>NUM_ELEM(5) = 毒系,mult = 10 - poisonRes/resistMult
    expect(
      calcMagicDamage({ ...base, poisonRes: 0, magicData: { baseDamage: 50, elemental: 6 } }),
    ).toBe(160) // 无毒抗=×2
    expect(
      calcMagicDamage({ ...base, poisonRes: 50, magicData: { baseDamage: 50, elemental: 6 } }),
    ).toBe(80) // 半毒抗减半
    expect(
      calcMagicDamage({ ...base, poisonRes: 100, magicData: { baseDamage: 50, elemental: 6 } }),
    ).toBe(0) // 满毒抗免疫
  })
  test('元素场效加成(fieldEffect.wind=5 → ×1.5,对齐 fight.c:206-213)', () => {
    // oracle: 一阶段 magic-damage.test 场效加成;field ×(10+field)/10
    expect(
      calcMagicDamage({
        ...base,
        fieldEffect: { ...ZERO, wind: 5 },
        magicData: { baseDamage: 50, elemental: 1 },
      }),
    ).toBe(240) // 160基础 × (10+5)/10 = 240
  })
  test('a 1.05 battle random factor increases magic strength before the quarter-damage step', () => {
    // 强度 105、防御 50 时基础伤害为 130，取整后贡献 32。
    expect(
      calcMagicDamage({
        ...base,
        rngFactor: 1.05,
        magicData: { baseDamage: 50, elemental: 0 },
      }),
    ).toBe(82)
  })

  test('保留灵力乘积超出原盘 WORD 表示范围时的计算', () => {
    expect(
      calcMagicDamage({
        ...base,
        magStr: 6553,
        def: 30,
        rngFactor: 6553.99999 / 6553,
        magicData: { baseDamage: 50, elemental: 0 },
      }),
    ).toBe(3314)
  })
})

describe('magicDefenseDivisor (fight.c:4801-4803/4836-4838)', () => {
  test('乘加结构:(防御2)×(护体2)+(格挡1)', () => {
    expect(magicDefenseDivisor(false, false, false)).toBe(1)
    expect(magicDefenseDivisor(true, false, false)).toBe(2)
    expect(magicDefenseDivisor(false, true, false)).toBe(2)
    expect(magicDefenseDivisor(false, false, true)).toBe(2)
    expect(magicDefenseDivisor(true, true, false)).toBe(4)
    expect(magicDefenseDivisor(true, false, true)).toBe(3)
    expect(magicDefenseDivisor(true, true, true)).toBe(5) // 全叠最深 /5
  })
})

describe('dexterity (fight.c:289-389)', () => {
  test('敌:(level+6)*3 + dex', () => {
    expect(getEnemyDexterity(4, 10)).toBe((4 + 6) * 3 + 10) // 40
    expect(getEnemyDexterity(1, -5)).toBe((1 + 6) * 3 - 5) // 16(SHORT 负 dex)
  })
  test('队员:haste ×3,上限 999', () => {
    expect(getPlayerActualDexterity(100, false)).toBe(100)
    expect(getPlayerActualDexterity(100, true)).toBe(300)
    expect(getPlayerActualDexterity(400, true)).toBe(999) // 1200 钳 999
  })
})
