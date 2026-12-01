// @vitest-environment jsdom
import type { EnemyDef, EnemyTeamDef, HostileBehavior, ItemData } from '@type-pal/content'
import { checkEnemyOnDefeatedCommands } from '@type-pal/content'
import { act, useState, useSyncExternalStore } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/bitmap-test-port.js'
import { withSharedEnemyBattleSprite } from '../core/__tests__/shared-sprite-fixtures.js'
import {
  AddEnemyCommand,
  AddEnemyTeamCommand,
  AddEntityCommand,
  AddItemCommand,
  UpdateEnemyCommand,
  UpdateEntityCommand,
  UpdateLocaleCommand,
} from '../core/commands.js'
import { type EditorState, EditSession } from '../core/edit-session.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import { collectCurrentProjectReferenceIndex } from '../core/project-reference-adapters.js'
import { loadLegalUiProject } from './__tests__/authoring-project-fixture.js'
import {
  buttonByLabel,
  chooseComboboxOption,
  clickButton,
  comboboxByAriaLabel,
  setInputValue,
} from './__tests__/dom-gestures.js'
import { setCatalogSearch } from './catalog-controls-test-utils.js'
import { EnemyTeamTab } from './EnemyTeamTab.js'

const ENEMY_A = 'enemy-a'
const ENEMY_B = 'enemy-b'
const ENEMY_C = 'enemy-c'
const ITEM_A = 'item-a'
const ITEM_B = 'item-b'
const ENEMY_SPRITE_ID = 'enemy-shape'

function makeEnemy(
  id: string,
  stats?: Partial<EnemyDef['stats']>,
  rest?: Partial<EnemyDef>,
): EnemyDef {
  return {
    id,
    name: `name.${id}`,
    battleSprite: ENEMY_SPRITE_ID,
    yPosOffset: 0,
    stats: {
      health: 50,
      level: 1,
      exp: 5,
      cash: 10,
      attackStrength: 20,
      magicStrength: 10,
      defense: 10,
      dexterity: 10,
      fleeRate: 10,
      physicalResistance: 0,
      poisonResistance: 0,
      elemResistance: { wind: 0, thunder: 0, water: 0, fire: 0, earth: 0 },
      dualMove: false,
      collectValue: 15,
      ...stats,
    },
    ai: { resistanceToSorcery: 5 },
    sounds: {},
    ...rest,
  }
}

function makeItem(id: string, name: string): ItemData {
  return { id, name, desc: [], buyPrice: 10, sellPrice: 5, sellable: true }
}

interface Mounted {
  session: EditSession
  focusLog: Array<string | undefined>
  navigate: (objectId: string) => Promise<void>
}

function Harness(props: {
  session: EditSession
  initialFocus?: string
  externalFocus?: string
  focusLog: Array<string | undefined>
}) {
  useSyncExternalStore(
    (callback) => props.session.subscribe(callback),
    () => props.session.getVersion(),
  )
  // 模拟真实父级深链回路：onObjectFocus 上报后 focusObjectId 回喂（同 DataMode 调用域）。
  const [focus, setFocus] = useState<string | undefined>(props.initialFocus)
  const current = props.session.getState()
  return (
    <EnemyTeamTab
      enemyTeams={current.enemyTeams ?? []}
      enemies={current.enemies ?? []}
      items={current.items ?? []}
      locale={current.locale ?? {}}
      assetCatalog={current.assetCatalog}
      worldVariables={current.worldVariables ?? {}}
      actors={current.actors ?? []}
      scenes={current.scenes ?? []}
      session={props.session}
      referenceIndex={collectCurrentProjectReferenceIndex(current)}
      referenceStatus="current"
      getCurrentReferenceIndex={(state) => collectCurrentProjectReferenceIndex(state)}
      focusObjectId={props.externalFocus ?? focus}
      onObjectFocus={(id) => {
        props.focusLog.push(id)
        setFocus(id)
      }}
    />
  )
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
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  }
})

