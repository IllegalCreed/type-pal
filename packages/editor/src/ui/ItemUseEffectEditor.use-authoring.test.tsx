// @vitest-environment jsdom
import { act } from 'react'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { buttonByLabel, fieldControlByLabel, setInputValue } from './__tests__/dom-gestures.js'
import { chooseSelectOption } from './__tests__/glm-data-battle-kit.js'
import {
  type ItemAuthoringProject,
  loadItemAuthoringProject,
  validatedItemAuthorSnapshot,
} from './__tests__/item-authoring-project.js'
import { mountItemAuthoringWorkbench } from './__tests__/item-authoring-workbench.js'

let page: ReturnType<typeof mountItemAuthoringWorkbench>
let host: HTMLElement

beforeEach(() => {
  page = mountItemAuthoringWorkbench()
  host = page.host
})
afterEach(async () => page.unmount())

function undo(rig: ItemAuthoringProject): void {
  act(() => {
    expect(rig.session.undo()).toBe(true)
  })
}

function redo(rig: ItemAuthoringProject): void {
  act(() => {
    expect(rig.session.redo()).toBe(true)
  })
}

function combobox(scope: ParentNode, ariaLabel: string): HTMLButtonElement {
  const trigger = scope.querySelector<HTMLButtonElement>(
    `button[role="combobox"][aria-label="${ariaLabel}"]`,
  )
  expect(trigger, `组合框 ${ariaLabel}`).not.toBeNull()
  return trigger!
}

function effectCard(index: number): HTMLElement {
  const cards = host.querySelectorAll<HTMLElement>('[data-effect-editor-card]')
  expect(cards.length, `效果卡数量（期望 > ${index}）`).toBeGreaterThan(index)
  return cards[index]!
}

function ruleCheckbox(label: string): HTMLInputElement {
  const node = [...host.querySelectorAll<HTMLLabelElement>('.item-use-rules label')].find(
    (candidate) => candidate.textContent?.trim() === label,
  )
  expect(node, `使用规则 ${label}`).toBeDefined()
  return node!.querySelector<HTMLInputElement>('input')!
}

function useSpec(rig: ItemAuthoringProject, itemId: string) {
  const item = rig.session.getState().items.find((candidate) => candidate.id === itemId)
  expect(item, `物品 ${itemId}`).toBeDefined()
  return item!.use
}

