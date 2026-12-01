// @vitest-environment jsdom
import type { CasualtyScript } from '@type-pal/content'
import { act } from 'react'
import { expect, test } from 'vitest'
import { encodeWavPcm16 } from '../__tests__/audio-fixtures.js'
import { CopyActorCommand, UpdateActorCommand } from '../core/actor-commands.js'
import { UpdateLocaleCommand } from '../core/locale-commands.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import { AddSkillCommand } from '../core/skill-commands.js'
import { mountActorWorkbench } from './__tests__/actor-workbench-fixture.js'
import {
  type AuthoringSessionFixture,
  createAssetSeedCommand,
  createAuthoringSession,
  dispatchFixtureCommands,
} from './__tests__/authoring-session-fixture.js'
import {
  buttonByLabel,
  chooseComboboxOption,
  clickButton,
  fieldControlByLabel,
  inputByAriaLabel,
  setInputValue,
} from './__tests__/dom-gestures.js'

function heroBattler({ session }: AuthoringSessionFixture) {
  const battler = session.getState().actors.find(({ id }) => id === 'hero')?.battler
  if (!battler) throw new Error('author fixture lacks the starting battler')
  return battler
}

test('初始仙术的作者操作保留顺序、唯一性及独立的撤销记录', async () => {
  const bundle = await createAuthoringSession('actor-initial-skills')
  const { session } = bundle
  await dispatchFixtureCommands(session, [
    new AddSkillCommand('fire-spell', '火咒'),
    new AddSkillCommand('ice-spell', '冰咒'),
  ])
  const { host } = await mountActorWorkbench(bundle, { focusSection: 'battle' })
  const section = [...host.querySelectorAll('.ds-workbench-section')].find(
    (panel) =>
      panel.querySelector('.ds-workbench-section__title')?.textContent === '初始装备与仙术',
  )
  if (!section) throw new Error('initial setup panel is missing')
  const add = buttonByLabel(section, '添加初始仙术')
  expect(section.querySelector('.ds-workbench-section__actions')?.contains(add)).toBe(true)
  expect(section.querySelector('.ds-empty-state')?.textContent).toContain('暂无初始仙术')

  await clickButton(section, '添加初始仙术')
  expect(heroBattler(bundle).initialMagic).toEqual(['fire-spell'])
  await clickButton(section, '添加初始仙术')
  expect(heroBattler(bundle).initialMagic).toEqual(['fire-spell', 'ice-spell'])
  expect(add.disabled).toBe(true)
  expect(add.title).toBe('所有仙术都已配置')

  const boxes = [...section.querySelectorAll<HTMLButtonElement>('[role="combobox"]')].filter(
    (box) => box.closest('.actor-initial-magic-row'),
  )
  expect(boxes).toHaveLength(2)
  for (const [index, label] of ['火咒', '冰咒'].entries()) {
    const box = boxes[index]
    if (!box) throw new Error('initial skill picker is missing')
    await act(async () => box.click())
    const list = document.getElementById(box.getAttribute('aria-controls') ?? '')
    const choices = list?.querySelectorAll('[role="option"]')
    expect(choices).toHaveLength(1)
    expect(choices?.[0]?.textContent).toContain(label)
    await act(async () =>
      box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
    )
  }

  const remove = buttonByLabel(section, '删除初始仙术：火咒')
  expect(remove.classList).toContain('ds-icon-button--danger')
  expect(remove.closest('.actor-initial-magic-actions[data-density="compact"]')).not.toBeNull()
  expect(document.getElementById(remove.getAttribute('aria-describedby') ?? '')?.textContent).toBe(
    '删除初始仙术：火咒',
  )
  await clickButton(section, '删除初始仙术：火咒')
  expect(heroBattler(bundle).initialMagic).toEqual(['ice-spell'])
  await act(async () => expect(session.undo()).toBe(true))
  expect(heroBattler(bundle).initialMagic).toEqual(['fire-spell', 'ice-spell'])
  await act(async () => expect(session.undo()).toBe(true))
  expect(heroBattler(bundle).initialMagic).toEqual(['fire-spell'])
  assertProjectSaveValid(session.getState())
})

