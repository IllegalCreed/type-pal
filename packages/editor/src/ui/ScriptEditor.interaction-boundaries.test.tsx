// @vitest-environment jsdom
import type { AuthorCommand } from '@type-pal/content'
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { CanonicalScriptBodyEditor } from './ScriptEditor.js'

/** Apply accepted commits as the editor's caller does; a thrown error preserves the old props. */
interface BodyEditorHarnessProps {
  body: readonly AuthorCommand[]
  onChange: (body: AuthorCommand[]) => void
  onError?: (message: string) => void
  focusCommandPath?: string
  focusRevision?: number
}

interface BodyEditorHandle {
  readonly host: HTMLDivElement
  /** 以公开 props 替换正文（外部共享脚本切换 / undo 后的新 body 引用的真实路径）。 */
  replaceBody(next: AuthorCommand[]): Promise<void>
  /** 以公开 props 更新定位 revision（外部引用跳转的真实路径；body 引用保持不变）。 */
  rerenderFocus(patch: { focusCommandPath?: string; focusRevision?: number }): Promise<void>
}

const mounted: Array<{ root: Root; host: HTMLDivElement }> = []

/** afterEach 统一卸载本文件挂载的全部编辑器。 */
async function unmountAllMountedEditors(): Promise<void> {
  for (const { root, host } of mounted.splice(0).reverse()) {
    await act(async () => root.unmount())
    host.remove()
  }
}

async function mountBodyEditor(initial: BodyEditorHarnessProps): Promise<BodyEditorHandle> {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  mounted.push({ root, host })
  let applyPatch: (patch: Partial<BodyEditorHarnessProps>) => void = () => {}
  function Harness() {
    const [state, setState] = useState<BodyEditorHarnessProps>(initial)
    applyPatch = (patch) => setState((current) => ({ ...current, ...patch }))
    return (
      <CanonicalScriptBodyEditor
        body={state.body}
        onChange={(next) => {
          state.onChange(next)
          applyPatch({ body: next })
        }}
        onError={state.onError}
        focusCommandPath={state.focusCommandPath}
        focusRevision={state.focusRevision}
      />
    )
  }
  await act(async () => root.render(<Harness />))
  return {
    host,
    replaceBody: async (next) => {
      await act(async () => applyPatch({ body: next }))
    },
    rerenderFocus: async (patch) => {
      await act(async () => applyPatch(patch))
    },
  }
}

/** 合法的一次性拒绝 caller：第一次提交 throw（BodyEditor 拒绝协议），其后接受并返回内容。
 * submissions 记录每一次提交（含被拒的那笔，供断言被拒提交的业务内容本身合法）。 */
function rejectingFirstSubmit(
  message: string,
  onAccepted?: (body: AuthorCommand[]) => void,
): {
  onChange: (body: AuthorCommand[]) => void
  readonly submissions: AuthorCommand[][]
} {
  let rejectionsLeft = 1
  const submissions: AuthorCommand[][] = []
  return {
    onChange: (next) => {
      submissions.push(next)
      if (rejectionsLeft > 0) {
        rejectionsLeft -= 1
        throw new Error(message)
      }
      onAccepted?.(next)
    },
    submissions,
  }
}

function commandRow(host: HTMLElement, path: string): HTMLElement {
  const row = host.querySelector<HTMLElement>(`[data-command-path="${path}"]`)
  if (!row) throw new Error(`cmd-row 不存在: ${path}`)
  return row
}

function rowActionButton(host: HTMLElement, path: string, label: string): HTMLButtonElement {
  const button = commandRow(host, path).querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)
  if (!button) throw new Error(`行 ${path} 缺少按钮 ${label}`)
  return button
}

const distinctWaits = (): AuthorCommand[] => [
  { kind: 'wait', ms: 40 },
  { kind: 'wait', ms: 80 },
]