async function mountTeamTab(options: {
  name: string
  enemies?: EnemyDef[]
  enemyTeams?: EnemyTeamDef[]
  items?: ItemData[]
  locale?: Record<string, string>
  /** 在 start 场景播种一个引用该敌队的敌对实体（真实 AddEntityCommand）。 */
  hostileTeamId?: string
  initialFocus?: string
}): Promise<Mounted> {
  const legal = await loadLegalUiProject(options.name)
  let seeded: EditorState = await withSharedEnemyBattleSprite(
    legal.source,
    legal.state,
    ENEMY_SPRITE_ID,
  )
  for (const enemy of options.enemies ?? []) seeded = new AddEnemyCommand(enemy).apply(seeded)
  for (const [key, text] of Object.entries(options.locale ?? {}))
    seeded = new UpdateLocaleCommand(key, text).apply(seeded)
  for (const team of options.enemyTeams ?? []) seeded = new AddEnemyTeamCommand(team).apply(seeded)
  for (const item of options.items ?? []) seeded = new AddItemCommand(item).apply(seeded)
  if (options.hostileTeamId)
    seeded = new AddEntityCommand('start', {
      id: 'entry-guard',
      sprite: 'hero',
      pos: { col: 2, row: 2, height: 0 },
      // 对齐场景编辑器创建敌对实体时的默认胜利和逃跑策略。
      hostile: {
        enemyTeamId: options.hostileTeamId,
        onVictory: { kind: 'remove' },
        onPlayerFlee: { kind: 'remain' },
      } as HostileBehavior,
    }).apply(seeded)
  // 合法 fixture 自证：播种后仍过当前保存门。
  assertProjectSaveValid(seeded)
  const session = new EditSession(seeded)
  const render = async (objectId?: string): Promise<void> => {
    await act(async () =>
      root.render(
        <Harness
          session={session}
          initialFocus={options.initialFocus}
          externalFocus={objectId}
          focusLog={mounted.focusLog}
        />,
      ),
    )
  }
  const mounted: Mounted = { session, focusLog: [], navigate: render }
  await render()
  return mounted
}

/** 撤销/重做纳入 act：订阅通知触发的组件更新不逃逸 act 域。 */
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

/** 重排 settling 经由真实 rAF 双帧收尾；按钮 commit 本身同步落 session。 */
async function settleReorder(): Promise<void> {
  await act(async () => {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  })
}

function teamsOf(mounted: Mounted): EnemyTeamDef[] {
  return mounted.session.getState().enemyTeams ?? []
}

function teamSlots(mounted: Mounted, teamId: string): Array<string | null> | undefined {
  return teamsOf(mounted).find((team) => team.id === teamId)?.slots
}

/** 战后结算汇总（经验/金钱/收妖值三个 strong 数值）。 */
function totals(): string[] {
  const scope = host.querySelector('.enemy-team-totals')
  expect(scope, '战后结算汇总').not.toBeNull()
  return [...scope!.querySelectorAll('strong')].map((node) => node.textContent)
}

function memberRows(): HTMLElement[] {
  return [...host.querySelectorAll<HTMLElement>('.enemy-team-member-summary > button')]
}

function catalogRows(): HTMLElement[] {
  return [...host.querySelectorAll<HTMLElement>('.enemy-team-catalog .ds-catalog-row')]
}

function catalogTitles(): (string | undefined)[] {
  return catalogRows().map((row) => row.querySelector('.ds-catalog-row__title')?.textContent)
}

function noticeText(): string | null {
  return host.querySelector('.enemy-team-notice')?.textContent ?? null
}

