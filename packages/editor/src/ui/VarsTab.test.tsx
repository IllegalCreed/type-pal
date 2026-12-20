// @vitest-environment jsdom
import { act, useState, useSyncExternalStore } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import {
  applyHistoryAction,
  buttonByText,
  clickButtonByText,
  controlByLabel,
  inputByLabel,
  pickCombobox,
  typeDraft,
} from '../__tests__/form-gestures.js'
import { unmountHost } from '../__tests__/react-host-cleanup.js'
import { loadBlankCommandProject } from '../core/__tests__/blank-command-project.js'
import { type EditorState, EditSession } from '../core/edit-session.js'
import type { EditorDerivedStatus } from '../core/editor-derived-contract.js'
import {
  type CurrentProjectReferenceIndexProvider,
  collectCurrentProjectReferenceIndex,
} from '../core/project-reference-adapters.js'
import type { ScriptEditorState } from '../core/script-editor.js'
import { clickCheckboxByLabel } from './__tests__/dom-gestures.js'
import { setCatalogSearch } from './catalog-controls-test-utils.js'
import { verifyCanonicalObjectWorkspace } from './object-workspace-test-utils.js'
import { VarsTab } from './VarsTab.js'

const canonicalReferences: ScriptEditorState = {
  scenes: [],
  items: [],
  sharedScripts: {
    quest: {
      name: '开始任务',
      self: 'none',
      body: [
        { kind: 'setFlag', flag: 'quest.started', value: true },
        { kind: 'setVar', var: 'missing.value', value: 2 },
        { kind: 'setFlag', flag: 'constructor', value: true },
        {
          kind: 'branch',
          cond: { kind: 'var', var: 'score.total', op: '>=', value: 1 },
          then: [{ kind: 'wait', ms: 20 }],
        },
      ],
    },
  },
}

function state(blank: EditorState): EditorState {
  return {
    ...blank,
    worldVariables: {
      'quest.started': {
        kind: 'flag',
        name: '任务已开始',
        description: '主线任务',
        initial: false,
      },
      'score.total': {
        kind: 'number',
        name: '总分',
        description: '累计分数',
        initial: 0,
      },
      unused: { kind: 'flag', name: '未使用', description: '', initial: true },
    },
  }
}

let root: Root
let host: HTMLDivElement
let session: EditSession

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('Blob', (await new Response().blob()).constructor)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  const blank = await loadBlankCommandProject('world-variables-panel')
  session = new EditSession(state(blank.state))
  vi.stubGlobal(
    'confirm',
    vi.fn(() => true),
  )
})

afterEach(async () => {
  try {
    await unmountHost({ root, host })
  } finally {
    vi.unstubAllGlobals()
  }
})

function Variables(props: {
  session: EditSession
  initialFocus?: string
  status: EditorDerivedStatus
  currentIndex: CurrentProjectReferenceIndexProvider
}) {
  const { session } = props
  useSyncExternalStore(
    (notify) => session.subscribe(notify),
    () => session.getVersion(),
  )
  const [focus, setFocus] = useState(props.initialFocus)
  const state = session.getState()
  return (
    <VarsTab
      variables={state.worldVariables ?? {}}
      referenceIndex={collectCurrentProjectReferenceIndex(state, canonicalReferences)}
      referenceStatus={props.status}
      getCurrentReferenceIndex={props.currentIndex}
      session={session}
      focusObjectId={focus}
      onObjectFocus={setFocus}
    />
  )
}

async function render(
  initialFocus?: string,
  status: EditorDerivedStatus = 'current',
  currentIndex: CurrentProjectReferenceIndexProvider = collectCurrentProjectReferenceIndex,
): Promise<void> {
  await act(async () =>
    root.render(
      <Variables
        session={session}
        initialFocus={initialFocus}
        status={status}
        currentIndex={currentIndex}
      />,
    ),
  )
}

async function openNewVariable(id: string, name: string) {
  await clickButtonByText(host, '新建变量')
  await typeDraft(inputByLabel(host, '稳定 ID'), id)
  await typeDraft(inputByLabel(host, '显示名称'), name)
}

