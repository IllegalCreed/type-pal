// @vitest-environment jsdom
import type { AuthorItemData } from '@type-pal/content'
import { act } from 'react'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { serializeProjectWithMapCopies } from '../core/project-io.js'
import type { ScriptEditSession } from '../core/script-editor.js'
import { buttonByLabel } from './__tests__/dom-gestures.js'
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

function capabilitySwitch(label: string): HTMLInputElement {
  const control = [...host.querySelectorAll<HTMLInputElement>('input[role="switch"]')].find(
    (candidate) => candidate.closest('label')?.textContent === label,
  )
  if (!control) throw new Error(`Missing capability switch ${label}`)
  return control
}

function itemAt(project: ItemAuthoringProject, index = 0) {
  const item = project.session.getState().items[index]
  if (!item) throw new Error(`Missing item at ${index}`)
  return item
}

function undo(project: ItemAuthoringProject): void {
  act(() => {
    expect(project.session.undo()).toBe(true)
  })
}

function redo(project: ItemAuthoringProject): void {
  act(() => {
    expect(project.session.redo()).toBe(true)
  })
}

function useChain(): HTMLElement {
  const chain = host.querySelector<HTMLElement>('[data-effect-editor-family="item/use-effects"]')
  if (!chain) throw new Error('Missing item use effects')
  return chain
}

function canonicalItemAt(session: ScriptEditSession, index = 0) {
  const item = session.getStateSnapshot().items[index]
  if (!item) throw new Error(`Missing canonical item at ${index}`)
  return item
}

const PRIVATE_CHUNK = '__author-item-private-runtime'

