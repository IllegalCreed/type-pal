// @vitest-environment jsdom
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import type { EditSession } from '../core/edit-session.js'
import { findItemAlchemyEffect } from '../core/item-alchemy.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import {
  type AlchemyWorkbenchHost,
  buttonByText,
  controlByLabel,
  createAlchemyWorkbenchHost,
  destroyAlchemyWorkbenchHost,
  fillAndBlur,
  mountSurface,
  plainItem,
  seedAlchemyProject,
  spiritGourd,
  undoInAct,
} from './__tests__/alchemy-workbench-fixture.js'

let boundary: AlchemyWorkbenchHost
let host: HTMLDivElement

beforeEach(async () => {
  boundary = await createAlchemyWorkbenchHost()
  host = boundary.host
})

afterEach(async () => {
  await destroyAlchemyWorkbenchHost(boundary)
})

function poolEffect(session: EditSession, itemId: string) {
  const owner = session.getState().items.find((item) => item.id === itemId)
  if (!owner) throw new Error(`Missing item ${itemId}`)
  const found = findItemAlchemyEffect(owner, 'spirit-gourd')
  if (!found) throw new Error(`Missing reward effect for ${itemId}`)
  return found.effect
}

describe('资源档位上限', () => {
  let mountedTierLimit: { session: EditSession; rewards: { itemId: string; count: number }[] }

  beforeEach(async () => {
    const rewards = Array.from({ length: 999 }, (_, index) => ({
      itemId: 'reward',
      count: index + 1,
    }))
    const { session } = await seedAlchemyProject([
      plainItem('reward', '行军丹'),
      spiritGourd('gourd-b8', '紫金葫芦', 999, rewards),
    ])
    await mountSurface(boundary, { session, surface: 'spirit-gourd', focus: 'gourd-b8' })
    mountedTierLimit = { session, rewards }
  })

  test('999 个合法档位禁止继续增加，降档后可复制当时末档', async () => {
    if (!mountedTierLimit) throw new Error('Missing initialized tier workbench')
    const { session, rewards } = mountedTierLimit
    assertProjectSaveValid(session.getState())

    expect(buttonByText(host, '增加消耗值').disabled).toBe(true)
    expect(session.getHistoryVersion()).toBe(0)

    // 合法降档（真实字段提交链）：追加恢复，追加档克隆降档后的末档。
    await fillAndBlur(controlByLabel<HTMLInputElement>(host, '单次最高消耗'), '3')
    expect(poolEffect(session, 'gourd-b8').rewards).toEqual(rewards.slice(0, 3))
    const appendAfter = buttonByText(host, '增加消耗值')
    expect(appendAfter.disabled).toBe(false)
    await act(async () => {
      appendAfter.click()
    })
    const grown = poolEffect(session, 'gourd-b8')
    expect(grown.maxRoll).toBe(4)
    expect(grown.rewards).toEqual([...rewards.slice(0, 3), { itemId: 'reward', count: 3 }])
    expect(session.getHistoryVersion()).toBe(2)
  })
})