test('属性拒绝非法及无变化的提交，合法最大体力不覆盖当前体力', async () => {
  const bundle = await createAuthoringSession('actor-health-fields')
  const { session } = bundle
  const { host } = await mountActorWorkbench(bundle, { focusSection: 'battle' })
  const hp = inputByAriaLabel<HTMLInputElement>(host, '当前体力')
  await setInputValue(hp, '-5')
  expect(hp.title).toBe('不能小于 0。')
  expect(heroBattler(bundle).baseStats.hp).toBe(100)
  await setInputValue(hp, '100')
  expect(session.getHistoryVersion()).toBe(0)
  expect(hp.title).toBe('')
  await setInputValue(hp, '80')
  expect(heroBattler(bundle).baseStats).toMatchObject({ hp: 80, maxHP: 100 })
  await setInputValue(inputByAriaLabel(host, '最大体力'), '120')
  expect(heroBattler(bundle).baseStats).toMatchObject({ hp: 80, maxHP: 120 })
  expect(session.getHistoryVersion()).toBe(2)
  assertProjectSaveValid(session.getState())
})

test('战斗音效按槽解除，最后一槽移除整个记录并可按原键撤销', async () => {
  const bundle = await createAuthoringSession('actor-battler-sounds')
  const { session } = bundle
  const asset = await createAssetSeedCommand({
    id: 'sound.authoring-cue',
    kind: 'sound',
    extension: 'wav',
    mediaType: 'audio/wav',
    directory: 'sounds',
    label: '出招音',
    ref: 'cue.wav',
    bytes: encodeWavPcm16([0, 0, 0, 0], 22050),
  })
  const sounds = { attack: asset.id, dying: asset.id }
  await dispatchFixtureCommands(session, [
    asset.command,
    new UpdateActorCommand('hero', { battler: { ...heroBattler(bundle), sounds } }),
  ])
  const { host } = await mountActorWorkbench(bundle, { focusSection: 'battle' })
  await chooseComboboxOption(fieldControlByLabel(host, '普攻出招'), '(无音效)')
  expect(heroBattler(bundle).sounds).toEqual({ dying: asset.id })
  await chooseComboboxOption(fieldControlByLabel(host, '濒死'), '(无音效)')
  expect(heroBattler(bundle).sounds).toBeUndefined()
  await act(async () => expect(session.undo()).toBe(true))
  expect(heroBattler(bundle).sounds).toEqual({ dying: asset.id })
  await act(async () => expect(session.undo()).toBe(true))
  expect(heroBattler(bundle).sounds).toEqual(sounds)
  assertProjectSaveValid(session.getState())
})

async function relationshipProject() {
  const bundle = await createAuthoringSession('actor-battle-relationships')
  const casualty: CasualtyScript = {
    gates: [
      { chance: 75, branch: { lines: [{ text: 'dlg.fall', style: 'bottom' }], effects: [] } },
    ],
    fallback: { lines: [], effects: [] },
  }
  await dispatchFixtureCommands(bundle.session, [
    new UpdateLocaleCommand('dlg.fall', '小心！'),
    new UpdateLocaleCommand('name.guard', '守护者'),
    new CopyActorCommand('hero', 'guard', 'name.guard'),
    new UpdateActorCommand('hero', {
      battler: { ...heroBattler(bundle), casualty: { friendDeath: casualty } },
    }),
  ])
  return bundle
}

test('援护选择写入实际角色 ID，伤亡摘要随清空与撤销改变', async () => {
  const bundle = await relationshipProject()
  const before = structuredClone(heroBattler(bundle).casualty)
  const { host } = await mountActorWorkbench(bundle, { focusSection: 'relationships' })
  expect(host.textContent).toContain('合体技')
  expect(host.textContent).toContain('队友阵亡已配置')
  expect(host.textContent).toContain('自己濒死未配置')
  await chooseComboboxOption(fieldControlByLabel(host, '援护者'), '守护者 (guard)')
  expect(heroBattler(bundle).coveredBy).toBe('guard')
  await clickButton(host, '移除队友阵亡')
  expect(heroBattler(bundle).casualty).toBeUndefined()
  expect(host.textContent).toContain('队友阵亡未配置')
  await act(async () => expect(bundle.session.undo()).toBe(true))
  expect(heroBattler(bundle).casualty).toEqual(before)
  assertProjectSaveValid(bundle.session.getState())
})

test('角色中区分别打开伤亡和曲线编辑，切分区不会留下另一份实例', async () => {
  const bundle = await relationshipProject()
  const { host } = await mountActorWorkbench(bundle, { focusSection: 'relationships' })
  await clickButton(host, '编辑伤亡脚本')
  expect(host.textContent).toContain('伤亡脚本 · hero')
  expect(host.textContent).toContain('概率分支')
  await clickButton(host, '✓ 完成')
  await clickButton(host, '战斗与成长')
  await clickButton(host, '📈 编辑曲线(中区拖点)')
  expect(host.textContent).toContain('按增量生成')
  expect(host.textContent).not.toContain('概率门')
})
