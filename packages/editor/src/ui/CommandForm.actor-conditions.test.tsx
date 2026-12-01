// @vitest-environment jsdom

import { validateCurrentManifestStartup } from '@type-pal/content'
import { act } from 'react'
import { expect, test } from 'vitest'
import { choose, commandForm, input, row } from './__tests__/script-command-dialog-fixture.js'

test('从护体改成临时毒抗后，只提交同一实际角色的新加值', async () => {
  const form = await commandForm({
    kind: 'applyActorCondition',
    actor: 'hero',
    condition: { kind: 'status', status: 'protect', turns: 3 },
  })
  await choose('当前状态', '临时毒抗')
  await input('毒抗加值', 7)
  await form.finish({
    kind: 'applyActorCondition',
    actor: 'hero',
    condition: { kind: 'poisonResistance', amount: 7 },
  })
})

test('清除全部临时毒抗的命令不再携带此前指定的定时状态', async () => {
  const form = await commandForm({
    kind: 'clearActorCondition',
    actor: 'hero',
    condition: { kind: 'status', status: 'protect' },
  })
  await choose('清除状态', '全部临时毒抗')
  await form.finish({
    kind: 'clearActorCondition',
    actor: 'hero',
    condition: { kind: 'poisonResistance' },
  })
})

test.each([
  ['observer', '旁观者（observer，不可参战）'],
  ['missing', 'missing（角色不存在）'],
])('不能施加状态的目标 %s 仍可定位并替换为实际战斗角色', async (actor, label) => {
  const form = await commandForm(
    { kind: 'applyActorCondition', actor, condition: { kind: 'poisonResistance', amount: 5 } },
    { additionalActors: [{ id: 'observer', name: '旁观者', spriteId: 'hero' }] },
  )
  const target = row('目标角色').querySelector<HTMLButtonElement>('[role="combobox"]')
  if (!target) throw new Error('actor target picker is missing')
  expect(target.textContent).toContain(label)
  await act(async () => target.click())
  const menu = document.getElementById(target.getAttribute('aria-controls') ?? '')
  const unavailable = [...(menu?.querySelectorAll('[role="option"]') ?? [])].find((option) =>
    option.textContent?.includes(label),
  )
  expect(unavailable?.getAttribute('aria-disabled')).toBe('true')
  const available = [...(menu?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])].find(
    (option) => option.textContent?.includes('主角（hero）'),
  )
  if (!available) throw new Error('registered battler is missing from the picker')
  await act(async () => available.click())
  await form.finish({
    kind: 'applyActorCondition',
    actor: 'hero',
    condition: { kind: 'poisonResistance', amount: 5 },
  })
})

test.each([
  [5000, 999],
  [0, 1],
])('持续回合 %i 被规范到法定范围中的 %i', async (entered, turns) => {
  const form = await commandForm({
    kind: 'applyActorCondition',
    actor: 'hero',
    condition: { kind: 'status', status: 'protect', turns: 7 },
  })
  await input('持续回合', entered)
  await form.finish({
    kind: 'applyActorCondition',
    actor: 'hero',
    condition: { kind: 'status', status: 'protect', turns },
  })
})

test('零毒抗加值沿用下界 1', async () => {
  const form = await commandForm({
    kind: 'applyActorCondition',
    actor: 'hero',
    condition: { kind: 'poisonResistance', amount: 3 },
  })
  await input('毒抗加值', 0)
  await form.finish({
    kind: 'applyActorCondition',
    actor: 'hero',
    condition: { kind: 'poisonResistance', amount: 1 },
  })
})

test('毒抗加值超出安全整数范围时不提交改动', async () => {
  const form = await commandForm({
    kind: 'applyActorCondition',
    actor: 'hero',
    condition: { kind: 'poisonResistance', amount: 7 },
  })
  await input('毒抗加值', '9007199254740992')
  await form.finishUnchanged()
})

test('状态类型切到中毒时，提交工程里已登记的毒种且丢弃上一种参数', async () => {
  const form = await commandForm(
    {
      kind: 'applyActorCondition',
      actor: 'hero',
      condition: { kind: 'poisonResistance', amount: 8 },
    },
    {
      prepareProject: (files) => {
        const { manifest } = validateCurrentManifestStartup(files['manifest.json'])
        const poisonPath = 'content/poisons.json'
        files['manifest.json'] = {
          ...manifest,
          content: { ...manifest.content, poisons: poisonPath },
        }
        files[poisonPath] = [{ id: 7, name: '赤毒', curability: 'common', color: 33 }]
      },
    },
  )
  expect(row('目标角色').textContent).toContain('主角（hero）')
  await choose('当前状态', '中毒')
  expect(row('毒种').textContent).toContain('赤毒')
  await form.finish({
    kind: 'applyActorCondition',
    actor: 'hero',
    condition: { kind: 'poison', poisonId: 7 },
  })
})

test('切换至定时状态使用可携带词表与默认回合，傀儡不可选', async () => {
  const form = await commandForm({
    kind: 'applyActorCondition',
    actor: 'hero',
    condition: { kind: 'poisonResistance', amount: 8 },
  })
  await choose('当前状态', '定时增益或减益')
  const trigger = row('状态').querySelector<HTMLButtonElement>('[role="combobox"]')
  if (!trigger) throw new Error('status selector is missing')
  await act(async () => trigger.click())
  const menu = document.getElementById(trigger.getAttribute('aria-controls') ?? '')
  expect(menu?.textContent).toContain('护体')
  expect(menu?.textContent).not.toContain('傀儡')
  await act(async () => trigger.click())
  await form.finish({
    kind: 'applyActorCondition',
    actor: 'hero',
    condition: { kind: 'status', status: 'protect', turns: 7 },
  })
})
