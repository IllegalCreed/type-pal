import { describe, test } from 'vitest'
import { expectAcceptsUnchanged, expectRejectUnchanged } from './__tests__/validation-assertions.js'
import { validateItems } from './validate.js'

const item = <T>(use: T) => ({
  id: 'item',
  name: '测试物品',
  desc: [],
  buyPrice: 0,
  sellPrice: 0,
  sellable: false,
  use,
})

/** 角色效果载体（同型正控/负例共用）。 */
const useEffects = (effects: readonly unknown[]) =>
  item({ target: 'oneAlly', consuming: true, effects })

/** 用于只替换一个场景效果字段的正反例。 */
const sceneItem = (effects: readonly unknown[]) =>
  item({ target: 'scene', consuming: false, effects })

describe('item use effects', () => {
  test.each([
    ['target', ['allAllies'], '期望 oneAlly/allAllies/self/scene'],
    ['menuAfterUse', ['close'], '期望 keep/close'],
  ] as const)('rejects an array in place of the %s string', (field, value, error) => {
    const use = {
      target: 'allAllies',
      consuming: true,
      menuAfterUse: 'close',
      effects: [{ kind: 'healHp', amount: 5 }],
    }
    expectAcceptsUnchanged(validateItems, [item(use)])
    expectRejectUnchanged(
      validateItems,
      [item({ ...use, [field]: value })],
      `items[0].use.${field}: ${error}`,
    )
  })

  test('角色与场景两类同型合法正控通过且输入保真', () => {
    expectAcceptsUnchanged(
      (value) => validateItems(value),
      [
        useEffects([
          { kind: 'extraPoisonRes', amount: 30 },
          { kind: 'applyStatus', status: 'sleep', turns: 1 },
          { kind: 'removeStatus', statuses: ['sleep'] },
          { kind: 'applyPoison', poisonId: 'poison.551' },
          { kind: 'curePoison', curesTier: 'common' },
          { kind: 'permanentStatBoost', stat: 'luck', delta: 2 },
          { kind: 'scaleCurrentHp', numerator: 1, denominator: 2 },
          { kind: 'levelUp', levels: 1 },
          { kind: 'dieIfNotPoisoned' },
        ]),
      ],
    )
    expectAcceptsUnchanged(
      (value) => validateItems(value),
      [sceneItem([{ kind: 'runSceneHook', hook: 'onTeleport' }])],
    )
    expectAcceptsUnchanged(
      (value) => validateItems(value),
      [
        sceneItem([
          {
            kind: 'craftRecipe',
            recipes: [
              {
                ingredients: [{ itemId: 'item.y', count: 2 }],
                products: [{ itemId: 'item.x', count: 1 }],
              },
            ],
          },
        ]),
      ],
    )
    expectAcceptsUnchanged(
      (value) => validateItems(value),
      [
        sceneItem([
          {
            kind: 'drawFromResourcePool',
            resource: 'pool.x',
            maxRoll: 1,
            rewards: [{ itemId: 'item.y', count: 1 }],
          },
        ]),
      ],
    )
    expectAcceptsUnchanged(
      (value) => validateItems(value),
      [sceneItem([{ kind: 'modifyHostileAwareness', rangeMultiplier: 3, durationMs: 1 }])],
    )
  })

  test.each([
    ['kind 非字符串', 42, 'items[0].use.effects[0].kind: 期望 string'],
    ['kind 未知', 'nope', 'items[0].use.effects[0].kind: 未知物品效果 nope'],
    [
      'kind inherited constructor',
      'constructor',
      'items[0].use.effects[0].kind: 未知物品效果 constructor',
    ],
    [
      'kind inherited __proto__',
      '__proto__',
      'items[0].use.effects[0].kind: 未知物品效果 __proto__',
    ],
  ] as const)('use 效果 %s拒绝', (_label, kind, error) => {
    const control = { kind: 'healHp', amount: 1 }
    expectAcceptsUnchanged((value) => validateItems(value), [useEffects([control])])
    const bad = [useEffects([{ kind }])]
    expectRejectUnchanged((value) => validateItems(value), bad, error)
  })

  test.each([
    {
      label: 'extraPoisonRes amount',
      control: { kind: 'extraPoisonRes', amount: 30 },
      bad: { kind: 'extraPoisonRes', amount: 0 },
      error: 'items[0].use.effects[0].amount: 期望正数',
    },
    {
      label: 'applyStatus 未知状态',
      control: { kind: 'applyStatus', status: 'sleep', turns: 1 },
      bad: { kind: 'applyStatus', status: 'bogus', turns: 1 },
      error: 'items[0].use.effects[0].status: 未知状态 bogus',
    },
    {
      label: 'applyStatus turns 上界',
      control: { kind: 'applyStatus', status: 'sleep', turns: 1 },
      bad: { kind: 'applyStatus', status: 'sleep', turns: 1000 },
      error: 'items[0].use.effects[0].turns: 不得大于 999',
    },
    {
      label: 'removeStatus 重复',
      control: { kind: 'removeStatus', statuses: ['sleep'] },
      bad: { kind: 'removeStatus', statuses: ['sleep', 'sleep'] },
      error: 'items[0].use.effects[0].statuses[1]: 状态 sleep 重复',
    },
    {
      label: 'applyPoison 空毒 id',
      control: { kind: 'applyPoison', poisonId: 'poison.551' },
      bad: { kind: 'applyPoison', poisonId: '' },
      error: 'items[0].use.effects[0].poisonId: 期望非空稳定 id',
    },
    {
      label: 'curePoison 档位',
      control: { kind: 'curePoison', curesTier: 'common' },
      bad: { kind: 'curePoison', curesTier: 'all' },
      error: 'items[0].use.effects[0].curesTier: 期望 common/severe/incurable',
    },
    {
      label: 'curePoison 档位数组',
      control: { kind: 'curePoison', curesTier: 'common' },
      bad: { kind: 'curePoison', curesTier: ['common'] },
      error: 'items[0].use.effects[0].curesTier: 期望 common/severe/incurable',
    },
    {
      label: 'permanentStatBoost 未知属性',
      control: { kind: 'permanentStatBoost', stat: 'luck', delta: 2 },
      bad: { kind: 'permanentStatBoost', stat: 'hp', delta: 2 },
      error: 'items[0].use.effects[0].stat: 未知永久属性 hp',
    },
    {
      label: 'permanentStatBoost delta 0',
      control: { kind: 'permanentStatBoost', stat: 'luck', delta: 2 },
      bad: { kind: 'permanentStatBoost', stat: 'luck', delta: 0 },
      error: 'items[0].use.effects[0].delta: 不得为 0',
    },
    {
      label: 'permanentStatBoost 属性数组',
      control: { kind: 'permanentStatBoost', stat: 'maxHP', delta: 2 },
      bad: { kind: 'permanentStatBoost', stat: ['maxHP'], delta: 2 },
      error: 'items[0].use.effects[0].stat: 未知永久属性 maxHP',
    },
    {
      label: 'gate chance 上界',
      control: { kind: 'gate', chance: 100 },
      bad: { kind: 'gate', chance: 101 },
      error: 'items[0].use.effects[0].chance: 不得大于 100',
    },
    {
      label: 'scaleCurrentHp 分子',
      control: { kind: 'scaleCurrentHp', numerator: 1, denominator: 2 },
      bad: { kind: 'scaleCurrentHp', numerator: 0, denominator: 2 },
      error: 'items[0].use.effects[0].numerator: 期望正数',
    },
  ] as const)('$label拒绝（同kind合法基线先过真实守卫、仅改所测字段）', ({
    control,
    bad,
    error,
  }) => {
    expectAcceptsUnchanged((value) => validateItems(value), [useEffects([control])])
    expectRejectUnchanged((value) => validateItems(value), [useEffects([bad])], error)
  })

  test.each([
    {
      label: 'runSceneHook hook 域',
      control: [{ kind: 'runSceneHook', hook: 'onTeleport' }],
      bad: [{ kind: 'runSceneHook', hook: 'onUse' }],
      error: 'items[0].use.effects[0].hook: 当前只支持 onTeleport',
    },
    {
      label: 'runSceneHook 空消息',
      control: [{ kind: 'runSceneHook', hook: 'onTeleport' }],
      bad: [{ kind: 'runSceneHook', hook: 'onTeleport', unavailableMessage: '' }],
      error: 'items[0].use.effects[0].unavailableMessage: 期望非空 string',
    },
    {
      label: 'craftRecipe 空配方',
      control: [
        {
          kind: 'craftRecipe',
          recipes: [
            {
              ingredients: [{ itemId: 'item.y', count: 2 }],
              products: [{ itemId: 'item.x', count: 1 }],
            },
          ],
        },
      ],
      bad: [{ kind: 'craftRecipe', recipes: [] }],
      error: 'items[0].use.effects[0].recipes: 至少需要一条配方',
    },
    {
      label: 'drawFromResourcePool 资源首尾空白',
      control: [
        {
          kind: 'drawFromResourcePool',
          resource: 'pool.x',
          maxRoll: 1,
          rewards: [{ itemId: 'item.y', count: 1 }],
        },
      ],
      bad: [
        {
          kind: 'drawFromResourcePool',
          resource: ' pool.x',
          maxRoll: 1,
          rewards: [{ itemId: 'item.y', count: 1 }],
        },
      ],
      error: 'items[0].use.effects[0].resource: 稳定 id 不得包含首尾空白',
    },
    {
      label: 'modifyHostileAwareness 倍率',
      control: [{ kind: 'modifyHostileAwareness', rangeMultiplier: 3, durationMs: 1 }],
      bad: [{ kind: 'modifyHostileAwareness', rangeMultiplier: 1, durationMs: 1 }],
      error: 'items[0].use.effects[0].rangeMultiplier: 期望 0 或 3',
    },
  ] as const)('$label拒绝（target:scene 同kind场景效果基线先过真实守卫、仅改所测字段）', ({
    control,
    bad,
    error,
  }) => {
    expectAcceptsUnchanged((value) => validateItems(value), [sceneItem(control)])
    expectRejectUnchanged((value) => validateItems(value), [sceneItem(bad)], error)
  })

  test('craftRecipe 配方材料叶拒绝（scene 载体、完整配方正控）', () => {
    const control = [
      item({
        target: 'scene',
        consuming: false,
        effects: [
          {
            kind: 'craftRecipe',
            recipes: [
              {
                ingredients: [{ itemId: 'item.y', count: 2 }],
                products: [{ itemId: 'item.x', count: 1 }],
              },
            ],
          },
        ],
      }),
    ]
    expectAcceptsUnchanged((value) => validateItems(value), control)
    const bad = [
      item({
        target: 'scene',
        consuming: false,
        effects: [
          {
            kind: 'craftRecipe',
            recipes: [
              {
                ingredients: [{ itemId: '', count: 2 }],
                products: [{ itemId: 'item.x', count: 1 }],
              },
            ],
          },
        ],
      }),
    ]
    expectRejectUnchanged(
      (value) => validateItems(value),
      bad,
      'items[0].use.effects[0].recipes[0].ingredients[0].itemId: 期望非空 string',
    )
  })

  test('placeEntityInFront 唯一效果正控', () => {
    expectAcceptsUnchanged(
      (value) => validateItems(value),
      [
        item({
          target: 'scene',
          consuming: false,
          effects: [
            { kind: 'placeEntityInFront', target: { scene: 'scene.a', entity: 'ent.1' }, state: 0 },
          ],
        }),
      ],
    )
  })
})

