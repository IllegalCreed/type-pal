/** Equipment display and derived character stats. */
import { describe, expect, test } from 'vitest'
import {
  expectInputsUnchanged,
  hero,
  heroActor,
  item as makeItem,
} from './__tests__/item-world-fixtures.js'
import type { CharacterInstance } from './character.js'
import {
  effectiveBattleSpriteId,
  effectiveGrantedStatuses,
  effectiveRegen,
  effectiveResistances,
  effectiveSkills,
  effectiveStat,
  equipGrantsAttackAll,
  type ItemDataMap,
} from './item.js'

const char = (equipment: Record<string, string> = { accessory: 'oldRing' }) => {
  const base = hero()
  return { ...base, equipment } satisfies CharacterInstance
}

describe('装备属性加成', () => {
  const items: ItemDataMap = {
    sword: makeItem({
      id: 'sword',
      name: '剑',
      sellable: true,
      equip: {
        slot: 'weapon',
        equipableBy: ['hero'],
        effects: [
          { kind: 'statBonus', stat: 'attack', delta: 2 },
          { kind: 'statBonus', stat: 'defense', delta: 3 },
          { kind: 'resistance', element: 'fire', percent: 20 },
        ],
      },
    }),
  }

  test('同名 stat 累加、异 stat 与非 statBonus 不串扰，map 外装备 id 回退', () => {
    const c = char({ accessory: 'oldRing', weapon: 'sword' })
    let attack = 0
    expectInputsUnchanged(() => {
      attack = effectiveStat(c, 'attack', items)
    }, [c, items])
    expect(attack).toBe(12)
    let defense = 0
    expectInputsUnchanged(() => {
      defense = effectiveStat(c, 'defense', items)
    }, [c, items])
    expect(defense).toBe(13)
    let luck = 0
    expectInputsUnchanged(() => {
      luck = effectiveStat(c, 'luck', items)
    }, [c, items])
    expect(luck).toBe(10)
    const dangling = char({ accessory: 'gone-ring' })
    expectInputsUnchanged(() => {
      attack = effectiveStat(dangling, 'attack', items)
    }, [dangling, items])
    expect(attack).toBe(10)
  })
})

describe('effectiveResistances', () => {
  test('混装装备跳过非 resistance 效果；map 外 id 回退不影响其余件', () => {
    const items: ItemDataMap = {
      mixed: makeItem({
        id: 'mixed',
        name: '混装件',
        equip: {
          slot: 'weapon',
          equipableBy: ['hero'],
          effects: [
            { kind: 'statBonus', stat: 'attack', delta: 5 },
            { kind: 'resistance', element: 'wind', percent: 30 },
            { kind: 'resistance', element: 'poison', percent: 40 },
          ],
        },
      }),
    }
    const c = char({ accessory: 'gone-ring', weapon: 'mixed' })
    let result:
      | {
          elemRes: { wind: number; thunder: number; water: number; fire: number; earth: number }
          poisonRes: number
        }
      | undefined
    expectInputsUnchanged(() => {
      result = effectiveResistances(c, items)
    }, [c, items])
    expect(result?.elemRes.wind).toBe(30)
    expect(result?.elemRes.fire).toBe(0)
    expect(result?.poisonRes).toBe(40)
  })
})

describe('装备技能', () => {
  test('grantSkill 与 map 外装备 id：学习集在前、授予追加、map 外无影响', () => {
    const items: ItemDataMap = {
      skillRing: makeItem({
        id: 'skillRing',
        name: '授技珠',
        equip: {
          slot: 'accessory',
          equipableBy: ['hero'],
          effects: [{ kind: 'grantSkill', skillId: '336' }],
        },
      }),
    }
    const c = char({ accessory: 'skillRing', weapon: 'gone-sword' })
    const learned = ['296', '308']
    let skills: string[] = []
    expectInputsUnchanged(() => {
      skills = effectiveSkills(learned, c, items)
    }, [learned, c, items])
    expect(skills).toEqual(['296', '308', '336'])
  })
})

