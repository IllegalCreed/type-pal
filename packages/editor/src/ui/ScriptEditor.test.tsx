// @vitest-environment jsdom

import {
  type AuthorCommand,
  type AuthorSceneDef,
  type AuthorScriptFlow,
  checkAuthorCommands,
  RUNTIME_COMMAND_KINDS,
  type SceneDef,
  validateAuthorScenes,
} from '@type-pal/content'
import { act, useState, useSyncExternalStore } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, onTestFinished, test, vi } from 'vitest'
import { ScriptEditSession, UpdateSharedScriptCommand } from '../core/script-editor.js'
import { chooseComboboxOption, comboboxByAriaLabel } from './__tests__/dom-gestures.js'
import { createScriptEditorHost, openCombobox } from './__tests__/script-editor-host.js'
import { summaryContext } from './__tests__/script-summary-context.js'
import {
  AUTHOR_COMMAND_PRESENTATION,
  CanonicalHostileOnLoseEditor,
  CanonicalScriptBodyEditor,
  type CanonicalScriptEditorContext,
  CanonicalScriptFlowEditor,
  removeTriggerStage,
} from './ScriptEditor.js'

function watchScrolling() {
  const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView')
  const scroll = vi.fn()
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: scroll,
  })
  onTestFinished(() => {
    if (original) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', original)
    else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView')
  })
  return scroll
}

