// @vitest-environment jsdom
import { validateCurrentManifestStartup } from '@type-pal/content'
import { act } from 'react'
import { expect, test, vi } from 'vitest'
import { AddActorCommand } from '../core/actor-commands.js'
import { EditSession } from '../core/edit-session.js'
import { createEditorAssetReader } from '../core/editor-asset-reader.js'
import { UpdateLevelUpCommand } from '../core/level-up-commands.js'
import { UpdateLocaleCommand } from '../core/locale-commands.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import { buildBlankProject } from '../core/seed.js'
import { AddSkillCommand } from '../core/skill-commands.js'
import { mountActorWorkbench } from './__tests__/actor-workbench-fixture.js'
import { loadLegalUiProjectFiles } from './__tests__/authoring-project-fixture.js'
import {
  createAuthoringSession,
  dispatchFixtureCommands,
} from './__tests__/authoring-session-fixture.js'
import {
  buttonByLabel,
  catalogRowByTitle,
  clickButton,
  fieldControlByLabel,
  inputByAriaLabel,
  setInputValue,
} from './__tests__/dom-gestures.js'
import { verifyInspectorTabs } from './inspector-tabs-test-utils.js'

test('空人物库可取消创建，也可一次写入并撤销人物及其名称', async () => {
  const files = await buildBlankProject('empty-actor-catalog')
  const { manifest } = validateCurrentManifestStartup(files['manifest.json'])
  files['manifest.json'] = {
    ...manifest,
    entryPoints: manifest.entryPoints.map((entry) => ({
      ...entry,
      startWorld: { ...entry.startWorld, party: [] },
    })),
  }
  files['content/actors.json'] = []
  const { state, source, assetBase } = await loadLegalUiProjectFiles(files)
  const session = new EditSession(state)
  const reader = createEditorAssetReader(source, () => session.getState())
  const { host } = await mountActorWorkbench({ session, reader, assetBase })

  expect(buttonByLabel(host, '复制当前人物').disabled).toBe(true)
  await clickButton(host, '新建人物')
  expect(host.textContent).toContain('默认精灵')
  await clickButton(host, '取消')
  expect(session.getState()).toEqual(state)
  expect(session.isDirty()).toBe(false)

  await clickButton(host, '新建人物')
  await setInputValue(inputByAriaLabel(host, '新人物 ID'), 'wine-sage')
  await setInputValue(inputByAriaLabel(host, '新人物显示名称'), '酒剑仙')
  await clickButton(host, '创建')
  const created = session.getState()
  expect(created.actors).toEqual([{ id: 'wine-sage', name: 'name.wine-sage', spriteId: 'hero' }])
  expect(created.locale['name.wine-sage']).toBe('酒剑仙')
  expect(host.querySelector('.ds-object-hero__title')?.textContent).toBe('酒剑仙')
  assertProjectSaveValid(created)
  await act(async () => expect(session.undo()).toBe(true))
  expect(session.getState().actors).toEqual([])
  expect(session.getState().locale).not.toHaveProperty('name.wine-sage')
  expect(session.undo()).toBe(false)
})

test('创建守卫拒绝空草稿和重复 ID，角色和名称原样保留', async () => {
  const bundle = await createAuthoringSession('actor-create-validation')
  const { session } = bundle
  const before = structuredClone(session.getState())
  const { host } = await mountActorWorkbench(bundle)
  await clickButton(host, '新建人物')
  await clickButton(host, '创建')
  expect(host.querySelector('[role="alert"]')?.textContent).toBe(
    '人物 ID、显示名称和默认精灵都必须填写。',
  )

  await setInputValue(inputByAriaLabel(host, '新人物 ID'), 'hero')
  await setInputValue(inputByAriaLabel(host, '新人物显示名称'), '重名角色')
  await clickButton(host, '创建')
  expect(host.querySelector('[role="alert"]')?.textContent).toContain('人物 id 已存在：hero')
  expect(host.querySelector('section[aria-label="新建人物"]')).not.toBeNull()
  expect(session.getState()).toEqual(before)
  expect(session.getHistoryVersion()).toBe(0)
})

test('删除选中人物后显示并回报存活的首项，撤销恢复被删人物', async () => {
  const bundle = await createAuthoringSession('actor-deletion-focus')
  const { session } = bundle
  await dispatchFixtureCommands(session, [
    new UpdateLocaleCommand('name.guard', '守卫'),
    new AddActorCommand({ id: 'guard', name: 'name.guard', spriteId: 'hero' }),
  ])
  const before = structuredClone(session.getState().actors)
  const onActorFocus = vi.fn<(id: string) => void>()
  const { host } = await mountActorWorkbench(bundle, { onActorFocus })
  await act(async () => catalogRowByTitle(host, '守卫').click())
  expect(host.querySelector('.ds-object-hero__title')?.textContent).toBe('守卫')
  await clickButton(host, '删除人物')
  expect(session.getState().actors.map(({ id }) => id)).toEqual(['hero'])
  expect(onActorFocus).toHaveBeenLastCalledWith('hero')
  expect(host.querySelector('.ds-object-hero__title')?.textContent).toBe('主角')
  await act(async () => expect(session.undo()).toBe(true))
  expect(session.getState().actors).toEqual(before)
})

test('复制包含角色的升级习得，删除只移除副本的记录', async () => {
  const bundle = await createAuthoringSession('actor-copy-level-ups')
  const { session } = bundle
  const learning = [{ level: 8, skillId: 'walk' }]
  await dispatchFixtureCommands(session, [
    new AddSkillCommand('walk', '疾步'),
    new UpdateLevelUpCommand('hero', learning),
  ])
  const { host } = await mountActorWorkbench(bundle)
  await clickButton(host, '复制当前人物')
  await clickButton(host, '复制')
  expect(session.getState().levelUp).toEqual({ hero: learning, 'hero-copy': learning })
  expect(buttonByLabel(host, '删除人物').closest('.ds-object-hero__actions')).not.toBeNull()
  await clickButton(host, '删除人物')
  expect(session.getState().actors.map(({ id }) => id)).toEqual(['hero'])
  expect(session.getState().levelUp).toEqual({ hero: learning })
  assertProjectSaveValid(session.getState())
})

test('失效深链回落到当前人物和总览，行走帧仅在外观分区出现', async () => {
  const bundle = await createAuthoringSession('actor-stale-deep-link')
  const onActorFocus = vi.fn<(id: string) => void>()
  const { host } = await mountActorWorkbench(bundle, {
    focusActorId: 'missing-actor',
    focusSection: 'invalid-section',
    onActorFocus,
  })
  expect(onActorFocus).toHaveBeenCalledExactlyOnceWith('hero')
  expect(host.querySelector('.ds-object-hero__title')?.textContent).toBe('主角')
  expect(host.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toBe('总览')
  expect(host.querySelector('.actor-dashboard-grid')).not.toBeNull()
  expect(host.querySelector('.actor-frame-card')).toBeNull()
  await verifyInspectorTabs(host, '角色检查器', ['摘要', /^引用 \d+$/])
  expect(host.querySelector('.actor-summary-panel')?.textContent).not.toContain('编辑分区')
  expect(host.querySelector('code.ds-inspector-readonly')?.textContent).toBe('name.hero')

  await clickButton(host, '外观资源')
  expect(host.querySelector('.actor-frame-card')?.textContent).toContain('行走图与动作帧')
  expect(fieldControlByLabel(host, '行走精灵').getAttribute('role')).toBe('combobox')
})
