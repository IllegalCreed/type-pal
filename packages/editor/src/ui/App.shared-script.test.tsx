// @vitest-environment jsdom
import { act } from 'react'
import { expect, test, vi } from 'vitest'
import { fillAndBlur } from '../__tests__/form-gestures.js'
import { waitForReact } from '../__tests__/react-io-wait.js'
import { mountAppProject } from './__tests__/app-project-host.js'
import { clickButton } from './__tests__/dom-gestures.js'

vi.mock('./SceneCanvas.js', () => ({ SceneCanvas: () => <div /> }))

async function editWait(host: HTMLElement) {
  const row = [
    ...host.querySelectorAll<HTMLElement>('[role="treeitem"], .canonical-script-row'),
  ].find((candidate) => candidate.textContent?.includes('等待'))
  if (!row) throw new Error('未找到等待指令')
  await act(async () =>
    row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })),
  )
  const dialog = host.querySelector<HTMLElement>('[role="dialog"]')
  expect(dialog?.getAttribute('aria-label')).toContain('编辑')
  const field = dialog?.querySelector<HTMLInputElement>('input[type=number]')
  if (!field) throw new Error('未找到等待时长')
  return field
}

test('经共享脚本库改写等待时长后取消，重开无残留草稿，两份会话和撤销历史均未改变', async () => {
  const { host, script, main, history } = await mountAppProject('/?module=story&page=scripts', {
    'content/shared-scripts.json': {
      greeting: { name: '迎客', self: 'none', body: [{ kind: 'wait', ms: 17 }] },
    },
  })
  await waitForReact(() => expect(host.textContent).toContain('迎客'))
  const entry = [...host.querySelectorAll<HTMLElement>('button,[role="treeitem"]')].find(
    (candidate) => candidate.textContent?.includes('迎客'),
  )
  if (!entry) throw new Error('未找到共享脚本')
  await act(async () => entry.click())
  await waitForReact(() => expect(host.textContent).toContain('等待'))
  const input = await editWait(host)
  expect(input.value).toBe('17')
  await fillAndBlur(input, '160')
  expect(input.value).toBe('160')
  await clickButton(host, '关闭')
  expect(host.querySelector('[role="dialog"]')).toBeNull()
  expect(history.canUndo()).toBe(false)
  expect(history.getVersion()).toBe(0)
  expect(script.isDirty()).toBe(false)
  expect(main.isDirty()).toBe(false)
  expect(script.getState().sharedScripts.greeting?.body).toEqual([{ kind: 'wait', ms: 17 }])
  expect((await editWait(host)).value).toBe('17')
  expect(script.getHistoryVersion()).toBe(0)
})
