// @vitest-environment jsdom
import type { EnemyDef } from '@type-pal/content'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/bitmap-test-port.js'
import type { EditSession } from '../core/edit-session.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import {
  buttonByLabel,
  chooseComboboxOption,
  clickButton,
  clickCheckboxByLabel,
  comboboxByAriaLabel,
  setInputValue,
  useActEnvironment,
} from './__tests__/dom-gestures.js'
import { enemyDefinition } from './__tests__/enemy-authoring-project.js'
import { mountEnemyAuthoring } from './__tests__/enemy-authoring-workbench.js'

const ENEMY_A = 'enemy-red'
const ENEMY_B = 'enemy-blue'

let root: Root
let host: HTMLDivElement

beforeEach(() => {
  useActEnvironment()
  installBrowserHardwarePorts()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  try {
    await act(async () => root.unmount())
  } finally {
    host.remove()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  }
})

const mount = (seed: Parameters<typeof mountEnemyAuthoring>[1]) => mountEnemyAuthoring(root, seed)

const SKILL_FIRE = 'skill-fire'
const SKILL_HEAL = 'skill-heal'

function undo(session: EditSession): boolean {
  let result = false
  act(() => {
    result = session.undo()
  })
  return result
}

function redo(session: EditSession): boolean {
  let result = false
  act(() => {
    result = session.redo()
  })
  return result
}

function deleteEnemyButton(): HTMLButtonElement {
  return buttonByLabel(host, '删除敌人')
}

function referencesTab(): HTMLButtonElement {
  const tab = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find((candidate) =>
    candidate.textContent?.includes('引用'),
  )
  expect(tab, '引用 tab').toBeDefined()
  return tab!
}

function referenceRows(): HTMLElement[] {
  return [...host.querySelectorAll<HTMLElement>('.ds-reference-list .ds-reference-row')]
}

function catalogRowByTitle(title: string): HTMLElement {
  const row = [...host.querySelectorAll<HTMLElement>('.ds-catalog-row')].find(
    (candidate) => candidate.querySelector('.ds-catalog-row__title')?.textContent?.trim() === title,
  )
  expect(row, `目录行「${title}」`).toBeDefined()
  return row!
}

function enemyRules(mounted: Awaited<ReturnType<typeof mount>>, enemyId = ENEMY_A) {
  return mounted.session.getState().enemies?.find((enemy) => enemy.id === enemyId)?.ai.rules
}