describe('正文编辑器的提交、定位与键盘交互', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  })

  afterEach(async () => {
    try {
      await unmountAllMountedEditors()
    } finally {
      vi.restoreAllMocks()
      vi.unstubAllGlobals()
    }
  })

  test('过期定位帧被新 revision 淘汰：旧帧不定位旧行，新帧定位新行', async () => {
    const frames: FrameRequestCallback[] = []
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frames.push(callback)
      return frames.length
    })
    const scrollTargets: HTMLElement[] = []
    const originalScroll = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView')
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      writable: true,
      value(this: HTMLElement) {
        scrollTargets.push(this)
      },
    })
    try {
      const onError = vi.fn()
      const body = distinctWaits()
      const editor = await mountBodyEditor({
        body,
        onChange: () => {},
        onError,
        focusCommandPath: '0',
        focusRevision: 1,
      })
      expect(frames).toHaveLength(1)

      await editor.rerenderFocus({ focusCommandPath: '1', focusRevision: 2 })
      expect(frames).toHaveLength(2)
      const staleRow = commandRow(editor.host, '0')
      const freshRow = commandRow(editor.host, '1')
      expect(freshRow.classList.contains('sel')).toBe(true)
      expect(staleRow.classList.contains('sel')).toBe(false)

      await act(async () => frames[0]!(0))
      expect(scrollTargets, '过期帧不得定位旧行').toEqual([])
      expect(document.activeElement).not.toBe(staleRow)

      await act(async () => frames[1]!(0))
      expect(scrollTargets).toEqual([freshRow])
      expect(document.activeElement).toBe(freshRow)
      expect(onError).not.toHaveBeenCalled()
    } finally {
      rafSpy.mockRestore()
      if (originalScroll)
        Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', originalScroll)
      else delete (HTMLElement.prototype as { scrollIntoView?: unknown }).scrollIntoView
    }
  })

  test('插入面板：外部正文真正变化时撤销，不向过期 path 提交', async () => {
    const onChange = vi.fn()
    const editor = await mountBodyEditor({
      body: [
        { kind: 'wait', ms: 100 },
        { kind: 'wait', ms: 200 },
      ],
      onChange,
    })
    await act(async () => rowActionButton(editor.host, '0', '在此后插入').click())
    const dialog = editor.host.querySelector('[role="dialog"]')
    expect(dialog?.getAttribute('aria-label')).toBe('添加指令')

    await editor.replaceBody([
      { kind: 'wait', ms: 160 },
      { kind: 'wait', ms: 200 },
    ])
    expect(editor.host.querySelector('[role="dialog"]'), '外部真变化必须撤销插入面板').toBeNull()
    expect(onChange).not.toHaveBeenCalled()
    expect(editor.host.querySelectorAll('.cmd-row')).toHaveLength(2)
    expect(commandRow(editor.host, '0').textContent).toContain('160ms')
  })

  test('插入面板：同值新引用重渲染不误当变化，面板存活且仍向当前正文提交', async () => {
    const onChange = vi.fn()
    const body: AuthorCommand[] = [
      { kind: 'wait', ms: 40 },
      { kind: 'wait', ms: 100 },
    ]
    const editor = await mountBodyEditor({ body, onChange })
    await act(async () => rowActionButton(editor.host, '0', '在此后插入').click())

    await editor.replaceBody(structuredClone(body))
    expect(
      editor.host.querySelector('[role="dialog"]'),
      '同值新引用不得误当外部变化',
    ).not.toBeNull()

    const waitChoice = editor.host.querySelector<HTMLButtonElement>('[data-command-kinds="wait"]')
    if (!waitChoice) throw new Error('插入菜单缺少 wait 选项')
    await act(async () => waitChoice.click())
    expect(onChange).toHaveBeenCalledExactlyOnceWith([
      { kind: 'wait', ms: 40 },
      { kind: 'wait', ms: 200 },
      { kind: 'wait', ms: 100 },
    ])
    expect(editor.host.querySelector('[role="dialog"]')).toBeNull()
  })

  test('复制被拒：不选虚假副本、不动正文、精确报错；重试合法成功', async () => {
    const onError = vi.fn()
    const accepted: AuthorCommand[][] = []
    const rejector = rejectingFirstSubmit('正文保存被拒绝：会话已切到其它脚本', (next) => {
      accepted.push(next)
    })
    const editor = await mountBodyEditor({
      body: distinctWaits(),
      onChange: rejector.onChange,
      onError,
    })
    await act(async () => commandRow(editor.host, '0').click())
    expect(commandRow(editor.host, '0').classList.contains('sel')).toBe(true)

    await act(async () => rowActionButton(editor.host, '0', '复制').click())
    expect(onError).toHaveBeenCalledExactlyOnceWith('正文保存被拒绝：会话已切到其它脚本')
    expect(accepted).toEqual([])
    expect(rejector.submissions[0]).toHaveLength(3)
    expect(editor.host.querySelectorAll('.cmd-row'), '被拒复制不得出现虚假副本行').toHaveLength(2)
    expect(
      commandRow(editor.host, '0').classList.contains('sel'),
      '被拒复制不得改选到虚假副本位',
    ).toBe(true)
    expect(commandRow(editor.host, '1').classList.contains('sel')).toBe(false)

    await act(async () => rowActionButton(editor.host, '0', '复制').click())
    expect(onError).toHaveBeenCalledOnce()
    expect(accepted).toEqual([
      [
        { kind: 'wait', ms: 40 },
        { kind: 'wait', ms: 40 },
        { kind: 'wait', ms: 80 },
      ],
    ])
    expect(editor.host.querySelectorAll('.cmd-row')).toHaveLength(3)
    expect(commandRow(editor.host, '1').classList.contains('sel')).toBe(true)
  })

  test('删除被拒：保留选择与正文，重试成功收口', async () => {
    const onError = vi.fn()
    const accepted: AuthorCommand[][] = []
    const rejector = rejectingFirstSubmit('删除被拒绝：该脚本正被引用面板占用', (next) => {
      accepted.push(next)
    })
    const editor = await mountBodyEditor({
      body: distinctWaits(),
      onChange: rejector.onChange,
      onError,
    })
    const row1 = commandRow(editor.host, '1')
    await act(async () => row1.click())
    await act(async () => rowActionButton(editor.host, '1', '删除').click())
    expect(onError).toHaveBeenCalledExactlyOnceWith('删除被拒绝：该脚本正被引用面板占用')
    expect(accepted).toEqual([])
    expect(commandRow(editor.host, '1').classList.contains('sel'), '被拒删除不得清空原选择').toBe(
      true,
    )
    expect(editor.host.querySelectorAll('.cmd-row'), '被拒删除不得移除正文行').toHaveLength(2)

    await act(async () => rowActionButton(editor.host, '1', '删除').click())
    expect(onError).toHaveBeenCalledOnce()
    expect(accepted).toEqual([[{ kind: 'wait', ms: 40 }]])
    expect(editor.host.querySelectorAll('.cmd-row')).toHaveLength(1)
    expect(editor.host.querySelector('.cmd-row.sel')).toBeNull()
    expect(editor.host.querySelector('[role="dialog"]')).toBeNull()
  })

  test('嵌套重排被拒：内部 reorder key 不移动、选择不重映射、错误可观察', async () => {
    const onError = vi.fn()
    const accepted: AuthorCommand[][] = []
    const rejector = rejectingFirstSubmit('重排被拒绝：正文处于只读校验期', (next) => {
      accepted.push(next)
    })
    const editor = await mountBodyEditor({
      body: [
        {
          kind: 'branch',
          cond: { kind: 'chance', percent: 25 },
          then: [
            { kind: 'wait', ms: 100 },
            { kind: 'wait', ms: 200 },
          ],
        },
      ],
      onChange: rejector.onChange,
      onError,
    })
    const nestedCollection =
      editor.host.querySelector<HTMLElement>(
        '.canonical-command-child [data-ds-reorder-adoption="script/canonical-siblings"]',
      ) ?? undefined
    if (!nestedCollection) throw new Error('嵌套重排集合不存在')
    const keysBefore = [...nestedCollection.querySelectorAll('[data-ds-reorder-item]')].map(
      (item) => item.getAttribute('data-item-key'),
    )

    const moveDown = commandRow(editor.host, '0/then/0').querySelector<HTMLButtonElement>(
      '[aria-label^="下移"]',
    )
    if (!moveDown) throw new Error('嵌套行缺少下移按钮')
    await act(async () => commandRow(editor.host, '0/then/0').click())
    await act(async () => moveDown.click())
    expect(onError).toHaveBeenCalledExactlyOnceWith('重排被拒绝：正文处于只读校验期')
    expect(rejector.submissions).toHaveLength(1)
    expect(rejector.submissions[0]).toMatchObject([
      {
        kind: 'branch',
        then: [
          { kind: 'wait', ms: 200 },
          { kind: 'wait', ms: 100 },
        ],
      },
    ])
    expect(
      [...editor.host.querySelectorAll('[data-command-path]')].map((row) =>
        row.getAttribute('data-command-path'),
      ),
      '被拒重排不得改写正文行顺序',
    ).toEqual(['0', '0/then/0', '0/then/1'])
    expect(
      commandRow(editor.host, '0/then/0').classList.contains('sel'),
      '被拒重排不得把选择重映射到新位置',
    ).toBe(true)
    expect(commandRow(editor.host, '0/then/1').classList.contains('sel')).toBe(false)
    const keysAfter = [...nestedCollection.querySelectorAll('[data-ds-reorder-item]')].map((item) =>
      item.getAttribute('data-item-key'),
    )
    expect(keysAfter, '被拒重排不得移动内部 reorder key').toEqual(keysBefore)
    const liveRegion = nestedCollection.querySelector<HTMLElement>('[aria-live="polite"]')
    expect(liveRegion?.textContent).toContain('顺序未改变')
  })

  test('键盘事件域：行自身 Enter/Space 选择，子按钮 Enter 冒泡不误选', async () => {
    const onChange = vi.fn()
    const editor = await mountBodyEditor({ body: distinctWaits(), onChange })
    const row0 = commandRow(editor.host, '0')
    const row1 = commandRow(editor.host, '1')
    expect(editor.host.querySelector('.cmd-row.sel')).toBeNull()

    await act(async () =>
      row0.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })),
    )
    expect(row0.classList.contains('sel')).toBe(true)

    await act(async () =>
      row1.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true })),
    )
    expect(row1.classList.contains('sel')).toBe(true)
    expect(row0.classList.contains('sel')).toBe(false)

    const deleteInRow0 = rowActionButton(editor.host, '0', '删除')
    await act(async () =>
      deleteInRow0.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })),
    )
    expect(row0.classList.contains('sel'), '子按钮键盘事件冒泡不得改选所在行').toBe(false)
    expect(row1.classList.contains('sel')).toBe(true)
    expect(editor.host.querySelectorAll('.cmd-row')).toHaveLength(2)
    expect(onChange).not.toHaveBeenCalled()
  })
})
