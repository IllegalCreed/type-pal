// @vitest-environment jsdom

import type { AmbienceDef } from '@type-pal/content'
import { act, type ComponentProps, useSyncExternalStore } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { type EditorState, EditSession } from '../core/edit-session.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import { collectCurrentProjectReferenceIndex } from '../core/project-reference-adapters.js'
import { loadLegalUiProject } from './__tests__/authoring-project-fixture.js'
import { stubNodeTestHost } from './__tests__/glm-leaf-workflows/node-bridge.js'
import { AmbienceTab } from './AmbienceTab.js'
import { verifyCatalogWorkspace } from './catalog-workspace-test-utils.js'

const day: AmbienceDef = { id: 'day', name: '白天', tint: [255, 255, 255] }
const review: AmbienceDef = { id: '123', name: '123', tint: [255, 255, 255] }

type TabProps = ComponentProps<typeof AmbienceTab>
let legal: EditorState

function ambienceSession(
  ambiences: AmbienceDef[] = [day, review],
  sharedScripts: EditorState['sharedScripts'] = {},
): EditSession {
  const state = { ...legal, ambiences, sharedScripts }
  assertProjectSaveValid(state)
  return new EditSession(state)
}

function SessionTab(
  props: Omit<TabProps, 'ambiences' | 'getCurrentReferenceIndex'> & {
    getCurrentReferenceIndex?: TabProps['getCurrentReferenceIndex']
  },
) {
  const { session } = props
  const state = useSyncExternalStore(
    (notify) => session.subscribe(notify),
    () => session.getState(),
  )
  return (
    <AmbienceTab
      {...props}
      ambiences={state.ambiences ?? []}
      getCurrentReferenceIndex={
        props.getCurrentReferenceIndex ?? collectCurrentProjectReferenceIndex
      }
    />
  )
}

const reviewScript: EditorState['sharedScripts'] = {
  'shared/review': {
    name: '评审脚本',
    self: 'none',
    body: [{ kind: 'setAmbience', ambience: '123' }],
  },
}