describe('VarsTab world variable workbench', () => {
  test('新建数值项和修改初值分两次提交，分别撤销到初始值和未登记', async () => {
    await render()
    const version = session.getHistoryVersion()
    const score = () => session.getState().worldVariables?.['score.bonus']
    await openNewVariable('score.bonus', '奖励分')
    await pickCombobox(controlByLabel(host, '类型'), '数值（number）')
    expect(score()).toBeUndefined()
    await clickButtonByText(host, '创建变量')
    expect(score()).toEqual({ kind: 'number', name: '奖励分', description: '', initial: 0 })
    expect(session.getHistoryVersion()).toBe(version + 1)
    expect(host.querySelector('.ds-object-hero__title')?.textContent).toBe('奖励分')
    const value = inputByLabel(host, '初始数值')
    await typeDraft(value, '-12')
    expect(score()?.initial).toBe(0)
    await act(async () => value.blur())
    expect(score()?.initial).toBe(-12)
    expect(session.getHistoryVersion()).toBe(version + 2)
    expect(await applyHistoryAction(session, 'undo')).toBe(true)
    expect(score()?.initial).toBe(0)
    expect(await applyHistoryAction(session, 'undo')).toBe(true)
    expect(score()).toBeUndefined()
  })

  test('重复 ID 不覆盖原定义，保留前缀由命令明确报错，两者均无撤销记录', async () => {
    await render()
    const before = structuredClone(session.getState().worldVariables)
    await openNewVariable('quest.started', '重复名')
    await clickButtonByText(host, '创建变量')
    expect(host.querySelector('[role="alert"]')).toBeNull()
    expect(session.getState().worldVariables).toEqual(before)
    await openNewVariable('sys:engine', '系统变量')
    await clickButtonByText(host, '创建变量')
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(
      'worldVariable.id: sys: 命名空间保留给引擎',
    )
    expect(session.getState().worldVariables).toEqual(before)
    expect(session.getHistoryVersion()).toBe(0)
    expect(session.canUndo()).toBe(false)
  })

  test('开关单击即写入布尔值，撤销恢复关闭', async () => {
    await render('quest.started')
    expect(host.querySelector('input[type="number"]')).toBeNull()
    await clickCheckboxByLabel(host, '新开局时开启')
    const initial = () => session.getState().worldVariables?.['quest.started']?.initial
    expect(initial()).toBe(true)
    expect(await applyHistoryAction(session, 'undo')).toBe(true)
    expect(initial()).toBe(false)
  })

  test('selected、creating 与 empty 共用唯一 canonical main owner', async () => {
    await render()
    const selected = verifyCanonicalObjectWorkspace(host, '世界变量工作区')
    expect(selected.content.querySelector('.world-variable-readonly-grid')).not.toBeNull()

    const createTrigger = host.querySelector<HTMLButtonElement>('button[aria-label="新建变量"]')!
    await act(async () => {
      createTrigger.focus()
      createTrigger.click()
    })
    const creating = verifyCanonicalObjectWorkspace(host, '世界变量工作区', { hero: false })
    expect(creating.content).toBe(selected.content)
    expect(creating.content.querySelector('.world-variable-create-card')).not.toBeNull()
    expect(document.activeElement).toBe(creating.content.querySelector('input'))

    await act(async () => root.unmount())
    root = createRoot(host)
    session = new EditSession({ ...session.getState(), worldVariables: {} })
    await render()
    const empty = verifyCanonicalObjectWorkspace(host, '世界变量工作区', { hero: false })
    expect(empty.content.textContent).toContain('建立第一条变量定义')
  })

  test('引用快照过期时禁删，current canonical 新引用仍在命令边界阻断', async () => {
    await render('unused', 'stale')
    const deleteButton = buttonByText(host, '删除变量')
    expect(deleteButton.disabled).toBe(true)
    expect(deleteButton.title).toContain('引用仍在检查')

    const canonical: ScriptEditorState = {
      scenes: [],
      items: [],
      sharedScripts: {
        live: {
          name: '当前变量写入',
          self: 'none',
          body: [{ kind: 'setFlag', flag: 'unused', value: true }],
        },
      },
    }
    await render('unused', 'current', (state) =>
      collectCurrentProjectReferenceIndex(state, canonical),
    )
    const currentDelete = buttonByText(host, '删除变量')
    expect(currentDelete.disabled).toBe(false)
    await act(async () => currentDelete.click())
    expect(session.getState().worldVariables).toHaveProperty('unused')
    expect(host.textContent).toContain('仍有 1 处引用')
  })

  test('groups definitions by type, searches metadata and exposes undeclared diagnostics', async () => {
    await render()
    expect(host.querySelector('.ds-list-header__count')?.textContent).toBe('3 项')
    expect(host.textContent).toContain('开关')
    expect(host.textContent).toContain('数值')
    expect(host.textContent).toContain('未登记引用')
    expect(host.textContent).toContain('missing.value')
    const variableRows = [
      ...host.querySelectorAll<HTMLElement>('.world-variable-catalog .ds-catalog-row'),
    ]
    const rowByTitle = (title: string) =>
      variableRows.find(
        (row) => row.querySelector('.ds-catalog-row__title')?.textContent === title,
      )!
    expect(rowByTitle('任务已开始').dataset.leading).toBe('none')
    expect(rowByTitle('missing.value').dataset.leading).toBe('none')
    const search = host.querySelector<HTMLInputElement>('input[aria-label="搜索变量"]')!
    await setCatalogSearch(search, '累计分数')
    expect(host.querySelector('.world-variable-catalog')?.textContent).toContain('总分')
    expect(host.querySelector('.world-variable-catalog')?.textContent).not.toContain('任务已开始')
  })

  test('renders identity once in the hero, edits metadata through a command and groups references', async () => {
    await render('quest.started')
    expect(host.querySelector('.ds-object-hero__title')?.textContent).toBe('任务已开始')
    expect(host.querySelectorAll('.ds-object-hero__id')).toHaveLength(1)
    const hero = host.querySelector<HTMLElement>('.ds-object-hero')!
    expect(hero.dataset.hasMedia).toBe('false')
    expect(hero.querySelector('.ds-object-hero__media')).toBeNull()
    expect(hero.textContent).not.toMatch(/[⚑№]/u)
    expect(host.querySelector('.world-variable-reference-panel')?.textContent).toContain('写入')
    const name = inputByLabel(host, '显示名称')
    await typeDraft(name, '任务开始状态')
    expect(session.getState().worldVariables?.['quest.started']?.name).toBe('任务已开始')
    await act(async () => name.blur())
    expect(session.getState().worldVariables?.['quest.started']?.name).toBe('任务开始状态')
    expect(await applyHistoryAction(session, 'undo')).toBe(true)
    expect(session.getState().worldVariables?.['quest.started']?.name).toBe('任务已开始')
  })

  test('moves focus between unchanged metadata fields without creating a history entry', async () => {
    await render('quest.started')
    const name = inputByLabel(host, '显示名称')
    const description = host.querySelector<HTMLTextAreaElement>('.ds-textarea')!
    const historyVersion = session.getHistoryVersion()

    await act(async () => {
      name.focus()
      description.focus()
    })

    expect(document.activeElement).toBe(description)
    expect(session.getHistoryVersion()).toBe(historyVersion)
    expect(session.isDirty()).toBe(false)
  })

  test('deletes only a zero-reference definition and can undo it', async () => {
    await render('unused')
    const deleteButton = buttonByText(host, '删除变量')
    expect(deleteButton.disabled).toBe(false)
    await act(async () => deleteButton.click())
    expect(session.getState().worldVariables).not.toHaveProperty('unused')
    expect(await applyHistoryAction(session, 'undo')).toBe(true)
    expect(session.getState().worldVariables).toHaveProperty('unused')
  })

  test('falls back from a stale deep link instead of showing the empty-registry prompt', async () => {
    await render('missing.variable')
    expect(host.querySelector('.ds-object-hero__title')?.textContent).toBe('任务已开始')
    expect(host.textContent).not.toContain('建立第一条变量定义')
  })

  test('a missing declared key remains a usable undeclared reference before creation and after undo', async () => {
    await render('constructor')
    const title = () => host.querySelector('.ds-object-hero__title')?.textContent
    expect(title()).toBe('任务已开始')
    const row = [...host.querySelectorAll<HTMLButtonElement>('button.ds-catalog-row')].find(
      (item) => item.querySelector('.ds-catalog-row__title')?.textContent === 'constructor',
    )
    expect(row?.textContent).toContain('创建定义')
    await act(async () => row!.click())
    const create = buttonByText(host, '创建变量')
    await act(async () => create.click())
    expect(Object.hasOwn(session.getState().worldVariables ?? {}, 'constructor')).toBe(true)
    expect(title()).toBe('constructor')

    expect(await applyHistoryAction(session, 'undo')).toBe(true)
    expect(title()).toBe('任务已开始')
  })
})
