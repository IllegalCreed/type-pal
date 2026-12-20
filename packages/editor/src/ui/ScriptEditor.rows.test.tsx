// @vitest-environment jsdom

import { type AuthorCommand, checkAuthorCommands } from '@type-pal/content'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, onTestFinished, test, vi } from 'vitest'
import { unmountHost } from '../__tests__/react-host-cleanup.js'
import { useActEnvironment } from './__tests__/dom-gestures.js'
import { summaryContext } from './__tests__/script-summary-context.js'
import { CanonicalScriptBodyEditor } from './ScriptEditor.js'

beforeEach(useActEnvironment)

async function renderBody(
  body: AuthorCommand[],
  context = summaryContext(),
  onChange = vi.fn<(next: AuthorCommand[]) => void>(),
) {
  checkAuthorCommands(body, 'script.body')
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  onTestFinished(() => unmountHost({ host, root }))
  const onError = vi.fn()
  await act(async () =>
    root.render(
      <CanonicalScriptBodyEditor
        body={body}
        context={context}
        onChange={onChange}
        onError={onError}
      />,
    ),
  )
  return { host, onChange, onError }
}

test('作者列表逐行区分富文本正文与缺译文标识，保持文本键不变', async () => {
  const body: AuthorCommand[] = [
    {
      kind: 'dialog',
      cue: {
        identity: { kind: 'narration' },
        rows: [{ text: 'dlg.yellow' }, { text: 'dlg.missing' }],
        slot: 'narration',
      },
    },
  ]
  const before = structuredClone(body)
  const { host } = await renderBody(body, {
    ...summaryContext(),
    locale: { 'dlg.yellow': '<yellow>好吧．．．</yellow>' },
  })
  expect(host.querySelector('.cmd-label')?.textContent).toBe('好吧．．． / ⟨dlg.missing⟩')
  expect(host.querySelector('.cmd-detail')?.textContent).toBe('旁白')
  expect(body).toEqual(before)
})

test('引用身份、原始状态与行内说明不会串到相邻指令', async () => {
  const names = new Map([
    ['item:293', '手卷'],
    ['skill:377', '飞龙探云手'],
    ['actor:li-xiaoyao', '李逍遥'],
    ['poison:7', '赤毒'],
    ['sprite:li-training', '李逍遥练武'],
  ])
  const context = summaryContext()
  context.references = {
    choices: () => [],
    has: (kind, id) => names.has(`${kind}:${id}`),
    label(kind, id) {
      const name = names.get(`${kind}:${id}`)
      return name ? `${name}（${id}）` : `⚠ 未知引用（${id}）`
    },
  }
  const aunt = { scene: 'inn', entity: 'aunt' }
  const guard = { scene: 'inn', entity: 'guard' }
  const body: AuthorCommand[] = [
    { kind: 'wait', ms: 80 },
    { kind: 'setPartyFacing', facing: 'up' },
    { kind: 'moveEntity', target: aunt, to: { col: 3, row: 4, height: 0 }, speed: 'normal' },
    { kind: 'giveItem', itemId: '293', count: 2 },
    { kind: 'learnSkill', role: 0, skill: '377' },
    { kind: 'setActorSprite', actor: 'li-xiaoyao', sprite: 'li-training' },
    {
      kind: 'applyActorCondition',
      actor: 'li-xiaoyao',
      condition: { kind: 'poison', poisonId: 7 },
    },
    {
      kind: 'applyActorCondition',
      actor: 'li-xiaoyao',
      condition: { kind: 'status', status: 'protect', turns: 7 },
    },
    { kind: 'clearActorCondition', actor: 'li-xiaoyao', condition: { kind: 'poisonResistance' } },
    { kind: 'setEntityState', target: aunt, state: 0 },
    { kind: 'setMultiEntityState', targets: [aunt, guard], state: 3 },
  ]
  const before = structuredClone(body)
  const { host } = await renderBody(body, context)
  const rows = [...host.querySelectorAll('[role="treeitem"]')].map((row) => [
    row.querySelector('.cmd-label')?.textContent,
    row.querySelector('.cmd-detail')?.textContent ?? null,
  ])
  expect(rows).toEqual([
    ['等待 80ms', null],
    ['队伍转向', '上 · 屏幕右上'],
    ['inn / 实体 aunt 走到', '(3, 4) · 正常'],
    ['获得物品 手卷（293） ×2', null],
    ['原版角色槽位 0 习得 飞龙探云手（377）', null],
    ['李逍遥（li-xiaoyao） 换精灵', '李逍遥练武（li-training）'],
    ['令 李逍遥（li-xiaoyao） 中毒：赤毒（7）', '剧情施毒保证命中；从首次发作开始'],
    ['令 李逍遥（li-xiaoyao） 获得护体 7 回合', '受到的物理与法术伤害减半。'],
    ['清除 李逍遥（li-xiaoyao） 的全部临时毒抗', null],
    ['inn / 实体 aunt → 隐藏', null],
    ['批量设置 2 个实体 → 显示，阻挡通行（原值 3）', null],
  ])
  expect(body).toEqual(before)
})

