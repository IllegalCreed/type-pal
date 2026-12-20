// @vitest-environment jsdom
import type { SkillData, SkillEffect } from '@type-pal/content'
import type { AssetBase } from '@type-pal/reforge'
import { act, useSyncExternalStore } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/canvas-test-ports.js'
import { EditSession } from '../core/edit-session.js'
import { createEditorAssetReader, type EditorAssetReader } from '../core/editor-asset-reader.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import { collectCurrentProjectReferenceIndex } from '../core/project-reference-adapters.js'
import { loadLegalUiProject } from './__tests__/authoring-project-fixture.js'
import {
  chooseComboboxOption,
  clickButton,
  clickCheckboxByLabel,
  comboboxByAriaLabel,
  fieldControlByLabel,
  setInputValue,
} from './__tests__/dom-gestures.js'
import { SkillTab } from './SkillTab.js'

function skill(effects: SkillData['effects'] = [], id = 'skill-effect-authoring'): SkillData {
  return {
    id,
    name: '作者效果技能',
    desc: '',
    cost: { mp: 5 },
    usableOutsideBattle: false,
    target: 'allEnemies',
    effects,
    animation: { effectSprite: 0xffff },
  }
}

let root: Root
let host: HTMLDivElement

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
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
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  }
})

type Notice = { kind: 'info' | 'error'; message: string } | undefined

function Harness(props: {
  session: EditSession
  onStatusNotice?: (notice: Notice) => void
  assetBase: AssetBase
  assetReader: EditorAssetReader
}) {
  const { session, assetBase, assetReader, onStatusNotice } = props
  useSyncExternalStore(
    (callback) => session.subscribe(callback),
    () => session.getVersion(),
  )
  const current = session.getState()
  return (
    <SkillTab
      skills={current.skills}
      items={current.items}
      session={session}
      assetBase={assetBase}
      assetCatalog={current.assetCatalog}
      assetReader={assetReader}
      battleSprites={current.battleSprites}
      referenceIndex={collectCurrentProjectReferenceIndex(current)}
      referenceStatus="current"
      getCurrentReferenceIndex={collectCurrentProjectReferenceIndex}
      onStatusNotice={onStatusNotice}
    />
  )
}

async function mountSkill(
  skills: SkillData[],
  options: { withSummon?: boolean; onStatusNotice?: (notice: Notice) => void } = {},
): Promise<EditSession> {
  const project = await loadLegalUiProject('skill-effect-authoring')
  const state = {
    ...project.state,
    skills,
    poisons: [{ id: 1, name: '石化毒', color: 0, curability: 'common' as const }],
  }
  if (options.withSummon) {
    const starter = state.battleSprites.find((definition) => definition.id === 'starter-fighter')
    if (!starter) throw new Error('缺测试工程的战斗帧源')
    state.battleSprites = [
      ...state.battleSprites,
      { id: 'summon-fox', label: '灵狐', asset: starter.asset, profile: { kind: 'summon' } },
    ]
  }
  assertProjectSaveValid(state)
  const session = new EditSession(state)
  const assetReader = createEditorAssetReader(project.source, () => session.getState())
  await act(async () =>
    root.render(
      <Harness
        session={session}
        onStatusNotice={options.onStatusNotice}
        assetBase={project.assetBase}
        assetReader={assetReader}
      />,
    ),
  )
  return session
}

