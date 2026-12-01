// @vitest-environment jsdom
import { act } from 'react'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { battleTrialProjectFiles } from '../core/__tests__/battle-trial-project.js'
import type { BattleTrialSubject } from '../core/battle-simulator-state.js'
import { AddBattleFieldCommand, AddEnemyTeamCommand, AddPoisonCommand } from '../core/commands.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import {
  loadLegalUiProject,
  loadLegalUiProjectFiles,
} from './__tests__/authoring-project-fixture.js'
import { dataModeProps, mountDataMode } from './__tests__/data-mode-fixture.js'
import { buttonByLabel, catalogRowByTitle } from './__tests__/dom-gestures.js'

let page: Awaited<ReturnType<typeof mountDataMode>>

beforeEach(async () => {
  page = await mountDataMode()
})
afterEach(async () => page.unmount())

test('copies a deep-linked battlefield and reports the new ID to the route owner', async () => {
  const legal = await loadLegalUiProject('battlefield-route')
  const state = new AddBattleFieldCommand({
    id: 6,
    name: '云海',
    screenWave: 0,
    magicEffect: { wind: 0, thunder: 0, water: 0, fire: 0, earth: 0 },
  }).apply(legal.state)
  assertProjectSaveValid(state)
  const props = dataModeProps({ ...legal, state })
  const { session } = props
  const focused: Array<string | undefined> = []
  await page.render({
    ...props,
    tab: 'battlefield',
    focusObjectId: '6',
    onObjectFocus: (id) => focused.push(id),
  })
  expect(page.host.querySelector('.ds-object-hero__id')?.textContent).toBe('#006')

  const before = session.getHistoryVersion()
  focused.length = 0
  await act(async () => buttonByLabel(page.host, '复制当前战场').click())
  expect(session.getState().battleFields?.map(({ id }) => id)).toEqual([6, 7])
  expect(session.getHistoryVersion()).toBe(before + 1)
  expect(focused).toEqual(['7', '6'])
  // The parent has kept its deep link; copying leaves the route at the original battlefield.
  expect(page.host.querySelector('.ds-object-hero__id')?.textContent).toBe('#006')

  await act(async () => expect(session.undo()).toBe(true))
  expect(session.getState().battleFields?.map(({ id }) => id)).toEqual([6])
  assertProjectSaveValid(session.getState())
})

test('poison navigation changes selection without writing project history', async () => {
  const legal = await loadLegalUiProject('poison-route')
  const first = new AddPoisonCommand(1, '赤蝎粉').apply(legal.state)
  const state = new AddPoisonCommand(2, '无影毒').apply(first)
  assertProjectSaveValid(state)
  const props = dataModeProps({ ...legal, state })
  const focused: Array<string | undefined> = []
  await page.render({
    ...props,
    tab: 'poison',
    focusObjectId: '2',
    onObjectFocus: (id) => focused.push(id),
  })
  expect(page.host.querySelector('h1')?.textContent).toBe('无影毒')
  const before = props.session.getHistoryVersion()
  await act(async () => catalogRowByTitle(page.host, '赤蝎粉').click())
  expect(page.host.querySelector('h1')?.textContent).toBe('赤蝎粉')
  expect(focused.at(-1)).toBe('1')
  expect(props.session.getHistoryVersion()).toBe(before)
})

test('switches from the single-enemy workbench to a team and sends the corresponding trial subjects', async () => {
  const legal = await loadLegalUiProjectFiles(await battleTrialProjectFiles())
  const state = new AddEnemyTeamCommand({ id: 'extra-team', slots: ['dummy'] }).apply(legal.state)
  assertProjectSaveValid(state)
  const props = dataModeProps({ ...legal, state })
  const trials: BattleTrialSubject[] = []
  const onBattleTrial = (subject: BattleTrialSubject) => trials.push(subject)
  await page.render({ ...props, tab: 'enemy', focusObjectId: 'dummy', onBattleTrial })
  expect(page.host.querySelector('h1')?.textContent).toContain('练习对手')
  await act(async () => buttonByLabel(page.host, '试打').click())

  await page.render({ ...props, tab: 'enemy-team', focusObjectId: 'extra-team', onBattleTrial })
  expect(page.host.querySelector('main')?.getAttribute('aria-label')).toBe('敌队工作区')
  expect(page.host.querySelector('h1')?.textContent).toBe('extra-team')
  await act(async () => buttonByLabel(page.host, '试打').click())
  expect(trials).toEqual([
    { kind: 'enemy', id: 'dummy' },
    { kind: 'enemy-team', id: 'extra-team' },
  ])
  expect(props.session.canUndo()).toBe(false)
})