describe('敌队预制工作台', () => {
  test('槽位选择：空洞保留不挤压、尾部空槽裁剪、汇总与目录标题联动，undo/redo 逐格对称', async () => {
    const mounted = await mountTeamTab({
      name: 'team-slots',
      enemies: [
        makeEnemy(ENEMY_A, { exp: 5, cash: 10, collectValue: 15 }),
        makeEnemy(ENEMY_B, { exp: 7, cash: 14, collectValue: 21 }),
      ],
      enemyTeams: [{ id: 'team-c1', slots: [ENEMY_A] }],
      locale: { [`name.${ENEMY_A}`]: '赤鬼', [`name.${ENEMY_B}`]: '青鬼' },
      initialFocus: 'team-c1',
    })
    // 前提：五槽常驻（旧已证），初始汇总只含赤鬼。
    expect(host.querySelectorAll('.enemy-team-slot')).toHaveLength(5)
    expect(totals()).toEqual(['5', '10', '15'])
    expect(memberRows().map((row) => row.querySelector('strong')?.textContent)).toEqual(['赤鬼'])
    expect(catalogTitles()).toEqual(['赤鬼'])
    const historyAtMount = mounted.session.getHistoryVersion()

    // 槽 3 放入青鬼：中间槽 2 空洞保留，尾部空槽裁剪掉。
    await chooseComboboxOption(comboboxByAriaLabel(host, 'team-c1 槽 3'), `青鬼 · ${ENEMY_B}`)
    expect(mounted.session.getHistoryVersion()).toBe(historyAtMount + 1)
    expect(teamSlots(mounted, 'team-c1')).toEqual([ENEMY_A, null, ENEMY_B])
    expect(totals()).toEqual(['12', '24', '36'])
    expect(memberRows().map((row) => row.querySelector('strong')?.textContent)).toEqual([
      '赤鬼',
      '青鬼',
    ])
    expect(catalogTitles()).toEqual(['赤鬼、青鬼'])

    // 槽 1 改空槽：前导空洞保留，青鬼不被挤压前移。
    await chooseComboboxOption(comboboxByAriaLabel(host, 'team-c1 槽 1'), '空槽')
    expect(mounted.session.getHistoryVersion()).toBe(historyAtMount + 2)
    expect(teamSlots(mounted, 'team-c1')).toEqual([null, null, ENEMY_B])
    expect(totals()).toEqual(['7', '14', '21'])
    expect(memberRows().map((row) => row.querySelector('strong')?.textContent)).toEqual(['青鬼'])
    expect(catalogTitles()).toEqual(['青鬼'])

    // 槽 3 改空槽：清空后 slots 为空数组（尾部裁剪到底），空队提示出现。
    await chooseComboboxOption(comboboxByAriaLabel(host, 'team-c1 槽 3'), '空槽')
    expect(mounted.session.getHistoryVersion()).toBe(historyAtMount + 3)
    expect(teamSlots(mounted, 'team-c1')).toEqual([])
    expect(totals()).toEqual(['0', '0', '0'])
    expect(memberRows()).toEqual([])
    expect(host.textContent).toContain('当前敌队为空；可保存为占位预制')
    expect(catalogTitles()).toEqual(['空敌队'])
    assertProjectSaveValid(mounted.session.getState())

    // undo 逐格还原（含空洞形态）；redo 回到空队。
    expect(undo(mounted.session)).toBe(true)
    expect(teamSlots(mounted, 'team-c1')).toEqual([null, null, ENEMY_B])
    expect(undo(mounted.session)).toBe(true)
    expect(teamSlots(mounted, 'team-c1')).toEqual([ENEMY_A, null, ENEMY_B])
    expect(undo(mounted.session)).toBe(true)
    expect(teamSlots(mounted, 'team-c1')).toEqual([ENEMY_A])
    expect(totals()).toEqual(['5', '10', '15'])
    expect(redo(mounted.session)).toBe(true)
    expect(redo(mounted.session)).toBe(true)
    expect(redo(mounted.session)).toBe(true)
    expect(teamSlots(mounted, 'team-c1')).toEqual([])
    assertProjectSaveValid(mounted.session.getState())
  })

  test('槽位上移/下移按钮真实交换到 session 并通报，首槽上移边界禁用零命令', async () => {
    const mounted = await mountTeamTab({
      name: 'team-move',
      enemies: [makeEnemy(ENEMY_A), makeEnemy(ENEMY_B), makeEnemy(ENEMY_C)],
      enemyTeams: [{ id: 'team-c1', slots: [ENEMY_A, ENEMY_B, ENEMY_C] }],
      locale: {
        [`name.${ENEMY_A}`]: '赤鬼',
        [`name.${ENEMY_B}`]: '青鬼',
        [`name.${ENEMY_C}`]: '蓝鬼',
      },
      initialFocus: 'team-c1',
    })
    const live = () => host.querySelector('.ds-reorder-live[aria-live="polite"]')?.textContent ?? ''
    const historyAtMount = mounted.session.getHistoryVersion()

    // 槽 3 上移：swap 槽 2/3，单命令落 session，aria-live 通报实际移动。
    await act(async () => {
      buttonByLabel(host, '槽 3 上移').click()
    })
    await settleReorder()
    expect(mounted.session.getHistoryVersion()).toBe(historyAtMount + 1)
    expect(teamSlots(mounted, 'team-c1')).toEqual([ENEMY_A, ENEMY_C, ENEMY_B])
    expect(live()).toBe('已移动蓝鬼到第 2 项，共 5 项。')

    // 槽 1 下移：swap 槽 1/2。
    await act(async () => {
      buttonByLabel(host, '槽 1 下移').click()
    })
    await settleReorder()
    expect(mounted.session.getHistoryVersion()).toBe(historyAtMount + 2)
    expect(teamSlots(mounted, 'team-c1')).toEqual([ENEMY_C, ENEMY_A, ENEMY_B])
    expect(live()).toBe('已移动赤鬼到第 2 项，共 5 项。')
    expect(host.querySelectorAll('.enemy-team-slot')).toHaveLength(5)
    assertProjectSaveValid(mounted.session.getState())

    // 边界：首槽上移按钮禁用（moveTargetIndex 夹回），点击零命令。
    const upFirst = buttonByLabel(host, '槽 1 上移')
    expect(upFirst.disabled).toBe(true)
    await act(async () => {
      upFirst.click()
    })
    expect(mounted.session.getHistoryVersion()).toBe(historyAtMount + 2)
    expect(teamSlots(mounted, 'team-c1')).toEqual([ENEMY_C, ENEMY_A, ENEMY_B])

    // undo/redo 对称还原两次交换。
    expect(undo(mounted.session)).toBe(true)
    expect(teamSlots(mounted, 'team-c1')).toEqual([ENEMY_A, ENEMY_C, ENEMY_B])
    expect(undo(mounted.session)).toBe(true)
    expect(teamSlots(mounted, 'team-c1')).toEqual([ENEMY_A, ENEMY_B, ENEMY_C])
    expect(redo(mounted.session)).toBe(true)
    expect(redo(mounted.session)).toBe(true)
    expect(teamSlots(mounted, 'team-c1')).toEqual([ENEMY_C, ENEMY_A, ENEMY_B])
    assertProjectSaveValid(mounted.session.getState())
  })

  test('新建敌队：预选下一个稳定 ID，空 ID 与重名守卫零提交报 notice，取消与创建后的选择联动', async () => {
    const mounted = await mountTeamTab({
      name: 'team-create',
      enemies: [makeEnemy(ENEMY_A)],
      enemyTeams: [{ id: 'team-c1', slots: [ENEMY_A] }],
      locale: { [`name.${ENEMY_A}`]: '赤鬼' },
      initialFocus: 'team-c1',
    })
    const historyAtMount = mounted.session.getHistoryVersion()

    await act(async () => {
      buttonByLabel(host, '新建敌队').click()
    })
    // 预选 nextTeamId 并交出 focus（创建未定前不属于任何敌队）。
    const idInput = host.querySelector<HTMLInputElement>('.enemy-team-create-card input')!
    expect(idInput.value).toBe('team-c2')
    expect(mounted.focusLog.at(-1)).toBeUndefined()
    expect(noticeText()).toBeNull()

    // 空 ID 守卫：零提交，notice 落在 role=alert。
    await setInputValue(idInput, '   ')
    await clickButton(host, '创建敌队')
    expect(noticeText()).toBe('稳定 ID 不能为空。')
    expect(mounted.session.getHistoryVersion()).toBe(historyAtMount)
    expect(teamsOf(mounted).map((team) => team.id)).toEqual(['team-c1'])

    // 重名守卫：零提交。
    await setInputValue(idInput, 'team-c1')
    await clickButton(host, '创建敌队')
    expect(noticeText()).toBe('敌队 team-c1 已存在。')
    expect(mounted.session.getHistoryVersion()).toBe(historyAtMount)

    // 合法创建：单命令、notice 清除、选中新队并交出 focus。
    await setInputValue(idInput, 'team-boss')
    await clickButton(host, '创建敌队')
    expect(mounted.session.getHistoryVersion()).toBe(historyAtMount + 1)
    expect(teamsOf(mounted)).toEqual([
      { id: 'team-c1', slots: [ENEMY_A] },
      { id: 'team-boss', slots: [] },
    ])
    expect(noticeText()).toBeNull()
    expect(host.querySelector('h1')?.textContent).toBe('team-boss')
    expect(mounted.focusLog.at(-1)).toBe('team-boss')
    assertProjectSaveValid(mounted.session.getState())

    expect(undo(mounted.session)).toBe(true)
    expect(teamsOf(mounted).map((team) => team.id)).toEqual(['team-c1'])
    expect(redo(mounted.session)).toBe(true)
    expect(teamsOf(mounted).map((team) => team.id)).toEqual(['team-c1', 'team-boss'])

    // 取消：创建卡关闭，零提交，选中保持 team-c1。
    await act(async () => {
      catalogRows()[0]!.click()
    })
    expect(mounted.focusLog.at(-1)).toBe('team-c1')
    await act(async () => {
      buttonByLabel(host, '新建敌队').click()
    })
    const historyBeforeCancel = mounted.session.getHistoryVersion()
    await clickButton(host, '取消')
    expect(host.querySelector('.enemy-team-create-card')).toBeNull()
    expect(host.querySelector('h1')?.textContent).toBe('team-c1')
    expect(mounted.session.getHistoryVersion()).toBe(historyBeforeCancel)
  })

  test('删除敌队：场景引用阻断 → 真实命令解除 → confirm 取消零提交 → 确认删除选中回退 → undo 全链还原', async () => {
    const mounted = await mountTeamTab({
      name: 'team-delete',
      enemies: [makeEnemy(ENEMY_A)],
      enemyTeams: [
        { id: 'team-c1', slots: [ENEMY_A] },
        { id: 'team-c2', slots: [] },
        { id: 'team-c3', slots: [] },
      ],
      locale: { [`name.${ENEMY_A}`]: '赤鬼' },
      hostileTeamId: 'team-c1',
      initialFocus: 'team-c1',
    })
    const teamsBefore = structuredClone(teamsOf(mounted))
    // 前提：start 场景敌对实体引用 team-c1，删除禁用。
    expect(host.querySelector('.ds-reference-panel')?.getAttribute('data-state')).toBe('ready')
    expect(host.textContent).toContain('敌对实体')
    const removeButton = () => buttonByLabel(host, '删除敌队')
    expect(removeButton().disabled).toBe(true)
    expect(removeButton().title).toBe('仍有 1 处引用')

    // 解除引用：真实 UpdateEntityCommand 撤销敌对（场景工作台等价操作），删除解锁。
    await act(async () => {
      mounted.session.dispatch(
        new UpdateEntityCommand('start', 'entry-guard', { hostile: undefined }),
      )
    })
    expect(removeButton().disabled).toBe(false)
    expect(removeButton().title).toBe('删除敌队')
    expect(host.textContent).toContain('当前敌队可以安全删除。')

    // confirm 取消：零提交、零 notice、列表不动。
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const historyBeforeCancel = mounted.session.getHistoryVersion()
    await act(async () => {
      removeButton().click()
    })
    expect(confirm).toHaveBeenCalledWith('删除敌队 team-c1？此操作可以撤销。')
    expect(mounted.session.getHistoryVersion()).toBe(historyBeforeCancel)
    expect(teamsOf(mounted).map((team) => team.id)).toEqual(['team-c1', 'team-c2', 'team-c3'])
    expect(noticeText()).toBeNull()

    // 确认删除：真实 DeleteEnemyTeamCommand 提交，选中回退到原序下一位。
    confirm.mockReturnValue(true)
    await act(async () => {
      removeButton().click()
    })
    expect(teamsOf(mounted).map((team) => team.id)).toEqual(['team-c2', 'team-c3'])
    expect(host.querySelector('h1')?.textContent).toBe('team-c2')
    expect(mounted.focusLog.at(-1)).toBe('team-c2')
    expect(catalogRows()).toHaveLength(2)
    assertProjectSaveValid(mounted.session.getState())

    // undo 原位还原完整敌队；redo 再删；再 undo 到底连场景敌对引用一并还原。
    expect(undo(mounted.session)).toBe(true)
    expect(teamsOf(mounted)).toEqual(teamsBefore)
    expect(redo(mounted.session)).toBe(true)
    expect(teamsOf(mounted).map((team) => team.id)).toEqual(['team-c2', 'team-c3'])
    expect(undo(mounted.session)).toBe(true)
    expect(teamsOf(mounted)).toEqual(teamsBefore)
    expect(undo(mounted.session)).toBe(true)
    expect(
      mounted.session.getState().scenes.find((scene) => scene.id === 'start')?.entities,
    ).toEqual([
      {
        id: 'entry-guard',
        sprite: 'hero',
        pos: { col: 2, row: 2, height: 0 },
        hostile: {
          enemyTeamId: 'team-c1',
          onVictory: { kind: 'remove' },
          onPlayerFlee: { kind: 'remain' },
        },
      },
    ])
    assertProjectSaveValid(mounted.session.getState())
  })

  test('战后结算汇总与成员摘要跟踪真实敌人定义变更（数值/偷取/击败后事件）', async () => {
    // 作者态 onDefeated 树经生产守卫 checkEnemyOnDefeatedCommands 定型（enemy-script.ts:366），
    // 无需桥接强转；守卫同时给 fixture 做合法性自证。
    const defeatedSeed = [
      { kind: 'giveItem', itemId: ITEM_A, count: 1 },
      {
        kind: 'dialog',
        cue: { identity: { kind: 'narration' }, rows: [{ text: 'dlg.team.reward' }] },
      },
    ]
    checkEnemyOnDefeatedCommands(defeatedSeed, 'team.onDefeated.seed')
    const mounted = await mountTeamTab({
      name: 'team-summary',
      enemies: [
        makeEnemy(
          ENEMY_A,
          { exp: 5, cash: 10, collectValue: 15 },
          { steal: { itemId: ITEM_A, count: 2 }, onDefeated: defeatedSeed },
        ),
      ],
      enemyTeams: [{ id: 'team-c1', slots: [ENEMY_A] }],
      items: [makeItem(ITEM_A, '还魂香'), makeItem(ITEM_B, '金蚕王')],
      locale: { [`name.${ENEMY_A}`]: '赤鬼', 'dlg.team.reward': '获得奖励' },
      initialFocus: 'team-c1',
    })
    const enemyBefore = structuredClone(
      mounted.session.getState().enemies?.find((enemy) => enemy.id === ENEMY_A),
    )
    expect(totals()).toEqual(['5', '10', '15'])
    expect(memberRows()).toHaveLength(1)
    expect(memberRows()[0]!.textContent).toContain('偷物 还魂香 ×2')
    expect(memberRows()[0]!.textContent).toContain('击败后：获得还魂香 ×1')

    // 敌人工作台等价真实命令：数值变更立即重算汇总（重复槽按位各结算的前提不变）。
    await act(async () => {
      mounted.session.dispatch(
        new UpdateEnemyCommand(ENEMY_A, {
          stats: { ...enemyBefore!.stats, exp: 8, cash: 3, collectValue: 0 },
        }),
      )
    })
    expect(totals()).toEqual(['8', '3', '0'])

    // 偷取目标变更：摘要换物品名与数量。
    await act(async () => {
      mounted.session.dispatch(
        new UpdateEnemyCommand(ENEMY_A, { steal: { itemId: ITEM_B, count: 5 } }),
      )
    })
    expect(memberRows()[0]!.textContent).toContain('偷物 金蚕王 ×5')
    expect(memberRows()[0]!.textContent).not.toContain('还魂香 ×2')

    // 击败后事件变更：摘要按当前事件重新生成。
    const defeatedGiveMoney = [{ kind: 'giveMoney', delta: 99 }]
    checkEnemyOnDefeatedCommands(defeatedGiveMoney, 'team.onDefeated.giveMoney')
    await act(async () => {
      mounted.session.dispatch(
        new UpdateEnemyCommand(ENEMY_A, {
          onDefeated: defeatedGiveMoney,
        }),
      )
    })
    expect(memberRows()[0]!.textContent).toContain('击败后：获得金钱 99')
    assertProjectSaveValid(mounted.session.getState())

    // undo 全链还原到初始摘要；redo 重放。
    expect(undo(mounted.session)).toBe(true)
    expect(memberRows()[0]!.textContent).toContain('击败后：获得还魂香 ×1')
    expect(undo(mounted.session)).toBe(true)
    expect(memberRows()[0]!.textContent).toContain('偷物 还魂香 ×2')
    expect(undo(mounted.session)).toBe(true)
    expect(totals()).toEqual(['5', '10', '15'])
    expect(mounted.session.getState().enemies?.find((enemy) => enemy.id === ENEMY_A)).toEqual(
      enemyBefore,
    )
    expect(redo(mounted.session)).toBe(true)
    expect(redo(mounted.session)).toBe(true)
    expect(redo(mounted.session)).toBe(true)
    expect(totals()).toEqual(['8', '3', '0'])
    expect(memberRows()[0]!.textContent).toContain('偷物 金蚕王 ×5')
    expect(memberRows()[0]!.textContent).toContain('击败后：获得金钱 99')
    assertProjectSaveValid(mounted.session.getState())
  })

  test('目录搜索按成员名与敌队 ID 过滤：命中、空结果、清空恢复，且不偷换当前选中', async () => {
    const mounted = await mountTeamTab({
      name: 'team-filter',
      enemies: [makeEnemy(ENEMY_A), makeEnemy(ENEMY_B)],
      enemyTeams: [
        { id: 'team-c1', slots: [ENEMY_A] },
        { id: 'team-c2', slots: [ENEMY_B] },
        { id: 'team-c3', slots: [] },
      ],
      locale: { [`name.${ENEMY_A}`]: '赤鬼', [`name.${ENEMY_B}`]: '青鬼' },
      initialFocus: 'team-c1',
    })
    const search = host.querySelector<HTMLInputElement>('input[aria-label="搜索敌队"]')!
    expect(catalogRows()).toHaveLength(3)
    const historyAtMount = mounted.session.getHistoryVersion()

    // 成员显示名命中（成员查找经 locale 文本，大小写不敏感）。
    await setCatalogSearch(search, '青鬼')
    expect(catalogRows()).toHaveLength(1)
    expect(catalogRows()[0]!.querySelector('.ds-catalog-row__meta')?.textContent).toBe('team-c2')
    expect(host.querySelector('h1')?.textContent).toBe('team-c1')

    // 敌队 ID 命中（过滤词小写化）。
    await setCatalogSearch(search, 'TEAM-C3')
    expect(catalogRows()).toHaveLength(1)
    expect(catalogRows()[0]!.querySelector('.ds-catalog-row__meta')?.textContent).toBe('team-c3')

    // 空结果与清空恢复；全程选中不被偷换、过滤不写历史。
    await setCatalogSearch(search, '不存在')
    expect(catalogRows()).toHaveLength(0)
    expect(host.textContent).toContain('没有匹配的敌队。')
    expect(host.querySelector('h1')?.textContent).toBe('team-c1')
    await setCatalogSearch(search, '')
    expect(catalogRows()).toHaveLength(3)
    expect(host.querySelector('h1')?.textContent).toBe('team-c1')
    expect(mounted.session.getHistoryVersion()).toBe(historyAtMount)
  })

  test('宿主导航到已有敌队时关闭创建卡，并且不写作者历史', async () => {
    const mounted = await mountTeamTab({
      name: 'team-navigation',
      enemyTeams: [
        { id: 'team-c1', slots: [] },
        { id: 'team-c3', slots: [] },
      ],
    })
    expect(host.querySelector('h1')?.textContent).toBe('team-c1')
    await clickButton(host, '新建敌队')
    expect(host.querySelector('.enemy-team-create-card')).not.toBeNull()

    await mounted.navigate('team-c3')
    expect(host.querySelector('.enemy-team-create-card')).toBeNull()
    expect(host.querySelector('h1')?.textContent).toBe('team-c3')
    await mounted.navigate('team-c1')
    expect(host.querySelector('h1')?.textContent).toBe('team-c1')
    await mounted.navigate('team-missing')
    expect(host.querySelector('h1')?.textContent).toBe('team-c1')
    expect(mounted.session.getHistoryVersion()).toBe(0)
  })
})