const DEFAULT_EFFECT_CASES = [
  { option: '回体力', effect: { kind: 'healHp', amount: 50 } },
  { option: '回真气', effect: { kind: 'healMp', amount: 20 } },
  { option: '复活', effect: { kind: 'revive', hpPercent: 10 } },
  { option: '解状态', effect: { kind: 'removeStatus', statuses: [] } },
  { option: '下毒', effect: { kind: 'applyPoison', poisonId: '' } },
  { option: '解毒', effect: { kind: 'curePoison' } },
  {
    option: '属性增益',
    effect: { kind: 'buffStat', stat: 'attack', percent: 50, duration: 'battle' },
  },
  { option: '即死', effect: { kind: 'instantKill' } },
  {
    option: '直接增减资源',
    effect: { kind: 'resourceDelta', resource: 'hp', delta: -1 },
  },
  { option: '偷窃', effect: { kind: 'steal', rate: 50 } },
  { option: '收宝', effect: { kind: 'collectTreasure' } },
  { option: '脱离战斗', effect: { kind: 'fleeBattle' } },
  {
    option: '金钱伤害',
    effect: { kind: 'moneyDamage', maxSpend: 5000, num: 2, den: 5, elemental: 0 },
  },
] satisfies Array<{ option: string; effect: SkillEffect }>

test.each(DEFAULT_EFFECT_CASES)('$option 类型切换提交精确缺省效果体并可 undo', async ({
  option,
  effect,
}) => {
  const session = await mountSkill([skill([{ kind: 'damage', power: 10, elemental: 0 }])])
  await chooseComboboxOption(comboboxByAriaLabel(host, '效果 1 类型'), option)
  expect(session.getState().skills[0]!.effects).toEqual([effect])
  await act(async () => {
    expect(session.undo()).toBe(true)
  })
  expect(session.getState().skills[0]!.effects).toEqual([
    { kind: 'damage', power: 10, elemental: 0 },
  ])
})

test('变身：blank 项目的 player-fighter 精灵直接可用', async () => {
  const session = await mountSkill([skill([{ kind: 'damage', power: 10, elemental: 0 }])])
  await chooseComboboxOption(comboboxByAriaLabel(host, '效果 1 类型'), '变身')
  expect(session.getState().skills[0]!.effects).toEqual([
    { kind: 'trance', battleSprite: 'starter-fighter' },
  ])
})

test('选中召唤效果后缺省体引用已登记的召唤精灵', async () => {
  const session = await mountSkill([skill([{ kind: 'damage', power: 10, elemental: 0 }])], {
    withSummon: true,
  })
  await chooseComboboxOption(comboboxByAriaLabel(host, '效果 1 类型'), '召唤')
  expect(session.getState().skills[0]?.effects).toEqual([
    { kind: 'summon', battleSprite: 'summon-fox' },
  ])
  assertProjectSaveValid(session.getState())
})

test('效果参数字段：五行、回复量、资源类型与偷窃概率写入各自效果', async () => {
  const session = await mountSkill([
    skill([
      { kind: 'damage', power: 10, elemental: 0 },
      { kind: 'healHp', amount: 50 },
      { kind: 'resourceDelta', resource: 'hp', delta: -1 },
      { kind: 'applyPoison', poisonId: '1' },
      { kind: 'steal', rate: 50 },
    ]),
  ])
  await chooseComboboxOption(comboboxByAriaLabel(host, '效果 1 类型'), '伤害')
  // 五行下拉选择「毒」= 6。
  const elemental = fieldControlByLabel<HTMLButtonElement>(host, '五行')
  await chooseComboboxOption(elemental, '毒')
  expect(session.getState().skills[0]!.effects[0]).toEqual({
    kind: 'damage',
    power: 10,
    elemental: 6,
  })

  const amount = fieldControlByLabel<HTMLInputElement>(host, '量')
  await setInputValue(amount, '77')
  expect(session.getState().skills[0]!.effects[1]).toEqual({ kind: 'healHp', amount: 77 })

  const resource = fieldControlByLabel<HTMLButtonElement>(host, '资源')
  await chooseComboboxOption(resource, '真气')
  expect(session.getState().skills[0]!.effects[2]).toEqual({
    kind: 'resourceDelta',
    resource: 'mp',
    delta: -1,
  })
  const delta = fieldControlByLabel<HTMLInputElement>(host, '增减')
  await setInputValue(delta, '4')
  expect(session.getState().skills[0]!.effects[2]).toEqual({
    kind: 'resourceDelta',
    resource: 'mp',
    delta: 4,
  })

  const rate = fieldControlByLabel<HTMLInputElement>(host, '成功率')
  await setInputValue(rate, '35')
  expect(session.getState().skills[0]!.effects[4]).toEqual({ kind: 'steal', rate: 35 })
})