describe('常驻状态、范围与回合回复', () => {
  const items: ItemDataMap = {
    dualA: makeItem({
      id: 'dualA',
      name: '连击甲',
      equip: {
        slot: 'body',
        equipableBy: ['hero'],
        effects: [{ kind: 'grantStatus', status: 'dualAttack' }],
      },
    }),
    dualB: makeItem({
      id: 'dualB',
      name: '连击饰',
      equip: {
        slot: 'accessory',
        equipableBy: ['hero'],
        effects: [{ kind: 'grantStatus', status: 'dualAttack' }],
      },
    }),
    regenPiece: makeItem({
      id: 'regenPiece',
      name: '回气件',
      equip: {
        slot: 'weapon',
        equipableBy: ['hero'],
        effects: [{ kind: 'statBonus', stat: 'luck', delta: 1 }],
      },
    }),
  }

  test('两件授予同一状态只出一条；map 外 id 回退', () => {
    const c = char({ body: 'dualA', accessory: 'dualB' })
    let statuses: string[] = []
    expectInputsUnchanged(() => {
      statuses = effectiveGrantedStatuses(c, items)
    }, [c, items])
    expect(statuses).toEqual(['dualAttack'])
    expect(effectiveGrantedStatuses(char({}), items)).toEqual([])
    const dangling = char({ accessory: 'gone-ring' })
    expectInputsUnchanged(() => {
      statuses = effectiveGrantedStatuses(dangling, items)
    }, [dangling, items])
    expect(statuses).toEqual([])
    let attackAll = true
    expectInputsUnchanged(() => {
      attackAll = equipGrantsAttackAll(dangling, items)
    }, [dangling, items])
    expect(attackAll).toBe(false)
  })

  test('regen 装备件只含非 regen 效果时回蓝回血不变；map 外 id 回退', () => {
    const c = char({ weapon: 'regenPiece' })
    let regen: { hp: number; mp: number } | undefined
    expectInputsUnchanged(() => {
      regen = effectiveRegen(c, items)
    }, [c, items])
    expect(regen).toEqual({ hp: 0, mp: 0 })
    const dangling = char({ accessory: 'gone-ring' })
    expectInputsUnchanged(() => {
      regen = effectiveRegen(dangling, items)
    }, [dangling, items])
    expect(regen).toEqual({ hp: 0, mp: 0 })
  })
})

describe('effectiveBattleSpriteId(基础→持久→固定槽位→战中 transient)', () => {
  const actor = heroActor()
  const appearanceItems: ItemDataMap = {
    weapon: {
      id: 'weapon',
      name: '武器',
      desc: [],
      buyPrice: 0,
      sellPrice: 0,
      sellable: false,
      equip: {
        slot: 'weapon',
        equipableBy: ['hero', 'mage'],
        effects: [{ kind: 'battleSprite', byActor: { hero: 'weapon', mage: 'mage-weapon' } }],
      },
    },
    accessory: {
      id: 'accessory',
      name: '配饰',
      desc: [],
      buyPrice: 0,
      sellPrice: 0,
      sellable: false,
      equip: {
        slot: 'accessory',
        equipableBy: ['hero'],
        effects: [{ kind: 'battleSprite', byActor: { hero: 'accessory' } }],
      },
    },
  }

  test('后层覆盖前层，装备严格按 EQUIP_SLOT_IDS 而非对象插入顺序', () => {
    const character = {
      ...hero(),
      appearance: { battleSprite: 'persistent' },
      equipment: { accessory: 'accessory', weapon: 'weapon' },
    }
    expect(effectiveBattleSpriteId(character, actor, appearanceItems)).toBe('accessory')
    expect(effectiveBattleSpriteId(character, actor, appearanceItems, 'trance')).toBe('trance')
  })

  test('空装备时回退持久或基础形象', () => {
    const character = { ...hero(), appearance: { battleSprite: 'persistent' }, equipment: {} }
    expect(effectiveBattleSpriteId(character, actor, appearanceItems)).toBe('persistent')
    expect(character.appearance.battleSprite).toBe('persistent')
    expect(
      effectiveBattleSpriteId({ ...character, appearance: undefined }, actor, appearanceItems),
    ).toBe('battle.hero.base')
  })

  test('同一装备按角色模板分流；实例 id 不参与匹配，缺映射时回退', () => {
    const equipped = {
      ...hero(),
      id: 'party-member-17',
      equipment: { weapon: 'weapon' },
    }
    expect(effectiveBattleSpriteId(equipped, actor, appearanceItems)).toBe('weapon')
    expect(
      effectiveBattleSpriteId(
        { ...equipped, template: 'mage' },
        { ...actor, id: 'mage' },
        appearanceItems,
      ),
    ).toBe('mage-weapon')
    expect(
      effectiveBattleSpriteId(
        { ...equipped, template: 'unmapped', appearance: { battleSprite: 'persistent' } },
        { ...actor, id: 'unmapped' },
        appearanceItems,
      ),
    ).toBe('persistent')
  })

  test('后置装备槽没有当前角色映射时，不抹掉前置槽已命中的形象', () => {
    const character = {
      ...hero(),
      id: 'party-member-mage',
      template: 'mage',
      equipment: { weapon: 'weapon', accessory: 'accessory' },
    }
    expect(effectiveBattleSpriteId(character, { ...actor, id: 'mage' }, appearanceItems)).toBe(
      'mage-weapon',
    )
  })
})