test('添加当前物品脚本：壳引用/canonical 身份/通知/序列化落盘全输出与配对撤销重做；缺协调器拒绝', async () => {
  const rig = await loadItemAuthoringProject('item-private-add', {
    items: [
      {
        id: 'orb',
        name: '圣灵珠',
        desc: [],
        buyPrice: 0,
        sellPrice: 0,
        sellable: false,
        use: { target: 'oneAlly', consuming: true, effects: [{ kind: 'healHp', amount: 10 }] },
      },
    ],
  })
  const { notices } = await page.render(rig)

  const history0 = rig.session.getHistoryVersion()
  await act(async () => buttonByLabel(useChain(), '添加当前物品脚本').click())

  // 壳侧：追加的 runtime 私有引用精确落库（旧前缀不得复活：chunk 全等断言）。
  expect(rig.session.getHistoryVersion()).toBe(history0 + 1)
  expect(itemAt(rig).use).toEqual({
    target: 'oneAlly',
    consuming: true,
    effects: [
      { kind: 'healHp', amount: 10 },
      { kind: 'runScript', script: { chunk: PRIVATE_CHUNK, id: 'orb' } },
    ],
  })
  // canonical 侧：身份（固定 id 'use' + 以当前物品名生成的 label）与空正文。
  expect(canonicalItemAt(rig.scriptSession).use?.effects).toEqual([
    { kind: 'healHp', amount: 10 },
    { kind: 'itemPrivateScript', script: { id: 'use', label: '圣灵珠使用脚本', body: [] } },
  ])
  expect(notices.at(-1)).toEqual({
    kind: 'info',
    message: '已添加当前物品脚本「圣灵珠使用脚本」，可直接编辑正文。',
  })
  expect(host.querySelector('[data-item-private-script="圣灵珠使用脚本"]')).not.toBeNull()
  validatedItemAuthorSnapshot(rig)

  // 经真实内联编辑器写入正文：壳侧引用不动，canonical 正文落库。
  // 选「等待」指令（无世界变量引用），保存门对世界变量登记 fail-closed。
  const privateCard = host.querySelector<HTMLElement>(
    '[data-item-private-script="圣灵珠使用脚本"]',
  )!
  await act(async () => buttonByLabel(privateCard, '添加第一条指令').click())
  const insertWait = host.querySelector<HTMLButtonElement>('[data-command-kinds="wait"]')
  expect(insertWait, '插入指令 wait').not.toBeNull()
  await act(async () => insertWait!.click())
  const body = [{ kind: 'wait', ms: 200 }]
  expect(canonicalItemAt(rig.scriptSession).use?.effects).toEqual([
    { kind: 'healHp', amount: 10 },
    { kind: 'itemPrivateScript', script: { id: 'use', label: '圣灵珠使用脚本', body } },
  ])
  expect(itemAt(rig).use?.effects).toEqual([
    { kind: 'healHp', amount: 10 },
    { kind: 'runScript', script: { chunk: PRIVATE_CHUNK, id: 'orb' } },
  ])

  // 完整输出：保存合并 → 真实序列化 → items.json 落盘形态含 canonical 私有正文。
  const merged = validatedItemAuthorSnapshot(rig)
  const outputs = await serializeProjectWithMapCopies(merged, rig.source)
  const written = outputs['content/items.json']
  const diskItems = typeof written === 'string' ? JSON.parse(written) : written
  expect(diskItems).toEqual([
    {
      id: 'orb',
      name: '圣灵珠',
      desc: [],
      buyPrice: 0,
      sellPrice: 0,
      sellable: false,
      use: {
        target: 'oneAlly',
        consuming: true,
        effects: [
          { kind: 'healHp', amount: 10 },
          { kind: 'itemPrivateScript', script: { id: 'use', label: '圣灵珠使用脚本', body } },
        ],
      },
    },
  ])

  // 配对撤销：先撤正文编辑（脚本侧条目），再一次成对撤壳引用+canonical 壳。
  undo(rig)
  expect(canonicalItemAt(rig.scriptSession).use?.effects).toEqual([
    { kind: 'healHp', amount: 10 },
    { kind: 'itemPrivateScript', script: { id: 'use', label: '圣灵珠使用脚本', body: [] } },
  ])
  expect(itemAt(rig).use?.effects).toHaveLength(2)
  undo(rig)
  expect(itemAt(rig).use?.effects).toEqual([{ kind: 'healHp', amount: 10 }])
  expect(canonicalItemAt(rig.scriptSession).use?.effects).toEqual([{ kind: 'healHp', amount: 10 }])
  redo(rig)
  expect(itemAt(rig).use?.effects).toHaveLength(2)
  redo(rig)
  expect(canonicalItemAt(rig.scriptSession).use?.effects).toEqual([
    { kind: 'healHp', amount: 10 },
    { kind: 'itemPrivateScript', script: { id: 'use', label: '圣灵珠使用脚本', body } },
  ])
  validatedItemAuthorSnapshot(rig)

  // 缺历史协调器：script 在场时入口仍渲染，点击明确拒绝且双侧零提交。
  const solo = await loadItemAuthoringProject(
    'item-private-add-solo',
    {
      items: [
        {
          id: 'orb',
          name: '圣灵珠',
          desc: [],
          buyPrice: 0,
          sellPrice: 0,
          sellable: false,
          use: { target: 'oneAlly', consuming: true, effects: [{ kind: 'healHp', amount: 10 }] },
        },
      ],
    },
    { paired: false },
  )
  const soloMount = await page.render(solo)
  const soloNotices = soloMount.notices
  const soloMain = structuredClone(solo.session.getState().items)
  const soloCanonical = structuredClone(solo.scriptSession.getStateSnapshot().items)
  const soloHistory = [solo.session.getHistoryVersion(), solo.scriptSession.getHistoryVersion()]
  await act(async () => buttonByLabel(useChain(), '添加当前物品脚本').click())
  expect(soloNotices.at(-1)).toEqual({
    kind: 'error',
    message: '缺 EditorHistoryCoordinator，无法安全添加当前物品脚本',
  })
  expect(solo.session.getState().items).toEqual(soloMain)
  expect(solo.scriptSession.getStateSnapshot().items).toEqual(soloCanonical)
  expect([solo.session.getHistoryVersion(), solo.scriptSession.getHistoryVersion()]).toEqual(
    soloHistory,
  )
})