describe('敌人行动规则编辑', () => {
  test('敌人 AI 概率 0 作为有效作者值保留', async () => {
    const rule = {
      at: 'act',
      when: { kind: 'chance', percent: 75 },
      do: { kind: 'attack' },
    } satisfies NonNullable<EnemyDef['ai']['rules']>[number]
    const mounted = await mount({
      name: 'enemy-ai-zero-probability',
      enemies: [enemyDefinition(ENEMY_A, { ai: { resistanceToSorcery: 0, rules: [rule] } })],
      locale: { [`name.${ENEMY_A}`]: '赤鬼' },
    })
    const field = host.querySelector<HTMLInputElement>('input[aria-label="条件数值"]')
    if (!field) throw new Error('未打开敌人 AI 数值输入')
    await setInputValue(field, '0')
    expect(enemyRules(mounted)).toEqual([{ ...rule, when: { kind: 'chance', percent: 0 } }])
    expect(mounted.session.getHistoryVersion()).toBe(1)
    assertProjectSaveValid(mounted.session.getState())
    await setInputValue(field, '12.5')
    expect(enemyRules(mounted)).toEqual([{ ...rule, when: { kind: 'chance', percent: 12.5 } }])
    await setInputValue(field, '101')
    expect(enemyRules(mounted)).toEqual([{ ...rule, when: { kind: 'chance', percent: 12.5 } }])
    expect(mounted.session.getHistoryVersion()).toBe(2)
    expect(field.getAttribute('aria-invalid')).toBe('true')
  })

  test('敌人 AI 未登记技能时，施法选项不可提交', async () => {
    const rule = { at: 'act', do: { kind: 'attack' } } as const
    const mounted = await mount({
      name: 'enemy-ai-empty-skill-catalog',
      enemies: [enemyDefinition(ENEMY_A, { ai: { resistanceToSorcery: 0, rules: [rule] } })],
      locale: { [`name.${ENEMY_A}`]: '赤鬼' },
    })
    expect(mounted.session.getState().skills ?? []).toEqual([])
    await chooseComboboxOption(comboboxByAriaLabel(host, '执行动作'), '施法')
    expect(enemyRules(mounted)).toEqual([rule])
    expect(mounted.session.getHistoryVersion()).toBe(0)
    assertProjectSaveValid(mounted.session.getState())
  })

  test('敌人 AI 召唤数量为小数时保留现行规则和历史', async () => {
    const rule = { at: 'act', do: { kind: 'summon', count: 2 } } as const
    const mounted = await mount({
      name: 'enemy-ai-fractional-summon-count',
      enemies: [enemyDefinition(ENEMY_A, { ai: { resistanceToSorcery: 0, rules: [rule] } })],
      locale: { [`name.${ENEMY_A}`]: '赤鬼' },
    })
    const field = host.querySelector<HTMLInputElement>('input[aria-label="召唤数量"]')
    if (!field) throw new Error('未打开召唤数量输入')
    await setInputValue(field, '1.5')
    expect(enemyRules(mounted)).toEqual([rule])
    expect(mounted.session.getHistoryVersion()).toBe(0)
    assertProjectSaveValid(mounted.session.getState())
  })

  test('删除最后一条行动规则可撤销，历史只写一笔', async () => {
    const rule = { at: 'act', do: { kind: 'attack' } } as const
    const mounted = await mount({
      name: 'enemy-ai-remove-last-rule',
      enemies: [enemyDefinition(ENEMY_A, { ai: { resistanceToSorcery: 0, rules: [rule] } })],
      locale: { [`name.${ENEMY_A}`]: '赤鬼' },
    })
    await clickButton(host, '删除 AI 规则')
    expect(enemyRules(mounted)).toBeUndefined()
    expect(mounted.session.getHistoryVersion()).toBe(1)
    expect(undo(mounted.session)).toBe(true)
    expect(enemyRules(mounted)).toEqual([rule])
  })

  test.each([
    {
      label: '召唤',
      field: '召唤数量',
      action: { kind: 'summon', count: 1 },
      changed: { kind: 'summon', count: 3 },
    },
    {
      label: '分裂',
      field: '分裂数量',
      action: { kind: 'divide', copies: 1 },
      changed: { kind: 'divide', copies: 3 },
    },
  ] as const)('$label数量初值为 1，合法输入只有一笔历史并可撤销', async ({
    label,
    field,
    action,
    changed,
  }) => {
    const rule = { at: 'act', do: { kind: 'attack' } } as const
    const mounted = await mount({
      name: `enemy-ai-action-${action.kind}`,
      enemies: [enemyDefinition(ENEMY_A, { ai: { resistanceToSorcery: 0, rules: [rule] } })],
      locale: { [`name.${ENEMY_A}`]: '赤鬼' },
    })
    await chooseComboboxOption(comboboxByAriaLabel(host, '执行动作'), label)
    expect(enemyRules(mounted)).toEqual([{ ...rule, do: action }])
    expect(mounted.session.getHistoryVersion()).toBe(1)
    const input = host.querySelector<HTMLInputElement>(`input[aria-label="${field}"]`)!
    await setInputValue(input, '3')
    expect(enemyRules(mounted)).toEqual([{ ...rule, do: changed }])
    expect(mounted.session.getHistoryVersion()).toBe(2)
    assertProjectSaveValid(mounted.session.getState())
    expect(undo(mounted.session)).toBe(true)
    expect(enemyRules(mounted)).toEqual([{ ...rule, do: action }])
  })

  test('AI 规则行编辑：条件/数值/时机/动作/技能/目标/once 每步单命令到 session，undo/redo 逐格对称', async () => {
    const mounted = await mount({
      name: 'enemy-authoring-rule-edit',
      enemies: [enemyDefinition(ENEMY_A)],
      skills: [
        [SKILL_FIRE, '烈火咒'],
        [SKILL_HEAL, '还魂咒'],
      ],
      locale: { [`name.${ENEMY_A}`]: '赤鬼' },
      initialFocus: ENEMY_A,
    })
    const historyAtMount = mounted.session.getHistoryVersion()

    await act(async () => {
      buttonByLabel(host, '加规则').click()
    })
    expect(mounted.session.getHistoryVersion()).toBe(historyAtMount + 1)
    expect(enemyRules(mounted)).toEqual([{ at: 'act', do: { kind: 'attack' } }])

    await chooseComboboxOption(comboboxByAriaLabel(host, '触发条件'), 'HP 低于 %')
    expect(enemyRules(mounted)).toEqual([
      { at: 'act', when: { kind: 'hpBelow', percent: 30 }, do: { kind: 'attack' } },
    ])

    await setInputValue(host.querySelector<HTMLInputElement>('input[aria-label="条件数值"]')!, '15')
    expect(enemyRules(mounted)).toEqual([
      { at: 'act', when: { kind: 'hpBelow', percent: 15 }, do: { kind: 'attack' } },
    ])

    await chooseComboboxOption(comboboxByAriaLabel(host, '触发时机'), '轮起手')
    expect(enemyRules(mounted)).toEqual([
      { at: 'turnStart', when: { kind: 'hpBelow', percent: 15 }, do: { kind: 'attack' } },
    ])

    // 动作切换：施法默认带走首个技能 id。
    await chooseComboboxOption(comboboxByAriaLabel(host, '执行动作'), '施法')
    expect(enemyRules(mounted)).toEqual([
      {
        at: 'turnStart',
        when: { kind: 'hpBelow', percent: 15 },
        do: { kind: 'cast', skillId: SKILL_FIRE },
      },
    ])

    await chooseComboboxOption(comboboxByAriaLabel(host, '施放技能'), `还魂咒(${SKILL_HEAL})`)
    expect(enemyRules(mounted)).toEqual([
      {
        at: 'turnStart',
        when: { kind: 'hpBelow', percent: 15 },
        do: { kind: 'cast', skillId: SKILL_HEAL },
      },
    ])

    await chooseComboboxOption(comboboxByAriaLabel(host, '动作目标'), '集火残血')
    expect(enemyRules(mounted)).toEqual([
      {
        at: 'turnStart',
        when: { kind: 'hpBelow', percent: 15 },
        do: { kind: 'cast', skillId: SKILL_HEAL, target: 'lowestHp' },
      },
    ])

    // 回选「随机(原版)」：target 恢复缺省（undefined 语义）。
    await chooseComboboxOption(comboboxByAriaLabel(host, '动作目标'), '随机(原版)')
    expect(enemyRules(mounted)).toEqual([
      {
        at: 'turnStart',
        when: { kind: 'hpBelow', percent: 15 },
        do: { kind: 'cast', skillId: SKILL_HEAL },
      },
    ])

    await clickCheckboxByLabel(host, '1次')
    const finalRules = [
      {
        at: 'turnStart',
        when: { kind: 'hpBelow', percent: 15 },
        once: true,
        do: { kind: 'cast', skillId: SKILL_HEAL },
      },
    ]
    expect(enemyRules(mounted)).toEqual(finalRules)
    // 每次编辑恰好一条命令。
    expect(mounted.session.getHistoryVersion()).toBe(historyAtMount + 9)
    assertProjectSaveValid(mounted.session.getState())

    // undo 链逐格回退到「加规则前」；redo 回到终态。
    expect(undo(mounted.session)).toBe(true)
    expect(enemyRules(mounted)).toEqual([
      {
        at: 'turnStart',
        when: { kind: 'hpBelow', percent: 15 },
        do: { kind: 'cast', skillId: SKILL_HEAL },
      },
    ])
    for (let step = 0; step < 7; step += 1) expect(undo(mounted.session)).toBe(true)
    expect(enemyRules(mounted)).toEqual([{ at: 'act', do: { kind: 'attack' } }])
    expect(undo(mounted.session)).toBe(true)
    expect(enemyRules(mounted)).toBeUndefined()
    for (let step = 0; step < 9; step += 1) expect(redo(mounted.session)).toBe(true)
    expect(enemyRules(mounted)).toEqual(finalRules)
    assertProjectSaveValid(mounted.session.getState())
  })

  test('UI 创建变身/召唤规则实时产生真实引用：目标敌人删除被阻断，改回同种召唤即解除', async () => {
    const mounted = await mount({
      name: 'enemy-authoring-rule-reference',
      enemies: [enemyDefinition(ENEMY_A), enemyDefinition(ENEMY_B)],
      locale: { [`name.${ENEMY_A}`]: '赤鬼', [`name.${ENEMY_B}`]: '青鬼' },
      initialFocus: ENEMY_B,
    })
    expect(host.querySelector('h1')?.textContent).toBe('青鬼')

    // 在青鬼上加规则并切到变身：默认带走 enemies[0]（赤鬼）作为变身目标。
    await act(async () => {
      buttonByLabel(host, '加规则').click()
    })
    const historyAfterAdd = mounted.session.getHistoryVersion()
    await chooseComboboxOption(comboboxByAriaLabel(host, '执行动作'), '变身')
    expect(mounted.session.getHistoryVersion()).toBe(historyAfterAdd + 1)
    expect(enemyRules(mounted, ENEMY_B)).toEqual([
      { at: 'act', do: { kind: 'transform', enemyId: ENEMY_A } },
    ])

    // 引用证明：赤鬼被「变身目标」阻断删除。
    await act(async () => {
      catalogRowByTitle('赤鬼').click()
    })
    expect(host.querySelector('h1')?.textContent).toBe('赤鬼')
    expect(referencesTab().textContent).toContain('引用 1')
    await act(async () => {
      referencesTab().click()
    })
    expect(
      referenceRows().map((row) => ({
        title: row.querySelector('.ds-reference-row__title')?.textContent,
        detail: row.querySelector('.ds-reference-row__detail')?.textContent,
        path: row.querySelector('.ds-reference-row__path')?.textContent,
      })),
    ).toEqual([
      {
        title: `敌人 ${ENEMY_B}`,
        detail: '变身目标',
        path: `enemies[1](${ENEMY_B}).ai.rules[0].do.enemyId`,
      },
    ])
    expect(deleteEnemyButton().disabled).toBe(true)

    // 召唤同种：enemyId 缺省不产生跨敌引用，赤鬼删除解锁。
    await act(async () => {
      catalogRowByTitle('青鬼').click()
    })
    await chooseComboboxOption(comboboxByAriaLabel(host, '执行动作'), '召唤')
    expect(enemyRules(mounted, ENEMY_B)).toEqual([{ at: 'act', do: { kind: 'summon', count: 1 } }])
    expect(comboboxByAriaLabel(host, '召唤敌人').textContent).toContain('同种')
    await act(async () => {
      catalogRowByTitle('赤鬼').click()
    })
    expect(referencesTab().textContent).toContain('引用 0')
    expect(deleteEnemyButton().disabled).toBe(false)

    // 指定召唤目标：enemy-summon 引用出现并再次阻断。
    await act(async () => {
      catalogRowByTitle('青鬼').click()
    })
    await chooseComboboxOption(comboboxByAriaLabel(host, '召唤敌人'), '赤鬼')
    expect(enemyRules(mounted, ENEMY_B)).toEqual([
      { at: 'act', do: { kind: 'summon', enemyId: ENEMY_A, count: 1 } },
    ])
    await act(async () => {
      catalogRowByTitle('赤鬼').click()
    })
    await act(async () => {
      referencesTab().click()
    })
    expect(
      referenceRows().map((row) => row.querySelector('.ds-reference-row__detail')?.textContent),
    ).toEqual(['召唤目标'])
    expect(deleteEnemyButton().disabled).toBe(true)

    // 改回同种即解除；规则编辑全程是同一合法项目内的真实命令。
    await act(async () => {
      catalogRowByTitle('青鬼').click()
    })
    await chooseComboboxOption(comboboxByAriaLabel(host, '召唤敌人'), '同种')
    expect(enemyRules(mounted, ENEMY_B)).toEqual([{ at: 'act', do: { kind: 'summon', count: 1 } }])
    await act(async () => {
      catalogRowByTitle('赤鬼').click()
    })
    expect(referencesTab().textContent).toContain('引用 0')
    expect(deleteEnemyButton().disabled).toBe(false)
    assertProjectSaveValid(mounted.session.getState())
  })
})
