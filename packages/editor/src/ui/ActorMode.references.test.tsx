// @vitest-environment jsdom
import { buildWorld } from '@type-pal/content'
import { expect, test } from 'vitest'
import { CopyActorCommand, UpdateActorCommand } from '../core/actor-commands.js'
import { EditSession } from '../core/edit-session.js'
import { AddEntityCommand } from '../core/entity-commands.js'
import { UpdateLevelUpCommand } from '../core/level-up-commands.js'
import { UpdateLocaleCommand } from '../core/locale-commands.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import { collectCurrentProjectReferenceIndex } from '../core/project-reference-adapters.js'
import { AddSkillCommand } from '../core/skill-commands.js'
import { mountActorWorkbench } from './__tests__/actor-workbench-fixture.js'
import {
  createAuthoringSession,
  dispatchFixtureCommands,
} from './__tests__/authoring-session-fixture.js'
import { buttonByLabel, clickButton } from './__tests__/dom-gestures.js'

async function referenceProject(name: string) {
  const bundle = await createAuthoringSession(name)
  await dispatchFixtureCommands(bundle.session, [
    new UpdateLocaleCommand('name.guard', '守卫'),
    new CopyActorCommand('hero', 'guard', 'name.guard'),
  ])
  return bundle
}

function placedGuard() {
  return new AddEntityCommand('start', {
    id: 'guard-instance',
    pos: { col: 1, row: 1, height: 0 },
    actor: 'guard',
  })
}

test('场景实体的实际地址出现在引用中，阻止删除其预制人物', async () => {
  const bundle = await referenceProject('actor-scene-reference')
  await dispatchFixtureCommands(bundle.session, [placedGuard()])
  const before = structuredClone(bundle.session.getState())
  const { host } = await mountActorWorkbench(bundle, { focusActorId: 'guard' })
  expect(host.textContent).toContain('scenes[0](start).entities[0](guard-instance).actor')
  const remove = buttonByLabel(host, '删除人物')
  expect(remove.disabled).toBe(true)
  expect(remove.title).toBe('仍有 1 处引用，请先从右侧处理')
  await clickButton(host, '删除人物')
  expect(bundle.session.getState()).toEqual(before)
})

test('点击删除时发现快照没有的新引用，保留人物并指出实际实体', async () => {
  const bundle = await referenceProject('actor-live-reference')
  const previousIndex = collectCurrentProjectReferenceIndex(bundle.session.getState())
  await dispatchFixtureCommands(bundle.session, [placedGuard()])
  const history = bundle.session.getHistoryVersion()
  const { host } = await mountActorWorkbench(bundle, {
    focusActorId: 'guard',
    referenceSnapshot: { referenceIndex: previousIndex, referenceStatus: 'current' },
  })
  expect(buttonByLabel(host, '删除人物').disabled).toBe(false)
  await clickButton(host, '删除人物')
  expect(host.querySelector('[role="alert"]')?.textContent).toContain('guard-instance')
  expect(bundle.session.getState().actors.map(({ id }) => id)).toEqual(['hero', 'guard'])
  expect(bundle.session.getHistoryVersion()).toBe(history)
})

test.each([
  ['checking', 'loading'],
  ['stale', 'partial'],
  ['failed', 'error'],
  ['current', 'error'],
] as const)('%s 时没有可用索引，说明数量未知并禁用删除', async (referenceStatus, panelState) => {
  const bundle = await referenceProject('actor-unavailable-reference')
  const { host } = await mountActorWorkbench(bundle, {
    focusActorId: 'guard',
    referenceSnapshot: { referenceStatus },
  })
  const panel = host.querySelector<HTMLElement>('.actor-reference-section .ds-reference-panel')
  expect(panel?.dataset.state).toBe(panelState)
  expect(panel?.textContent).toContain('数量未知')
  expect(buttonByLabel(host, '删除人物').disabled).toBe(true)
})

test('人物自己的援护和升级习得随删除退出，外部人物及启动阵容保留', async () => {
  const bundle = await referenceProject('actor-own-references')
  const { session } = bundle
  const guard = session.getState().actors.find((actor) => actor.id === 'guard')
  if (!guard?.battler) throw new Error('fixture requires the copied battler')
  await dispatchFixtureCommands(session, [
    new AddSkillCommand('walk', '疾步'),
    new UpdateActorCommand('guard', { battler: { ...guard.battler, coveredBy: 'guard' } }),
    new UpdateLevelUpCommand('guard', [{ level: 8, skillId: 'walk' }]),
  ])
  const before = session.getState()
  assertProjectSaveValid(before)
  const { host } = await mountActorWorkbench(bundle, { focusActorId: 'guard' })
  expect(buttonByLabel(host, '删除人物').disabled).toBe(false)
  await clickButton(host, '删除人物')
  expect(session.getState().actors.map(({ id }) => id)).toEqual(['hero'])
  expect(session.getState().levelUp.guard).toBeUndefined()
  expect(session.getState().manifest.entryPoints).toEqual(before.manifest.entryPoints)
  assertProjectSaveValid(session.getState())
})

test('实际运行态实例是只读引用，仍能保护源人物', async () => {
  const bundle = await referenceProject('actor-runtime-reference')
  const state = bundle.session.getState()
  const runtime = buildWorld(
    { party: ['guard'], money: 0, inventory: [] },
    Object.fromEntries(state.actors.map((actor) => [actor.id, actor])),
  )
  const session = new EditSession({ ...state, worlds: [runtime] })
  const { host } = await mountActorWorkbench({ ...bundle, session }, { focusActorId: 'guard' })
  const row = host.querySelector('.actor-reference-section .ds-reference-row')
  expect(row?.tagName).toBe('ARTICLE')
  expect(row?.textContent).toContain('运行态/存档')
  expect(row?.textContent).toContain('只读')
  expect(buttonByLabel(host, '删除人物').disabled).toBe(true)
})

test('实时索引失败时保留作者数据及错误原因', async () => {
  const bundle = await referenceProject('actor-live-reference-failure')
  const before = structuredClone(bundle.session.getState())
  const { host } = await mountActorWorkbench(bundle, {
    focusActorId: 'guard',
    getCurrentReferenceIndex: () => {
      throw new Error('无法读取当前引用')
    },
  })
  await clickButton(host, '删除人物')
  expect(host.querySelector('[role="alert"]')?.textContent).toContain('无法读取当前引用')
  expect(bundle.session.getState()).toEqual(before)
})