test('使用效果链增/改类/字段/重排/删除经真实会话逐步落库，保存门与撤销重做对称', async () => {
  const rig = await loadItemAuthoringProject('item-use-chain', {
    items: [
      {
        id: 'herb',
        name: '止血草',
        desc: [],
        buyPrice: 0,
        sellPrice: 0,
        sellable: false,
        use: { target: 'oneAlly', consuming: true, effects: [{ kind: 'healHp', amount: 30 }] },
      },
    ],
  })
  const { notices } = await page.render(rig)
  const initial = structuredClone(useSpec(rig, 'herb'))

  // 增：追加第一个可添加类型（healHp 默认 100）。
  await act(async () => buttonByLabel(host, '添加效果').click())
  expect(useSpec(rig, 'herb')).toEqual({
    target: 'oneAlly',
    consuming: true,
    effects: [
      { kind: 'healHp', amount: 30 },
      { kind: 'healHp', amount: 100 },
    ],
  })
  validatedItemAuthorSnapshot(rig)

  // 改类：效果 2 → 复活（默认值 hpPercent 30）。
  await chooseSelectOption(combobox(effectCard(1), '效果 2 类型'), '复活')
  expect(useSpec(rig, 'herb')?.effects).toEqual([
    { kind: 'healHp', amount: 30 },
    { kind: 'revive', hpPercent: 30 },
  ])
  validatedItemAuthorSnapshot(rig)

  // 字段：复活体力 % 提交 45（DsDraftNumberField blur 提交）。
  await setInputValue(fieldControlByLabel(effectCard(1), '复活体力 %'), '45')
  expect(useSpec(rig, 'herb')?.effects).toEqual([
    { kind: 'healHp', amount: 30 },
    { kind: 'revive', hpPercent: 45 },
  ])
  validatedItemAuthorSnapshot(rig)

  // 重排：下移效果 1 → 两条互换。
  await act(async () => {
    host.querySelector<HTMLButtonElement>('button[aria-label="下移效果 1"]')!.click()
  })
  expect(useSpec(rig, 'herb')?.effects).toEqual([
    { kind: 'revive', hpPercent: 45 },
    { kind: 'healHp', amount: 30 },
  ])
  validatedItemAuthorSnapshot(rig)

  // 删除：移除首条，余下 healHp。
  await act(async () => {
    host.querySelector<HTMLButtonElement>('button[aria-label="删除效果 1"]')!.click()
  })
  expect(useSpec(rig, 'herb')).toEqual({
    target: 'oneAlly',
    consuming: true,
    effects: [{ kind: 'healHp', amount: 30 }],
  })
  validatedItemAuthorSnapshot(rig)
  expect(notices.filter((notice) => notice?.kind === 'error')).toEqual([])

  // 逐步撤销回初态，再逐步重做到终态。
  undo(rig)
  expect(useSpec(rig, 'herb')?.effects).toEqual([
    { kind: 'revive', hpPercent: 45 },
    { kind: 'healHp', amount: 30 },
  ])
  undo(rig)
  expect(useSpec(rig, 'herb')?.effects).toEqual([
    { kind: 'healHp', amount: 30 },
    { kind: 'revive', hpPercent: 45 },
  ])
  undo(rig)
  expect(useSpec(rig, 'herb')?.effects).toEqual([
    { kind: 'healHp', amount: 30 },
    { kind: 'revive', hpPercent: 30 },
  ])
  undo(rig)
  expect(useSpec(rig, 'herb')?.effects).toEqual([
    { kind: 'healHp', amount: 30 },
    { kind: 'healHp', amount: 100 },
  ])
  undo(rig)
  expect(useSpec(rig, 'herb')).toEqual(initial)
  expect(rig.session.canUndo()).toBe(false)
  redo(rig)
  redo(rig)
  redo(rig)
  redo(rig)
  expect(useSpec(rig, 'herb')?.effects).toEqual([
    { kind: 'revive', hpPercent: 45 },
    { kind: 'healHp', amount: 30 },
  ])
  redo(rig)
  expect(useSpec(rig, 'herb')).toEqual({
    target: 'oneAlly',
    consuming: true,
    effects: [{ kind: 'healHp', amount: 30 }],
  })
  validatedItemAuthorSnapshot(rig)
})

test('独占场景钩子锁定使用目标与仅战斗开关并摘除 battleOnly，退回后复原', async () => {
  const rig = await loadItemAuthoringProject('item-use-exclusive', {
    items: [
      {
        id: 'bell',
        name: '遁甲铃',
        desc: [],
        buyPrice: 0,
        sellPrice: 0,
        sellable: false,
        use: { target: 'oneAlly', consuming: false, effects: [{ kind: 'healHp', amount: 30 }] },
      },
    ],
  })
  const { notices } = await page.render(rig)
  const initial = structuredClone(useSpec(rig, 'bell'))

  // 正控：healHp 可战斗 → 仅战斗可用可开。
  expect(ruleCheckbox('仅战斗可用').disabled).toBe(false)
  expect(combobox(host, '使用目标').disabled).toBe(false)
  await act(async () => ruleCheckbox('仅战斗可用').click())
  expect(useSpec(rig, 'bell')).toEqual({
    target: 'oneAlly',
    consuming: false,
    battleOnly: true,
    effects: [{ kind: 'healHp', amount: 30 }],
  })

  // 切换为独占场景钩子：target 锁定 scene，battleOnly 键被摘除，两控件禁用。
  await chooseSelectOption(combobox(effectCard(0), '效果 1 类型'), '调用场景钩子')
  expect(useSpec(rig, 'bell')).toEqual({
    target: 'scene',
    consuming: false,
    effects: [{ kind: 'runSceneHook', hook: 'onTeleport', unavailableMessage: '此处无法使用。' }],
  })
  expect('battleOnly' in (useSpec(rig, 'bell') ?? {})).toBe(false)
  expect(combobox(host, '使用目标').disabled).toBe(true)
  expect(ruleCheckbox('仅战斗可用').disabled).toBe(true)
  validatedItemAuthorSnapshot(rig)

  // 退回普通效果：target 复原 oneAlly，控件解锁；battleOnly 不复活（需用户重开）。
  await chooseSelectOption(combobox(effectCard(0), '效果 1 类型'), '回复体力')
  expect(useSpec(rig, 'bell')).toEqual({
    target: 'oneAlly',
    consuming: false,
    effects: [{ kind: 'healHp', amount: 100 }],
  })
  expect(combobox(host, '使用目标').disabled).toBe(false)
  expect(ruleCheckbox('仅战斗可用').disabled).toBe(false)
  validatedItemAuthorSnapshot(rig)
  expect(notices.filter((notice) => notice?.kind === 'error')).toEqual([])

  // 撤销链：退回场景钩子态（仍无 battleOnly）→ 仅战斗开启态 → 初态。
  undo(rig)
  expect(useSpec(rig, 'bell')).toEqual({
    target: 'scene',
    consuming: false,
    effects: [{ kind: 'runSceneHook', hook: 'onTeleport', unavailableMessage: '此处无法使用。' }],
  })
  undo(rig)
  expect(useSpec(rig, 'bell')).toEqual({
    target: 'oneAlly',
    consuming: false,
    battleOnly: true,
    effects: [{ kind: 'healHp', amount: 30 }],
  })
  undo(rig)
  expect(useSpec(rig, 'bell')).toEqual(initial)
  redo(rig)
  redo(rig)
  redo(rig)
  expect(useSpec(rig, 'bell')).toEqual({
    target: 'oneAlly',
    consuming: false,
    effects: [{ kind: 'healHp', amount: 100 }],
  })
})

