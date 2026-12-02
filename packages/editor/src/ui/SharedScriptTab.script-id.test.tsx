// @vitest-environment jsdom
import { act } from 'react'
import { expect, test } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { ScriptEditSession } from '../core/script-editor.js'
import { dataModeProps, mountDataMode } from './__tests__/data-mode-fixture.js'
import { setCatalogSearch } from './catalog-controls-test-utils.js'

test('creates a script with a legal ID that is not registered in the script library', async () => {
  const page = await mountDataMode()
  try {
    const { state, canonical, source, project } = await referenceProject()
    const session = new ScriptEditSession(canonical)
    await page.render({
      ...dataModeProps({ state, source, assetBase: project.assetBase }),
      tab: 'scripts',
      script: { state: session.getStateSnapshot(), session },
    })
    const create = page.host.querySelector<HTMLButtonElement>('[aria-label="新建可复用脚本"]')
    if (!create) throw new Error('shared script catalog creation action missing')
    await act(async () => create.click())
    const form = page.host.querySelector<HTMLFormElement>('dialog[open] form')
    const name = form?.querySelector<HTMLInputElement>('[name="shared-script-name"]')
    const id = form?.querySelector<HTMLInputElement>('[name="shared-script-id"]')
    const submit = page.host.querySelector<HTMLButtonElement>('dialog[open] button[type="submit"]')
    if (!name || !id || !submit) throw new Error('shared script creation form missing')
    await setCatalogSearch(name, '结构专测')
    await setCatalogSearch(id, 'constructor')
    await act(async () => submit.click())

    const library = session.getState().sharedScripts
    expect(Object.hasOwn(library, 'constructor')).toBe(true)
    expect(library.constructor).toEqual({ name: '结构专测', self: 'none', body: [] })
    expect(session.getHistoryVersion()).toBe(1)
    expect(page.host.querySelector('dialog[open]')).toBeNull()
  } finally {
    await page.unmount()
  }
})
