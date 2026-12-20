// @vitest-environment jsdom
import { act } from 'react'
import { describe, expect, test } from 'vitest'
import { chooseComboboxOption, comboboxByAriaLabel } from './__tests__/dom-gestures.js'
import { choose, click, commandForm, row } from './__tests__/script-command-dialog-fixture.js'

describe('ScriptEditor 共享脚本作用实体', () => {
  test('未登记的内置同名脚本保留失效标记，可改选当前脚本', async () => {
    const form = await commandForm(
      { kind: 'callScript', script: 'constructor' },
      { includeSharedScript: true, requireLeafFormRow: false },
    )
    const trigger = row('共享脚本').querySelector<HTMLButtonElement>('[role="combobox"]')!
    expect(trigger.textContent).toContain('constructor（引用失效）')
    await act(async () => trigger.click())
    expect(
      [...document.querySelectorAll('[role="option"]')].map((item) => item.textContent),
    ).toEqual(['constructor（引用失效）', '治疗 · shared/user/heal'])
    await choose('共享脚本', '治疗')
    await form.finish({ kind: 'callScript', script: 'shared/user/heal' })
  })

  test('共享脚本可指定当前场景的真实实体作为 self，且不改脚本身份', async () => {
    const form = await commandForm(
      { kind: 'callScript', script: 'shared/user/heal' },
      { requireLeafFormRow: false, includeEntity: true, includeSharedScript: true },
    )
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain(
      '治疗 · shared/user/heal',
    )
    await click('指定另一个作用实体')
    await form.finish({
      kind: 'callScript',
      script: 'shared/user/heal',
      self: { scene: 'start', entity: 'npc' },
    })
  })

  test('共享脚本切回当前执行者会删除显式 self，不留旧实体引用', async () => {
    const form = await commandForm(
      {
        kind: 'callScript',
        script: 'shared/user/heal',
        self: { scene: 'start', entity: 'npc' },
      },
      { requireLeafFormRow: false, includeEntity: true, includeSharedScript: true },
    )
    await click('使用当前实体')
    await form.finish({ kind: 'callScript', script: 'shared/user/heal', self: undefined })
  })

  test('共享脚本悬空 self 场景呈引用失效且实体降级文本，重选合法场景自动改绑首个实体', async () => {
    const form = await commandForm(
      { kind: 'callScript', script: 'shared/user/heal', self: { scene: 'gone', entity: 'npc-2' } },
      {
        requireLeafFormRow: false,
        includeEntity: true,
        includeSecondEntity: true,
        includeSharedScript: true,
      },
    )
    const scene = comboboxByAriaLabel(document, '场景')
    expect(scene.textContent).toContain('gone（引用失效）')
    expect(
      document.querySelector('[role="dialog"] [role="combobox"][aria-label="实体"]'),
      '场景悬空时实体不得伪装成可选下拉',
    ).toBeNull()
    const entityField = document.querySelector<HTMLInputElement>(
      '[role="dialog"] input[aria-label="实体"]',
    )
    expect(entityField?.value).toBe('npc-2')
    await chooseComboboxOption(scene, 'start')
    await form.finish({
      kind: 'callScript',
      script: 'shared/user/heal',
      self: { scene: 'start', entity: 'npc' },
    })
  })
})
