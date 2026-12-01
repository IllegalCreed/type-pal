// @vitest-environment jsdom
import type { PoisonDef, SkillData } from '@type-pal/content'
import { act, useSyncExternalStore } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/bitmap-test-port.js'
import type { EditorState } from '../core/edit-session.js'
import { EditSession } from '../core/edit-session.js'
import {
  buildProjectReferenceSnapshot,
  createProjectReferenceIndex,
  type ProjectReferenceEdge,
  type ProjectReferenceIndex,
} from '../core/project-reference.js'
import {
  type CurrentProjectReferenceIndexProvider,
  collectCurrentProjectReferenceIndex,
} from '../core/project-reference-adapters.js'
import {
  buttonByLabel,
  chooseComboboxOption,
  fieldControlByLabel,
  setInputValue,
} from './__tests__/dom-gestures.js'
import { loadPoisonAuthoringProject } from './__tests__/poison-authoring-project.js'
import { setCatalogSearch } from './catalog-controls-test-utils.js'
import { verifyCatalogWorkspace } from './catalog-workspace-test-utils.js'
import { verifyInspectorTabs } from './inspector-tabs-test-utils.js'
import { PoisonTab } from './PoisonTab.js'

const poisons: PoisonDef[] = [
  { id: 1, name: '赤蝎粉', curability: 'common', color: 2, playerTicks: [{ hpDelta: -5 }] },
  { id: 2, name: '无影毒', curability: 'incurable', color: 0 },
]

const poisonSkill: SkillData = {
  id: 'skill-poison',
  name: '万蚁蛀象',
  desc: '',
  cost: {},
  usableOutsideBattle: false,
  target: 'oneEnemy',
  effects: [{ kind: 'applyPoison', poisonId: '1' }],
  animation: { effectSprite: 0 },
}

const emptyReferenceIndex = createProjectReferenceIndex(buildProjectReferenceSnapshot([]))

async function state(): Promise<EditorState> {
  const project = await loadPoisonAuthoringProject({ poisons, skills: [poisonSkill] })
  return project.state
}

function Harness(props: {
  session: EditSession
  focusObjectId?: string
  onOpenReference?: (reference: ProjectReferenceEdge) => void
  referenceIndex?: ProjectReferenceIndex
  referenceStatus?: 'checking' | 'stale' | 'current' | 'failed'
  omitReferenceIndex?: boolean
  getCurrentReferenceIndex?: CurrentProjectReferenceIndexProvider
  onStatusNotice?: (notice: { kind: 'info' | 'error'; message: string } | undefined) => void
}) {
  useSyncExternalStore(
    (callback) => props.session.subscribe(callback),
    () => props.session.getVersion(),
  )
  const current = props.session.getState()
  const referenceIndex = props.omitReferenceIndex
    ? undefined
    : (props.referenceIndex ?? collectCurrentProjectReferenceIndex(current))
  return (
    <PoisonTab
      poisons={current.poisons ?? []}
      items={current.items}
      session={props.session}
      referenceIndex={referenceIndex}
      referenceStatus={props.referenceStatus ?? 'current'}
      getCurrentReferenceIndex={
        props.getCurrentReferenceIndex ?? ((state) => collectCurrentProjectReferenceIndex(state))
      }
      focusObjectId={props.focusObjectId}
      onOpenReference={props.onOpenReference}
      onStatusNotice={props.onStatusNotice}
    />
  )
}

let root: Root
let host: HTMLDivElement

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  installBrowserHardwarePorts()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  try {
    await act(async () => root.unmount())
  } finally {
    host.remove()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  }
})

