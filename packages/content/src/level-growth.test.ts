import { describe, expect, test, vi } from 'vitest'
import { deepSnapshot } from './__tests__/value-snapshot.js'
import { applyLevelGrowth, type LevelGrowthTarget } from './rewards.js'

const growthTarget = (): LevelGrowthTarget => ({
  level: 1,
  maxHP: 100,
  maxMP: 50,
  attack: 10,
  magicAttack: 10,
  defense: 10,
  speed: 10,
  luck: 10,
})

describe('applyLevelGrowth：钳位与确定性区间', () => {
  test('请求不足一级 → 不改任何属性，delta 全 0', () => {
    for (const levels of [-3, 0, 0.9]) {
      const t = growthTarget()
      const before = deepSnapshot(t)
      const delta = applyLevelGrowth(t, levels, () => {
        throw new Error('A zero growth request must not consume a draw')
      })
      expect(delta).toEqual({
        level: 0,
        maxHP: 0,
        maxMP: 0,
        attack: 0,
        magicAttack: 0,
        defense: 0,
        speed: 0,
        luck: 0,
      })
      expect(t).toEqual(before)
    }
  })

  test('每级固定+2 luck（无随机）；合法 RNG 区间上下界（未钳位精确值）', () => {
    const low = applyLevelGrowth(growthTarget(), 1, () => 0)
    expect(low.luck).toBe(2)
    expect(low.maxHP).toBe(10) // 10 + r(0,7)=0
    expect(low.maxMP).toBe(8)
    expect(low.attack).toBe(4)
    const high = applyLevelGrowth(growthTarget(), 1, () => 0.999999)
    expect(high.maxHP).toBe(17) // 10 + r(0,7)=7
    expect(high.maxMP).toBe(13)
    expect(high.attack).toBe(5)
    expect(high.luck).toBe(2)
  })

  test('两级成长依次为体力、真气、武术、灵力、防御和身法各掷一次', () => {
    // global.c 的 PAL_PlayerLevelUp 按属性独立掷点，吉运固定加二。
    const draws = [0, 0.99, 0.99, 0, 0, 0.99, 0.99, 0.5, 0.99, 0.99, 0, 0]
    const delta = applyLevelGrowth(growthTarget(), 2, () => {
      const draw = draws.shift()
      if (draw === undefined) throw new Error('Unexpected growth roll')
      return draw
    })
    expect(delta).toEqual({
      level: 2,
      maxHP: 27,
      maxMP: 24,
      attack: 10,
      magicAttack: 9,
      defense: 4,
      speed: 5,
      luck: 4,
    })
    expect(draws).toEqual([])
  })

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
})
