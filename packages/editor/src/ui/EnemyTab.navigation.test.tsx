// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { EditSession } from '../core/edit-session.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import { mountDataMode } from './__tests__/data-mode-fixture.js'

let page: Awaited<ReturnType<typeof mountDataMode>>
beforeEach(async () => {
  page = await mountDataMode()
})
afterEach(async () => page.unmount())

test('the enemy route keeps its current selection when a deep link points to a deleted enemy', async () => {
  const project = await referenceProject((files) => {
    const enemies = files['content/enemies.json']
    if (!Array.isArray(enemies) || !enemies[0]) throw new Error('expected the practice enemy')
    files['content/enemies.json'] = [...enemies, { ...enemies[0], id: 'rival', name: '另一个敌人' }]
  })
  assertProjectSaveValid(project.state)
  const session = new EditSession(project.state)
  const navigate = (focusObjectId: string) =>
    page.renderSession({ ...project, assetBase: project.project.assetBase }, session, {
      tab: 'enemy',
      focusObjectId,
    })
  const expectSelection = (name: string) => {
    expect(page.host.querySelector('h1')?.textContent).toBe(name)
    expect(
      page.host.querySelector('.ds-catalog-row[data-selected="true"] .ds-catalog-row__title')
        ?.textContent,
    ).toBe(name)
  }

  await navigate('enemy-gone')
  expectSelection('练习对手')
  await navigate('rival')
  expectSelection('另一个敌人')
  await navigate('enemy-also-gone')
  expectSelection('另一个敌人')
  expect(session.getHistoryVersion()).toBe(0)
  expect(session.isDirty()).toBe(false)
})
