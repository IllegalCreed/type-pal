import { describe, expect, test } from 'vitest'
import { itemUseSupportsContext } from './item.js'
import { runtimeItemPrivateScriptRef } from './item-script-runtime-ref.js'
import { validateItems } from './validate.js'

describe('item use capability and effect composition', () => {
  const item = (use: unknown) => ({
    id: 'item',
    name: '测试物品',
    desc: [],
    buyPrice: 0,
    sellPrice: 0,
    sellable: false,
    use,
  })

  test('合法的世界、战斗和剧情用途均通过，gate 缺省 chance 表示原版 100 阈值', () => {
    expect(() =>
      validateItems([
        item({
          target: 'oneAlly',
          consuming: true,
          effects: [{ kind: 'gate' }, { kind: 'healHp', amount: 10 }],
        }),
        {
          ...item({
            target: 'allAllies',
            consuming: true,
            battleOnly: true,
            effects: [{ kind: 'hideParty', turns: 3 }],
          }),
          id: 'battle',
        },
        {
          ...item({
            target: 'scene',
            consuming: false,
            menuAfterUse: 'close',
            effects: [
              { kind: 'runSceneHook', hook: 'onTeleport', unavailableMessage: '这里不能使用' },
            ],
          }),
          id: 'scene',
        },
      ]),
    ).not.toThrow()
  })

  test('傀儡不能成为大世界携带状态，显式 battleOnly 仍可用', () => {
    const puppet = {
      target: 'oneAlly',
      consuming: true,
      effects: [{ kind: 'applyStatus', status: 'puppet', turns: 3 }],
    }
    expect(() => validateItems([item(puppet)])).toThrow(/battleOnly/)
    expect(() => validateItems([item({ ...puppet, battleOnly: true })])).not.toThrow()
  })

  test.each([
    [{ consuming: true, effects: [{ kind: 'healHp', amount: 1 }] }, /target: 期望/],
    [
      { target: 'oneAlly', consuming: 'yes', effects: [{ kind: 'healHp', amount: 1 }] },
      /consuming: 期望 boolean/,
    ],
    [
      { target: 'enemy', consuming: true, effects: [{ kind: 'healHp', amount: 1 }] },
      /target: 期望/,
    ],
    [{ target: 'oneAlly', consuming: true, effects: [{ kind: 'healHp', amount: 0 }] }, /不得为 0/],
    [
      { target: 'oneAlly', consuming: true, effects: [{ kind: 'revive', hpPercent: 101 }] },
      /不得大于 100/,
    ],
    [
      { target: 'oneAlly', consuming: true, effects: [{ kind: 'removeStatus', statuses: [] }] },
      /不得为空/,
    ],
    [{ target: 'oneAlly', consuming: true, effects: [{ kind: 'curePoison' }] }, /至少需要一个/],
    [{ target: 'oneAlly', consuming: true, effects: [{ kind: 'gate', chance: 0 }] }, /期望正数/],
    [
      { target: 'oneAlly', consuming: true, effects: [{ kind: 'hideParty', turns: 1 }] },
      /必须使用 allAllies/,
    ],
    [
      {
        target: 'scene',
        consuming: true,
        battleOnly: true,
        effects: [{ kind: 'runSceneHook', hook: 'onTeleport' }],
      },
      /battleOnly 用途包含不可用于战斗/,
    ],
    [
      {
        target: 'oneAlly',
        consuming: true,
        effects: [{ kind: 'runScript', script: { chunk: 'c', id: 's' } }],
      },
      /必须使用 scene/,
    ],
    [
      {
        target: 'scene',
        consuming: true,
        effects: [
          { kind: 'runSceneHook', hook: 'onTeleport' },
          { kind: 'healHp', amount: 1 },
        ],
      },
      /必须作为唯一效果/,
    ],
    [
      { target: 'scene', consuming: true, effects: [{ kind: 'healHp', amount: 1 }] },
      /scene 目标必须包含/,
    ],
    [
      {
        target: 'scene',
        consuming: false,
        effects: [
          {
            kind: 'craftRecipe',
            recipes: [
              {
                ingredients: [{ itemId: 'in', count: 1 }],
                products: [{ itemId: 'out', count: 1 }],
              },
            ],
          },
          { kind: 'healHp', amount: 1 },
        ],
      },
      /不能与角色或战斗效果混合/,
    ],
  ] as const)('拒绝非法用途 %#', (use, expected) => {
    expect(() => validateItems([item(use)])).toThrow(expected)
  })

  test('空效果链可保存，空用途不可使用', () => {
    expect(() =>
      validateItems([item({ target: 'scene', consuming: true, effects: [] })]),
    ).not.toThrow()
    expect(itemUseSupportsContext({ target: 'scene', consuming: true, effects: [] }, 'world')).toBe(
      false,
    )
    expect(
      itemUseSupportsContext({ target: 'oneAlly', consuming: true, effects: [] }, 'battle'),
    ).toBe(false)
  })

  test('运行时投影允许当前物品私有脚本与普通效果组合', () => {
    const privateRuntime = {
      kind: 'runScript' as const,
      script: runtimeItemPrivateScriptRef('item'),
    }
    expect(privateRuntime.script).toEqual({ chunk: '__author-item-private-runtime', id: 'item' })
    expect(() =>
      validateItems([
        item({
          target: 'scene',
          consuming: false,
          effects: [privateRuntime],
        }),
        {
          ...item(undefined),
          id: 'mixed',
          use: {
            target: 'oneAlly',
            consuming: true,
            effects: [
              {
                kind: 'runScript',
                script: { chunk: '__author-item-private-runtime', id: 'mixed' },
              },
              { kind: 'healHp', amount: 1 },
            ],
          },
        },
      ]),
    ).not.toThrow()
    expect(() =>
      validateItems([
        item({
          target: 'oneAlly',
          consuming: true,
          effects: [privateRuntime, { kind: 'healHp', amount: 1 }],
        }),
      ]),
    ).not.toThrow()
    expect(() =>
      validateItems([
        item({
          target: 'oneAlly',
          consuming: true,
          effects: [
            {
              kind: 'runScript',
              script: { chunk: '__author-script-runtime', id: 'item:other:use' },
            },
            { kind: 'healHp', amount: 1 },
          ],
        }),
      ]),
    ).toThrow(/必须作为唯一效果/)
  })

  test('合法 item: 前缀共享脚本仍是外部效果，不因同名 owner 获得私有混合权限', () => {
    expect(() =>
      validateItems([
        item({
          target: 'oneAlly',
          consuming: true,
          effects: [
            {
              kind: 'runScript',
              script: { chunk: '__author-script-runtime', id: 'item:item:use' },
            },
            { kind: 'healHp', amount: 1 },
          ],
        }),
      ]),
    ).toThrow('必须作为唯一效果')
    expect(() =>
      validateItems([
        item({
          target: 'scene',
          consuming: true,
          effects: [
            {
              kind: 'runScript',
              script: { chunk: '__author-script-runtime', id: 'item:item:use' },
            },
          ],
        }),
      ]),
    ).not.toThrow()
  })

  test('配方与资源池完整校验，投掷拒绝世界专用效果', () => {
    expect(() =>
      validateItems([
        item({
          target: 'scene',
          consuming: false,
          effects: [
            {
              kind: 'drawFromResourcePool',
              resource: 'collectValue',
              maxRoll: 2,
              rewards: [
                { itemId: 'one', count: 1 },
                { itemId: 'two', count: 1 },
              ],
            },
          ],
        }),
      ]),
    ).not.toThrow()
    expect(() =>
      validateItems([
        item({
          target: 'scene',
          consuming: false,
          effects: [
            {
              kind: 'craftRecipe',
              recipes: [{ ingredients: [], products: [{ itemId: 'out', count: 1 }] }],
            },
          ],
        }),
      ]),
    ).toThrow(/ingredients: 不得为空/)
    expect(() =>
      validateItems([
        item({
          target: 'scene',
          consuming: false,
          effects: [
            {
              kind: 'drawFromResourcePool',
              resource: 'collectValue',
              maxRoll: 2,
              rewards: [{ itemId: 'one', count: 1 }],
            },
          ],
        }),
      ]),
    ).toThrow(/档位数必须恰好等于 maxRoll/)
    expect(() =>
      validateItems([
        item({
          target: 'scene',
          consuming: false,
          effects: [
            {
              kind: 'drawFromResourcePool',
              resource: 'collectValue',
              maxRoll: 2,
              rewards: [
                { itemId: 'one', count: 1 },
                { itemId: 'two', count: 1 },
                { itemId: 'unreachable', count: 1 },
              ],
            },
          ],
        }),
      ]),
    ).toThrow(/档位数必须恰好等于 maxRoll/)
    expect(() =>
      validateItems([
        {
          ...item(undefined),
          throw: {
            target: 'oneEnemy',
            effects: [
              {
                kind: 'craftRecipe',
                recipes: [
                  {
                    ingredients: [{ itemId: 'in', count: 1 }],
                    products: [{ itemId: 'out', count: 1 }],
                  },
                ],
              },
            ],
          },
        },
      ]),
    ).toThrow(/未知投掷效果/)
  })

  test('消耗型配方工具不能又把自身列为材料', () => {
    expect(() =>
      validateItems([
        item({
          target: 'scene',
          consuming: true,
          effects: [
            {
              kind: 'craftRecipe',
              recipes: [
                {
                  ingredients: [{ itemId: 'item', count: 1 }],
                  products: [{ itemId: 'out', count: 1 }],
                },
              ],
            },
          ],
        }),
      ]),
    ).toThrow(/不能同时作为自身配方材料/)
  })
})