describe('item and use field types', () => {
  const legalUseItem = () =>
    item({ target: 'oneAlly', consuming: true, effects: [{ kind: 'healHp', amount: 1 }] })

  test('accepts an item without an icon and rejects an old numeric icon', () => {
    const input = legalUseItem()
    expectAcceptsUnchanged(validateItems, [input])
    expectRejectUnchanged(validateItems, [{ ...input, icon: 1 }], 'items[0].icon: 期望非空 AssetId')
  })

  test('rejects an old numeric use sound when the item and its icon are valid', () => {
    const input = { ...legalUseItem(), icon: 'item.herb' }
    expectAcceptsUnchanged(validateItems, [
      { ...input, use: { ...input.use, sound: 'sound.pal.045' } },
    ])
    expectRejectUnchanged(
      validateItems,
      [{ ...input, use: { ...input.use, sound: 45 } }],
      'items[0].use.sound: 期望非空 AssetId',
    )
  })

  test('顶层 id/battleOnly/menuAfterUse 叶拒绝', () => {
    expectAcceptsUnchanged((value) => validateItems(value), [legalUseItem()])
    const badId = [{ id: 42, name: 'x', desc: [], buyPrice: 0, sellPrice: 0, sellable: false }]
    expectRejectUnchanged((value) => validateItems(value), badId, 'items[0]: id 非string')
    const badBattleOnly = [
      item({
        target: 'oneAlly',
        consuming: true,
        battleOnly: 'yes',
        effects: [{ kind: 'healHp', amount: 1 }],
      }),
    ]
    expectRejectUnchanged(
      (value) => validateItems(value),
      badBattleOnly,
      'items[0].use.battleOnly: 期望 boolean',
    )
    const badMenu = [
      item({
        target: 'oneAlly',
        consuming: true,
        menuAfterUse: 'bogus',
        effects: [{ kind: 'healHp', amount: 1 }],
      }),
    ]
    expectRejectUnchanged(
      (value) => validateItems(value),
      badMenu,
      'items[0].use.menuAfterUse: 期望 keep/close',
    )
  })
})
