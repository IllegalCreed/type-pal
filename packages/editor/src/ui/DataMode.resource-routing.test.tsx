// @vitest-environment jsdom
import { act, type ComponentProps } from 'react'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { AddAmbienceCommand, AddShopCommand } from '../core/commands.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import { AddSharedScriptCommand, ScriptEditSession } from '../core/script-editor.js'
import { loadLegalUiProject } from './__tests__/authoring-project-fixture.js'
import { dataModeProps, mountDataMode } from './__tests__/data-mode-fixture.js'
import { buttonByText } from './__tests__/glm-data-battle-kit.js'
import type { DataMode } from './DataMode.js'

let page: Awaited<ReturnType<typeof mountDataMode>>

beforeEach(async () => {
  page = await mountDataMode()
})
afterEach(async () => page.unmount())

async function selectDomain(label: string) {
  const tab = [...page.host.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
    (entry) => entry.textContent?.trim() === label,
  )
  if (!tab) throw new Error(`Missing sprite domain tab ${label}`)
  await act(async () => tab.click())
}

test('switches the real sprite libraries and forwards their first definition IDs', async () => {
  const props = dataModeProps(await loadLegalUiProject('sprite-domain-route'))
  type SpriteLocation = NonNullable<ComponentProps<typeof DataMode>['onSpriteLocation']>
  const locations: Parameters<SpriteLocation>[] = []
  const onSpriteLocation: SpriteLocation = (...location) => locations.push(location)
  await page.render({ ...props, tab: 'sprite', onSpriteLocation })
  expect(page.host.querySelector('[aria-label="过滤大世界精灵库"]')).not.toBeNull()
  await selectDomain('战斗')
  expect(page.host.querySelector('[aria-label="战斗精灵工作区"]')).not.toBeNull()
  await selectDomain('大世界')
  expect(page.host.querySelector('[aria-label="过滤大世界精灵库"]')).not.toBeNull()
  expect(locations).toEqual([
    ['battle', 'definition', 'starter-fighter'],
    ['world', 'definition', 'hero'],
  ])
})

test('derives a battle library deep link and falls back to object focus when changing domain', async () => {
  const props = dataModeProps(await loadLegalUiProject('sprite-focus-route'))
  const focused: Array<string | undefined> = []
  await page.render({
    ...props,
    tab: 'sprite',
    focusObjectId: 'starter-fighter',
    onObjectFocus: (id) => focused.push(id),
  })
  expect(page.host.querySelector('[aria-label="战斗精灵工作区"]')).not.toBeNull()
  await selectDomain('大世界')
  expect(focused.at(-1)).toBe('hero')
  expect(page.host.querySelector('[aria-label="过滤大世界精灵库"]')).not.toBeNull()
})

test('shop trial uses the dirty state from either authoring session', async () => {
  const legal = await referenceProject()
  const state = new AddShopCommand(2).apply(legal.state)
  assertProjectSaveValid(state)
  const props = dataModeProps({ state, source: legal.source, assetBase: legal.project.assetBase })
  const scriptSession = new ScriptEditSession(legal.canonical)
  const render = () =>
    page.render({
      ...props,
      tab: 'shop',
      focusObjectId: '2',
      script: { state: scriptSession.getStateSnapshot(), session: scriptSession },
    })
  await render()
  await act(async () => buttonByText(page.host, '独立试买').click())
  expect(buttonByText(page.host, '开始试买').disabled).toBe(false)
  scriptSession.dispatch(
    new AddSharedScriptCommand('more', { name: '追加', self: 'none', body: [] }),
  )
  await render()
  expect(buttonByText(page.host, '开始试买').disabled).toBe(true)
  scriptSession.markSaved()
  await render()
  expect(buttonByText(page.host, '开始试买').disabled).toBe(false)
  props.session.dispatch(new AddAmbienceCommand('dusk', '黄昏'))
  await render()
  expect(buttonByText(page.host, '开始试买').disabled).toBe(true)
})