test('可复用脚本切换消费真实选中 runtime ref，壳引用形态精确且可撤销', async () => {
  const rig = await loadItemAuthoringProject('item-use-shared-script', {
    items: [
      {
        id: 'tome',
        name: '天书',
        desc: [],
        buyPrice: 0,
        sellPrice: 0,
        sellable: false,
        use: {
          target: 'scene',
          consuming: false,
          effects: [{ kind: 'runScript', script: 'script/heal' }],
        },
      },
    ],
    sharedScripts: {
      'script/heal': { name: '治疗剧情', self: 'none', body: [] },
      'script/buff': { name: '加持剧情', self: 'none', body: [] },
    },
  })
  const opened: string[] = []
  const { notices } = await page.render(rig, { onOpenScript: (id) => opened.push(id) })

  // 装载形态：作者字符串 id 已被投影为当前 runtime ref（旧前缀不得复活：chunk 全等断言）。
  expect(useSpec(rig, 'tome')?.effects).toEqual([
    { kind: 'runScript', script: { chunk: '__author-script-runtime', id: 'script/heal' } },
  ])

  await chooseSelectOption(combobox(effectCard(0), '可复用脚本'), '加持剧情 · script/buff')
  expect(useSpec(rig, 'tome')).toEqual({
    target: 'scene',
    consuming: false,
    effects: [
      { kind: 'runScript', script: { chunk: '__author-script-runtime', id: 'script/buff' } },
    ],
  })
  validatedItemAuthorSnapshot(rig)
  expect(notices.filter((notice) => notice?.kind === 'error')).toEqual([])

  await act(async () => buttonByLabel(effectCard(0), '打开脚本').click())
  expect(opened).toEqual(['script/buff'])
  undo(rig)
  expect(useSpec(rig, 'tome')?.effects).toEqual([
    { kind: 'runScript', script: { chunk: '__author-script-runtime', id: 'script/heal' } },
  ])
  redo(rig)
  expect(useSpec(rig, 'tome')?.effects).toEqual([
    { kind: 'runScript', script: { chunk: '__author-script-runtime', id: 'script/buff' } },
  ])
})

