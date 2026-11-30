// @vitest-environment jsdom
import type { AuthorItemData } from '@type-pal/content'
import { act } from 'react'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { loadItemAuthoringProject } from './__tests__/item-authoring-project.js'
import { mountItemAuthoringWorkbench } from './__tests__/item-authoring-workbench.js'

let page: ReturnType<typeof mountItemAuthoringWorkbench>

beforeEach(() => {
  page = mountItemAuthoringWorkbench()
})
afterEach(async () => page.unmount())

function usableItem(id: string, name: string, use: AuthorItemData['use']): AuthorItemData {
  return { id, name, use, desc: [], buyPrice: 0, sellPrice: 0, sellable: false }
}

test('选中不同物品时，摘要按实际效果次序显示目标、单位和参数', async () => {
  const project = await loadItemAuthoringProject('item-use-summary', {
    startScene: {
      id: 'start',
      mapId: 'start',
      entry: { pos: { col: 6, row: 0, height: 0 }, facing: 'down' },
      entities: [{ id: 'marker', pos: { col: 2, row: 2, height: 0 }, sprite: 'hero' }],
    },
    items: [
      usableItem('escape-bell', '传送钩', {
        target: 'scene',
        consuming: true,
        effects: [{ kind: 'runSceneHook', hook: 'onTeleport' }],
      }),
      usableItem('marker-token', '摆放件', {
        target: 'scene',
        consuming: true,
        effects: [
          { kind: 'placeEntityInFront', target: { scene: 'start', entity: 'marker' }, state: 0 },
        ],
      }),
      usableItem('vessel', '炼蛊皿', {
        target: 'scene',
        consuming: true,
        effects: [
          {
            kind: 'craftRecipe',
            recipes: [
              {
                ingredients: [{ itemId: 'medicine', count: 1 }],
                products: [{ itemId: 'escape-bell', count: 1 }],
              },
            ],
          },
        ],
      }),
      usableItem('medicine', '成长丹', {
        target: 'self',
        consuming: true,
        effects: [
          { kind: 'permanentStatBoost', stat: 'attack', delta: -2 },
          { kind: 'scaleCurrentHp', numerator: 1, denominator: 2 },
          { kind: 'levelUp', levels: 3 },
        ],
      }),
      usableItem('powder', '隐身粉', {
        target: 'scene',
        consuming: true,
        effects: [{ kind: 'modifyHostileAwareness', rangeMultiplier: 0, durationMs: 3000 }],
      }),
    ],
  })
  await page.render(project)

  for (const [id, target, labels] of [
    ['escape-bell', '当前场景', ['调用当前场景传送出口（场景可做前置判断、剧情处理或拒绝）']],
    [
      'vessel',
      '当前场景',
      ['炼蛊皿机制：直接使用后按固定优先级自动取材，共 1 条规则（在“炼蛊皿”页面编辑）'],
    ],
    ['medicine', '使用者', ['永久成长：attack -2', '当前体力调整为 1/2', '提升 3 级']],
    ['powder', '当前场景', ['停止明雷感知，持续 3 秒']],
    ['marker-token', '当前场景', ['把 start/marker 放到玩家面前，状态 0']],
  ] as const) {
    const row = [...page.host.querySelectorAll<HTMLButtonElement>('.ds-catalog-row')].find(
      (entry) => entry.querySelector('.ds-catalog-row__meta')?.textContent === id,
    )
    if (!row) throw new Error(`Missing item catalog row ${id}`)
    await act(async () => row.click())
    expect(page.host.querySelector('.ds-object-hero__id')?.textContent).toBe(id)
    expect(
      [...page.host.querySelectorAll('.item-summary-list > li')].map((line) => line.textContent),
    ).toEqual([`${target} · 成功后消耗 · 大世界/战斗按效果开放`, ...labels])
  }
  expect(project.session.isDirty()).toBe(false)
})
