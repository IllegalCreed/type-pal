// @vitest-environment jsdom
import type { PoisonDef } from '@type-pal/content'
import { act } from 'react'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { EditSession } from '../core/edit-session.js'
import { mountDataMode } from './__tests__/data-mode-fixture.js'
import {
  chooseComboboxOption,
  clickButton,
  clickCheckboxByLabel,
  fieldControlByLabel,
  setInputValue,
} from './__tests__/dom-gestures.js'
import { loadPoisonAuthoringProject } from './__tests__/poison-authoring-project.js'

const rewardPoison: PoisonDef = {
  id: 1,
  name: '寄生毒',
  curability: 'incurable',
  color: 0,
  playerTicks: [{ hpDelta: -8, grantItem: 'hatchling', grantNarration: 'hatch', selfCure: true }],
  enemyTicks: [{ hpDelta: -4 }],
}

let page: Awaited<ReturnType<typeof mountDataMode>>
beforeEach(async () => {
  page = await mountDataMode()
})
afterEach(async () => page.unmount())

async function showPoison(poison = rewardPoison) {
  const project = await loadPoisonAuthoringProject({
    poisons: [poison],
    items: [
      { id: 'hatchling', name: '灵蛊', desc: [], buyPrice: 0, sellPrice: 0, sellable: false },
    ],
    locale: { hatch: '得到了灵蛊。' },
  })
  const session = new EditSession(project.state)
  await page.renderSession(project, session, { tab: 'poison' })
  return {
    session,
    reopen: () => project.reopen(session.getState()),
  }
}

function tickCollection(side: 'player' | 'enemy') {
  const section = page.host.querySelector<HTMLElement>(
    `[data-ds-reorder-scope="poison:1:${side}-ticks"]`,
  )
  if (!section) throw new Error(`expected the ${side} tick collection`)
  return section
}

test('clearing a poison tick reward removes its narration and keeps the project reopenable', async () => {
  const { session, reopen } = await showPoison()
  await chooseComboboxOption(
    fieldControlByLabel<HTMLButtonElement>(tickCollection('player'), '产道具'),
    '(无)',
  )
  const cleared = await reopen()
  expect(cleared.poisons).toEqual([
    { ...rewardPoison, playerTicks: [{ hpDelta: -8, selfCure: true }] },
  ])
  expect(cleared.locale.hatch).toBe('得到了灵蛊。')
  await act(async () => {
    expect(session.undo()).toBe(true)
  })
  expect((await reopen()).poisons).toEqual([rewardPoison])
})

test('each poison number label is associated with the actual editable input', async () => {
  await showPoison()
  for (const text of ['染色#', '扣血', '半血上限']) {
    const label = [...page.host.querySelectorAll('label')].find(
      (candidate) => candidate.textContent?.trim() === text,
    )
    if (!label) throw new Error(`expected editor label ${text}`)
    expect(label.control, text).toBeInstanceOf(HTMLInputElement)
  }
})

test.each([
  { field: '染色#', text: '-1' },
  { field: '扣血', text: '0.5' },
  { field: '扣血', text: '9007199254740992' },
  { field: '半血上限', text: '0' },
])('rejects $text for $field before writing author history', async ({ field, text }) => {
  const { session, reopen } = await showPoison()
  const scope = field === '染色#' ? page.host : tickCollection('player')
  const input = fieldControlByLabel<HTMLInputElement>(scope, field)
  const historyBefore = session.getHistoryVersion()
  await setInputValue(input, text)
  expect(session.getState().poisons).toEqual([rewardPoison])
  expect(session.getHistoryVersion()).toBe(historyBefore)
  expect(input.getAttribute('aria-invalid')).toBe('true')
  expect((await reopen()).poisons).toEqual([rewardPoison])
})

test('each player tick field writes once without changing the enemy sequence', async () => {
  const initial = { ...rewardPoison, playerTicks: [{ hpDelta: -10 }] }
  const { session, reopen } = await showPoison(initial)
  const player = tickCollection('player')
  const tick = () => session.getState().poisons?.[0]?.playerTicks?.[0]
  const initialHistory = session.getHistoryVersion()
  await setInputValue(fieldControlByLabel<HTMLInputElement>(player, '扣血'), '-25')
  expect(tick()).toEqual({ hpDelta: -25 })
  await setInputValue(fieldControlByLabel<HTMLInputElement>(player, '半血上限'), '2')
  expect(tick()).toEqual({ hpDelta: -25, halveHp: 2 })
  await chooseComboboxOption(fieldControlByLabel<HTMLButtonElement>(player, '产道具'), '灵蛊')
  expect(tick()).toEqual({ hpDelta: -25, halveHp: 2, grantItem: 'hatchling' })
  await clickCheckboxByLabel(player, '自解')
  expect(tick()).toEqual({ hpDelta: -25, halveHp: 2, grantItem: 'hatchling', selfCure: true })
  expect(session.getHistoryVersion()).toBe(initialHistory + 4)
  expect((await reopen()).poisons).toEqual([
    {
      ...initial,
      playerTicks: [{ hpDelta: -25, halveHp: 2, grantItem: 'hatchling', selfCure: true }],
    },
  ])
  for (const expected of [
    { hpDelta: -25, halveHp: 2, grantItem: 'hatchling' },
    { hpDelta: -25, halveHp: 2 },
    { hpDelta: -25 },
    { hpDelta: -10 },
  ]) {
    await act(async () => expect(session.undo()).toBe(true))
    expect(tick()).toEqual(expected)
  }
  expect((await reopen()).poisons).toEqual([initial])
})

test('editing an enemy tick preserves the player sequence', async () => {
  const { reopen } = await showPoison()
  await setInputValue(fieldControlByLabel<HTMLInputElement>(tickCollection('enemy'), '扣血'), '-40')
  expect((await reopen()).poisons).toEqual([{ ...rewardPoison, enemyTicks: [{ hpDelta: -40 }] }])
})

test('removing the last tick drops the key and adding a tick starts a new sequence', async () => {
  const { session, reopen } = await showPoison()
  const initialHistory = session.getHistoryVersion()
  const player = tickCollection('player')
  await clickButton(player, '删除回合 1')
  expect((await reopen()).poisons?.[0]).not.toHaveProperty('playerTicks')
  expect(session.getState().poisons?.[0]?.enemyTicks).toEqual([{ hpDelta: -4 }])
  const section = player.closest<HTMLElement>('.ds-workbench-section')
  if (!section) throw new Error('expected the player tick section')
  await clickButton(section, '添加回合')
  expect((await reopen()).poisons?.[0]?.playerTicks).toEqual([{ hpDelta: -10 }])
  expect(session.getHistoryVersion()).toBe(initialHistory + 2)
  await act(async () => expect(session.undo()).toBe(true))
  expect((await reopen()).poisons?.[0]).not.toHaveProperty('playerTicks')
  await act(async () => expect(session.undo()).toBe(true))
  expect((await reopen()).poisons).toEqual([rewardPoison])
})
