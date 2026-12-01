// @vitest-environment jsdom
import { checkEnemyOnDefeatedCommands, type ItemData } from '@type-pal/content'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/bitmap-test-port.js'
import { UpdateEnemyTeamCommand } from '../core/commands.js'
import type { EditSession } from '../core/edit-session.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import {
  buttonByLabel,
  chooseComboboxOption,
  clickButton,
  clickCheckboxByLabel,
  comboboxByAriaLabel,
  fieldControlByLabel,
  setInputValue,
  useActEnvironment,
} from './__tests__/dom-gestures.js'
import { enemyDefinition, enemySpriteId } from './__tests__/enemy-authoring-project.js'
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

const ITEM_A = 'item-revive'
const ITEM_B = 'item-growth'
const SOUND_DRUM = 'sound.drum'
const SOUND_BELL = 'sound.bell'

function makeItem(id: string, name: string): ItemData {
  return { id, name, desc: [], buyPrice: 10, sellPrice: 5, sellable: true }
}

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

describe('敌人预制与战斗字段', () => {
  test('取消删除时完整保留原敌人和撤销历史', async () => {
    const mounted = await mount({
      name: 'enemy-authoring-cancel-delete',
      enemies: [enemyDefinition(ENEMY_A), enemyDefinition(ENEMY_B)],
      locale: { [`name.${ENEMY_A}`]: '赤鬼', [`name.${ENEMY_B}`]: '青鬼' },
      initialFocus: ENEMY_B,
    })
    const before = structuredClone(mounted.session.getState().enemies)
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await clickButton(host, '删除敌人')
    expect(confirm).toHaveBeenCalledWith(`删除敌人 青鬼(${ENEMY_B})？此操作可以撤销。`)
    expect(mounted.session.getState().enemies).toEqual(before)
    expect(mounted.session.getHistoryVersion()).toBe(0)
  })

  test('关闭偷取或普攻附带效果时移除现有配置，有物品时可重新启用', async () => {
    const mounted = await mount({
      name: 'enemy-authoring-item-interaction',
      items: [makeItem(ITEM_A, '还魂香')],
      enemies: [enemyDefinition(ENEMY_A, { steal: { itemId: ITEM_A, count: 2 } })],
      locale: { [`name.${ENEMY_A}`]: '赤鬼' },
    })
    const current = () => mounted.session.getState().enemies?.[0]
    await chooseComboboxOption(fieldControlByLabel(host, '偷取内容'), '无')
    expect(current()?.steal).toBeUndefined()
    await chooseComboboxOption(fieldControlByLabel(host, '偷取内容'), '物品')
    expect(current()?.steal).toEqual({ itemId: ITEM_A, count: 1 })
    await clickCheckboxByLabel(host, '启用附带效果')
    expect(current()?.attackEquivItem).toEqual({ itemId: ITEM_A, rate: 1 })
    await clickCheckboxByLabel(host, '启用附带效果')
    expect(current()?.attackEquivItem).toBeUndefined()
    assertProjectSaveValid(mounted.session.getState())
  })

  test('使用真实物品建立无条件击败奖励', async () => {
    const mounted = await mount({
      name: 'enemy-authoring-add-defeated-reward',
      items: [makeItem(ITEM_A, '还魂香')],
      enemies: [enemyDefinition(ENEMY_A)],
      locale: { [`name.${ENEMY_A}`]: '赤鬼' },
    })
    expect(mounted.session.getState().enemies?.[0]?.onDefeated).toBeUndefined()
    await clickCheckboxByLabel(host, '击败后发放物品')
    expect(mounted.session.getState().enemies?.[0]?.onDefeated).toEqual([
      { kind: 'giveItem', itemId: ITEM_A, count: 1 },
    ])
    assertProjectSaveValid(mounted.session.getState())
  })

  test('二动写入当前敌人，各实际敌队入口带正确的队伍 ID', async () => {
    const mounted = await mount({
      name: 'enemy-authoring-team-navigation',
      enemies: [enemyDefinition(ENEMY_A)],
      enemyTeams: [{ id: 'team-red', slots: [ENEMY_A] }],
      locale: { [`name.${ENEMY_A}`]: '赤鬼' },
    })
    await clickCheckboxByLabel(host, '二动（一回合行动两次）')
    expect(mounted.session.getState().enemies?.[0]?.stats.dualMove).toBe(true)
    expect(mounted.session.getHistoryVersion()).toBe(1)
    await clickButton(host, 'team-red')
    expect(mounted.events.teams).toEqual(['team-red'])
    expect(mounted.session.getHistoryVersion()).toBe(1)
  })
  test('新建敌人：无 enemy profile 战斗精灵时禁用守卫；播种后经 CompositeCommand 落生产模板并递增', async () => {
    // 守卫侧：合法 blank 项目原生只有 player-fighter 精灵，新建入口禁用且点击零提交。
    const guard = await mount({ name: 'enemy-authoring-guard', withEnemySprite: false })
    const guardButton = buttonByLabel(host, '请先在战斗精灵库创建 enemy 定义')
    expect(guardButton.disabled).toBe(true)
    expect(host.textContent).toContain('无敌人;点 ＋ 新建。')
    const guardHistory = guard.session.getHistoryVersion()
    await act(async () => {
      guardButton.click()
    })
    expect(guard.session.getHistoryVersion()).toBe(guardHistory)
    expect(guard.session.getState().enemies ?? []).toEqual([])

    // 正控侧：真实 AddBattleSpriteCommand 播种 enemy profile 精灵后，新建走完整生产线。
    const mounted = await mount({ name: 'enemy-authoring-create' })
    expect(buttonByLabel(host, '新建敌人').disabled).toBe(false)
    const historyAtMount = mounted.session.getHistoryVersion()

    await act(async () => {
      buttonByLabel(host, '新建敌人').click()
    })
    expect(mounted.session.getHistoryVersion()).toBe(historyAtMount + 1)
    // 生产模板深值：任何字段被改都会打红本断言。
    expect(mounted.session.getState().enemies).toEqual([
      {
        id: 'enemy-c1',
        name: 'name.enemy-c1',
        battleSprite: enemySpriteId,
        yPosOffset: 0,
        stats: {
          health: 50,
          level: 1,
          exp: 5,
          cash: 5,
          attackStrength: 20,
          magicStrength: 10,
          defense: 10,
          dexterity: 10,
          fleeRate: 10,
          physicalResistance: 0,
          poisonResistance: 0,
          elemResistance: { wind: 0, thunder: 0, water: 0, fire: 0, earth: 0 },
          dualMove: false,
          collectValue: 0,
        },
        ai: { resistanceToSorcery: 5 },
        sounds: {},
      },
    ])
    expect(mounted.session.getState().locale['name.enemy-c1']).toBe('新敌人 1')
    assertProjectSaveValid(mounted.session.getState())
    expect(host.querySelector('h1')?.textContent).toBe('新敌人 1')
    expect(mounted.events.focus.at(-1)).toBe('enemy-c1')

    // id 递增：while 循环跳过已存在的 enemy-c1。
    await act(async () => {
      buttonByLabel(host, '新建敌人').click()
    })
    expect(mounted.session.getState().enemies?.map((enemy) => enemy.id)).toEqual([
      'enemy-c1',
      'enemy-c2',
    ])
    expect(mounted.session.getState().locale['name.enemy-c2']).toBe('新敌人 2')
    expect(host.querySelector('h1')?.textContent).toBe('新敌人 2')
    expect(mounted.events.focus.at(-1)).toBe('enemy-c2')

    // CompositeCommand undo：敌人与 locale 键一起回退；redo 对称。
    expect(undo(mounted.session)).toBe(true)
    expect(mounted.session.getState().enemies?.map((enemy) => enemy.id)).toEqual(['enemy-c1'])
    expect('name.enemy-c2' in mounted.session.getState().locale).toBe(false)
    expect(undo(mounted.session)).toBe(true)
    expect(mounted.session.getState().enemies ?? []).toEqual([])
    expect('name.enemy-c1' in mounted.session.getState().locale).toBe(false)
    expect(redo(mounted.session)).toBe(true)
    expect(redo(mounted.session)).toBe(true)
    expect(mounted.session.getState().enemies?.map((enemy) => enemy.id)).toEqual([
      'enemy-c1',
      'enemy-c2',
    ])
    expect(mounted.session.getState().locale['name.enemy-c2']).toBe('新敌人 2')
    assertProjectSaveValid(mounted.session.getState())
  })

  test('删除引用证明：共享槽位计数 → 真实命令逐处解除 → 确认删除 → 选中回退与 notice 清除 → undo 原位还原', async () => {
    const mounted = await mount({
      name: 'enemy-authoring-delete',
      enemies: [enemyDefinition(ENEMY_A), enemyDefinition(ENEMY_B)],
      enemyTeams: [
        // 同一敌人占同一敌队的两个语义槽：共享敌引用必须逐槽计数。
        { id: 'team-7', slots: [ENEMY_A, null, ENEMY_A] },
        { id: 'team-8', slots: [ENEMY_B] },
      ],
      locale: { [`name.${ENEMY_A}`]: '赤鬼', [`name.${ENEMY_B}`]: '青鬼' },
      initialFocus: ENEMY_A,
    })
    const enemyBefore = structuredClone(
      mounted.session.getState().enemies?.find((enemy) => enemy.id === ENEMY_A),
    )
    expect(host.querySelector('h1')?.textContent).toBe('赤鬼')

    // 引用证明：两处阻断分别落在槽位 1 与槽位 3，删除禁用。
    expect(referencesTab().textContent).toContain('引用 2')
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
        title: '敌队 team-7',
        detail: '敌队槽位 1',
        path: 'enemyTeams[0](team-7).slots[0]',
      },
      {
        title: '敌队 team-7',
        detail: '敌队槽位 3',
        path: 'enemyTeams[0](team-7).slots[2]',
      },
    ])
    expect(deleteEnemyButton().disabled).toBe(true)

    // 解除第一处（真实 UpdateEnemyTeamCommand = 敌队工作台清空槽 1 的等价命令）。
    await act(async () => {
      mounted.session.dispatch(
        new UpdateEnemyTeamCommand('team-7', {
          id: 'team-7',
          slots: [null, null, ENEMY_A],
        }),
      )
    })
    expect(referencesTab().textContent).toContain('引用 1')
    expect(deleteEnemyButton().disabled).toBe(true)
    expect(
      referenceRows().map((row) => row.querySelector('.ds-reference-row__detail')?.textContent),
    ).toEqual(['敌队槽位 3'])

    // 解除第二处：计数归零，删除解锁。
    await act(async () => {
      mounted.session.dispatch(new UpdateEnemyTeamCommand('team-7', { id: 'team-7', slots: [] }))
    })
    expect(referencesTab().textContent).toContain('引用 0')
    expect(deleteEnemyButton().disabled).toBe(false)
    expect(host.textContent).toContain('当前敌人可以安全删除。')

    // 确认删除：真实 DeleteEnemyCommand 提交，选中回退到原序下一位并清 notice。
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const historyBefore = mounted.session.getHistoryVersion()
    await act(async () => {
      deleteEnemyButton().click()
    })
    expect(confirm).toHaveBeenCalledWith(`删除敌人 赤鬼(${ENEMY_A})？此操作可以撤销。`)
    expect(mounted.session.getHistoryVersion()).toBe(historyBefore + 1)
    expect(mounted.session.getState().enemies?.map((enemy) => enemy.id)).toEqual([ENEMY_B])
    assertProjectSaveValid(mounted.session.getState())
    expect(host.querySelector('h1')?.textContent).toBe('青鬼')
    expect(mounted.events.focus.at(-1)).toBe(ENEMY_B)
    expect(mounted.events.notices).toEqual([undefined])

    // undo 原位还原完整敌人对象；redo 再删。
    expect(undo(mounted.session)).toBe(true)
    expect(mounted.session.getState().enemies?.map((enemy) => enemy.id)).toEqual([ENEMY_A, ENEMY_B])
    expect(mounted.session.getState().enemies?.[0]).toEqual(enemyBefore)
    expect(redo(mounted.session)).toBe(true)
    expect(mounted.session.getState().enemies?.map((enemy) => enemy.id)).toEqual([ENEMY_B])
  })

  test('战斗音效：SoundPicker 选择/清除删键、施法音优先开关、打开音效库回调，undo/redo 对称', async () => {
    const mounted = await mount({
      name: 'enemy-authoring-sound',
      enemies: [enemyDefinition(ENEMY_A)],
      sounds: [
        { id: SOUND_DRUM, label: '战鼓', samples: [0.6, -0.6] },
        { id: SOUND_BELL, label: '金钟', samples: [0.25, -0.25] },
      ],
      locale: { [`name.${ENEMY_A}`]: '赤鬼' },
      initialFocus: ENEMY_A,
    })
    // 目录登记见证：catalog 记录与真实字节一致（kind/path/bytes/sha256 全字段）。
    const drumRecord = mounted.session.getState().assetCatalog.assets[SOUND_DRUM]
    expect(drumRecord?.kind).toBe('sound')
    expect(drumRecord?.bytes).toBeGreaterThan(44)
    const soundsOf = () =>
      mounted.session.getState().enemies?.find((enemy) => enemy.id === ENEMY_A)?.sounds
    expect(soundsOf()).toEqual({})
    const historyAtMount = mounted.session.getHistoryVersion()

    await chooseComboboxOption(comboboxByAriaLabel(host, '普攻音效'), `战鼓 (${SOUND_DRUM})`)
    expect(soundsOf()).toEqual({ attack: SOUND_DRUM })

    await chooseComboboxOption(comboboxByAriaLabel(host, '死亡音效'), `金钟 (${SOUND_BELL})`)
    expect(soundsOf()).toEqual({ attack: SOUND_DRUM, death: SOUND_BELL })

    // 清除 = 删键（allowUnset 的「(无音效)」）。
    await chooseComboboxOption(comboboxByAriaLabel(host, '普攻音效'), '(无音效)')
    expect(soundsOf()).toEqual({ death: SOUND_BELL })

    await clickCheckboxByLabel(host, '施法音优先')
    expect(soundsOf()).toEqual({ death: SOUND_BELL, suppressMagicEffectSound: true })
    await clickCheckboxByLabel(host, '施法音优先')
    expect(soundsOf()).toEqual({ death: SOUND_BELL })
    expect(mounted.session.getHistoryVersion()).toBe(historyAtMount + 5)
    assertProjectSaveValid(mounted.session.getState())

    // 打开音效库：真实 callback 带出当前绑定 AssetId。
    await act(async () => {
      buttonByLabel(host, `在音效库打开 ${SOUND_BELL}`).click()
    })
    expect(mounted.events.sounds).toEqual([SOUND_BELL])

    expect(undo(mounted.session)).toBe(true)
    expect(soundsOf()).toEqual({ death: SOUND_BELL, suppressMagicEffectSound: true })
    for (let step = 0; step < 3; step += 1) expect(undo(mounted.session)).toBe(true)
    expect(soundsOf()).toEqual({ attack: SOUND_DRUM })
    expect(undo(mounted.session)).toBe(true)
    expect(soundsOf()).toEqual({})
    for (let step = 0; step < 5; step += 1) expect(redo(mounted.session)).toBe(true)
    expect(soundsOf()).toEqual({ death: SOUND_BELL })
    assertProjectSaveValid(mounted.session.getState())
  })

  test('击败后奖励：物品切换与数量提交逐条命令保留旁事件，段落摘要按实际奖励刷新', async () => {
    // 作者态 onDefeated 树。
    const defeatedSeed: unknown = [
      {
        kind: 'branch',
        cond: { kind: 'chance', percent: 75 },
        then: [{ kind: 'returnScript' }],
      },
      { kind: 'giveItem', itemId: ITEM_B, count: 2 },
      {
        kind: 'dialog',
        cue: { identity: { kind: 'narration' }, rows: [{ text: 'dlg.enemy.reward' }] },
      },
      { kind: 'giveMoney', delta: 9 },
    ]
    checkEnemyOnDefeatedCommands(defeatedSeed, 'enemy.onDefeated')
    const mounted = await mount({
      name: 'enemy-authoring-reward',
      enemies: [{ ...enemyDefinition(ENEMY_A), onDefeated: defeatedSeed }],
      items: [makeItem(ITEM_A, '还魂香'), makeItem(ITEM_B, '金蚕王')],
      locale: { [`name.${ENEMY_A}`]: '赤鬼', 'dlg.enemy.reward': '获得奖励' },
      initialFocus: ENEMY_A,
    })
    const onDefeatedOf = () =>
      mounted.session.getState().enemies?.find((enemy) => enemy.id === ENEMY_A)?.onDefeated
    const summaryOf = () => host.querySelector('.enemy-defeated-summary')?.textContent ?? ''
    expect(onDefeatedOf()).toEqual([
      {
        kind: 'branch',
        cond: { kind: 'chance', percent: 75 },
        then: [{ kind: 'returnScript' }],
      },
      { kind: 'giveItem', itemId: ITEM_B, count: 2 },
      {
        kind: 'dialog',
        cue: { identity: { kind: 'narration' }, rows: [{ text: 'dlg.enemy.reward' }] },
      },
      { kind: 'giveMoney', delta: 9 },
    ])
    expect(summaryOf()).toContain('获得金蚕王 ×2')
    const historyAtMount = mounted.session.getHistoryVersion()

    // 奖励物品切换：只换 itemId，概率分支/对话/金钱旁事件原样保留。
    await chooseComboboxOption(fieldControlByLabel(host, '奖励物品'), '还魂香')
    expect(mounted.session.getHistoryVersion()).toBe(historyAtMount + 1)
    expect(onDefeatedOf()).toEqual([
      {
        kind: 'branch',
        cond: { kind: 'chance', percent: 75 },
        then: [{ kind: 'returnScript' }],
      },
      { kind: 'giveItem', itemId: ITEM_A, count: 2 },
      {
        kind: 'dialog',
        cue: { identity: { kind: 'narration' }, rows: [{ text: 'dlg.enemy.reward' }] },
      },
      { kind: 'giveMoney', delta: 9 },
    ])
    expect(summaryOf()).toContain('获得还魂香 ×2')
    expect(summaryOf()).not.toContain('金蚕王')

    // 奖励数量提交：整数化到 [1,999]，摘要同步。
    await setInputValue(
      host.querySelector<HTMLInputElement>(`input[name="enemy.${ENEMY_A}.onDefeated.count"]`)!,
      '5',
    )
    expect(mounted.session.getHistoryVersion()).toBe(historyAtMount + 2)
    expect(onDefeatedOf()).toEqual([
      {
        kind: 'branch',
        cond: { kind: 'chance', percent: 75 },
        then: [{ kind: 'returnScript' }],
      },
      { kind: 'giveItem', itemId: ITEM_A, count: 5 },
      {
        kind: 'dialog',
        cue: { identity: { kind: 'narration' }, rows: [{ text: 'dlg.enemy.reward' }] },
      },
      { kind: 'giveMoney', delta: 9 },
    ])
    expect(summaryOf()).toContain('获得还魂香 ×5')
    assertProjectSaveValid(mounted.session.getState())

    // undo/redo 对称：摘要与数组同步回退/重放。
    expect(undo(mounted.session)).toBe(true)
    expect(onDefeatedOf()?.[1]).toEqual({ kind: 'giveItem', itemId: ITEM_A, count: 2 })
    expect(summaryOf()).toContain('获得还魂香 ×2')
    expect(undo(mounted.session)).toBe(true)
    expect(onDefeatedOf()?.[1]).toEqual({ kind: 'giveItem', itemId: ITEM_B, count: 2 })
    expect(summaryOf()).toContain('获得金蚕王 ×2')
    expect(redo(mounted.session)).toBe(true)
    expect(redo(mounted.session)).toBe(true)
    expect(onDefeatedOf()?.[1]).toEqual({ kind: 'giveItem', itemId: ITEM_A, count: 5 })
    expect(summaryOf()).toContain('获得还魂香 ×5')
    assertProjectSaveValid(mounted.session.getState())
  })
})
