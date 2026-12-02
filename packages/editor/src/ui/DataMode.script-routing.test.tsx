// @vitest-environment jsdom
import { act } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { waitForReact } from '../__tests__/react-io-wait.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import { ScriptEditSession } from '../core/script-editor.js'
import { loadLegalUiProject } from './__tests__/authoring-project-fixture.js'
import { dataModeProps, mountDataMode } from './__tests__/data-mode-fixture.js'

let page: Awaited<ReturnType<typeof mountDataMode>>

beforeEach(async () => {
  page = await mountDataMode()
})
afterEach(async () => page.unmount())

test('opens a shared command deep link without replaying it after a catalog selection', async () => {
  const { state, canonical, source, project } = await referenceProject((files) => {
    files['content/shared-scripts.json'] = {
      chest: { name: '开宝箱', self: 'none', body: [] },
      greeting: {
        name: '问候',
        self: 'none',
        body: [
          { kind: 'wait', ms: 80 },
          { kind: 'dialog', cue: { identity: { kind: 'narration' }, rows: [{ text: '你好' }] } },
        ],
      },
    }
  })
  assertProjectSaveValid(state)
  const session = new ScriptEditSession(canonical)
  const onObjectFocus = vi.fn<(id: string | undefined) => void>()
  const tabProps = {
    ...dataModeProps({ state, source, assetBase: project.assetBase }),
    tab: 'scripts' as const,
    script: { state: session.getStateSnapshot(), session },
    onObjectFocus,
  }
  const originalScroll = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView')
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: () => {},
  })
  try {
    await page.render({
      ...tabProps,
      focusScriptId: 'greeting',
      focusScriptCommandPath: '1',
      focusScriptRevision: 3,
    })
    expect(page.host.querySelector('nav[aria-label="测试导航"]')).not.toBeNull()
    expect(page.host.querySelector('h1')?.textContent).toBe('问候')
    const target = page.host.querySelector('[data-command-path="1"]')
    expect(target?.textContent).toContain('你好')
    await waitForReact(() => expect(document.activeElement).toBe(target))

    const chest = [...page.host.querySelectorAll<HTMLButtonElement>('.ds-catalog-row')].find(
      (row) => row.textContent?.includes('开宝箱'),
    )
    expect(chest).toBeDefined()
    await act(async () => chest?.click())
    expect(onObjectFocus).toHaveBeenCalledExactlyOnceWith('chest')
    await page.render({ ...tabProps, focusScriptId: 'chest', focusScriptRevision: 0 })
    expect(page.host.querySelector('h1')?.textContent).toBe('开宝箱')
    expect(page.host.querySelector('[data-command-path="1"]')).toBeNull()
    expect(session.getHistoryVersion()).toBe(0)
  } finally {
    if (originalScroll)
      Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', originalScroll)
    else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView')
  }
})

test('shows the script load failure when no canonical session is attached', async () => {
  await page.render({
    ...dataModeProps(await loadLegalUiProject('missing-script-session')),
    tab: 'scripts',
  })
  expect(page.host.querySelector('[role="alert"] h2')?.textContent).toBe('无法加载可复用脚本')
})

test('mounts the command reference and its navigation on the events route', async () => {
  await page.render({
    ...dataModeProps(await loadLegalUiProject('command-reference-route')),
    tab: 'events',
  })
  expect(page.host.querySelector('nav[aria-label="测试导航"]')).not.toBeNull()
  expect(page.host.querySelector('[aria-label="搜索指令手册"]')).not.toBeNull()
  expect([...page.host.querySelectorAll('.cat-head code')].map((row) => row.textContent)).toContain(
    'dialog',
  )
})
