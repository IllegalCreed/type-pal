// @vitest-environment jsdom
import { expect, test } from 'vitest'
import {
  chooseComboboxOption,
  clickCheckboxByLabel,
  comboboxByAriaLabel,
} from './__tests__/dom-gestures.js'
import { click, commandForm } from './__tests__/script-command-dialog-fixture.js'

test('从一人编队添加到三人阵容，队长和角色稳定 ID 按站位提交', async () => {
  const form = await commandForm({ kind: 'setParty', members: ['hero'] })
  await click('添加队员')
  await click('添加队员')
  const rows = [...document.querySelectorAll('[role="dialog"] .cf-party-row')]
  expect(rows.map((row) => row.querySelector('.cf-label')?.textContent)).toEqual([
    '队长',
    '队员 1',
    '队员 2',
  ])
  await form.finish({ kind: 'setParty', members: ['hero', 'ally-2', 'ally-3'] })
})

test('所有可用角色已入队时，不再追加重复角色', async () => {
  const form = await commandForm({
    kind: 'setParty',
    members: ['hero', 'ally-2', 'ally-3', 'ally-4', 'ally-5'],
  })
  await click('添加队员')
  await form.finishUnchanged()
})

test('单人阵容不移出最后一名队员', async () => {
  const form = await commandForm({ kind: 'setParty', members: ['hero'] })
  await click('从队伍移出：主角（hero）')
  await form.finishUnchanged()
})

test('替换队员时不得复制另一个位置上的角色', async () => {
  const form = await commandForm({ kind: 'setParty', members: ['hero', 'ally-2'] })
  await chooseComboboxOption(comboboxByAriaLabel(document, '队员 1'), '主角（hero）')
  await form.finishUnchanged()
})

test.each([
  { title: '已在编队', members: ['hero', 'ally-2'] },
  { title: '已有重复', members: ['hero', 'hero'] },
])('$title 的成员可原位换成尚未入队的人物', async ({ members }) => {
  const form = await commandForm({ kind: 'setParty', members })
  await chooseComboboxOption(comboboxByAriaLabel(document, '队员 1'), '队员3（ally-3）')
  await form.finish({ kind: 'setParty', members: ['hero', 'ally-3'] })
})

test('行内移动和删除动作使用同一图标组，删除只提交目标成员变化', async () => {
  const form = await commandForm({ kind: 'setParty', members: ['hero', 'ally-2'] })
  const groups = [...document.querySelectorAll('.cf-party-row-actions')]
  expect(groups).toHaveLength(2)
  for (const group of groups)
    expect(group.querySelectorAll('button.ds-icon-button')).toHaveLength(3)
  expect(
    groups[1]?.querySelector('[aria-label="从队伍移出：队员2（ally-2）"]')?.classList,
  ).toContain('ds-icon-button--danger')
  await click('从队伍移出：队员2（ally-2）')
  await form.finish({ kind: 'setParty', members: ['hero'] })
})

test('下移队长只交换当前两名成员的站位', async () => {
  const form = await commandForm({ kind: 'setParty', members: ['hero', 'ally-2', 'ally-3'] })
  await click('下移主角（hero）')
  expect(comboboxByAriaLabel(document, '队长').textContent).toContain('ally-2')
  await form.finish({ kind: 'setParty', members: ['ally-2', 'hero', 'ally-3'] })
})

test('旧挂载指令可启用保留队形并提交布尔值', async () => {
  const kind = 'mountParty'
  const target = { scene: 'start', entity: 'npc' }
  const form = await commandForm(
    { kind, target },
    { includeEntity: true, requireLeafFormRow: false },
  )
  const label = '保留登船时的队形'
  const fields = [...document.querySelectorAll('[role="dialog"] label')].filter(
    (element) => element.textContent === label,
  )
  expect(fields).toHaveLength(1)
  expect(fields[0]?.querySelector<HTMLInputElement>('input[type="checkbox"]')?.checked).toBe(false)
  await clickCheckboxByLabel(document, label)
  await form.finish({ kind, target, preserveFormation: true })
})
