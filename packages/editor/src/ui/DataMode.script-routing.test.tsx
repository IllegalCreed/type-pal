// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import { ScriptEditSession } from '../core/script-editor.js'
import { loadLegalUiProject } from './__tests__/authoring-project-fixture.js'
import { dataModeProps, mountDataMode } from './__tests__/data-mode-fixture.js'

let page: Awaited<ReturnType<typeof mountDataMode>>

beforeEach(async () => {
  page = await mountDataMode()
})
afterEach(async () => page.unmount())

test('opens the selected shared script from a canonical authoring session', async () => {
  const { state, canonical, source, project } = await referenceProject((files) => {
    files['content/shared-scripts.json'] = {
      chest: { name: '开宝箱', self: 'none', body: [] },
      greeting: { name: '问候', self: 'none', body: [] },
    }
  })
  assertProjectSaveValid(state)
  const session = new ScriptEditSession(canonical)
  await page.render({
    ...dataModeProps({ state, source, assetBase: project.assetBase }),
    tab: 'scripts',
    focusScriptId: 'greeting',
    script: { state: session.getStateSnapshot(), session },
  })
  expect(page.host.querySelector('nav[aria-label="测试导航"]')).not.toBeNull()
  expect(page.host.querySelector('h1')?.textContent).toBe('问候')
  expect(page.host.textContent).toContain('开宝箱')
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