test('两个物品各自的私有脚本 owner 身份隔离：选中切换与正文编辑只写当前物品', async () => {
  const rig = await loadItemAuthoringProject('item-private-owner', {
    items: [
      {
        id: 'orb-a',
        name: '风灵珠',
        desc: [],
        buyPrice: 0,
        sellPrice: 0,
        sellable: false,
        use: {
          target: 'scene',
          consuming: false,
          effects: [
            {
              kind: 'itemPrivateScript',
              script: { id: 'use', label: '风灵珠使用', body: [{ kind: 'clearDialog' }] },
            },
          ],
        },
      },
      {
        id: 'orb-b',
        name: '雷灵珠',
        desc: [],
        buyPrice: 0,
        sellPrice: 0,
        sellable: false,
        use: {
          target: 'scene',
          consuming: false,
          effects: [
            {
              kind: 'itemPrivateScript',
              script: { id: 'use', label: '雷灵珠使用', body: [{ kind: 'wait', ms: 5 }] },
            },
          ],
        },
      },
    ],
  })
  const { notices } = await page.render(rig)

  // 装载即隔离：壳侧各自带 owner 身份的 runtime 引用，canonical 各自正文。
  expect(itemAt(rig, 0).use?.effects).toEqual([
    { kind: 'runScript', script: { chunk: PRIVATE_CHUNK, id: 'orb-a' } },
  ])
  expect(itemAt(rig, 1).use?.effects).toEqual([
    { kind: 'runScript', script: { chunk: PRIVATE_CHUNK, id: 'orb-b' } },
  ])
  expect(canonicalItemAt(rig.scriptSession, 0).use?.effects).toEqual([
    {
      kind: 'itemPrivateScript',
      script: { id: 'use', label: '风灵珠使用', body: [{ kind: 'clearDialog' }] },
    },
  ])
  expect(canonicalItemAt(rig.scriptSession, 1).use?.effects).toEqual([
    {
      kind: 'itemPrivateScript',
      script: { id: 'use', label: '雷灵珠使用', body: [{ kind: 'wait', ms: 5 }] },
    },
  ])
  expect(host.querySelector('[data-item-private-script="风灵珠使用"]')).not.toBeNull()

  // 选中雷灵珠：内联编辑器切换到当前物品的绑定。
  const rowB = [...host.querySelectorAll<HTMLElement>('.ds-catalog-row')].find((row) =>
    row.textContent?.includes('雷灵珠'),
  )
  expect(rowB, '目录行 雷灵珠').toBeDefined()
  await act(async () => rowB!.click())
  const cardB = host.querySelector<HTMLElement>('[data-item-private-script="雷灵珠使用"]')
  expect(cardB).not.toBeNull()
  expect(host.querySelector('[data-item-private-script="风灵珠使用"]')).toBeNull()

  // 在雷灵珠正文追加一条指令：只有 orb-b 的 canonical 正文变化。
  await act(async () => buttonByLabel(cardB!, '添加指令').click())
  const insertWait = host.querySelector<HTMLButtonElement>('[data-command-kinds="wait"]')
  expect(insertWait, '插入指令 wait').not.toBeNull()
  await act(async () => insertWait!.click())
  const bodyB = [
    { kind: 'wait', ms: 5 },
    { kind: 'wait', ms: 200 },
  ]
  expect(canonicalItemAt(rig.scriptSession, 1).use?.effects).toEqual([
    { kind: 'itemPrivateScript', script: { id: 'use', label: '雷灵珠使用', body: bodyB } },
  ])
  expect(canonicalItemAt(rig.scriptSession, 0).use?.effects).toEqual([
    {
      kind: 'itemPrivateScript',
      script: { id: 'use', label: '风灵珠使用', body: [{ kind: 'clearDialog' }] },
    },
  ])
  // 壳侧两件物品都仍只是各自 owner 的引用（正文不进壳）。
  expect(itemAt(rig, 0).use?.effects).toEqual([
    { kind: 'runScript', script: { chunk: PRIVATE_CHUNK, id: 'orb-a' } },
  ])
  expect(itemAt(rig, 1).use?.effects).toEqual([
    { kind: 'runScript', script: { chunk: PRIVATE_CHUNK, id: 'orb-b' } },
  ])
  validatedItemAuthorSnapshot(rig)

  // 正文编辑经协调器撤销/重做，另一物品全程不动。
  undo(rig)
  expect(canonicalItemAt(rig.scriptSession, 1).use?.effects).toEqual([
    {
      kind: 'itemPrivateScript',
      script: { id: 'use', label: '雷灵珠使用', body: [{ kind: 'wait', ms: 5 }] },
    },
  ])
  redo(rig)
  expect(canonicalItemAt(rig.scriptSession, 1).use?.effects).toEqual([
    { kind: 'itemPrivateScript', script: { id: 'use', label: '雷灵珠使用', body: bodyB } },
  ])

  // 切回风灵珠：绑定仍指向 orb-a 的正文。
  const rowA = [...host.querySelectorAll<HTMLElement>('.ds-catalog-row')].find((row) =>
    row.textContent?.includes('风灵珠'),
  )
  await act(async () => rowA!.click())
  expect(host.querySelector('[data-item-private-script="风灵珠使用"]')).not.toBeNull()
  expect(host.querySelector('[data-item-private-script="雷灵珠使用"]')).toBeNull()
  expect(canonicalItemAt(rig.scriptSession, 0).use?.effects).toEqual([
    {
      kind: 'itemPrivateScript',
      script: { id: 'use', label: '风灵珠使用', body: [{ kind: 'clearDialog' }] },
    },
  ])
  expect(notices.every((notice) => notice === undefined || notice.kind === 'info')).toBe(true)
})