test('解毒方式按等级/指定毒往返与施毒改选：实际被消费输入完整落库', async () => {
  const rig = await loadItemAuthoringProject('item-use-poison', {
    items: [
      {
        id: 'antidote',
        name: '解毒剂',
        desc: [],
        buyPrice: 0,
        sellPrice: 0,
        sellable: false,
        use: {
          target: 'oneAlly',
          consuming: true,
          effects: [
            { kind: 'curePoison', curesTier: 'common' },
            { kind: 'applyPoison', poisonId: '1' },
          ],
        },
      },
    ],
    poisons: [
      { id: 1, name: '赤毒', curability: 'common', color: 16 },
      { id: 2, name: '瘴气', curability: 'severe', color: 64 },
    ],
  })
  const { notices } = await page.render(rig)
  const initial = structuredClone(useSpec(rig, 'antidote'))
  expect(rig.session.getState().poisons?.map((poison) => poison.id)).toEqual([1, 2])

  // 解毒方式 → 指定毒：默认取首个毒种（id 字符串化）。
  await chooseSelectOption(combobox(effectCard(0), '解毒方式'), '指定毒')
  expect(useSpec(rig, 'antidote')?.effects).toEqual([
    { kind: 'curePoison', poisonId: '1' },
    { kind: 'applyPoison', poisonId: '1' },
  ])

  // 指定毒改选瘴气。
  await chooseSelectOption(combobox(effectCard(0), '指定毒'), '瘴气')
  expect(useSpec(rig, 'antidote')?.effects).toEqual([
    { kind: 'curePoison', poisonId: '2' },
    { kind: 'applyPoison', poisonId: '1' },
  ])

  // 方式退回按可解等级 → 回 common；再改最高等级为剧毒。
  await chooseSelectOption(combobox(effectCard(0), '解毒方式'), '按可解等级')
  expect(useSpec(rig, 'antidote')?.effects).toEqual([
    { kind: 'curePoison', curesTier: 'common' },
    { kind: 'applyPoison', poisonId: '1' },
  ])
  await chooseSelectOption(combobox(effectCard(0), '可解毒最高等级'), '剧毒')
  expect(useSpec(rig, 'antidote')?.effects).toEqual([
    { kind: 'curePoison', curesTier: 'severe' },
    { kind: 'applyPoison', poisonId: '1' },
  ])

  // 施毒卡改选瘴气（与解毒互不影响）。
  await chooseSelectOption(combobox(effectCard(1), '毒'), '瘴气')
  expect(useSpec(rig, 'antidote')).toEqual({
    target: 'oneAlly',
    consuming: true,
    effects: [
      { kind: 'curePoison', curesTier: 'severe' },
      { kind: 'applyPoison', poisonId: '2' },
    ],
  })
  validatedItemAuthorSnapshot(rig)
  expect(notices.filter((notice) => notice?.kind === 'error')).toEqual([])

  undo(rig)
  expect(useSpec(rig, 'antidote')?.effects).toEqual([
    { kind: 'curePoison', curesTier: 'severe' },
    { kind: 'applyPoison', poisonId: '1' },
  ])
  undo(rig)
  undo(rig)
  undo(rig)
  undo(rig)
  expect(useSpec(rig, 'antidote')).toEqual(initial)
  expect(rig.session.canUndo()).toBe(false)
  redo(rig)
  redo(rig)
  redo(rig)
  redo(rig)
  redo(rig)
  expect(useSpec(rig, 'antidote')).toEqual({
    target: 'oneAlly',
    consuming: true,
    effects: [
      { kind: 'curePoison', curesTier: 'severe' },
      { kind: 'applyPoison', poisonId: '2' },
    ],
  })
  validatedItemAuthorSnapshot(rig)
})

test('使用目标、成功后菜单和战斗可用性随编辑提交', async () => {
  const project = await loadItemAuthoringProject('use-options', {
    items: [
      {
        id: 'remedy',
        name: '回春丹',
        desc: [],
        buyPrice: 0,
        sellPrice: 0,
        sellable: false,
        use: { target: 'oneAlly', consuming: false, effects: [{ kind: 'healHp', amount: 30 }] },
      },
    ],
  })
  await page.render(project)
  await chooseSelectOption(combobox(host, '使用目标'), '全体队友')
  await chooseSelectOption(combobox(host, '使用成功后菜单'), '关闭菜单')
  await act(async () => ruleCheckbox('仅战斗可用').click())
  expect(useSpec(project, 'remedy')).toEqual({
    target: 'allAllies',
    consuming: false,
    effects: [{ kind: 'healHp', amount: 30 }],
    menuAfterUse: 'close',
    battleOnly: true,
  })
  await act(async () => ruleCheckbox('仅战斗可用').click())
  expect(useSpec(project, 'remedy')?.battleOnly).toBeUndefined()
  validatedItemAuthorSnapshot(project)

  await chooseSelectOption(combobox(effectCard(0), '效果 1 类型'), '全队隐身')
  expect(useSpec(project, 'remedy')).toEqual({
    target: 'allAllies',
    consuming: false,
    effects: [{ kind: 'hideParty', turns: 3 }],
    menuAfterUse: 'close',
    battleOnly: true,
  })
  expect(combobox(host, '使用目标').disabled).toBe(true)
  validatedItemAuthorSnapshot(project)
})

