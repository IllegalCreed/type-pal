// @vitest-environment jsdom
import { act } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import {
  buildProjectReferenceSnapshot,
  createProjectReferenceIndex,
  type ProjectReferenceEdge,
} from '../core/project-reference.js'
import { AddSharedScriptCommand } from '../core/script-editor.js'
import {
  buttonByLabel,
  chooseComboboxOption,
  comboboxByAriaLabel,
} from './__tests__/dom-gestures.js'
import {
  loadItemAuthoringProject,
  validatedItemAuthorSnapshot,
} from './__tests__/item-authoring-project.js'
import { mountItemAuthoringWorkbench } from './__tests__/item-authoring-workbench.js'

const questKey = {
  id: 'key',
  name: '剧情钥匙',
  desc: [],
  buyPrice: 0,
  sellPrice: 0,
  sellable: false,
}
const letter = { ...questKey, id: 'letter', name: '信件' }
let page: ReturnType<typeof mountItemAuthoringWorkbench>

beforeEach(() => {
  page = mountItemAuthoringWorkbench()
})
afterEach(async () => page.unmount())

function deleteButton(label = '删除'): HTMLButtonElement {
  const actions = page.host.querySelector('.item-title-actions')
  if (!actions) throw new Error('物品操作区缺失')
  return buttonByLabel(actions, label)
}