describe('ScriptEditor 步骤、正文和草稿归属', () => {
  test('single-step details choose completion or repetition without manufacturing another step', async () => {
    const { host, root } = createScriptEditorHost()
    let saved: AuthorScriptFlow | undefined
    function Harness() {
      const [flow, setFlow] = useState<AuthorScriptFlow>({
        kind: 'stages',
        initial: 'complete',
        stages: [{ id: 'complete', body: [{ kind: 'giveMoney', delta: 7 }] }],
      })
      return (
        <CanonicalScriptFlowEditor
          flow={flow}
          onChange={(next) => {
            saved = next
            setFlow(next)
            return true
          }}
        />
      )
    }
    await act(async () => root.render(<Harness />))
    expect(host.querySelectorAll('.canonical-stage-tabs > .canonical-stage-card')).toHaveLength(1)
    expect(host.querySelector('.canonical-stage-single-summary')).toBeNull()
    const card = host.querySelector<HTMLButtonElement>('.canonical-stage-card-select')!
    expect(card.getAttribute('aria-label')).toBe('步骤 1，1 条指令，首次运行，下次仍执行当前步骤')
    expect(card.getAttribute('aria-pressed')).toBe('true')
    await act(async () => card.click())
    expect(saved).toBeUndefined()
    const details = host.querySelector<HTMLButtonElement>('.canonical-stage-card-details')!
    await act(async () => details.click())
    expect(host.querySelector('[role="dialog"]')?.getAttribute('aria-label')).toBe('步骤 1 · 详情')
    expect(
      [...host.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
        (candidate) => candidate.textContent === '删除步骤',
      )?.disabled,
    ).toBe(true)
    const choose = async (label: string) => {
      const nextLabel = [
        ...document.querySelectorAll<HTMLLabelElement>('[role="dialog"] label'),
      ].find((candidate) => candidate.textContent === '下次运行')!
      const control = document.getElementById(nextLabel.htmlFor)!
      await act(async () => control.click())
      const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
        (candidate) => candidate.textContent === label,
      )!
      expect(option).toBeDefined()
      await act(async () => option.click())
    }
    await choose('本方案完成，不再执行')
    expect(saved).toMatchObject({ stages: [{ id: 'complete', next: { kind: 'complete' } }] })
    if (saved?.kind !== 'stages') throw new Error('flow fixture')
    expect(saved.stages).toHaveLength(1)
    expect(host.querySelector('.canonical-stage-card')?.textContent).toContain(
      '本方案完成，不再执行',
    )
    await choose('仍执行当前步骤')
    expect(saved.stages[0]?.next).toBeUndefined()
    expect(host.querySelectorAll('.canonical-stage-card')).toHaveLength(1)
    expect(host.querySelector('.canonical-stage-card')?.textContent).toContain('下次仍执行当前步骤')
  })

  test('names a selected step through a draft field without changing playback identity or commands', async () => {
    const { host, root } = createScriptEditorHost()
    const original: AuthorScriptFlow = {
      kind: 'stages',
      initial: 'first',
      stages: [
        { id: 'first', label: '接待', body: [{ kind: 'giveMoney', delta: 7 }], next: 'repeat' },
        { id: 'repeat', label: '接待', body: [{ kind: 'wait', ms: 20 }] },
      ],
    }
    let saved: AuthorScriptFlow = original
    const changes = vi.fn()
    const selected = vi.fn()
    function Harness() {
      const [flow, setFlow] = useState<AuthorScriptFlow>(original)
      return (
        <CanonicalScriptFlowEditor
          ownerLabel="客栈接待"
          flow={flow}
          onSelectPreviewCursor={selected}
          onChange={(next) => {
            saved = next
            changes(next)
            setFlow(next)
            return true
          }}
        />
      )
    }
    await act(async () => root.render(<Harness />))
    const cards = host.querySelectorAll<HTMLButtonElement>('.canonical-stage-card-select')
    expect(cards[0]?.querySelector('.canonical-stage-card-name')?.textContent).toBe('接待')
    expect(cards[1]?.getAttribute('aria-label')).toContain('步骤 2 · 接待')
    await act(async () => cards[1]!.click())
    expect(selected).toHaveBeenLastCalledWith({ kind: 'stage', stage: 'repeat' })
    await act(async () =>
      host
        .querySelector<HTMLButtonElement>(
          '.canonical-stage-card.active .canonical-stage-card-details',
        )!
        .click(),
    )
    const input = host.querySelector<HTMLInputElement>('input[aria-label="步骤名称"]')!
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    const typeName = async (value: string) => {
      await act(async () => {
        setValue.call(input, value)
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })
    }
    await typeName('  复读：提醒招呼客人  ')
    expect(changes).not.toHaveBeenCalled()
    await act(async () =>
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })),
    )
    expect(changes).toHaveBeenCalledOnce()
    if (saved.kind !== 'stages') throw new Error('expected stages')
    expect(saved.stages[1]?.label).toBe('复读：提醒招呼客人')
    expect(saved.stages.map(({ label: _label, ...stage }) => stage)).toEqual(
      original.stages.map(({ label: _label, ...stage }) => stage),
    )
    expect(host.querySelector('[role="dialog"]')?.getAttribute('aria-label')).toBe(
      '步骤 2 · 复读：提醒招呼客人 · 详情',
    )
    await typeName('取消此名称')
    await act(async () =>
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
    )
    expect(changes).toHaveBeenCalledOnce()
    expect(input.value).toBe('复读：提醒招呼客人')
    await typeName('  ')
    await act(async () =>
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })),
    )
    expect(saved.stages[1]).not.toHaveProperty('label')
    expect(host.querySelector('[role="dialog"]')?.getAttribute('aria-label')).toBe('步骤 2 · 详情')
    expect(selected).toHaveBeenLastCalledWith({ kind: 'stage', stage: 'repeat' })
  })

  test('keeps a zero-command single step visible without creating or rewriting author data', async () => {
    const { host, root } = createScriptEditorHost()
    const onChange = vi.fn()
    const flow: AuthorScriptFlow = {
      kind: 'stages',
      initial: 'empty',
      stages: [{ id: 'empty', body: [], next: { kind: 'complete' } }],
    }
    await act(async () =>
      root.render(<CanonicalScriptFlowEditor flow={flow} onChange={onChange} />),
    )
    expect(host.querySelectorAll('.canonical-stage-card')).toHaveLength(1)
    expect(host.querySelector('.canonical-stage-card-select')?.getAttribute('aria-label')).toBe(
      '步骤 1，0 条指令，首次运行，本方案完成，不再执行',
    )
    expect(host.querySelector('.canonical-stage-card-details')?.textContent).toBe('步骤详情')
    expect(onChange).not.toHaveBeenCalled()
    expect(flow.stages).toEqual([{ id: 'empty', body: [], next: { kind: 'complete' } }])
  })

  test('has an author-facing Chinese name for every enabled canonical command kind', () => {
    const enabled = Object.entries(RUNTIME_COMMAND_KINDS)
      .filter(([, value]) => value)
      .map(([kind]) => kind)
      .sort()
    expect(Object.keys(AUTHOR_COMMAND_PRESENTATION).sort()).toEqual(
      [...enabled, 'grantReward'].sort(),
    )
    for (const [kind, [, label]] of Object.entries(AUTHOR_COMMAND_PRESENTATION)) {
      expect(label).not.toBe(kind)
      expect(label).toMatch(/[\u3400-\u9fff]/)
    }
  })

  test('renders command rows in the existing Chinese script-tree language', () => {
    const html = renderToStaticMarkup(
      <CanonicalScriptBodyEditor
        body={[
          { kind: 'teleportParty', pos: { col: 1, row: 2, height: 0 } },
          { kind: 'setPartyFacing', facing: 'right' },
          {
            kind: 'moveEntity',
            target: { scene: 's001', entity: 'e1' },
            to: { col: 3, row: 4, height: 0 },
            speed: 'normal',
          },
          {
            kind: 'selectSceneHooks',
            scene: 's001',
            selection: { onEnter: { kind: 'disabled' } },
          },
        ]}
        onChange={() => {}}
      />,
    )

    expect(html).toContain('队伍瞬移')
    expect(html).toContain('队伍转向')
    expect(html).toContain('e1 走到')
    expect(html).toContain('切换场景脚本')
    expect(html).not.toContain('teleportParty')
    expect(html).not.toContain('setPartyFacing')
    expect(html).not.toContain('selectSceneHooks')
  })

  test('插入嵌套样例后更改跟随名单不改原共享脚本', async () => {
    const { host, root } = createScriptEditorHost()
    const context = summaryContext()
    const example: AuthorCommand = { kind: 'setFollowers', sprites: ['hero'] }
    context.state.sharedScripts = {
      tour: { name: '进门', self: 'none', body: [{ kind: 'repeat', count: 2, body: [example] }] },
    }
    const onChange = vi.fn<(commands: AuthorCommand[]) => void>()
    await act(async () =>
      root.render(<CanonicalScriptBodyEditor body={[]} context={context} onChange={onChange} />),
    )
    await act(async () =>
      [...host.querySelectorAll('button')]
        .find((button) => button.textContent?.includes('添加指令'))!
        .click(),
    )
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[data-command-kinds="setFollowers"]')!.click(),
    )
    const body = onChange.mock.calls[0]?.[0]
    checkAuthorCommands(body, '插入样例')
    expect(body).toEqual([{ kind: 'setFollowers', sprites: ['hero'] }])
    const inserted = body?.[0]
    if (inserted?.kind !== 'setFollowers') throw new Error('未插入跟随者指令')
    inserted.sprites.splice(0)
    expect(example.sprites).toEqual(['hero'])
  })

  test('keeps the command list full width and edits or inserts through dialogs', async () => {
    const { host, root } = createScriptEditorHost()
    const onChange = vi.fn()
    await act(async () =>
      root.render(
        <CanonicalScriptBodyEditor
          body={[{ kind: 'setFlag', flag: 'opened', value: true }]}
          onChange={onChange}
        />,
      ),
    )

    expect(host.querySelector('.canonical-script-properties')).toBeNull()
    expect(host.querySelector('[role="dialog"]')).toBeNull()

    const row = host.querySelector<HTMLElement>('.cmd-row')!
    expect(row.getAttribute('role')).toBe('treeitem')
    expect(row.tabIndex).toBe(0)
    expect(row.querySelector('[aria-label="编辑"]')).not.toBeNull()
    for (const button of row.querySelectorAll('.canonical-script-row-actions button'))
      expect(button.textContent).toBe('')
    await act(async () =>
      row.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true })),
    )
    expect(row.classList.contains('sel')).toBe(true)
    expect(host.querySelector('[role="dialog"]')).toBeNull()
    await act(async () =>
      row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })),
    )
    expect(host.querySelector('[role="dialog"]')?.getAttribute('aria-label')).toContain('编辑')
    expect(
      [...host.querySelectorAll<HTMLInputElement>('input')].some(
        (candidate) => candidate.value === 'opened',
      ),
    ).toBe(true)

    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="关闭"]')!.click())
    await act(async () =>
      [...host.querySelectorAll<HTMLButtonElement>('button')]
        .find((candidate) => candidate.textContent?.includes('添加指令'))!
        .click(),
    )
    expect(host.querySelector('[role="dialog"]')?.getAttribute('aria-label')).toBe('添加指令')
    expect(host.textContent).toContain('常用指令')
    const insertKinds = new Set(
      [...host.querySelectorAll<HTMLButtonElement>('[data-command-kinds]')].flatMap((button) =>
        (button.dataset.commandKinds ?? '').split(',').filter(Boolean),
      ),
    )
    const enabledKinds = Object.entries(RUNTIME_COMMAND_KINDS)
      .filter(
        ([kind, enabled]) =>
          enabled &&
          !['holdScreen', 'revealScreen', 'finishStep', 'breakLoop', 'continueLoop'].includes(kind),
      )
      .map(([kind]) => kind)
    expect([...insertKinds].sort()).toEqual([...enabledKinds, 'grantReward'].sort())
    const unavailableShared = host.querySelector<HTMLButtonElement>(
      '[data-command-kinds="callScript"]',
    )
    expect(unavailableShared?.disabled).toBe(true)
    expect(unavailableShared?.textContent).toContain('请先在“剧情 → 脚本库”创建')
  })

  test('[reorder-family:script-siblings] nested reorder follows locally, then external undo/redo clears path identity', async () => {
    const { host, root } = createScriptEditorHost()
    const initial: AuthorCommand[] = [
      {
        kind: 'branch',
        cond: { kind: 'flag', flag: 'open', is: true },
        then: [
          { kind: 'wait', ms: 100 },
          { kind: 'wait', ms: 200 },
        ],
      },
    ]
    let restoreInitial = (): void => undefined
    let restoreMoved = (): void => undefined
    let movedSnapshot: AuthorCommand[] | undefined
    const changes = vi.fn()
    function Harness() {
      const [body, setBody] = useState<AuthorCommand[]>(() => structuredClone(initial))
      restoreInitial = () => setBody(structuredClone(initial))
      restoreMoved = () => {
        if (movedSnapshot) setBody(structuredClone(movedSnapshot))
      }
      return (
        <CanonicalScriptBodyEditor
          body={body}
          onChange={(next) => {
            movedSnapshot = next
            changes(next)
            setBody(next)
          }}
        />
      )
    }

    await act(async () => root.render(<Harness />))
    const first = host.querySelector<HTMLElement>('[data-command-path="0/then/0"]')!
    await act(async () => first.click())
    await act(async () => first.querySelector<HTMLButtonElement>('[aria-label^="下移"]')!.click())
    expect(changes).toHaveBeenCalledOnce()
    expect(host.querySelector('[data-command-path="0/then/1"]')?.classList.contains('sel')).toBe(
      true,
    )

    await act(async () => restoreInitial())
    expect(host.querySelector('.cmd-row.sel')).toBeNull()
    await act(async () => restoreMoved())
    expect(host.querySelector('.cmd-row.sel')).toBeNull()
  })

  test('[reorder-family:command-arrays] canonical dialogue reorder stays local until one commit and restores through real undo/redo', async () => {
    const { host, root } = createScriptEditorHost()
    const scriptId = 'shared/dialogue-order'
    const scene = {
      id: 'dialogue-scene',
      mapId: 'dialogue-map',
      entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' as const },
      entities: [],
    }
    const initial: AuthorCommand[] = [
      {
        kind: 'dialog',
        cue: {
          identity: { kind: 'narration' },
          rows: [{ text: 'dlg.same' }, { text: 'dlg.same' }, { text: 'dlg.unique' }],
        },
      },
    ]
    const session = new ScriptEditSession({
      scenes: [scene],
      items: [],
      sharedScripts: { [scriptId]: { name: '对话排序', self: 'none', body: initial } },
    })
    const dispatch = vi.spyOn(session, 'dispatch')
    function Harness() {
      useSyncExternalStore(
        (listener) => session.subscribe(listener),
        () => session.getVersion(),
      )
      const state = session.getStateSnapshot()
      const context: CanonicalScriptEditorContext = {
        ...summaryContext(),
        state,
        shellScenes: [scene],
        locale: { 'dlg.same': '相同台词', 'dlg.unique': '唯一台词' },
      }
      return (
        <CanonicalScriptBodyEditor
          body={state.sharedScripts[scriptId]!.body}
          context={context}
          onChange={(body) => session.dispatch(new UpdateSharedScriptCommand(scriptId, { body }))}
        />
      )
    }
    const cueRows = () => {
      const command = session.getState().sharedScripts[scriptId]!.body[0]!
      expect(command.kind).toBe('dialog')
      return command.kind === 'dialog'
        ? command.cue.rows.map((row) => ('text' in row ? row.text : undefined))
        : []
    }
    await act(async () => root.render(<Harness />))
    await act(async () =>
      host
        .querySelector<HTMLElement>('.cmd-row')!
        .dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })),
    )
    let dialog = host.querySelector<HTMLElement>('[role="dialog"]')!
    let collection = dialog.querySelector<HTMLElement>(
      '[data-ds-reorder-adoption="story/dialogue-cue-rows"]',
    )!
    const rows = () => collection.querySelectorAll<HTMLElement>('[data-ds-reorder-item]')
    const values = () =>
      [...collection.querySelectorAll<HTMLTextAreaElement>('textarea')].map((field) => field.value)
    let sourceToken = rows()[0]!.dataset.itemKey
    let handle = rows()[0]!.querySelector<HTMLButtonElement>('[data-ds-reorder-handle]')!
    let complete = [...dialog.querySelectorAll<HTMLButtonElement>('button')].find(
      (candidate) => candidate.textContent === '完成',
    )!
    expect(rows()).toHaveLength(3)

    await act(async () => {
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(values()).toEqual(['相同台词', '相同台词', '唯一台词'])
    expect(rows()[0]!.dataset.itemKey).toBe(sourceToken)
    expect(dispatch).not.toHaveBeenCalled()
    expect(session.getHistoryVersion()).toBe(0)
    expect(cueRows()).toEqual(['dlg.same', 'dlg.same', 'dlg.unique'])

    await act(async () => complete.click())
    expect(dispatch).not.toHaveBeenCalled()
    expect(session.getHistoryVersion()).toBe(0)
    expect(host.querySelector('[role="dialog"]')).toBeNull()
    await act(async () =>
      host
        .querySelector<HTMLElement>('.cmd-row')!
        .dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })),
    )
    dialog = host.querySelector<HTMLElement>('[role="dialog"]')!
    collection = dialog.querySelector<HTMLElement>(
      '[data-ds-reorder-adoption="story/dialogue-cue-rows"]',
    )!
    sourceToken = rows()[0]!.dataset.itemKey
    handle = rows()[0]!.querySelector<HTMLButtonElement>('[data-ds-reorder-handle]')!
    complete = [...dialog.querySelectorAll<HTMLButtonElement>('button')].find(
      (candidate) => candidate.textContent === '完成',
    )!

    await act(async () => {
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(values()).toEqual(['相同台词', '唯一台词', '相同台词'])
    expect(rows()[2]!.dataset.itemKey).toBe(sourceToken)
    expect(complete.disabled).toBe(false)
    expect(dispatch).not.toHaveBeenCalled()
    expect(session.getHistoryVersion()).toBe(0)
    expect(cueRows()).toEqual(['dlg.same', 'dlg.same', 'dlg.unique'])

    await act(async () => complete.click())
    expect(dispatch).toHaveBeenCalledOnce()
    expect(session.getHistoryVersion()).toBe(1)
    expect(cueRows()).toEqual(['dlg.same', 'dlg.unique', 'dlg.same'])
    expect(host.querySelector('[role="dialog"]')).toBeNull()
    await act(async () => expect(session.undo()).toBe(true))
    expect(cueRows()).toEqual(['dlg.same', 'dlg.same', 'dlg.unique'])
    expect(session.undo()).toBe(false)
    await act(async () => expect(session.redo()).toBe(true))
    expect(cueRows()).toEqual(['dlg.same', 'dlg.unique', 'dlg.same'])
    expect(dispatch).toHaveBeenCalledOnce()
    expect(initial[0]).toMatchObject({
      cue: { rows: [{ text: 'dlg.same' }, { text: 'dlg.same' }, { text: 'dlg.unique' }] },
    })
  })

  test('branch groups expose readable labels and explicit count badges', async () => {
    const { host, root } = createScriptEditorHost()
    const body: AuthorCommand[] = [
      {
        kind: 'branch',
        cond: { kind: 'flag', flag: 'review.quest.rewarded', is: false },
        then: [
          { kind: 'setVar', var: 'review.reputation', value: 5 },
          { kind: 'setFlag', flag: 'review.quest.rewarded', value: true },
        ],
        else: [{ kind: 'setVar', var: 'review.reputation', value: 1 }],
      },
    ]
    await act(async () =>
      root.render(<CanonicalScriptBodyEditor body={body} onChange={() => undefined} />),
    )

    const headers = host.querySelectorAll<HTMLElement>('.canonical-command-child__header')
    expect(headers).toHaveLength(2)
    expect(headers[0]?.querySelector('.canonical-command-child__label')?.textContent).toBe(
      '满足条件',
    )
    expect(headers[0]?.querySelector('.canonical-command-child__count')?.textContent).toBe('2 条')
    expect(headers[1]?.querySelector('.canonical-command-child__label')?.textContent).toBe(
      '不满足条件',
    )
    expect(headers[1]?.querySelector('.canonical-command-child__count')?.textContent).toBe('1 条')
  })

  test('focuses a referenced command once per revision and fails closed for stale paths', async () => {
    const { host, root } = createScriptEditorHost()
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0)
      return 1
    })
    const scrollIntoView = watchScrolling()
    const onError = vi.fn()
    const body = [
      { kind: 'setFlag' as const, flag: 'first', value: true },
      { kind: 'setFlag' as const, flag: 'second', value: true },
    ]

    await act(async () =>
      root.render(
        <CanonicalScriptBodyEditor
          body={body}
          onChange={() => {}}
          onError={onError}
          focusCommandPath="1"
          focusRevision={1}
        />,
      ),
    )
    let rows = host.querySelectorAll<HTMLElement>('.cmd-row')
    expect(rows[1]?.classList.contains('sel')).toBe(true)
    expect(rows[1]?.classList.contains('reference-focus-odd')).toBe(true)
    expect(document.activeElement).toBe(rows[1])
    expect(scrollIntoView).toHaveBeenCalledTimes(1)

    await act(async () => rows[0]!.click())
    await act(async () =>
      root.render(
        <CanonicalScriptBodyEditor
          body={[...body, { kind: 'setFlag', flag: 'third', value: true }]}
          onChange={() => {}}
          onError={onError}
          focusCommandPath="1"
          focusRevision={1}
        />,
      ),
    )
    rows = host.querySelectorAll<HTMLElement>('.cmd-row')
    expect(rows[0]?.classList.contains('sel')).toBe(true)
    expect(rows[1]?.classList.contains('sel')).toBe(false)
    expect(scrollIntoView).toHaveBeenCalledTimes(1)

    await act(async () =>
      root.render(
        <CanonicalScriptBodyEditor
          body={body}
          onChange={() => {}}
          onError={onError}
          focusCommandPath="1"
          focusRevision={2}
        />,
      ),
    )
    rows = host.querySelectorAll<HTMLElement>('.cmd-row')
    expect(rows[1]?.classList.contains('sel')).toBe(true)
    expect(rows[1]?.classList.contains('reference-focus-even')).toBe(true)
    expect(document.activeElement).toBe(rows[1])
    expect(scrollIntoView).toHaveBeenCalledTimes(2)

    await act(async () =>
      root.render(
        <CanonicalScriptBodyEditor
          body={body}
          onChange={() => {}}
          onError={onError}
          focusCommandPath="missing"
          focusRevision={3}
        />,
      ),
    )
    expect(onError).toHaveBeenCalledTimes(1)
    expect(onError).toHaveBeenLastCalledWith('引用位置已变化，请重新打开方案详情。')
    await act(async () =>
      root.render(
        <CanonicalScriptBodyEditor
          body={[...body]}
          onChange={() => {}}
          onError={onError}
          focusCommandPath="missing"
          focusRevision={3}
        />,
      ),
    )
    expect(onError).toHaveBeenCalledTimes(1)
  })

  test('keeps a pending reference focus when the shell rerenders before the next frame', async () => {
    const { host, root } = createScriptEditorHost()
    const frames: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frames.push(callback)
      return frames.length
    })
    const scrollIntoView = watchScrolling()
    const body = [
      { kind: 'setFlag' as const, flag: 'first', value: true },
      { kind: 'setFlag' as const, flag: 'target', value: true },
    ]

    await act(async () =>
      root.render(
        <CanonicalScriptBodyEditor
          body={body}
          onChange={() => {}}
          focusCommandPath="1"
          focusRevision={11}
        />,
      ),
    )
    expect(frames).toHaveLength(1)

    await act(async () =>
      root.render(
        <CanonicalScriptBodyEditor
          body={structuredClone(body)}
          onChange={() => {}}
          focusCommandPath="1"
          focusRevision={11}
        />,
      ),
    )
    expect(frames).toHaveLength(1)

    await act(async () => frames[0]!(0))
    const target = host.querySelector<HTMLElement>('[data-command-path="1"]')!
    expect(scrollIntoView).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(target)
  })

  test('opens hostile battle-loss scripts in the common editor and switches modes canonically', async () => {
    watchScrolling()
    const { host, root } = createScriptEditorHost()
    const onChange = vi.fn()
    function Harness() {
      const [value, setValue] = useState<'gameOver' | AuthorCommand[] | undefined>([
        { kind: 'setFlag', flag: 'first', value: true },
        { kind: 'setFlag', flag: 'second', value: true },
      ])
      return (
        <CanonicalHostileOnLoseEditor
          value={value}
          focusCommandPath="1"
          focusRevision={1}
          onChange={(next) => {
            onChange(next)
            setValue(next)
          }}
        />
      )
    }

    await act(async () => root.render(<Harness />))
    expect(host.querySelector('[role="dialog"]')?.getAttribute('aria-label')).toBe('战败后脚本')
    expect(host.querySelectorAll<HTMLElement>('.cmd-row')[1]?.classList.contains('sel')).toBe(true)
    expect(host.querySelector('textarea.cf-ta')).toBeNull()

    await act(async () =>
      [...host.querySelectorAll<HTMLButtonElement>('button')]
        .find((candidate) => candidate.textContent === '完成')!
        .click(),
    )
    await chooseComboboxOption(comboboxByAriaLabel(document, '战败后的处理'), '游戏结束（默认）')
    expect(onChange).toHaveBeenLastCalledWith('gameOver')
    expect(host.querySelector('[role="dialog"]')).toBeNull()
    expect(
      [...host.querySelectorAll<HTMLButtonElement>('button')].find((candidate) =>
        candidate.textContent?.includes('编辑脚本'),
      )?.disabled,
    ).toBe(true)

    await chooseComboboxOption(comboboxByAriaLabel(document, '战败后的处理'), '运行自定义脚本')
    expect(onChange).toHaveBeenLastCalledWith([])
    expect(host.querySelector('[role="dialog"]')?.getAttribute('aria-label')).toBe('战败后脚本')
    expect(host.textContent).toContain('添加第一条指令')
  })

  test('keeps raw JSON out of canonical command dialogs', async () => {
    const { host, root } = createScriptEditorHost()
    const scene: SceneDef & AuthorSceneDef = {
      id: 's001',
      mapId: 'map-001',
      entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
      entities: [],
    }
    validateAuthorScenes([scene])
    const context = summaryContext()
    context.shellScenes = [scene]
    context.state.scenes = [scene]
    context.currentSceneId = scene.id
    await act(async () =>
      root.render(
        <CanonicalScriptBodyEditor
          body={[
            {
              kind: 'dialog',
              cue: { identity: { kind: 'narration' }, rows: [{ text: '测试对话' }] },
            },
            { kind: 'cameraSnap' },
          ]}
          context={context}
          onChange={() => {}}
        />,
      ),
    )

    const rows = host.querySelectorAll<HTMLElement>('.cmd-row')
    await act(async () =>
      rows[0]!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })),
    )
    expect(host.textContent).toContain('身份')
    expect(host.textContent).not.toContain('应用 JSON')
    expect(host.querySelector('.cf-json')).toBeNull()

    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="关闭"]')!.click())
    await act(async () =>
      rows[1]!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })),
    )
    expect(host.textContent).toContain('镜头位置')
    expect(host.textContent).not.toContain('JSON')
  })

  test('startBattle 只能从项目战场表选择 fieldId，并可跳转打开定义', async () => {
    const { host, root } = createScriptEditorHost()
    const onChange = vi.fn()
    const onOpenBattleField = vi.fn()
    const context: CanonicalScriptEditorContext = {
      ...summaryContext(),
      battleFields: [
        {
          id: 24,
          name: '默认战场',
          screenWave: 0,
          magicEffect: { wind: 0, thunder: 0, water: 0, fire: 0, earth: 0 },
        },
        {
          id: 25,
          name: '竹林',
          screenWave: 0,
          magicEffect: { wind: 0, thunder: 0, water: 0, fire: 0, earth: 0 },
        },
      ],
      onOpenBattleField,
    }
    await act(async () =>
      root.render(
        <CanonicalScriptBodyEditor
          body={[{ kind: 'startBattle', enemyTeamId: 'team-1', fieldId: 24 }]}
          context={context}
          onChange={onChange}
        />,
      ),
    )
    await act(async () =>
      host
        .querySelector<HTMLElement>('.cmd-row')!
        .dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })),
    )
    const listbox = await openCombobox('开战指令战场')
    expect(
      [...listbox.querySelectorAll<HTMLElement>('[role="option"]')].map((option) =>
        option.textContent?.trim(),
      ),
    ).toEqual(['跟随当前场景默认战场', '默认战场 · #024 · 项目默认', '竹林 · #025'])
    const bambooOption = [...listbox.querySelectorAll<HTMLElement>('[role="option"]')].find(
      (option) => option.textContent?.trim() === '竹林 · #025',
    )
    expect(bambooOption).toBeDefined()
    await act(async () => bambooOption!.click())
    expect(onChange).not.toHaveBeenCalled()
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[aria-label="打开战场 25"]')!.click(),
    )
    expect(onOpenBattleField).toHaveBeenCalledWith(25)
    await act(async () =>
      [...host.querySelectorAll<HTMLButtonElement>('button')]
        .find((candidate) => candidate.textContent === '完成')!
        .click(),
    )
    expect(onChange).toHaveBeenCalledExactlyOnceWith([
      { kind: 'startBattle', enemyTeamId: 'team-1', fieldId: 25 },
    ])
  })

  test('separates trigger-stage creation, details, and deletion while preserving body tabs', async () => {
    const { host, root } = createScriptEditorHost()
    function Harness() {
      const [flow, setFlow] = useState<AuthorScriptFlow>({
        kind: 'stages' as const,
        initial: 'first',
        stages: [
          {
            id: 'first',
            entry: {
              prepare: [{ kind: 'playMusic', asset: 'music.pal.001' }],
              reveal: { kind: 'cut' },
            },
            body: [{ kind: 'setFlag', flag: 'body', value: true }],
          },
        ],
      })
      return (
        <CanonicalScriptFlowEditor
          ownerLabel="默认进场"
          flow={flow}
          onChange={(next) => {
            setFlow(next)
            return true
          }}
        />
      )
    }

    await act(async () => root.render(<Harness />))
    expect(host.querySelector('.canonical-flow-explanation')?.textContent).toContain(
      '步骤列表1 个步骤',
    )
    const heading = host.querySelector('.canonical-flow-explanation > .script-section-heading')!
    expect(heading.querySelector('.script-section-title')?.textContent).toBe('步骤列表')
    expect(heading.querySelector('.script-section-count')?.textContent).toBe('1 个步骤')
    expect(heading.querySelector('button[aria-label="步骤列表说明"]')).not.toBeNull()
    expect(heading.querySelector('button[aria-label="分次执行说明"]')).toBeNull()
    expect(heading.querySelector('.canonical-flow-actions')).toBeNull()
    expect(host.querySelector('.canonical-flow-actions')?.textContent).toContain('新建步骤')
    expect(host.querySelector('.canonical-flow-explanation')?.textContent).not.toContain('当前方案')
    expect(host.querySelector('.canonical-flow-explanation')?.textContent).not.toContain('默认进场')
    expect(host.querySelector('[aria-label="脚本正文"]')).not.toBeNull()
    expect(host.querySelector('[aria-label="画面出现前的准备"]')).toBeNull()

    const prepareTab = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
      (candidate) => candidate.textContent?.includes('画面出现前'),
    )!
    await act(async () => prepareTab.click())
    expect(host.querySelector('[aria-label="画面出现前的准备"]')).not.toBeNull()
    expect(host.querySelector('[aria-label="脚本正文"]')).toBeNull()
    expect(host.textContent).toContain('播放音乐')
    const bodyTab = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
      (candidate) => candidate.textContent?.includes('脚本正文'),
    )!
    const panel = host.querySelector<HTMLElement>('[role="tabpanel"]')!
    expect(prepareTab.tabIndex).toBe(0)
    expect(bodyTab.tabIndex).toBe(-1)
    expect(prepareTab.getAttribute('aria-controls')).toBe(panel.id)
    expect(panel.getAttribute('aria-labelledby')).toBe(prepareTab.id)

    await act(async () =>
      prepareTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })),
    )
    expect(document.activeElement).toBe(bodyTab)
    expect(bodyTab.tabIndex).toBe(0)
    expect(host.querySelector('[aria-label="脚本正文"]')).not.toBeNull()
    expect(host.querySelector('[aria-label="画面出现前的准备"]')).toBeNull()

    await act(async () =>
      [...host.querySelectorAll<HTMLButtonElement>('button')]
        .find((candidate) => candidate.textContent?.includes('新建步骤'))!
        .click(),
    )
    expect(host.querySelector('[role="dialog"]')?.getAttribute('aria-label')).toBe('新建执行步骤')
    expect(host.querySelector('[role="dialog"]')?.textContent).not.toContain('删除步骤')
    await act(async () =>
      [...host.querySelectorAll<HTMLButtonElement>('button')]
        .find((candidate) => candidate.textContent?.includes('创建步骤'))!
        .click(),
    )
    expect(host.textContent).toContain('2 个步骤')
    expect(heading.querySelector('.script-section-count')?.textContent).toBe('2 个步骤')
    expect(host.textContent).toContain('步骤 2 · 脚本正文')
    expect(host.textContent).toContain('下次进入步骤 2')
    expect(host.querySelectorAll('.canonical-stage-card-details')).toHaveLength(2)
    expect(host.querySelector('.canonical-flow-actions')?.textContent).not.toContain('步骤详情')
    const firstStage = host.querySelector<HTMLButtonElement>('.canonical-stage-card-select')!
    expect(firstStage.getAttribute('aria-label')).toBe('步骤 1，1 条指令，首次运行，下次进入步骤 2')
    expect(
      [...firstStage.querySelectorAll(':scope > .canonical-stage-card-heading > *')].map(
        (part) => part.textContent,
      ),
    ).toEqual(['步骤 1', '1 条指令'])
    expect(
      [...firstStage.querySelectorAll(':scope > small > span')].map((part) => part.textContent),
    ).toEqual(['首次运行', '下次进入步骤 2'])

    await act(async () =>
      host
        .querySelector<HTMLButtonElement>(
          '.canonical-stage-card.active .canonical-stage-card-details',
        )!
        .click(),
    )
    expect(host.querySelector('[role="dialog"]')?.getAttribute('aria-label')).toBe('步骤 2 · 详情')
    const detailsDialog = host.querySelector<HTMLElement>('[role="dialog"]')!
    const detailsBody = detailsDialog.querySelector('.canonical-script-modal-body')!
    const detailsFooter = detailsDialog.querySelector('.canonical-script-modal-footer')!
    expect(detailsDialog.textContent).not.toContain('所属方案')
    expect(detailsBody.querySelector('.canonical-modal-context')).toBeNull()
    expect(detailsBody.querySelector('.canonical-stage-delete-area')).toBeNull()
    expect(
      [...detailsBody.querySelectorAll('.canonical-flow-setting')].map(
        (setting) =>
          setting.querySelector(
            ':scope > .canonical-dialog-field-heading > strong, :scope > .canonical-dialog-field-heading > label, :scope > .ds-field .ds-field__label',
          )?.textContent,
      ),
    ).toEqual(['步骤名称', '起始步骤', '下次运行'])
    expect(detailsBody.querySelector('.ds-field__label')?.getAttribute('for')).toBe(
      detailsBody.querySelector('input[aria-label="步骤名称"]')?.id,
    )
    expect(detailsFooter.firstElementChild?.textContent).toContain('删除步骤')
    expect(detailsFooter.querySelector('.spacer')).not.toBeNull()
    expect(detailsFooter.textContent).toContain('关闭')
    expect(host.querySelector('[role="dialog"]')?.textContent).not.toContain('创建步骤')

    await act(async () =>
      [...detailsFooter.querySelectorAll<HTMLButtonElement>('button')]
        .find((candidate) => candidate.textContent?.includes('删除步骤'))!
        .click(),
    )
    expect(host.querySelector('[role="dialog"]')?.getAttribute('aria-label')).toBe('删除步骤 2？')
    expect(host.querySelectorAll('.canonical-stage-tabs > .canonical-stage-card')).toHaveLength(2)
    await act(async () =>
      [...host.querySelectorAll<HTMLButtonElement>('button')]
        .find((candidate) => candidate.textContent?.includes('确认删除步骤'))!
        .click(),
    )
    expect(host.textContent).toContain('1 个步骤')
    expect(host.querySelectorAll('.canonical-stage-tabs > .canonical-stage-card')).toHaveLength(1)
    expect(host.querySelector('.canonical-stage-card-select')?.getAttribute('aria-label')).toBe(
      '步骤 1，1 条指令，首次运行，下次进入步骤 1',
    )
    expect(host.textContent).toContain('旗标 body = 真')
    expect(host.textContent).not.toContain('分段剧情')
  })

  test('selects the referenced execution step without pulling the author back after edits', async () => {
    const { host, root } = createScriptEditorHost()
    const flow: AuthorScriptFlow = {
      kind: 'stages',
      initial: 'first',
      stages: [
        {
          id: 'first',
          body: [{ kind: 'setFlag', flag: 'first', value: true }],
        },
        {
          id: 'second',
          body: [{ kind: 'setFlag', flag: 'second', value: true }],
        },
      ],
    }
    watchScrolling()
    const focusLocator = {
      kind: 'command' as const,
      owner: {
        kind: 'entity-behavior' as const,
        sceneId: 's001',
        entityId: 'e1',
        channel: 'trigger' as const,
        behaviorId: 'talk',
      },
      container: { kind: 'step' as const, stepId: 'second', section: 'body' as const },
      commandPath: '0',
    }

    await act(async () =>
      root.render(
        <CanonicalScriptFlowEditor
          flow={flow}
          focusLocator={focusLocator}
          focusRevision={1}
          onChange={() => true}
        />,
      ),
    )
    expect(
      host.querySelector<HTMLElement>('.canonical-stage-card.active strong')?.textContent,
    ).toBe('步骤 2')

    await act(async () =>
      host
        .querySelector<HTMLButtonElement>(
          '.canonical-stage-card:first-child .canonical-stage-card-select',
        )!
        .click(),
    )
    await act(async () =>
      root.render(
        <CanonicalScriptFlowEditor
          flow={structuredClone(flow)}
          focusLocator={focusLocator}
          focusRevision={1}
          onChange={() => true}
        />,
      ),
    )
    expect(
      host.querySelector<HTMLElement>('.canonical-stage-card.active strong')?.textContent,
    ).toBe('步骤 1')
  })

  test('rewrites initial and incoming next links atomically when a trigger stage is removed', () => {
    const source = {
      kind: 'stages' as const,
      initial: 'middle',
      stages: [
        { id: 'first', body: [], next: 'middle' },
        { id: 'middle', body: [{ kind: 'setFlag' as const, flag: 'middle', value: true }] },
        { id: 'last', body: [], next: 'middle' },
      ],
    }

    expect(removeTriggerStage(source, 'middle', 'last')).toEqual({
      kind: 'stages',
      initial: 'last',
      stages: [
        { id: 'first', body: [], next: 'last' },
        { id: 'last', body: [], next: 'last' },
      ],
    })
    expect(source.stages.map((stage) => stage.id)).toEqual(['first', 'middle', 'last'])
    expect(() =>
      removeTriggerStage({ ...source, stages: [source.stages[0]!] }, 'first', 'last'),
    ).toThrow('至少需要保留一个步骤')
  })

  test('keeps development-save protection out of author-facing stage controls', async () => {
    const { host, root } = createScriptEditorHost()
    const flow: AuthorScriptFlow = {
      kind: 'stages',
      initial: 'first',
      stages: [
        { id: 'first', body: [] },
        { id: 'later', body: [] },
      ],
    }
    await act(async () =>
      root.render(
        <CanonicalScriptFlowEditor ownerLabel="开发期迁移方案" flow={flow} onChange={() => true} />,
      ),
    )
    await act(async () =>
      [...host.querySelectorAll<HTMLButtonElement>('button')]
        .find((candidate) => candidate.textContent?.includes('步骤详情'))!
        .click(),
    )
    expect(host.textContent).not.toContain('旧存档')
    expect(host.textContent).not.toContain('迁移记录保护')
    expect(
      [...host.querySelectorAll<HTMLButtonElement>('button')].find((candidate) =>
        candidate.textContent?.includes('删除步骤'),
      )?.disabled,
    ).toBe(false)
  })
})