describe('PoisonTab shared workbench', () => {
  test('相克总览保留第二条通向同一毒的关系', async () => {
    const { state } = await loadPoisonAuthoringProject({
      poisons: [
        { id: 1, name: '第一种毒', curability: 'common', color: 0, counters: 2 },
        { id: 2, name: '目标毒', curability: 'common', color: 0, counters: 3 },
        { id: 3, name: '终点毒', curability: 'common', color: 0 },
        { id: 4, name: '另一解毒来源', curability: 'common', color: 0, counters: 2 },
      ],
    })
    const session = new EditSession(state)
    await act(async () => root.render(<Harness session={session} />))
    await act(async () => buttonByLabel(host, '关系').click())
    const rows = [...host.querySelectorAll<HTMLElement>('.rel-chain')].map((row) =>
      [...row.querySelectorAll('button.rel-poison')].map((button) => button.textContent),
    )
    expect(rows).toContainEqual(['第一种毒', '目标毒', '终点毒'])
    expect(rows).toContainEqual(['另一解毒来源', '目标毒'])
    expect(session.getHistoryVersion()).toBe(0)
  })

  test('毒目录以名称、ID、可解度分槽且不伪造媒体位', async () => {
    const session = new EditSession(await state())
    await act(async () => root.render(<Harness session={session} focusObjectId="1" />))
    verifyCatalogWorkspace(host, '毒目录')

    const rows = [
      ...host.querySelectorAll<HTMLElement>('.ds-catalog-workspace__content .ds-catalog-row'),
    ]
    expect(rows).toHaveLength(2)
    expect(rows.every((row) => row.dataset.leading === 'none')).toBe(true)
    expect(rows[0]!.querySelector('.ds-catalog-row__title')?.textContent).toBe('赤蝎粉')
    expect(rows[0]!.querySelector('.ds-catalog-row__meta')?.textContent).toBe('1')
    expect(rows[0]!.querySelector('.ds-catalog-row__trailing .ds-tag')?.textContent).toBe('常规')
  })

  test('目录搜索覆盖命中、空结果与清空恢复，且不会偷换深链选择', async () => {
    const session = new EditSession(await state())
    await act(async () => root.render(<Harness session={session} focusObjectId="2" />))
    const search = host.querySelector<HTMLInputElement>('input[aria-label="过滤毒"]')!
    expect(host.querySelectorAll('.ds-catalog-row')).toHaveLength(2)

    await setCatalogSearch(search, '赤蝎')
    expect(host.querySelectorAll('.ds-catalog-row')).toHaveLength(1)
    expect(host.querySelector('.ds-catalog-row[data-selected="true"]')).toBeNull()
    expect(host.querySelector('h1')?.textContent).toBe('无影毒')

    await setCatalogSearch(search, '不存在')
    expect(host.querySelectorAll('.ds-catalog-row')).toHaveLength(0)
    await setCatalogSearch(search, '')
    expect(host.querySelectorAll('.ds-catalog-row')).toHaveLength(2)
    expect(host.querySelector('.ds-catalog-row[data-selected="true"]')?.textContent).toContain(
      '无影毒',
    )
  })

  test('检查器使用共享引用/关系/说明 Tab 完整键盘与 ARIA 合同', async () => {
    const session = new EditSession(await state())
    await act(async () => root.render(<Harness session={session} />))
    await verifyInspectorTabs(host, '毒检查器', [/^引用 \d+$/, '关系', '说明'])
  })

  test('可新建、编辑，并由数值 object 深链精确定位', async () => {
    vi.spyOn(window, 'prompt').mockReturnValue('新毒')
    const session = new EditSession(await state())
    await act(async () => root.render(<Harness session={session} focusObjectId="2" />))
    expect(host.querySelector('h1')?.textContent).toBe('无影毒')

    const nameLabel = [...host.querySelectorAll<HTMLLabelElement>('label')].find(
      (candidate) => candidate.textContent?.trim() === '名字',
    )!
    const name = document.getElementById(nameLabel.htmlFor) as HTMLInputElement
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    const historyBefore = session.getHistoryVersion()
    await act(async () => {
      for (let index = 1; index <= 100; index += 1) {
        setter.call(name, `无影毒·改${index}`)
        name.dispatchEvent(new Event('input', { bubbles: true }))
      }
    })
    expect(session.getState().poisons?.find((entry) => entry.id === 2)?.name).toBe('无影毒')
    expect(session.getHistoryVersion()).toBe(historyBefore)
    await act(async () => name.dispatchEvent(new FocusEvent('focusout', { bubbles: true })))
    expect(session.getState().poisons?.find((entry) => entry.id === 2)?.name).toBe('无影毒·改100')
    expect(session.getHistoryVersion()).toBe(historyBefore + 1)

    const create = host.querySelector<HTMLButtonElement>('button[aria-label="新建毒"]')!
    await act(async () => create.click())
    expect(session.getState().poisons?.at(-1)).toMatchObject({ id: 1000, name: '新毒' })
    expect(host.querySelector('h1')?.textContent).toBe('新毒')
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().poisons?.some((entry) => entry.id === 1000)).toBe(false)
  })

  test('共享 Hero/目录/分区，不借用技能页私有布局类', async () => {
    const open = vi.fn()
    const session = new EditSession(await state())
    await act(async () => root.render(<Harness session={session} onOpenReference={open} />))

    expect(host.querySelector('h1')?.textContent).toBe('赤蝎粉')
    expect(host.querySelectorAll('.ds-catalog-row')).toHaveLength(2)
    expect(host.querySelectorAll('.ds-workbench-section').length).toBeGreaterThanOrEqual(3)
    const tickRows = [...host.querySelectorAll<HTMLElement>('.ef-row')]
    expect(tickRows).not.toHaveLength(0)
    expect(tickRows.every((row) => row.classList.contains('ds-repeat-row'))).toBe(true)
    expect(tickRows.every((row) => row.dataset.density === 'compact')).toBe(true)
    expect(host.querySelector('.ds-sequence-index [aria-hidden="true"]')?.textContent).toBe('1')
    expect(host.querySelector('.ds-sequence-index .ds-visually-hidden')?.textContent).toBe(
      '第 1 回合',
    )
    expect(host.querySelector('.skill-form')).toBeNull()
    expect(host.querySelector('.sk-grid')).toBeNull()
    expect(
      [...host.querySelectorAll<HTMLButtonElement>('button')].find(
        (button) => button.textContent === '删除毒',
      )?.disabled,
    ).toBe(true)
    const reference = host.querySelector<HTMLButtonElement>(
      '.ds-reference-list .ds-reference-row[data-actionable="true"]',
    )!
    await act(async () => reference.click())
    expect(open).toHaveBeenCalledWith(
      expect.objectContaining({
        locator: { kind: 'object', object: { kind: 'skill', id: 'skill-poison' } },
      }),
    )
  })

  test('无引用毒可删除并精确撤销', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const session = new EditSession(await state())
    await act(async () => root.render(<Harness session={session} focusObjectId="2" />))
    expect(host.querySelector('h1')?.textContent).toBe('无影毒')
    const remove = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent === '删除毒',
    )!
    await act(async () => remove.click())
    expect(session.getState().poisons?.map((entry) => entry.id)).toEqual([1])
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().poisons?.map((entry) => entry.id)).toEqual([1, 2])
  })

  test('[reorder-family:poison-ticks] 回合 handle 有效移动单命令，同值移动零命令并可 undo/redo', async () => {
    const editorState = await state()
    editorState.poisons = editorState.poisons!.map((poison, index) =>
      index === 0
        ? {
            ...poison,
            playerTicks: [{ hpDelta: -5 }, { hpDelta: -5 }, { hpDelta: -9 }],
            enemyTicks: [{ mpDelta: -2 }, { mpDelta: -4 }],
          }
        : poison,
    )
    const session = new EditSession(editorState)
    await act(async () => root.render(<Harness session={session} focusObjectId="1" />))
    const playerCollection = host.querySelector<HTMLElement>(
      '[data-ds-reorder-adoption="poison/ticks"][data-ds-reorder-scope="poison:1:player-ticks"]',
    )!
    const handle = playerCollection.querySelector<HTMLButtonElement>('[data-ds-reorder-handle]')!
    const sourceToken = handle.dataset.reorderKey
    const rows = () => playerCollection.querySelectorAll<HTMLElement>('[data-ds-reorder-item]')
    await act(async () => {
      for (let index = 0; index < 20; index += 1)
        handle.dispatchEvent(new MouseEvent('pointermove', { bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(session.getHistoryVersion()).toBe(0)
    expect(rows()[0]?.dataset.itemKey).toBe(sourceToken)
    expect(session.getState().poisons?.[0]?.enemyTicks).toEqual([{ mpDelta: -2 }, { mpDelta: -4 }])

    await act(async () => {
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(session.getHistoryVersion()).toBe(1)
    expect(session.getState().poisons?.[0]?.playerTicks).toEqual([
      { hpDelta: -5 },
      { hpDelta: -9 },
      { hpDelta: -5 },
    ])
    expect(rows()[2]?.dataset.itemKey).toBe(sourceToken)
    expect(session.getState().poisons?.[0]?.enemyTicks).toEqual([{ mpDelta: -2 }, { mpDelta: -4 }])
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().poisons?.[0]?.playerTicks).toEqual([
      { hpDelta: -5 },
      { hpDelta: -5 },
      { hpDelta: -9 },
    ])
    await act(async () => expect(session.redo()).toBe(true))
    expect(session.getState().poisons?.[0]?.playerTicks?.[1]).toEqual({ hpDelta: -9 })
    expect(session.getState().poisons?.[0]?.enemyTicks).toEqual([{ mpDelta: -2 }, { mpDelta: -4 }])
  })

  test('[action-group:poison-ticks] 玩家与敌人删除各写一条命令，不污染另一序列并可精确撤销重做', async () => {
    const editorState = await state()
    const playerTicks = [{ hpDelta: -5 }, { hpDelta: -9 }]
    const enemyTicks = [{ mpDelta: -2 }, { mpDelta: -4 }]
    editorState.poisons = editorState.poisons!.map((poison, index) =>
      index === 0 ? { ...poison, playerTicks, enemyTicks } : poison,
    )
    const session = new EditSession(editorState)
    await act(async () => root.render(<Harness session={session} focusObjectId="1" />))

    const collection = (scope: 'player' | 'enemy') =>
      host.querySelector<HTMLElement>(
        `[data-ds-reorder-adoption="poison/ticks"][data-ds-reorder-scope="poison:1:${scope}-ticks"]`,
      )!
    expect(
      collection('player').querySelector<HTMLElement>('.ef-ops.ds-action-group')?.dataset.density,
    ).toBe('compact')
    expect(
      collection('enemy').querySelector<HTMLElement>('.ef-ops.ds-action-group')?.dataset.density,
    ).toBe('compact')
    for (const scope of ['player', 'enemy'] as const) {
      const actions = collection(scope).querySelector<HTMLElement>('.ef-ops.ds-action-group')!
      const buttons = [...actions.querySelectorAll<HTMLButtonElement>('.ds-icon-button')]
      expect(buttons).toHaveLength(3)
      for (const action of buttons) {
        const label = action.getAttribute('aria-label')
        const tooltipId = action.getAttribute('aria-describedby')
        expect(label).toBeTruthy()
        expect(tooltipId).toBeTruthy()
        expect(document.getElementById(tooltipId!)?.textContent).toBe(label)
        expect(action.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
        expect(action.querySelector('svg')?.getAttribute('focusable')).toBe('false')
      }
      expect(buttons[2]?.classList).toContain('ds-icon-button--danger')
    }

    const playerVersion = session.getHistoryVersion()
    await act(async () =>
      collection('player').querySelector<HTMLButtonElement>('[aria-label="删除回合 1"]')!.click(),
    )
    expect(session.getHistoryVersion()).toBe(playerVersion + 1)
    expect(session.getState().poisons?.[0]?.playerTicks).toEqual([{ hpDelta: -9 }])
    expect(session.getState().poisons?.[0]?.enemyTicks).toEqual(enemyTicks)
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().poisons?.[0]?.playerTicks).toEqual(playerTicks)
    expect(session.getState().poisons?.[0]?.enemyTicks).toEqual(enemyTicks)
    await act(async () => expect(session.redo()).toBe(true))
    expect(session.getState().poisons?.[0]?.playerTicks).toEqual([{ hpDelta: -9 }])

    const enemyVersion = session.getHistoryVersion()
    await act(async () =>
      collection('enemy').querySelector<HTMLButtonElement>('[aria-label="删除回合 1"]')!.click(),
    )
    expect(session.getHistoryVersion()).toBe(enemyVersion + 1)
    expect(session.getState().poisons?.[0]?.playerTicks).toEqual([{ hpDelta: -9 }])
    expect(session.getState().poisons?.[0]?.enemyTicks).toEqual([{ mpDelta: -4 }])
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().poisons?.[0]?.playerTicks).toEqual([{ hpDelta: -9 }])
    expect(session.getState().poisons?.[0]?.enemyTicks).toEqual(enemyTicks)
    await act(async () => expect(session.redo()).toBe(true))
    expect(session.getState().poisons?.[0]?.enemyTicks).toEqual([{ mpDelta: -4 }])
  })

  test('引用快照未就绪时 fail-closed，失败与过期状态不伪装成零引用', async () => {
    const session = new EditSession(await state())
    await act(async () =>
      root.render(
        <Harness
          session={session}
          focusObjectId="2"
          referenceIndex={emptyReferenceIndex}
          referenceStatus="stale"
        />,
      ),
    )
    const remove = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent === '删除毒',
    )!
    expect(remove.disabled).toBe(true)
    expect(remove.title).toContain('仍在检查')
    expect(host.querySelector('.ds-reference-panel')?.getAttribute('data-state')).toBe('partial')
    expect(host.textContent).toContain('数量未知')

    await act(async () =>
      root.render(
        <Harness
          session={session}
          focusObjectId="2"
          referenceIndex={emptyReferenceIndex}
          referenceStatus="failed"
        />,
      ),
    )
    expect(host.querySelector('.ds-reference-panel')?.getAttribute('data-state')).toBe('error')
    expect(host.textContent).toContain('无法完成引用检查')
  })

  test('checking 与 current-without-index 同样使用 unknown 并禁用删除', async () => {
    const session = new EditSession(await state())
    await act(async () =>
      root.render(
        <Harness
          session={session}
          focusObjectId="2"
          referenceIndex={emptyReferenceIndex}
          referenceStatus="checking"
        />,
      ),
    )
    expect(host.querySelector('.ds-reference-panel')?.getAttribute('data-state')).toBe('loading')
    expect(host.textContent).toContain('数量未知')
    expect(
      [...host.querySelectorAll<HTMLButtonElement>('button')].find(
        (button) => button.textContent === '删除毒',
      )?.disabled,
    ).toBe(true)

    await act(async () =>
      root.render(<Harness session={session} focusObjectId="2" omitReferenceIndex />),
    )
    expect(host.querySelector('.ds-reference-panel')?.getAttribute('data-state')).toBe('error')
    expect(host.textContent).toContain('数量未知')
  })

  test('self poison relation remains visible without self-locking deletion', async () => {
    const current = await state()
    current.skills = []
    current.poisons = [{ id: 1, name: '自指毒', curability: 'common', color: 0, counters: 1 }]
    const session = new EditSession(current)
    await act(async () => root.render(<Harness session={session} focusObjectId="1" />))
    const remove = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent === '删除毒',
    )!
    expect(remove.disabled).toBe(false)
  })

  test('派生索引漏掉当前引用时，删除命令仍同步重验并阻断', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const session = new EditSession(await state())
    const notices = vi.fn()
    await act(async () =>
      root.render(
        <Harness
          session={session}
          focusObjectId="1"
          referenceIndex={emptyReferenceIndex}
          referenceStatus="current"
          onStatusNotice={notices}
        />,
      ),
    )
    const remove = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent === '删除毒',
    )!
    expect(remove.disabled).toBe(false)
    await act(async () => remove.click())
    expect(session.getState().poisons?.some((entry) => entry.id === 1)).toBe(true)
    expect(notices).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'error', message: expect.stringContaining('1 处引用') }),
    )
  })

  test('live oracle 失败时保留毒并显示具体错误', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const session = new EditSession(await state())
    const notices = vi.fn()
    await act(async () =>
      root.render(
        <Harness
          session={session}
          focusObjectId="2"
          getCurrentReferenceIndex={() => {
            throw new Error('oracle down')
          }}
          onStatusNotice={notices}
        />,
      ),
    )
    const remove = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent === '删除毒',
    )!
    await act(async () => remove.click())
    expect(session.getState().poisons?.some((entry) => entry.id === 2)).toBe(true)
    expect(notices).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'error', message: expect.stringContaining('oracle down') }),
    )
  })

  test('可解度提交为独立作者修改，撤销恢复原层级', async () => {
    const session = new EditSession(await state())
    await act(async () => root.render(<Harness session={session} />))
    await chooseComboboxOption(fieldControlByLabel<HTMLButtonElement>(host, '可解度'), '剧毒')
    expect(session.getState().poisons?.[0]?.curability).toBe('severe')
    expect(session.getHistoryVersion()).toBe(1)
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().poisons?.[0]?.curability).toBe('common')
  })

  test('染色提交色号，清空恢复默认值，撤销恢复上次输入', async () => {
    const session = new EditSession(await state())
    await act(async () => root.render(<Harness session={session} />))
    const color = fieldControlByLabel<HTMLInputElement>(host, '染色#')
    await setInputValue(color, '7')
    expect(session.getState().poisons?.[0]?.color).toBe(7)
    expect(session.getHistoryVersion()).toBe(1)
    await setInputValue(color, '')
    expect(session.getState().poisons?.[0]?.color).toBe(0)
    expect(session.getHistoryVersion()).toBe(2)
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().poisons?.[0]?.color).toBe(7)
  })

  test('作者名称拒绝空白草稿，保留值和历史', async () => {
    const session = new EditSession(await state())
    await act(async () => root.render(<Harness session={session} />))
    const name = fieldControlByLabel<HTMLInputElement>(host, '名字')
    await setInputValue(name, '   ')
    expect(session.getState().poisons?.[0]?.name).toBe('赤蝎粉')
    expect(session.getHistoryVersion()).toBe(0)
    expect(name.getAttribute('aria-invalid')).toBe('true')
  })

  test('关系编辑记录两种实际删除阻断，撤销分别移除各自的来源', async () => {
    const session = new EditSession(await state())
    await act(async () => root.render(<Harness session={session} />))
    const impacts = () => {
      const index = collectCurrentProjectReferenceIndex(session.getState())
      return index.deletionImpact({ kind: 'poison', id: '2' }).blockers
    }
    expect(impacts()).toEqual([])
    await chooseComboboxOption(fieldControlByLabel<HTMLButtonElement>(host, '致死配对'), '无影毒')
    await chooseComboboxOption(fieldControlByLabel<HTMLButtonElement>(host, '所克之毒'), '无影毒')
    expect(session.getState().poisons?.[0]).toMatchObject({ lethalWith: 2, counters: 2 })
    expect(impacts()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          locator: { kind: 'object', object: { kind: 'poison', id: '1' } },
          relation: { kind: 'battle-data-use', target: 'poison', use: 'poison-lethal-pair' },
        }),
        expect.objectContaining({
          locator: { kind: 'object', object: { kind: 'poison', id: '1' } },
          relation: { kind: 'battle-data-use', target: 'poison', use: 'poison-counter' },
        }),
      ]),
    )
    expect(impacts()).toHaveLength(2)
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().poisons?.[0]).not.toHaveProperty('counters')
    expect(impacts()).toHaveLength(1)
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().poisons?.[0]).not.toHaveProperty('lethalWith')
    expect(impacts()).toEqual([])
  })

  test('关系总览显示单向致死风险和真实闭环，点击节点只切换选择', async () => {
    const project = await loadPoisonAuthoringProject({
      poisons: [
        { id: 1, name: '赤蝎粉', curability: 'common', color: 0, lethalWith: 2, counters: 2 },
        { id: 2, name: '孔雀胆', curability: 'common', color: 0, counters: 3 },
        { id: 3, name: '断肠草', curability: 'common', color: 0, counters: 1 },
      ],
    })
    const session = new EditSession(project.state)
    await act(async () => root.render(<Harness session={session} />))
    await act(async () => buttonByLabel(host, '关系').click())
    const pairs = [...host.querySelectorAll<HTMLElement>('.rel-line:not(.rel-chain)')]
    expect(pairs.map((pair) => pair.querySelector('.rel-warn')?.textContent?.trim())).toEqual([
      '⚠ 不对称',
    ])
    const chains = [...host.querySelectorAll<HTMLElement>('.rel-chain')]
    expect(chains).toHaveLength(1)
    const orderedPoisons = [...chains[0]!.querySelectorAll('button.rel-poison')]
    expect(orderedPoisons.map((button) => button.textContent)).toEqual([
      '赤蝎粉',
      '孔雀胆',
      '断肠草',
    ])
    expect(chains[0]!.querySelector('[title="首尾闭环"]')).not.toBeNull()
    await act(async () => buttonByLabel(chains[0]!, '断肠草').click())
    expect(host.querySelector('h1')?.textContent).toBe('断肠草')
    expect(session.getHistoryVersion()).toBe(0)
  })
})