test('分支的空臂添加、另一臂删除均只提交目标路径，原稿不变', async () => {
  const branch = {
    kind: 'branch' as const,
    cond: { kind: 'flag' as const, flag: 'opened', is: true },
    then: [{ kind: 'wait' as const, ms: 20 }],
    else: [],
  }
  const body = [branch]
  const before = structuredClone(body)
  const { host, onChange } = await renderBody(body)
  const thenRow = host.querySelector<HTMLElement>('[data-command-path="0/then/0"]')!
  await act(async () => thenRow.click())
  expect(host.querySelector('.cmd-row.sel')).toBe(thenRow)
  expect(thenRow.querySelector('.cmd-label')?.textContent).toBe('等待 20ms')
  await act(async () =>
    host.querySelector<HTMLButtonElement>('.canonical-script-empty-add')!.click(),
  )
  await act(async () =>
    host.querySelector<HTMLButtonElement>('[role="dialog"] [data-command-kinds="wait"]')!.click(),
  )
  expect(onChange).toHaveBeenCalledExactlyOnceWith([
    { ...before[0], else: [{ kind: 'wait', ms: 200 }] },
  ])
  await act(async () => thenRow.querySelector<HTMLButtonElement>('[aria-label="删除"]')!.click())
  expect(onChange).toHaveBeenCalledTimes(2)
  expect(onChange).toHaveBeenNthCalledWith(2, [{ ...before[0], then: [] }])
  expect(body).toEqual(before)
})

test('会话拒绝移动时保留两个指令的内容和排序身份，报告原错误', async () => {
  const body: AuthorCommand[] = [
    { kind: 'wait', ms: 20 },
    { kind: 'wait', ms: 40 },
  ]
  const before = structuredClone(body)
  const change = vi.fn<(next: AuthorCommand[]) => void>(() => {
    throw new Error('脚本已被替换')
  })
  const { host, onChange, onError } = await renderBody(body, summaryContext(), change)
  const collection = host.querySelector('[data-ds-reorder-adoption="script/canonical-siblings"]')!
  const rows = () =>
    [...collection.querySelectorAll<HTMLElement>('[data-ds-reorder-item]')].map((row) => [
      row.dataset.itemKey,
      row.querySelector('.cmd-label')?.textContent,
    ])
  const original = rows()
  expect(original.map(([, label]) => label)).toEqual(['等待 20ms', '等待 40ms'])
  expect(new Set(original.map(([key]) => key)).size).toBe(2)
  await act(async () =>
    collection.querySelector<HTMLButtonElement>('[aria-label^="下移"]')!.click(),
  )
  expect(onChange).toHaveBeenCalledExactlyOnceWith([
    { kind: 'wait', ms: 40 },
    { kind: 'wait', ms: 20 },
  ])
  expect(onError).toHaveBeenCalledExactlyOnceWith('脚本已被替换')
  expect(rows()).toEqual(original)
  expect(body).toEqual(before)
})