function setInputValue(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function catalogRow(host: HTMLElement, title: string): HTMLButtonElement {
  return [...host.querySelectorAll<HTMLButtonElement>('.ds-catalog-row')].find((row) =>
    row.textContent?.includes(title),
  )!
}

describe('AmbienceTab creation dialog', () => {
  let host: HTMLDivElement
  let root: Root

  beforeEach(async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    await stubNodeTestHost()
    legal = (await loadLegalUiProject('ambience-tab')).state
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    host.remove()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  test('uses the shared dialog and validates before dispatching one trimmed ambience command', async () => {
    const session = ambienceSession([day])
    const prompt = vi.spyOn(window, 'prompt')
    const alert = vi.spyOn(window, 'alert')

    await act(async () => {
      root.render(
        <SessionTab
          referenceIndex={collectCurrentProjectReferenceIndex(session.getState())}
          referenceStatus="current"
          session={session}
        />,
      )
    })

    verifyCatalogWorkspace(host, '氛围目录')

    const open = host.querySelector<HTMLButtonElement>('button[aria-label="新建氛围"]')!
    await act(async () => open.click())

    const dialog = host.querySelector<HTMLDialogElement>('dialog[open][aria-label="新建氛围"]')!
    expect(dialog).not.toBeNull()
    expect(dialog.classList.contains('ds-dialog')).toBe(true)
    expect(dialog.querySelectorAll('.ds-field')).toHaveLength(2)
    expect(dialog.querySelectorAll('.ds-input')).toHaveLength(2)
    expect(dialog.textContent).toContain('稳定 ID')
    expect(dialog.textContent).toContain('显示名称')

    const form = dialog.querySelector<HTMLFormElement>('form')!
    await act(async () => {
      form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }))
    })
    expect(dialog.querySelector('[role="alert"]')?.textContent).toBe('请输入稳定 ID。')
    expect(session.getHistoryVersion()).toBe(0)

    const id = dialog.querySelector<HTMLInputElement>('input[name="ambience-id"]')!
    await act(async () => setInputValue(id, 'day'))
    await act(async () => {
      form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }))
    })
    expect(dialog.querySelector('[role="alert"]')?.textContent).toContain('已存在')
    expect(session.getHistoryVersion()).toBe(0)

    const name = dialog.querySelector<HTMLInputElement>('input[name="ambience-name"]')!
    await act(async () => {
      setInputValue(id, '  dusk  ')
      setInputValue(name, '  黄昏  ')
    })
    await act(async () => {
      form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }))
    })

    expect(session.getHistoryVersion()).toBe(1)
    expect(session.getState().ambiences).toEqual([
      day,
      { id: 'dusk', name: '黄昏', tint: [255, 255, 255] },
    ])
    expect(dialog.hasAttribute('open')).toBe(false)
    expect(prompt).not.toHaveBeenCalled()
    expect(alert).not.toHaveBeenCalled()

    await act(async () => open.click())
    expect(host.querySelector<HTMLInputElement>('input[name="ambience-id"]')?.value).toBe('')
    expect(host.querySelector<HTMLInputElement>('input[name="ambience-name"]')?.value).toBe('')
    expect(host.querySelector('[role="alert"]')).toBeNull()

    await act(async () => {
      host.querySelector<HTMLButtonElement>('dialog[open] button:not([aria-label])')?.click()
    })
    expect(session.getHistoryVersion()).toBe(1)
  })

  test('deletes an unreferenced ambience only after the shared confirmation dialog', async () => {
    const confirm = vi.spyOn(window, 'confirm')
    const session = ambienceSession()
    await act(async () => {
      root.render(
        <SessionTab
          referenceIndex={collectCurrentProjectReferenceIndex(session.getState())}
          referenceStatus="current"
          session={session}
        />,
      )
    })

    await act(async () => catalogRow(host, '123').click())
    const trigger = host.querySelector<HTMLButtonElement>('button[aria-label="删除氛围 123"]')!
    await act(async () => trigger.click())

    const dialog = host.querySelector<HTMLDialogElement>(
      'dialog[open][aria-label="删除氛围“123”？"]',
    )!
    expect(dialog).not.toBeNull()
    expect(dialog.classList.contains('ds-dialog')).toBe(true)
    expect(dialog.textContent).toContain('当前作者快照未发现脚本、昼夜切换或运行态引用')
    expect(session.getHistoryVersion()).toBe(0)

    const deleteButton = [...dialog.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent === '确认删除',
    )!
    await act(async () => deleteButton.click())
    await act(
      async () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => resolve())
        }),
    )

    expect(session.getHistoryVersion()).toBe(1)
    expect(session.getState().ambiences).toEqual([day])
    expect(dialog.hasAttribute('open')).toBe(false)
    expect(document.activeElement).toBe(host.querySelector<HTMLButtonElement>('.ds-catalog-row'))
    expect(document.activeElement?.textContent).toContain('白天')
    expect(confirm).not.toHaveBeenCalled()
  })

  test('lists blocking references and keeps deletion disabled', async () => {
    const session = ambienceSession([day, review], reviewScript)
    const openReference = vi.fn()
    const usedReferenceIndex = collectCurrentProjectReferenceIndex(session.getState())
    await act(async () => {
      root.render(
        <SessionTab
          session={session}
          referenceIndex={usedReferenceIndex}
          referenceStatus="current"
          getCurrentReferenceIndex={() => usedReferenceIndex}
          onOpenReference={openReference}
        />,
      )
    })

    await act(async () => catalogRow(host, '123').click())
    await act(async () => {
      host.querySelector<HTMLButtonElement>('button[aria-label="删除氛围 123"]')?.click()
    })

    const dialog = host.querySelector<HTMLDialogElement>(
      'dialog[open][aria-label="删除氛围“123”？"]',
    )!
    expect(dialog.textContent).toContain('仍有 1 处引用')
    expect(dialog.textContent).toContain('共享脚本 shared/review')
    expect(dialog.querySelector('.ds-reference-panel')).not.toBeNull()
    const deleteButton = [...dialog.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent === '确认删除',
    )!
    expect(deleteButton.disabled).toBe(true)
    expect(session.getHistoryVersion()).toBe(0)

    await act(async () => {
      dialog.querySelector<HTMLButtonElement>('button[aria-label^="打开引用："]')?.click()
    })
    expect(openReference).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        target: { kind: 'ambience', id: '123' },
        locator: expect.objectContaining({ kind: 'canonical-script' }),
      }),
    )
    expect(dialog.hasAttribute('open')).toBe(false)
  })

  test('opens an exact deep link and reports a missing target without falling back', async () => {
    const session = ambienceSession()
    await act(async () => {
      root.render(
        <SessionTab
          referenceIndex={collectCurrentProjectReferenceIndex(session.getState())}
          referenceStatus="current"
          session={session}
          focusObjectId="123"
        />,
      )
    })

    expect(host.querySelector('.ds-object-hero')?.textContent).toContain('123')
    expect(
      host.querySelector<HTMLButtonElement>('.ds-catalog-row[data-selected="true"]')?.textContent,
    ).toContain('123')

    await act(async () => {
      root.render(
        <SessionTab
          referenceIndex={collectCurrentProjectReferenceIndex(session.getState())}
          referenceStatus="current"
          session={session}
          focusObjectId="missing"
        />,
      )
    })

    expect(host.querySelector('.ds-object-hero')).toBeNull()
    expect(host.textContent).toContain('引用目标氛围“missing”不在当前项目')
    expect(host.querySelector('.ds-catalog-row[data-selected="true"]')).toBeNull()
  })

  test('name equality is a no-op and one committed change creates one command', async () => {
    const session = ambienceSession([day])
    await act(async () => {
      root.render(
        <SessionTab
          referenceIndex={collectCurrentProjectReferenceIndex(session.getState())}
          referenceStatus="current"
          session={session}
        />,
      )
    })

    const name = host.querySelector<HTMLInputElement>('input[value="白天"]')!
    await act(async () => {
      name.focus()
      name.blur()
    })
    expect(session.getHistoryVersion()).toBe(0)

    await act(async () => {
      name.focus()
      setInputValue(name, '晴昼')
    })
    await act(async () => name.blur())
    expect(session.getHistoryVersion()).toBe(1)
    expect(session.getState().ambiences).toEqual([{ ...day, name: '晴昼' }])
    await act(async () => {
      expect(session.undo()).toBe(true)
    })
    expect(name.value).toBe('白天')
  })

  test('native color input previews continuously but commits only once when the field loses focus', async () => {
    const session = ambienceSession([day])
    await act(async () => {
      root.render(
        <SessionTab
          referenceIndex={collectCurrentProjectReferenceIndex(session.getState())}
          referenceStatus="current"
          session={session}
        />,
      )
    })

    const color = host.querySelector<HTMLInputElement>('input[type="color"]')!
    await act(async () => {
      color.focus()
      setInputValue(color, '#102030')
      setInputValue(color, '#203040')
    })
    expect(session.getHistoryVersion()).toBe(0)

    await act(async () => color.blur())
    expect(session.getHistoryVersion()).toBe(1)
    expect(session.getState().ambiences).toEqual([{ ...day, tint: [32, 48, 64] }])
    await act(async () => {
      expect(session.undo()).toBe(true)
    })
    expect(color.value).toBe('#ffffff')
  })

  test('颜色行的恢复动作与默认输入控件等高', async () => {
    const tinted: AmbienceDef = { ...day, tint: [255, 230, 102] }
    const session = ambienceSession([tinted])
    await act(async () => {
      root.render(
        <SessionTab
          referenceIndex={collectCurrentProjectReferenceIndex(session.getState())}
          referenceStatus="current"
          session={session}
        />,
      )
    })

    const reset = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent === '恢复不染色',
    )!
    expect(reset.classList.contains('ds-button--compact')).toBe(false)
  })

  test('Escape restores every editable field without dispatching the stale draft on blur', async () => {
    const session = ambienceSession([day])
    await act(async () => {
      root.render(
        <SessionTab
          referenceIndex={collectCurrentProjectReferenceIndex(session.getState())}
          referenceStatus="current"
          session={session}
        />,
      )
    })

    const cancel = async (input: HTMLInputElement, value: string): Promise<void> => {
      await act(async () => {
        input.focus()
        setInputValue(input, value)
      })
      await act(async () => {
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      })
    }

    const name = host.querySelector<HTMLInputElement>('input[value="白天"]')!
    await cancel(name, '不会保存的名称')
    expect(name.value).toBe('白天')

    const hex = host.querySelector<HTMLInputElement>('input[aria-label="氛围颜色 HEX"]')!
    await cancel(hex, '#102030')
    expect(hex.value).toBe('#ffffff')

    await cancel(hex, '#12')
    expect(hex.value).toBe('#ffffff')
    await act(async () => {
      hex.focus()
      setInputValue(hex, '#102030')
    })
    await act(async () => hex.blur())
    expect(session.getHistoryVersion()).toBe(1)
    await act(async () => {
      expect(session.undo()).toBe(true)
    })
    const afterUndo = session.getHistoryVersion()

    const red = host.querySelector<HTMLInputElement>('input[aria-label="R 通道"]')!
    await cancel(red, '96')
    expect(red.value).toBe('255')

    const color = host.querySelector<HTMLInputElement>('input[type="color"]')!
    await cancel(color, '#405060')
    expect(color.value).toBe('#ffffff')
    expect(session.getHistoryVersion()).toBe(afterUndo)
  })

  test.each([
    ['checking', 'loading'],
    ['stale', 'partial'],
    ['failed', 'error'],
  ] as const)('%s 引用快照不冒充零引用并禁用删除', async (status, panelState) => {
    const session = ambienceSession([day])
    await act(async () =>
      root.render(
        <SessionTab
          referenceIndex={collectCurrentProjectReferenceIndex(session.getState())}
          referenceStatus={status}
          session={session}
        />,
      ),
    )
    expect(host.querySelector('.ds-reference-panel')?.getAttribute('data-state')).toBe(panelState)
    expect(host.textContent).toContain('引用数量未知')
    expect(
      host.querySelector<HTMLButtonElement>('button[aria-label="删除氛围 白天"]')?.disabled,
    ).toBe(true)
  })

  test('current 但索引缺失时仍按失败态关闭删除', async () => {
    const session = ambienceSession([day])
    await act(async () =>
      root.render(
        <SessionTab referenceStatus="current" referenceIndex={undefined} session={session} />,
      ),
    )
    expect(host.querySelector('.ds-reference-panel')?.getAttribute('data-state')).toBe('error')
    expect(host.textContent).toContain('引用数量未知')
    expect(
      host.querySelector<HTMLButtonElement>('button[aria-label="删除氛围 白天"]')?.disabled,
    ).toBe(true)
  })

  test('展示为零后确认删除仍按 live oracle 更新阻断引用', async () => {
    const session = ambienceSession([day, review], reviewScript)
    await act(async () =>
      root.render(
        <SessionTab
          session={session}
          referenceIndex={collectCurrentProjectReferenceIndex(legal)}
          referenceStatus="current"
        />,
      ),
    )
    await act(async () => catalogRow(host, '123').click())
    await act(async () =>
      host.querySelector<HTMLButtonElement>('button[aria-label="删除氛围 123"]')?.click(),
    )
    const dialog = host.querySelector<HTMLDialogElement>(
      'dialog[open][aria-label="删除氛围“123”？"]',
    )!
    const confirm = [...dialog.querySelectorAll<HTMLButtonElement>('button')].find(
      (candidate) => candidate.textContent === '确认删除',
    )!
    await act(async () => confirm.click())
    expect(session.getState().ambiences?.some((ambience) => ambience.id === '123')).toBe(true)
    expect(dialog.textContent).toContain('仍有 1 处引用')
    expect(dialog.textContent).toContain('共享脚本 shared/review')
    expect(confirm.disabled).toBe(true)
  })

  test('live oracle 失败时保留氛围并在确认框内 fail-closed', async () => {
    const session = ambienceSession()
    await act(async () =>
      root.render(
        <SessionTab
          session={session}
          referenceIndex={collectCurrentProjectReferenceIndex(legal)}
          referenceStatus="current"
          getCurrentReferenceIndex={() => {
            throw new Error('oracle down')
          }}
        />,
      ),
    )
    await act(async () => catalogRow(host, '123').click())
    await act(async () =>
      host.querySelector<HTMLButtonElement>('button[aria-label="删除氛围 123"]')?.click(),
    )
    const dialog = host.querySelector<HTMLDialogElement>(
      'dialog[open][aria-label="删除氛围“123”？"]',
    )!
    const confirm = [...dialog.querySelectorAll<HTMLButtonElement>('button')].find(
      (candidate) => candidate.textContent === '确认删除',
    )!
    await act(async () => confirm.click())
    expect(session.getState().ambiences?.some((ambience) => ambience.id === '123')).toBe(true)
    expect(dialog.textContent).toContain('oracle down')
    expect(confirm.disabled).toBe(true)
  })

  test('引用状态或索引变化会关闭旧删除确认', async () => {
    const session = ambienceSession()
    await act(async () =>
      root.render(
        <SessionTab
          referenceIndex={collectCurrentProjectReferenceIndex(session.getState())}
          referenceStatus="current"
          session={session}
        />,
      ),
    )
    await act(async () => catalogRow(host, '123').click())
    await act(async () =>
      host.querySelector<HTMLButtonElement>('button[aria-label="删除氛围 123"]')?.click(),
    )
    expect(host.querySelector('dialog[open][aria-label="删除氛围“123”？"]')).not.toBeNull()

    await act(async () =>
      root.render(
        <SessionTab
          referenceIndex={collectCurrentProjectReferenceIndex(session.getState())}
          referenceStatus="stale"
          session={session}
        />,
      ),
    )
    expect(host.querySelector('dialog[open][aria-label="删除氛围“123”？"]')).toBeNull()
  })
})
