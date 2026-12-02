// @vitest-environment jsdom

import type { AuthorCommand } from '@type-pal/content'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, onTestFinished, test, vi } from 'vitest'
import { CanonicalScriptBodyEditor } from './ScriptEditor.js'

const openedFlag = { kind: 'setFlag', flag: 'opened', value: true } satisfies AuthorCommand

function mountCommandBody() {
  const host = document.createElement('div')
  document.body.append(host)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const root = createRoot(host)
  onTestFinished(async () => {
    try {
      await act(async () => root.unmount())
    } finally {
      host.remove()
      vi.unstubAllGlobals()
    }
  })
  const onChange = vi.fn<(body: AuthorCommand[]) => void>()
  return {
    host,
    onChange,
    async render(body: readonly AuthorCommand[]) {
      await act(async () =>
        root.render(<CanonicalScriptBodyEditor body={body} onChange={onChange} />),
      )
    },
    async editFirstCommand() {
      const row = host.querySelector('[role="treeitem"]')
      if (!row) throw new Error('没有可编辑的指令')
      await act(async () =>
        row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })),
      )
      const dialog = host.querySelector<HTMLElement>('[role="dialog"][aria-label*="编辑"]')
      const flagValue = dialog?.querySelector<HTMLInputElement>('input[type=checkbox]')
      if (!dialog || !flagValue) throw new Error('没有打开剧情开关编辑弹窗')
      return { dialog, flagValue }
    },
  }
}

async function finishEdit(dialog: HTMLElement) {
  const finish = [...dialog.querySelectorAll('button')].find(
    (button) => button.textContent?.trim() === '完成',
  )
  if (!finish) throw new Error('编辑弹窗没有完成按钮')
  await act(async () => finish.click())
}

test('replacing the body updates the command rows without retaining removed rows', async () => {
  const editor = mountCommandBody()
  const labels = () => [...editor.host.querySelectorAll('.cmd-label')].map((row) => row.textContent)
  await editor.render([openedFlag])
  expect(labels()).toEqual(['旗标 opened = 真'])
  await editor.render([
    { ...openedFlag, flag: 'next-room' },
    { ...openedFlag, flag: 'gate-open' },
  ])
  expect(labels()).toEqual(['旗标 next-room = 真', '旗标 gate-open = 真'])
  await editor.render([openedFlag])
  expect(labels()).toEqual(['旗标 opened = 真'])
  expect(editor.onChange).not.toHaveBeenCalled()
})

test('completing an edited flag publishes exactly one changed body', async () => {
  const editor = mountCommandBody()
  await editor.render([openedFlag])
  const { dialog, flagValue } = await editor.editFirstCommand()
  expect(flagValue.checked).toBe(true)
  await act(async () => flagValue.click())
  expect(flagValue.checked).toBe(false)
  expect(editor.onChange).not.toHaveBeenCalled()
  await finishEdit(dialog)
  expect(editor.onChange.mock.calls).toEqual([[[{ ...openedFlag, value: false }]]])
  expect(editor.host.querySelector('[role="dialog"]')).toBeNull()
})

test('closing a changed draft keeps the saved value when the command is opened again', async () => {
  const editor = mountCommandBody()
  await editor.render([{ ...openedFlag }])
  const { dialog, flagValue } = await editor.editFirstCommand()
  await act(async () => flagValue.click())
  expect(flagValue.checked).toBe(false)
  const close = dialog.querySelector<HTMLButtonElement>('button[aria-label="关闭"]')
  if (!close) throw new Error('编辑弹窗没有关闭按钮')
  await act(async () => close.click())
  expect(editor.host.querySelector('[role="dialog"]')).toBeNull()
  expect(editor.onChange).not.toHaveBeenCalled()
  expect((await editor.editFirstCommand()).flagValue.checked).toBe(true)
})

test('external body replacement discards the old draft and applies the next edit to the new body', async () => {
  const editor = mountCommandBody()
  const replacementFlag = { ...openedFlag, flag: 'next-room' }
  const wait = { kind: 'wait', ms: 40 } satisfies AuthorCommand
  await editor.render([openedFlag])
  const old = await editor.editFirstCommand()
  await act(async () => old.flagValue.click())
  expect(old.flagValue.checked).toBe(false)
  await editor.render([replacementFlag, wait])
  expect(editor.host.querySelector('[role="dialog"]')).toBeNull()
  expect(editor.onChange).not.toHaveBeenCalled()

  const next = await editor.editFirstCommand()
  expect(next.flagValue.checked).toBe(true)
  await act(async () => next.flagValue.click())
  await finishEdit(next.dialog)
  expect(editor.onChange.mock.calls).toEqual([[[{ ...replacementFlag, value: false }, wait]]])
  expect(editor.host.querySelector('[role="dialog"]')).toBeNull()
})