test('以炼蛊工具本身作材料时，拒绝开启成功后消耗并保留历史', async () => {
  const project = await loadItemAuthoringProject('crafting-consumption-guard', {
    items: [
      {
        id: 'vessel',
        name: '炼蛊皿',
        desc: [],
        buyPrice: 0,
        sellPrice: 0,
        sellable: false,
        use: {
          target: 'scene',
          consuming: false,
          effects: [
            {
              kind: 'craftRecipe',
              recipes: [
                {
                  ingredients: [{ itemId: 'vessel', count: 1 }],
                  products: [{ itemId: 'reward', count: 1 }],
                },
              ],
            },
          ],
        },
      },
      { id: 'reward', name: '蛊', desc: [], buyPrice: 0, sellPrice: 0, sellable: false },
    ],
  })
  const { notices } = await page.render(project)
  const before = project.session.getHistoryVersion()
  const consume = ruleCheckbox('成功后消耗')
  expect(consume.checked).toBe(false)
  expect(consume.disabled).toBe(false)
  await act(async () => consume.click())
  expect(notices.at(-1)).toEqual({
    kind: 'error',
    message: '先从配方材料中移除当前工具，再开启“成功后消耗”。',
  })
  expect(useSpec(project, 'vessel')?.consuming).toBe(false)
  expect(project.session.getHistoryVersion()).toBe(before)
  validatedItemAuthorSnapshot(project)
})

test('移除状态效果必须保留至少一项状态', async () => {
  const project = await loadItemAuthoringProject('remove-last-status', {
    items: [
      {
        id: 'needle',
        name: '银针',
        desc: [],
        buyPrice: 0,
        sellPrice: 0,
        sellable: false,
        use: {
          target: 'oneAlly',
          consuming: true,
          effects: [{ kind: 'removeStatus', statuses: ['sleep'] }],
        },
      },
    ],
  })
  await page.render(project)
  const before = project.session.getHistoryVersion()
  const sleep = fieldControlByLabel<HTMLInputElement>(effectCard(0), '睡眠')
  expect(sleep.checked).toBe(true)
  expect(sleep.disabled).toBe(false)
  await act(async () => sleep.click())
  expect(useSpec(project, 'needle')?.effects).toEqual([
    { kind: 'removeStatus', statuses: ['sleep'] },
  ])
  expect(project.session.getHistoryVersion()).toBe(before)
})

test('editing one of two same-kind effects updates exactly its summary row', async () => {
  const project = await loadItemAuthoringProject('duplicate-use-summary', {
    items: [
      {
        id: 'herb',
        name: '止血草',
        desc: [],
        buyPrice: 0,
        sellPrice: 0,
        sellable: false,
        use: {
          target: 'oneAlly',
          consuming: true,
          effects: [
            { kind: 'healHp', amount: 15 },
            { kind: 'healHp', amount: 40 },
          ],
        },
      },
    ],
  })
  await page.render(project)
  const effectLabels = () =>
    [...host.querySelectorAll('.item-summary-list > li')].slice(1).map((row) => row.textContent)
  expect(effectLabels()).toEqual(['回复体力', '回复体力'])
  await chooseSelectOption(combobox(effectCard(0), '效果 1 类型'), '复活')
  expect(effectLabels()).toEqual(['复活', '回复体力'])
  expect(useSpec(project, 'herb')?.effects).toEqual([
    { kind: 'revive', hpPercent: 30 },
    { kind: 'healHp', amount: 40 },
  ])
})
