// @vitest-environment jsdom

import type { AuthorCommand } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { choose, click, commandForm, input, row } from './__tests__/command-form-current-fixture.js'
import { chooseComboboxOption, comboboxByAriaLabel } from './__tests__/dom-gestures.js'

describe('当前角色状态与编队命令的正式弹窗提交', () => {
  test('状态施加从护体切到临时毒抗，只提交同一实际角色的新加值', async () => {
    const command: AuthorCommand = {
      kind: 'applyActorCondition',
      actor: 'hero',
      condition: { kind: 'status', status: 'protect', turns: 3 },
    }
    const f = await commandForm(command)
    await choose('当前状态', '临时毒抗')
    await input('毒抗加值', 7)
    await f.finish({
      kind: 'applyActorCondition',
      actor: 'hero',
      condition: { kind: 'poisonResistance', amount: 7 },
    })
  })

  test('状态清除从指定状态切到全部临时毒抗，不携带旧 status', async () => {
    const f = await commandForm({
      kind: 'clearActorCondition',
      actor: 'hero',
      condition: { kind: 'status', status: 'protect' },
    })
    await choose('清除状态', '全部临时毒抗')
    await f.finish({
      kind: 'clearActorCondition',
      actor: 'hero',
      condition: { kind: 'poisonResistance' },
    })
  })

  test('从一人编队添加到合法三人阵容，队长与实际角色稳定 ID 顺序不变', async () => {
    const f = await commandForm({ kind: 'setParty', members: ['hero'] })
    await click('添加队员')
    await click('添加队员')
    expect(row('').textContent).toContain('顺序=站位')
    const rows = [...document.querySelectorAll<HTMLElement>('[role="dialog"] .cf-party-row')]
    expect(rows.map((entry) => entry.querySelector('.cf-label')?.textContent)).toEqual([
      '队长',
      '队员 1',
      '队员 2',
    ])
    await f.finish({ kind: 'setParty', members: ['hero', 'ally-2', 'ally-3'] })
  })

  test('所有可用角色已入队时，不再追加重复角色', async () => {
    const members = ['hero', 'ally-2', 'ally-3', 'ally-4', 'ally-5']
    const f = await commandForm({ kind: 'setParty', members })
    await click('添加队员')
    await click('完成')
    f.pending()
  })

  test('单人阵容不移出最后一名队员', async () => {
    const f = await commandForm({ kind: 'setParty', members: ['hero'] })
    await click('从队伍移出：主角（hero）')
    await click('完成')
    f.pending()
  })

  test('替换队员时，不得复制另一个位置上的角色', async () => {
    const f = await commandForm({ kind: 'setParty', members: ['hero', 'ally-2'] })
    await chooseComboboxOption(comboboxByAriaLabel(document, '队员 1'), '主角（hero）')
    await click('完成')
    f.pending()
  })

  test('已有重复成员仍可替换成未入队的角色', async () => {
    const f = await commandForm({ kind: 'setParty', members: ['hero', 'hero'] })
    await chooseComboboxOption(comboboxByAriaLabel(document, '队员 1'), '队员2（ally-2）')
    await f.finish({ kind: 'setParty', members: ['hero', 'ally-2'] })
  })

  test('毒抗加值超出安全整数范围时，保留可提交的原值', async () => {
    const f = await commandForm({
      kind: 'applyActorCondition',
      actor: 'hero',
      condition: { kind: 'poisonResistance', amount: 7 },
    })
    await input('毒抗加值', '9007199254740992')
    await click('完成')
    f.pending()
  })
})
