/** World item planning and completion at the external effect boundary. */
import { describe, expect, test } from 'vitest'
import {
  expectInputsUnchanged,
  item as makeItem,
  rawItem,
  world,
} from './__tests__/item-world-fixtures.js'
import { deepSnapshot } from './__tests__/value-snapshot.js'
import type { WorldState } from './character.js'
import type { ItemDataMap } from './item.js'
import { completeExternalWorldItemUse, resolveWorldItemUse, useItem } from './item.js'

const scriptItem = (
  over: { id?: string; consuming?: boolean; menuAfterUse?: 'keep' | 'close' } = {},
) =>
  makeItem({
    id: over.id ?? 'script-item',
    name: '脚本物品',
    use: {
      target: 'scene',
      consuming: over.consuming ?? true,
      menuAfterUse: over.menuAfterUse,
      effects: [{ kind: 'runScript', script: { chunk: 'shared', id: 'user/outer' } }],
    },
  })

const items: ItemDataMap = {
  'script-item': scriptItem(),
  closeScript: scriptItem({ id: 'closeScript', menuAfterUse: 'close' }),
  potion: makeItem({
    id: 'potion',
    name: '药',
    use: { target: 'oneAlly', consuming: true, effects: [{ kind: 'healHp', amount: 50 }] },
  }),
  keepCharm: scriptItem({ id: 'keepCharm', consuming: false }),
}

test.each([
  [
    'a shared script mixed with a party effect',
    [
      { kind: 'runScript', script: { chunk: 'shared', id: 'user/outer' } },
      { kind: 'healHp', amount: 10 },
    ],
  ],
  [
    'two scene hooks in the same use',
    [
      { kind: 'runSceneHook', hook: 'onTeleport' },
      { kind: 'runSceneHook', hook: 'onTeleport' },
    ],
  ],
] as const)('the pure resolver rejects %s before consuming the item', (_label, effects) => {
  // This exercises the consumer's defensive boundary with deliberately unvalidated data.
  const id = 'invalid-use'
  const item = rawItem({
    id,
    use: { target: 'oneAlly', consuming: true, effects: [...effects] },
  })
  const items = { [id]: item }
  const before = world([{ itemId: id, count: 1 }], 40)
  const result = expectInputsUnchanged(
    () => resolveWorldItemUse(before, 'hero', id, items),
    [before, items],
  )
  expect(result).toEqual({
    status: 'failure',
    reason: 'invalid-effect-chain',
    world: before,
    consumed: false,
    changed: false,
    effectResults: [],
    presentations: [],
    menu: 'keep',
  })
  expect(result.world).toBe(before)
})

describe('completeExternalWorldItemUse', () => {
  test('unknown-item 拒绝且 menu 缺省 keep', () => {
    const w = world([])
    const outcome = expectInputsUnchanged(
      () => completeExternalWorldItemUse(w, 'gone-item', items),
      [w, items],
    )
    expect(outcome.status).toBe('failure')
    expect(outcome.reason).toBe('unknown-item')
    expect(outcome.menu).toBe('keep')
    expect(outcome.world).toBe(w)
  })

  test('menuAfterUse close 在成功 outcome 上成形', () => {
    const w = world([{ itemId: 'closeScript', count: 1 }])
    const outcome = expectInputsUnchanged(
      () => completeExternalWorldItemUse(w, 'closeScript', items),
      [w, items],
    )
    expect(outcome.status).toBe('success')
    expect(outcome.menu).toBe('close')
  })

  test('consuming 扣 1 件：完整 world 结果 = 输入深克隆仅变库存', () => {
    const w: WorldState = {
      ...world([{ itemId: 'script-item', count: 1 }]),
      money: 37,
      resources: { herb: 2 },
      learnedSkills: { hero: ['100'] },
    }
    const expected = deepSnapshot(w)
    expected.inventory = []
    const outcome = expectInputsUnchanged(
      () => completeExternalWorldItemUse(w, 'script-item', items),
      [w, items],
    )
    expect(outcome.status).toBe('success')
    expect(outcome.consumed).toBe(true)
    expect(outcome.changed).toBe(true)
    expect(outcome.world).not.toBe(w)
    expect(outcome.world).toEqual(expected)
    expect(outcome.effectResults).toEqual([{ index: 0, kind: 'runScript', changed: true }])
  })

  test('world 引用合同：consumedByExternal 与不消费都返回原 world 引用', () => {
    const consumedByHost = world([{ itemId: 'potion', count: 1 }])
    const committed = expectInputsUnchanged(
      () => completeExternalWorldItemUse(consumedByHost, 'script-item', items),
      [consumedByHost, items],
    )
    expect(committed).toMatchObject({ consumed: true, changed: true })
    expect(committed.world).toBe(consumedByHost)
    const keepCharmWorld = world([{ itemId: 'keepCharm', count: 1 }])
    const retained = expectInputsUnchanged(
      () => completeExternalWorldItemUse(keepCharmWorld, 'keepCharm', items),
      [keepCharmWorld, items],
    )
    expect(retained).toMatchObject({ consumed: false, changed: true })
    expect(retained.world).toBe(keepCharmWorld)
    expect(retained.world.inventory).toEqual([{ itemId: 'keepCharm', count: 1 }])
  })

  describe('useItem 的外部效果与预检失败', () => {
    test('external 物品：不结算不消耗，返回原 world 引用', () => {
      const w = world([{ itemId: 'script-item', count: 1 }])
      const returned = expectInputsUnchanged(
        () => useItem(w, 'hero', 'script-item', items),
        [w, items],
      )
      expect(returned).toBe(w)
      expect(w.inventory).toEqual([{ itemId: 'script-item', count: 1 }])
    })

    test('battleOnly 物品经预检失败：原 world 返回', () => {
      const battleItems: ItemDataMap = {
        battleOnly: makeItem({
          id: 'battleOnly',
          name: '战斗药',
          use: {
            target: 'oneAlly',
            consuming: true,
            battleOnly: true,
            effects: [{ kind: 'healHp', amount: 30 }],
          },
        }),
      }
      const w = world([{ itemId: 'battleOnly', count: 1 }])
      const returned = expectInputsUnchanged(
        () => useItem(w, 'hero', 'battleOnly', battleItems),
        [w, battleItems],
      )
      expect(returned).toBe(w)
      expect(w.inventory).toEqual([{ itemId: 'battleOnly', count: 1 }])
    })
  })
})