async function openReferences(): Promise<void> {
  const tab = [...page.host.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find((entry) =>
    entry.textContent?.startsWith('引用'),
  )
  if (!tab) throw new Error('物品引用标签缺失')
  await act(async () => tab.click())
}

function emptyReferenceIndex() {
  return createProjectReferenceIndex(buildProjectReferenceSnapshot([]))
}

test.each([
  ['checking', 'loading'],
  ['stale', 'partial'],
  ['failed', 'error'],
  ['current', 'error'],
] as const)('%s 缺可用引用快照时显示数量未知并禁用删除', async (status, panelState) => {
  const project = await loadItemAuthoringProject('item-references', { items: [questKey] })
  await page.render(project, { referenceSnapshot: { referenceStatus: status } })
  await openReferences()
  expect(page.host.querySelector('.ds-reference-panel')?.getAttribute('data-state')).toBe(
    panelState,
  )
  expect(page.host.textContent).toContain('数量未知')
  expect(deleteButton().disabled).toBe(true)
  if (status === 'stale') expect(deleteButton().title).toBe('物品引用仍在检查，暂不能删除')
})

test('已显示零引用也必须在确认前拦住刚加入的共享脚本引用', async () => {
  const project = await loadItemAuthoringProject('item-current-reference', { items: [questKey] })
  const { notices } = await page.render(project, {
    referenceSnapshot: { referenceIndex: emptyReferenceIndex(), referenceStatus: 'current' },
  })
  await act(async () => deleteButton().click())
  expect(page.host.querySelector('.item-delete-confirm')).not.toBeNull()
  await act(async () =>
    project.scriptSession.dispatch(
      new AddSharedScriptCommand('live-reward', {
        name: '当前奖励',
        self: 'none',
        body: [{ kind: 'giveItem', itemId: 'key', count: 1 }],
      }),
    ),
  )
  await act(async () => deleteButton('确认').click())

  expect(notices.at(-1)).toEqual({ kind: 'error', message: '物品 key 仍被 1 处引用，无法删除。' })
  expect(project.session.getState().items).toEqual([questKey])
  expect(project.session.getHistoryVersion()).toBe(0)
  validatedItemAuthorSnapshot(project)
})

test('快照换版、状态过期使删除确认失效，重试时的索引错误保留物品', async () => {
  const project = await loadItemAuthoringProject('item-reference-revision', { items: [questKey] })
  await page.render(project)
  await act(async () => deleteButton().click())
  expect(page.host.querySelector('.item-delete-confirm')).not.toBeNull()

  await page.render(project, {
    referenceSnapshot: { referenceStatus: 'current', referenceIndex: emptyReferenceIndex() },
  })
  expect(page.host.querySelector('.item-delete-confirm')).toBeNull()
  await act(async () => deleteButton().click())
  expect(page.host.querySelector('.item-delete-confirm')).not.toBeNull()
  await page.render(project, { referenceSnapshot: { referenceStatus: 'stale' } })
  expect(page.host.querySelector('.item-delete-confirm')).toBeNull()

  const { notices } = await page.render(project, {
    getCurrentReferenceIndex: () => {
      throw new Error('索引不可用')
    },
  })
  await act(async () => deleteButton().click())
  await act(async () => deleteButton('确认').click())
  expect(notices.at(-1)).toEqual({ kind: 'error', message: '无法检查当前物品引用：索引不可用' })
  expect(project.session.getState().items).toEqual([questKey])
  expect(project.session.canUndo()).toBe(false)
})

test('内部炼化引用只显示为内部关系，不构成删除阻塞', async () => {
  const project = await loadItemAuthoringProject('item-internal-reference', {
    items: [
      {
        ...questKey,
        use: {
          target: 'scene',
          consuming: false,
          effects: [
            {
              kind: 'craftRecipe',
              recipes: [
                {
                  ingredients: [{ itemId: 'key', count: 1 }],
                  products: [{ itemId: 'key', count: 1 }],
                },
              ],
            },
          ],
        },
      },
    ],
  })
  await page.render(project)
  await openReferences()
  expect(page.host.textContent).toContain('可安全删除')
  expect(page.host.textContent).toContain('内部引用')
  expect(deleteButton().disabled).toBe(false)
})

test('外部焦点切换 A→B→A 不会恢复旧删除确认', async () => {
  const project = await loadItemAuthoringProject('item-reference-focus', {
    items: [questKey, letter],
  })
  await page.render(project, { focusObjectId: 'key' })
  await act(async () => deleteButton().click())
  expect(page.host.querySelector('.item-delete-confirm')).not.toBeNull()

  await page.render(project, { focusObjectId: 'letter' })
  expect(page.host.querySelector('.ds-object-hero__id')?.textContent).toBe('letter')
  expect(page.host.querySelector('.item-delete-confirm')).toBeNull()
  await page.render(project, { focusObjectId: 'key' })
  expect(page.host.querySelector('.ds-object-hero__id')?.textContent).toBe('key')
  expect(page.host.querySelector('.item-delete-confirm')).toBeNull()
})

test('有引用筛选在索引不可用时保留真实目录和原筛选选择', async () => {
  const project = await loadItemAuthoringProject('item-reference-filter', {
    items: [questKey, letter],
    shops: [{ id: 7, items: ['key'] }],
  })
  await page.render(project)
  const filter = comboboxByAriaLabel(page.host, '按物品能力筛选')
  const ids = () =>
    [...page.host.querySelectorAll('.ds-catalog-row__meta')].map((row) => row.textContent)
  await chooseComboboxOption(filter, '有引用')
  expect(ids()).toEqual(['key'])

  for (const referenceStatus of ['checking', 'current'] as const) {
    await page.render(project, { referenceSnapshot: { referenceStatus } })
    expect(ids()).toEqual(['key', 'letter'])
    expect(filter.textContent).toContain('有引用（待刷新）')
    expect(page.host.textContent).not.toContain('没有匹配项')
  }
  await page.render(project)
  expect(ids()).toEqual(['key'])
})

test('引用页合并实际场景入场与实体触发的指令并传出各自落点', async () => {
  const project = await loadItemAuthoringProject('item-scene-references', {
    items: [questKey],
    startScene: {
      id: 'start',
      mapId: 'start',
      entry: { pos: { col: 6, row: 0, height: 0 }, facing: 'down' },
      hooks: {
        onEnter: {
          initial: 'default',
          variants: {
            default: {
              label: '默认进场行为',
              order: 0,
              flow: {
                kind: 'stages',
                initial: 'start',
                stages: [{ id: 'start', body: [{ kind: 'loseItem', itemId: 'key', count: 1 }] }],
              },
            },
          },
        },
      },
      entities: [
        {
          id: 'merchant',
          sprite: 'hero',
          pos: { col: 7, row: 0, height: 0 },
          behaviors: {
            trigger: {
              greet: {
                label: '交还钥匙',
                order: 0,
                flow: {
                  kind: 'stages',
                  initial: 'start',
                  stages: [{ id: 'start', body: [{ kind: 'giveItem', itemId: 'key', count: 1 }] }],
                },
              },
            },
          },
        },
      ],
    },
  })
  const onOpenReference = vi.fn<(reference: ProjectReferenceEdge) => void>()
  await page.render(project, { onOpenReference })
  expect(page.host.querySelector('.ds-catalog-row')?.textContent).not.toContain('引用 2')
  await openReferences()
  const actions = [
    ...page.host.querySelectorAll<HTMLButtonElement>('.ds-reference-row[data-actionable="true"]'),
  ]
  expect(actions).toHaveLength(2)
  for (const [label, owner] of [
    ['场景 start · 进场脚本 default', { kind: 'scene-hook', slot: 'onEnter', hookId: 'default' }],
    [
      '场景 start · 实体 merchant · 交互脚本 greet',
      { kind: 'entity-behavior', entityId: 'merchant' },
    ],
  ] as const) {
    const action = actions.find((entry) => entry.textContent?.includes(label))
    if (!action) throw new Error(`缺实际引用：${label}`)
    await act(async () => action.click())
    expect(onOpenReference).toHaveBeenLastCalledWith(
      expect.objectContaining({
        locator: expect.objectContaining({
          kind: 'canonical-script',
          reference: expect.objectContaining({
            locator: expect.objectContaining({
              owner: expect.objectContaining({ ...owner, sceneId: 'start' }),
              commandPath: '0',
            }),
          }),
        }),
      }),
    )
  }
})