test('敌方施法分支：分支效果写入敌方覆写，删除和撤销恢复同一内容', async () => {
  const session = await mountSkill([skill()])
  await clickButton(host, '添加敌人施法分支')
  expect(session.getState().skills[0]!.execution).toEqual({ enemy: { effects: [] } })
  const enemySection = host.querySelector<HTMLElement>('[data-side="enemy"]')
  if (!enemySection) throw new Error('enemy execution section missing')
  const enemyAdd = [...enemySection.querySelectorAll<HTMLButtonElement>('button')].find(
    (button) => button.textContent?.trim() === '添加分支效果',
  )
  expect(enemyAdd).toBeDefined()
  await act(async () => {
    enemyAdd!.click()
  })
  expect(session.getState().skills[0]!.execution?.enemy?.effects).toEqual([
    { kind: 'damage', power: 10, elemental: 0 },
  ])
  await clickButton(host, '删除敌人分支')
  expect(session.getState().skills[0]!.execution).toBeUndefined()
  await act(async () => {
    expect(session.undo()).toBe(true)
  })
  expect(session.getState().skills[0]!.execution).toEqual({
    enemy: { effects: [{ kind: 'damage', power: 10, elemental: 0 }] },
  })
})

test('玩家分支入场预备：勾选提交 remainingResourceDamage，取消清空', async () => {
  const session = await mountSkill([skill()])
  await clickButton(host, '添加玩家施法分支')
  expect(session.getState().skills[0]?.execution).toEqual({ player: { effects: [] } })
  const playerSection = host.querySelector('[data-side="player"]')!
  const prepareToggle = [...playerSection.querySelectorAll<HTMLLabelElement>('label')].find(
    (label) => label.textContent?.includes('施法前按剩余真气扣体力'),
  )
  expect(prepareToggle).toBeDefined()
  const prepareInput = prepareToggle!.querySelector<HTMLInputElement>('input[type="checkbox"]')!
  await act(async () => {
    prepareInput.click()
  })
  expect(session.getState().skills[0]!.execution?.player?.prepare).toEqual([
    { kind: 'remainingResourceDamage', resource: 'mp', multiplier: 8, consume: 'all' },
  ])
  await act(async () => {
    prepareInput.click()
  })
  expect(session.getState().skills[0]!.execution?.player?.prepare).toBeUndefined()
  const before = structuredClone(session.getState().skills[0]?.execution)
  await clickButton(host, '删除玩家分支')
  expect(session.getState().skills[0]?.execution).toBeUndefined()
  await act(async () => expect(session.undo()).toBe(true))
  expect(session.getState().skills[0]?.execution).toEqual(before)
})