test('关闭使用能力配对删除私有脚本并通知；缺历史协调器时拒绝且双侧零提交', async () => {
  const seedItem: AuthorItemData = {
    id: 'orb-c',
    name: '土灵珠',
    desc: [],
    buyPrice: 0,
    sellPrice: 0,
    sellable: false,
    use: {
      target: 'scene',
      consuming: false,
      effects: [
        {
          kind: 'itemPrivateScript',
          script: { id: 'use', label: '土灵珠使用', body: [{ kind: 'clearDialog' }] },
        },
      ],
    },
  }
  const rig = await loadItemAuthoringProject('item-private-remove', { items: [seedItem] })
  const { notices } = await page.render(rig)
  expect(capabilitySwitch('启用使用能力').checked).toBe(true)

  // 取消（关闭开关）侧：配对删除壳引用 + canonical 正文，一条信息通知。
  const history0 = rig.session.getHistoryVersion()
  await act(async () => capabilitySwitch('启用使用能力').click())
  expect(rig.session.getHistoryVersion()).toBe(history0 + 1)
  expect(notices.at(-1)).toEqual({ kind: 'info', message: '已删除 土灵珠 的当前物品脚本。' })
  expect(itemAt(rig).use).toBeUndefined()
  expect('use' in itemAt(rig)).toBe(false)
  expect(canonicalItemAt(rig.scriptSession).use?.effects).toEqual([])
  expect(capabilitySwitch('启用使用能力').checked).toBe(false)
  validatedItemAuthorSnapshot(rig)

  // 一次撤销成对恢复壳引用与 canonical 正文；重做再删。
  undo(rig)
  expect(itemAt(rig).use).toEqual({
    target: 'scene',
    consuming: false,
    effects: [{ kind: 'runScript', script: { chunk: PRIVATE_CHUNK, id: 'orb-c' } }],
  })
  expect(canonicalItemAt(rig.scriptSession).use?.effects).toEqual([
    {
      kind: 'itemPrivateScript',
      script: { id: 'use', label: '土灵珠使用', body: [{ kind: 'clearDialog' }] },
    },
  ])
  expect(capabilitySwitch('启用使用能力').checked).toBe(true)
  redo(rig)
  expect(itemAt(rig).use).toBeUndefined()
  expect(canonicalItemAt(rig.scriptSession).use?.effects).toEqual([])
  validatedItemAuthorSnapshot(rig)

  // 缺历史协调器：拒绝并保留双侧原状，开关仍处开启态。
  const solo = await loadItemAuthoringProject(
    'item-private-remove-solo',
    { items: [seedItem] },
    { paired: false },
  )
  const soloMount = await page.render(solo)
  const soloMain = structuredClone(solo.session.getState().items)
  const soloCanonical = structuredClone(solo.scriptSession.getStateSnapshot().items)
  const soloHistory = [solo.session.getHistoryVersion(), solo.scriptSession.getHistoryVersion()]
  await act(async () => capabilitySwitch('启用使用能力').click())
  expect(soloMount.notices.at(-1)).toEqual({
    kind: 'error',
    message: '缺少脚本历史协调器，无法安全删除当前物品脚本。',
  })
  expect(solo.session.getState().items).toEqual(soloMain)
  expect(solo.scriptSession.getStateSnapshot().items).toEqual(soloCanonical)
  expect([solo.session.getHistoryVersion(), solo.scriptSession.getHistoryVersion()]).toEqual(
    soloHistory,
  )
  expect(capabilitySwitch('启用使用能力').checked).toBe(true)
})
