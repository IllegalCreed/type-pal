import { describe, expect, test } from 'vitest'
import { expectInputsUnchanged } from './__tests__/item-world-fixtures.js'
import { describeEquipEffects } from './item.js'

describe('装备效果文案', () => {
  test('长鞭:数值并排一行 + 攻击全体独占行(原迁移 desc 漏掉的 attackAll,派生补上)', () => {
    expect(
      describeEquipEffects([
        { kind: 'statBonus', stat: 'attack', delta: 20 },
        { kind: 'statBonus', stat: 'speed', delta: 20 },
        { kind: 'attackAll' },
      ]),
    ).toEqual(['武术+20　身法+20', '攻击全体'])
  })
  test('负数保留符号(短刀 身法-5)', () => {
    expect(
      describeEquipEffects([
        { kind: 'statBonus', stat: 'attack', delta: 6 },
        { kind: 'statBonus', stat: 'speed', delta: -5 },
      ]),
    ).toEqual(['武术+6　身法-5'])
  })
  test('数值全并一行:上限 + 抗性(避X率带%,照原版灵珠措辞)', () => {
    expect(
      describeEquipEffects([
        { kind: 'maxPool', pool: 'hp', delta: 50 },
        { kind: 'resistance', element: 'fire', percent: 30 },
        { kind: 'resistance', element: 'poison', percent: 20 },
      ]),
    ).toEqual(['体力上限+50　避火率+30%　避毒率+20%'])
  })
  test('技能名称、常驻状态和回合回复逐行显示', () => {
    expect(
      describeEquipEffects(
        [
          { kind: 'grantSkill', skillId: '336' },
          { kind: 'grantStatus', status: 'dualAttack' },
          { kind: 'regenHp', amount: 20 },
        ],
        { skillName: (id) => (id === '336' ? '山神' : undefined) },
      ),
    ).toEqual(['习得·山神', '常驻·连击', '每回合回体力+20'])
  })
  test('战斗形象按角色逐行解析名称；缺 resolver 回退稳定 id，空映射不产出文案', () => {
    const effects = [
      {
        kind: 'battleSprite' as const,
        byActor: { 'li-xiaoyao': 'fighter-1', 'lin-yueru': 'fighter-6' },
      },
    ]
    expect(
      describeEquipEffects(effects, {
        actorName: (id) => ({ 'li-xiaoyao': '李逍遥', 'lin-yueru': '林月如' })[id],
        battleSpriteName: (id) => ({ 'fighter-1': '逍遥持剑', 'fighter-6': '月如持鞭' })[id],
      }),
    ).toEqual(['战斗形象·李逍遥→逍遥持剑', '战斗形象·林月如→月如持鞭'])
    expect(describeEquipEffects(effects)).toEqual([
      '战斗形象·li-xiaoyao→fighter-1',
      '战斗形象·lin-yueru→fighter-6',
    ])
    expect(describeEquipEffects([{ kind: 'battleSprite', byActor: {} }])).toEqual([])
  })
  test('纯剧情装备(无机制效果)→ 空数组', () => {
    expect(describeEquipEffects([])).toEqual([])
  })
})

test('真气上限归数值行，每回合回真气单独显示', () => {
  const effects = [
    { kind: 'regenMp', amount: 20 },
    { kind: 'maxPool', pool: 'mp', delta: 30 },
  ] as const
  expect(expectInputsUnchanged(() => describeEquipEffects(effects), [effects])).toEqual([
    '真气上限+30',
    '每回合回真气+20',
  ])
})

test('技能没有名称时显示登记的 ID', () => {
  expect(describeEquipEffects([{ kind: 'grantSkill', skillId: '336' }])).toEqual(['习得·336'])
})
