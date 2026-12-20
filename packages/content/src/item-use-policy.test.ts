import { expect, test } from 'vitest'
import { rawItem } from './__tests__/item-world-fixtures.js'
import { expectAcceptsUnchanged, expectRejectUnchanged } from './__tests__/validation-assertions.js'
import { itemUseSupportsContext, type UseSpec } from './item.js'
import { runtimeItemPrivateScriptRef } from './item-script-runtime-ref.js'
import { validateItems } from './validate.js'

const heal = { kind: 'healHp', amount: 10 } as const
const teleport = { kind: 'runSceneHook', hook: 'onTeleport' } as const
const hiding = { kind: 'hideParty', turns: 3 } as const
const externalError =
  'effects: 外部脚本/场景钩子必须作为唯一效果；复杂编排请放入被引用脚本，以免失败时提交半套世界修改'

function item(use: unknown, id = 'item') {
  return { ...rawItem({ id }), use }
}

test('世界、战斗和场景用途可同表登记，保留未填概率与使用后菜单去向', () => {
  const table = [
    item({ target: 'oneAlly', consuming: true, effects: [{ kind: 'gate' }, heal] }),
    item({ target: 'allAllies', consuming: true, battleOnly: true, effects: [hiding] }, 'battle'),
    item(
      {
        target: 'scene',
        consuming: false,
        menuAfterUse: 'close',
        effects: [{ ...teleport, unavailableMessage: '这里不能使用' }],
      },
      'scene',
    ),
  ]
  expectAcceptsUnchanged(validateItems, table)
})

test('允许保存空草稿，两个使用入口均不开放', () => {
  const use: UseSpec = { target: 'scene', consuming: true, effects: [] }
  expectAcceptsUnchanged(validateItems, [item(use)])
  expect(itemUseSupportsContext(use, 'world')).toBe(false)
  expect(itemUseSupportsContext({ ...use, target: 'oneAlly' }, 'battle')).toBe(false)
})

test('傀儡只能登记为战斗专用', () => {
  const use = {
    target: 'oneAlly',
    consuming: true,
    effects: [{ kind: 'applyStatus', status: 'puppet', turns: 3 }],
  }
  expectAcceptsUnchanged(validateItems, [item({ ...use, battleOnly: true })])
  expectRejectUnchanged(
    validateItems,
    [item(use)],
    'items[0].use.effects: 傀儡只能用于战斗中已倒下的队员，必须标记 battleOnly',
  )
})

test.each([
  [
    '隐身指定单人',
    { target: 'oneAlly', effects: [hiding] },
    'target: hideParty 必须使用 allAllies',
  ],
  [
    '场景钩子标作战斗专用',
    { target: 'scene', battleOnly: true, effects: [teleport] },
    'effects: battleOnly 用途包含不可用于战斗的效果',
  ],
  [
    '共享脚本指定队员',
    { target: 'oneAlly', effects: [{ kind: 'runScript', script: { chunk: 'c', id: 's' } }] },
    'target: 场景/剧情效果必须使用 scene',
  ],
  ['钩子后接回复', { target: 'scene', effects: [teleport, heal] }, externalError],
  [
    '对场景回复体力',
    { target: 'scene', effects: [heal] },
    'target: scene 目标必须包含场景/剧情效果',
  ],
] as const)('拒绝%s', (_case, use, reason) => {
  expectRejectUnchanged(
    validateItems,
    [item({ ...use, consuming: true })],
    `items[0].use.${reason}`,
  )
})

test('仅当前物品的专有脚本可与角色效果混排，单独执行时可指定场景', () => {
  const script = runtimeItemPrivateScriptRef('item')
  expect(script).toEqual({ chunk: '__author-item-private-runtime', id: 'item' })
  const run = { kind: 'runScript', script }
  const mixed = { target: 'oneAlly', consuming: true, effects: [run, heal] }
  expectAcceptsUnchanged(validateItems, [
    item({ target: 'scene', consuming: false, effects: [run] }),
  ])
  expectAcceptsUnchanged(validateItems, [item(mixed)])
  expectRejectUnchanged(validateItems, [item(mixed, 'other')], `items[0].use.${externalError}`)
})

test.each(['item:item:use', 'item:other:use'])('共享脚本 %s 不因名称近似取得混排权限', (id) => {
  const run = { kind: 'runScript', script: { chunk: '__author-script-runtime', id } }
  expectAcceptsUnchanged(validateItems, [
    item({ target: 'scene', consuming: true, effects: [run] }),
  ])
  expectRejectUnchanged(
    validateItems,
    [item({ target: 'oneAlly', consuming: true, effects: [run, heal] })],
    `items[0].use.${externalError}`,
  )
})

const recipe = {
  kind: 'craftRecipe',
  recipes: [
    { ingredients: [{ itemId: 'item', count: 1 }], products: [{ itemId: 'out', count: 1 }] },
  ],
}
const recipeUse = { target: 'scene', consuming: false, effects: [recipe] }

test('工具本身作材料时不能再扣一次使用消耗', () => {
  expectAcceptsUnchanged(validateItems, [item(recipeUse)])
  expectRejectUnchanged(
    validateItems,
    [item({ ...recipeUse, consuming: true })],
    'items[0].use.effects[0].recipes[0]: consuming 工具不能同时作为自身配方材料',
  )
})

test('配方不能与角色效果混用', () => {
  expectRejectUnchanged(
    validateItems,
    [item({ ...recipeUse, effects: [recipe, heal] })],
    'items[0].use.effects: 场景/剧情效果不能与角色或战斗效果混合',
  )
})

test('整表校验也禁止投掷合成配方', () => {
  expectRejectUnchanged(
    validateItems,
    [{ ...rawItem({ id: 'tool' }), throw: { target: 'oneEnemy', effects: [recipe] } }],
    'items[0].throw.effects[0].kind: 未知投掷效果 craftRecipe',
  )
})