describe('元素抗性与毒抗', () => {
  const resItems: ItemDataMap = {
    earthBead: {
      id: 'earthBead',
      name: '土灵珠',
      desc: [],
      buyPrice: 0,
      sellPrice: 0,
      sellable: false,
      equip: {
        slot: 'accessory',
        equipableBy: ['hero'],
        effects: [{ kind: 'resistance', element: 'earth', percent: 50 }],
      },
    },
    poisonBead: {
      id: 'poisonBead',
      name: '五毒珠',
      desc: [],
      buyPrice: 0,
      sellPrice: 0,
      sellable: false,
      equip: {
        slot: 'body',
        equipableBy: ['hero'],
        effects: [{ kind: 'resistance', element: 'poison', percent: 100 }],
      },
    },
    fireBead2: {
      id: 'fireBead2',
      name: '火珠',
      desc: [],
      buyPrice: 0,
      sellPrice: 0,
      sellable: false,
      equip: {
        slot: 'weapon',
        equipableBy: ['hero'],
        effects: [{ kind: 'resistance', element: 'fire', percent: 80 }],
      },
    },
  }
  test('多件叠加,毒抗与五灵各累;卸装即失效(不烙)', () => {
    const c = {
      ...hero(),
      equipment: { accessory: 'earthBead', body: 'poisonBead', weapon: 'fireBead2' },
    }
    const r = effectiveResistances(c, resItems)
    expect(r.elemRes.earth).toBe(50)
    expect(r.elemRes.fire).toBe(80)
    expect(r.poisonRes).toBe(100)
    // 卸掉毒珠 → 毒抗归 0(live 派生,原对象无残留)
    const c2 = { ...c, equipment: { accessory: 'earthBead' } }
    expect(effectiveResistances(c2, resItems).poisonRes).toBe(0)
  })
  test('上限 100(fight.c 累加封顶)', () => {
    const twoPoison: ItemDataMap = {
      p1: {
        id: 'p1',
        name: '',
        desc: [],
        buyPrice: 0,
        sellPrice: 0,
        sellable: false,
        equip: {
          slot: 'accessory',
          equipableBy: ['hero'],
          effects: [{ kind: 'resistance', element: 'poison', percent: 70 }],
        },
      },
      p2: {
        id: 'p2',
        name: '',
        desc: [],
        buyPrice: 0,
        sellPrice: 0,
        sellable: false,
        equip: {
          slot: 'body',
          equipableBy: ['hero'],
          effects: [{ kind: 'resistance', element: 'poison', percent: 70 }],
        },
      },
    }
    const c = { ...hero(), equipment: { accessory: 'p1', body: 'p2' } }
    expect(effectiveResistances(c, twoPoison).poisonRes).toBe(100) // 140 钳 100
  })
})

describe('授予技能的保留与去重', () => {
  const skItems: ItemDataMap = {
    orb: {
      id: 'orb',
      name: '土灵珠',
      desc: [],
      buyPrice: 0,
      sellPrice: 0,
      sellable: false,
      equip: {
        slot: 'accessory',
        equipableBy: ['hero'],
        effects: [{ kind: 'grantSkill', skillId: '336' }],
      },
    },
  }
  test('已学含授予技 → 不重复', () => {
    const c = { ...hero(), equipment: { accessory: 'orb' } }
    expect(effectiveSkills(['336', '296'], c, skItems)).toEqual(['336', '296'])
  })
  test('卸装 → 授予技消失(不烙)', () => {
    const c = { ...hero(), equipment: {} }
    expect(effectiveSkills(['296'], c, skItems)).toEqual(['296'])
  })
})

describe('装备的回合回复', () => {
  const rItems: ItemDataMap = {
    gourd: {
      id: 'gourd',
      name: '寿葫芦',
      desc: [],
      buyPrice: 0,
      sellPrice: 0,
      sellable: false,
      equip: {
        slot: 'accessory',
        equipableBy: ['hero'],
        effects: [
          { kind: 'regenHp', amount: 20 },
          { kind: 'regenMp', amount: 20 },
        ],
      },
    },
  }
  test('寿葫芦 → 每回合 +20 HP / +20 MP;卸装即失效(不烙)', () => {
    expect(effectiveRegen({ ...hero(), equipment: { accessory: 'gourd' } }, rItems)).toEqual({
      hp: 20,
      mp: 20,
    })
    expect(effectiveRegen({ ...hero(), equipment: {} }, rItems)).toEqual({ hp: 0, mp: 0 })
  })
})

describe('装备授予的攻击范围', () => {
  const gItems: ItemDataMap = {
    fairySword: {
      id: 'fairySword',
      name: '仙女剑',
      desc: [],
      buyPrice: 0,
      sellPrice: 0,
      sellable: false,
      equip: {
        slot: 'weapon',
        equipableBy: ['hero'],
        effects: [{ kind: 'grantStatus', status: 'dualAttack' }],
      },
    },
    whip: {
      id: 'whip',
      name: '长鞭',
      desc: [],
      buyPrice: 0,
      sellPrice: 0,
      sellable: false,
      equip: { slot: 'weapon', equipableBy: ['hero'], effects: [{ kind: 'attackAll' }] },
    },
  }
  test('长鞭 → 攻击全体;无则否', () => {
    expect(equipGrantsAttackAll({ ...hero(), equipment: { weapon: 'whip' } }, gItems)).toBe(true)
    expect(equipGrantsAttackAll({ ...hero(), equipment: { weapon: 'fairySword' } }, gItems)).toBe(
      false,
    )
  })
})
