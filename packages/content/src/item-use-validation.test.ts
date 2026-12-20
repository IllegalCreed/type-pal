import { describe, test } from 'vitest'
import { rawItem } from './__tests__/item-world-fixtures.js'
import { expectAcceptsUnchanged, expectRejectUnchanged } from './__tests__/validation-assertions.js'
import { validateItems } from './validate.js'

const item = <T>(use: T) => ({ ...rawItem({ id: 'item' }), use })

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

  test('角色用途允许多种兼容效果按序组合', () => {
    expectAcceptsUnchanged(validateItems, [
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
    ])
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
    expectAcceptsUnchanged(validateItems, [useEffects([control])])
    const bad = [useEffects([{ kind }])]
    expectRejectUnchanged(validateItems, bad, error)
  })

  test.each([
    {
      label: 'healHp 零回复',
      control: { kind: 'healHp', amount: 1 },
      bad: { kind: 'healHp', amount: 0 },
      error: 'items[0].use.effects[0].amount: 不得为 0',
    },
    {
      label: 'revive 超过上限',
      control: { kind: 'revive', hpPercent: 100 },
      bad: { kind: 'revive', hpPercent: 101 },
      error: 'items[0].use.effects[0].hpPercent: 不得大于 100',
    },
    {
      label: 'removeStatus 空列表',
      control: { kind: 'removeStatus', statuses: ['sleep'] },
      bad: { kind: 'removeStatus', statuses: [] },
      error: 'items[0].use.effects[0].statuses: 不得为空',
    },
    {
      label: 'curePoison 缺解毒条件',
      control: { kind: 'curePoison', curesTier: 'common' },
      bad: { kind: 'curePoison' },
      error: 'items[0].use.effects[0]: curesTier/poisonId 至少需要一个',
    },
    {
      label: 'gate chance 下界',
      control: { kind: 'gate', chance: 1 },
      bad: { kind: 'gate', chance: 0 },
      error: 'items[0].use.effects[0].chance: 期望正数',
    },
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
    expectAcceptsUnchanged(validateItems, [useEffects([control])])
    expectRejectUnchanged(validateItems, [useEffects([bad])], error)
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
    expectAcceptsUnchanged(validateItems, [sceneItem(control)])
    expectRejectUnchanged(validateItems, [sceneItem(bad)], error)
  })

  test('配方拒绝空材料表及没有物品编号的材料', () => {
    const inputs = (ingredients: unknown[]) => [
      sceneItem([
        {
          kind: 'craftRecipe',
          recipes: [{ ingredients, products: [{ itemId: 'item.x', count: 1 }] }],
        },
      ]),
    ]
    expectAcceptsUnchanged(validateItems, inputs([{ itemId: 'item.y', count: 2 }]))
    expectRejectUnchanged(
      validateItems,
      inputs([]),
      'items[0].use.effects[0].recipes[0].ingredients: 不得为空',
    )
    expectRejectUnchanged(
      validateItems,
      inputs([{ itemId: '', count: 2 }]),
      'items[0].use.effects[0].recipes[0].ingredients[0].itemId: 期望非空 string',
    )
  })

  test('资源池的奖励数与可掷出的档位一一对应', () => {
    const rewards = [
      { itemId: 'one', count: 1 },
      { itemId: 'two', count: 1 },
      { itemId: 'unreachable', count: 1 },
    ]
    const input = (size: number) => [
      sceneItem([
        {
          kind: 'drawFromResourcePool',
          resource: 'collectValue',
          maxRoll: 2,
          rewards: rewards.slice(0, size),
        },
      ]),
    ]
    expectAcceptsUnchanged(validateItems, input(2))
    for (const size of [1, 3]) {
      expectRejectUnchanged(
        validateItems,
        input(size),
        `items[0].use.effects[0].rewards: 档位数必须恰好等于 maxRoll（${size} != 2）`,
      )
    }
  })

  test('实体放置作为唯一场景效果时可通过', () => {
    expectAcceptsUnchanged(validateItems, [
      item({
        target: 'scene',
        consuming: false,
        effects: [
          { kind: 'placeEntityInFront', target: { scene: 'scene.a', entity: 'ent.1' }, state: 0 },
        ],
      }),
    ])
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

  test('物品编号必须是字符串', () => {
    expectRejectUnchanged(validateItems, [{ ...legalUseItem(), id: 42 }], 'items[0]: id 非string')
  })

  test.each([
    ['无目标', {}, 'target: 期望 oneAlly/allAllies/self/scene'],
    ['敌方目标', { target: 'enemy' }, 'target: 期望 oneAlly/allAllies/self/scene'],
    ['消耗开关', { target: 'oneAlly', consuming: 'yes' }, 'consuming: 期望 boolean'],
    ['战斗专用开关', { target: 'oneAlly', battleOnly: 'yes' }, 'battleOnly: 期望 boolean'],
    ['菜单去向', { target: 'oneAlly', menuAfterUse: 'bogus' }, 'menuAfterUse: 期望 keep/close'],
  ] as const)('拒绝错误的用途字段 %s', (_reason, fields, reason) => {
    const use = { consuming: true, effects: [{ kind: 'healHp', amount: 1 }], ...fields }
    expectRejectUnchanged(validateItems, [item(use)], `items[0].use.${reason}`)
  })
})