describe('技能效果的作者字段', () => {
  test('追加默认伤害效果并只写一笔历史', async () => {
    const session = await mountSkill([skill()])
    await clickButton(host, '添加效果')
    expect(session.getState().skills[0]?.effects).toEqual([
      { kind: 'damage', power: 10, elemental: 0 },
    ])
    expect(session.getHistoryVersion()).toBe(1)
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().skills[0]?.effects).toEqual([])
  })

  test('更换状态效果后，缺少召唤精灵只在现有入口显示提示', async () => {
    const notices: Notice[] = []
    const session = await mountSkill([skill([{ kind: 'damage', power: 10, elemental: 0 }])], {
      onStatusNotice: (notice) => notices.push(notice),
    })
    const effect = comboboxByAriaLabel(host, '效果 1 类型')
    await chooseComboboxOption(effect, '上状态')
    const applied = [{ kind: 'applyStatus', status: 'sleep', turns: 3 }]
    expect(session.getState().skills[0]?.effects).toEqual(applied)
    await chooseComboboxOption(effect, '召唤')
    expect(session.getState().skills[0]?.effects).toEqual(applied)
    expect(session.getHistoryVersion()).toBe(1)
    expect(notices.at(-1)).toEqual({ kind: 'error', message: '请先在战斗精灵库创建 summon 定义' })
  })

  test('条件门概率通过真实表单改变，撤销恢复原概率', async () => {
    const session = await mountSkill([skill([{ kind: 'gate', chance: 50 }])])
    await setInputValue(fieldControlByLabel(host, '概率%'), '80')
    expect(session.getState().skills[0]?.effects).toEqual([{ kind: 'gate', chance: 80 }])
    expect(session.getHistoryVersion()).toBe(1)
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().skills[0]?.effects).toEqual([{ kind: 'gate', chance: 50 }])
  })

  test('下毒目标写入真实登记 ID，撤销移除这条现行引用', async () => {
    const session = await mountSkill([skill([{ kind: 'damage', power: 10, elemental: 0 }])])
    const blockers = () =>
      collectCurrentProjectReferenceIndex(session.getState()).deletionImpact({
        kind: 'poison',
        id: '1',
      }).blockers
    await chooseComboboxOption(comboboxByAriaLabel(host, '效果 1 类型'), '下毒')
    expect(blockers()).toEqual([])
    expect(() => assertProjectSaveValid(session.getState())).toThrow(
      '保存前技能数据校验失败：skills.skills[0].effects[0].poisonId: 期望非空字符串',
    )
    const before = session.getHistoryVersion()
    await setInputValue(fieldControlByLabel(host, '毒 id'), '1')
    expect(session.getState().skills[0]?.effects).toEqual([{ kind: 'applyPoison', poisonId: '1' }])
    expect(session.getHistoryVersion()).toBe(before + 1)
    expect(blockers()).toEqual([
      expect.objectContaining({
        detail: '技能 作者效果技能 · 施加毒',
        locator: { kind: 'object', object: { kind: 'skill', id: 'skill-effect-authoring' } },
        target: { kind: 'poison', id: '1' },
        where: 'skills[0](skill-effect-authoring).effects[0].poisonId',
      }),
    ])
    assertProjectSaveValid(session.getState())
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().skills[0]?.effects).toEqual([{ kind: 'applyPoison', poisonId: '' }])
    expect(blockers()).toEqual([])
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().skills[0]?.effects).toEqual([
      { kind: 'damage', power: 10, elemental: 0 },
    ])
    assertProjectSaveValid(session.getState())
  })

  test('解状态多选数组按勾选序提交，取消一项精确摘除，undo 逐步还原', async () => {
    const session = await mountSkill([skill([{ kind: 'removeStatus', statuses: [] }])])
    const before = session.getHistoryVersion()

    await clickCheckboxByLabel(host, '混乱')
    expect(session.getState().skills[0]!.effects).toEqual([
      { kind: 'removeStatus', statuses: ['confused'] },
    ])
    await clickCheckboxByLabel(host, '睡眠')
    expect(session.getState().skills[0]!.effects).toEqual([
      { kind: 'removeStatus', statuses: ['confused', 'sleep'] },
    ])
    expect(session.getHistoryVersion()).toBe(before + 2)

    await clickCheckboxByLabel(host, '混乱')
    expect(session.getState().skills[0]!.effects).toEqual([
      { kind: 'removeStatus', statuses: ['sleep'] },
    ])

    await act(async () => {
      expect(session.undo()).toBe(true)
    })
    expect(session.getState().skills[0]!.effects).toEqual([
      { kind: 'removeStatus', statuses: ['confused', 'sleep'] },
    ])
    await act(async () => {
      expect(session.undo()).toBe(true)
    })
    expect(session.getState().skills[0]!.effects).toEqual([
      { kind: 'removeStatus', statuses: ['confused'] },
    ])
    await act(async () => {
      expect(session.undo()).toBe(true)
    })
    expect(session.getState().skills[0]!.effects).toEqual([{ kind: 'removeStatus', statuses: [] }])
  })

  test('属性增益：属性/持续切换提交，N 回合数 blur 精确落账并可整体撤销', async () => {
    const session = await mountSkill([
      skill([{ kind: 'buffStat', stat: 'attack', percent: 50, duration: 'battle' }]),
    ])
    const before = session.getHistoryVersion()

    await chooseComboboxOption(fieldControlByLabel(host, '属性'), '灵力')
    expect(session.getState().skills[0]!.effects[0]).toMatchObject({
      kind: 'buffStat',
      stat: 'magic',
    })

    await chooseComboboxOption(fieldControlByLabel(host, '持续'), 'N 回合')
    expect(session.getState().skills[0]!.effects[0]).toEqual({
      kind: 'buffStat',
      stat: 'magic',
      percent: 50,
      duration: 3,
    })

    const turns = host.querySelector<HTMLInputElement>('input[aria-label="持续回合数"]')!
    await setInputValue(turns, '5')
    expect(session.getState().skills[0]!.effects[0]).toEqual({
      kind: 'buffStat',
      stat: 'magic',
      percent: 50,
      duration: 5,
    })
    expect(session.getHistoryVersion()).toBe(before + 3)

    await act(async () => {
      expect(session.undo()).toBe(true)
    })
    expect(session.getState().skills[0]!.effects[0]).toMatchObject({ duration: 3 })
    await act(async () => {
      expect(session.undo()).toBe(true)
    })
    expect(session.getState().skills[0]!.effects[0]).toMatchObject({ duration: 'battle' })
  })

  test('金钱伤害：消耗上限/分子/分母/五灵逐字段 blur 提交，undo 逐步还原', async () => {
    const session = await mountSkill([
      skill([{ kind: 'moneyDamage', maxSpend: 5000, num: 2, den: 5, elemental: 0 }]),
    ])
    const before = session.getHistoryVersion()

    await setInputValue(fieldControlByLabel<HTMLInputElement>(host, '消耗上限'), '800')
    expect(session.getState().skills[0]!.effects[0]).toMatchObject({
      kind: 'moneyDamage',
      maxSpend: 800,
    })
    await setInputValue(fieldControlByLabel<HTMLInputElement>(host, '分子'), '3')
    expect(session.getState().skills[0]!.effects[0]).toMatchObject({ num: 3 })
    await setInputValue(fieldControlByLabel<HTMLInputElement>(host, '分母'), '4')
    expect(session.getState().skills[0]!.effects[0]).toMatchObject({ den: 4 })
    await setInputValue(fieldControlByLabel<HTMLInputElement>(host, '五灵'), '2')
    expect(session.getState().skills[0]!.effects[0]).toEqual({
      kind: 'moneyDamage',
      maxSpend: 800,
      num: 3,
      den: 4,
      elemental: 2,
    })
    expect(session.getHistoryVersion()).toBe(before + 4)

    await act(async () => {
      expect(session.undo()).toBe(true)
    })
    expect(session.getState().skills[0]!.effects[0]).toMatchObject({ elemental: 0 })
    await act(async () => {
      expect(session.undo()).toBe(true)
    })
    expect(session.getState().skills[0]!.effects[0]).toMatchObject({ den: 5 })
    await act(async () => {
      expect(session.undo()).toBe(true)
    })
    expect(session.getState().skills[0]!.effects[0]).toMatchObject({ num: 2 })
    await act(async () => {
      expect(session.undo()).toBe(true)
    })
    expect(session.getState().skills[0]!.effects[0]).toMatchObject({ maxSpend: 5000 })
  })
})