test('直接修改最高消耗时复制或裁剪档位，撤销恢复各阶段', async () => {
  const { session } = await seedAlchemyProject([
    plainItem('reward-a', '行军丹'),
    plainItem('reward-b', '还神丹'),
    spiritGourd('pool-c', '紫金葫芦', 2, [
      { itemId: 'reward-a', count: 1 },
      { itemId: 'reward-b', count: 2 },
    ]),
  ])
  await mountSurface(boundary, { session, surface: 'spirit-gourd', focus: 'pool-c' })
  expect(host.querySelectorAll('.item-alchemy-reward-row')).toHaveLength(2)
  expect(poolEffect(session, 'pool-c')).toEqual({
    kind: 'drawFromResourcePool',
    resource: 'collectValue',
    maxRoll: 2,
    rewards: [
      { itemId: 'reward-a', count: 1 },
      { itemId: 'reward-b', count: 2 },
    ],
  })
  const historyAtMount = session.getHistoryVersion()

  // 扩张 2→4：奖励行数与 maxRoll 严格同步，新增两档为末档深拷贝（count 保留）。
  const maxRollInput = host.querySelector<HTMLInputElement>(
    'input[aria-label="单次最高灵葫值消耗"]',
  )
  if (!maxRollInput) throw new Error('maxRoll input not found')
  await fillAndBlur(maxRollInput, '4')
  expect(session.getHistoryVersion()).toBe(historyAtMount + 1)
  expect(poolEffect(session, 'pool-c')).toEqual({
    kind: 'drawFromResourcePool',
    resource: 'collectValue',
    maxRoll: 4,
    rewards: [
      { itemId: 'reward-a', count: 1 },
      { itemId: 'reward-b', count: 2 },
      { itemId: 'reward-b', count: 2 },
      { itemId: 'reward-b', count: 2 },
    ],
  })
  expect(host.querySelectorAll('.item-alchemy-reward-row')).toHaveLength(4)
  assertProjectSaveValid(session.getState())

  // 截断 4→1：保留首档，后续档位裁剪。
  await fillAndBlur(maxRollInput, '1')
  expect(session.getHistoryVersion()).toBe(historyAtMount + 2)
  expect(poolEffect(session, 'pool-c')).toEqual({
    kind: 'drawFromResourcePool',
    resource: 'collectValue',
    maxRoll: 1,
    rewards: [{ itemId: 'reward-a', count: 1 }],
  })
  expect(host.querySelectorAll('.item-alchemy-reward-row')).toHaveLength(1)
  assertProjectSaveValid(session.getState())

  // undo 链精确还原：先回扩张态，再回初始两档。
  expect(undoInAct(session)).toBe(true)
  expect(poolEffect(session, 'pool-c').rewards).toHaveLength(4)
  expect(undoInAct(session)).toBe(true)
  expect(poolEffect(session, 'pool-c')).toEqual({
    kind: 'drawFromResourcePool',
    resource: 'collectValue',
    maxRoll: 2,
    rewards: [
      { itemId: 'reward-a', count: 1 },
      { itemId: 'reward-b', count: 2 },
    ],
  })
  expect(host.querySelectorAll('.item-alchemy-reward-row')).toHaveLength(2)
})

test('紫金葫芦提示失焦后只修改当前字段，清空提交后可撤销', async () => {
  const { session } = await seedAlchemyProject([
    plainItem('pill', '行军丹'),
    spiritGourd('pool', '紫金葫芦', 1, [{ itemId: 'pill', count: 1 }]),
  ])
  await mountSurface(boundary, { session, surface: 'spirit-gourd', focus: 'pool' })
  const message = controlByLabel<HTMLInputElement>(host, '不可用提示')
  await fillAndBlur(message, '  灵葫值不足  ')
  expect(poolEffect(session, 'pool')).toEqual({
    kind: 'drawFromResourcePool',
    resource: 'collectValue',
    maxRoll: 1,
    rewards: [{ itemId: 'pill', count: 1 }],
    unavailableMessage: '灵葫值不足',
  })
  expect(session.getHistoryVersion()).toBe(1)
  assertProjectSaveValid(session.getState())
  await fillAndBlur(message, '')
  expect(poolEffect(session, 'pool').unavailableMessage).toBeUndefined()
  expect(session.getHistoryVersion()).toBe(2)
  expect(undoInAct(session)).toBe(true)
  expect(poolEffect(session, 'pool').unavailableMessage).toBe('灵葫值不足')
})

test('通过数字输入提交某一奖励数量，保留同一批的其他档位', async () => {
  const initial = [
    { itemId: 'pill', count: 1 },
    { itemId: 'mint', count: 3 },
  ]
  const { session } = await seedAlchemyProject([
    plainItem('pill', '行军丹'),
    plainItem('mint', '还神丹'),
    spiritGourd('pool', '紫金葫芦', 2, initial),
  ])
  await mountSurface(boundary, { session, surface: 'spirit-gourd', focus: 'pool' })
  const first = host.querySelector<HTMLInputElement>(
    'input[aria-label="实际扣除 1 灵葫值的奖励数量"]',
  )
  const second = host.querySelector<HTMLInputElement>(
    'input[aria-label="实际扣除 2 灵葫值的奖励数量"]',
  )
  if (!first || !second) throw new Error('Missing reward quantity fields')
  expect([first.value, second.value]).toEqual(['1', '3'])
  await fillAndBlur(first, '2')
  expect(poolEffect(session, 'pool').rewards).toEqual([{ itemId: 'pill', count: 2 }, initial[1]])
  expect(session.getHistoryVersion()).toBe(1)
  expect(undoInAct(session)).toBe(true)
  expect(poolEffect(session, 'pool').rewards).toEqual(initial)
})
