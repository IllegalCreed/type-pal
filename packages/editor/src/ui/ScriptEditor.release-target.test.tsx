// @vitest-environment jsdom
import { act } from 'react'
import { expect, test } from 'vitest'
import { choose, commandForm, row } from './__tests__/script-command-dialog-fixture.js'

test('归还指定实体控制时可以在作者指令弹窗重新选择实体', async () => {
  const target = { scene: 'start', entity: 'npc' }
  const form = await commandForm(
    { kind: 'releaseEntity', target },
    { includeEntity: true, includeSecondEntity: true, requireLeafFormRow: false },
  )
  const picker = document.querySelector<HTMLButtonElement>(
    'button[role="combobox"][aria-label="实体"]',
  )
  expect(picker?.textContent ?? null).toBe('npc')
  await act(async () => picker?.click())
  const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
    (candidate) => candidate.textContent === 'npc-2',
  )
  expect(option).toBeDefined()
  await act(async () => option?.click())
  await form.finish({ kind: 'releaseEntity', target: { ...target, entity: 'npc-2' } })
})

test('选择归还全部时，仅在确认后清除已有的实体地址', async () => {
  const form = await commandForm(
    { kind: 'releaseEntity', target: { scene: 'start', entity: 'npc' } },
    { includeEntity: true, requireLeafFormRow: false },
  )

  await choose('释放范围', '全部已接管实体')
  expect(document.querySelector('[role="combobox"][aria-label="实体"]')).toBeNull()
  await form.finish({ kind: 'releaseEntity', target: undefined })
})

test('工作区没有实体时，保留归还全部的指令且不能产生缺失地址', async () => {
  const form = await commandForm({ kind: 'releaseEntity' }, { requireLeafFormRow: false })
  const scope = row('释放范围').querySelector<HTMLButtonElement>('button[role="combobox"]')
  expect(scope?.textContent).toBe('全部已接管实体')
  await act(async () => scope?.click())
  const specific = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
    (option) => option.textContent === '指定实体',
  )
  expect(specific?.getAttribute('aria-disabled')).toBe('true')
  await act(async () => specific?.click())
  expect(scope?.textContent).toBe('全部已接管实体')
  await form.finishUnchanged()
})
