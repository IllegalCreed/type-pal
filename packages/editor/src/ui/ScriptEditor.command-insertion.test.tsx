// @vitest-environment jsdom
import { type AuthorCommand, checkAuthorCommands } from '@type-pal/content'
import { resolveSpriteActionBinding } from '@type-pal/reforge'
import { act } from 'react'
import { expect, test } from 'vitest'
import { click, commandForm } from './__tests__/script-command-dialog-fixture.js'

async function openInsertMenu(): Promise<void> {
  await click('关闭')
  await click('添加指令')
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain('添加指令')
}

async function searchInsert(term: string): Promise<void> {
  const search = document.querySelector<HTMLInputElement>(
    'input[type="search"][aria-label="搜索可插入指令"]',
  )
  expect(search, '搜索框').toBeDefined()
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  await act(async () => {
    search!.focus()
    setter.call(search, term)
    search!.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

function insertChoice(labelNeedle: string): HTMLButtonElement {
  const choice = [...document.querySelectorAll<HTMLButtonElement>('[data-command-kinds]')].find(
    (candidate) => candidate.textContent?.includes(labelNeedle),
  )
  if (!choice) throw new Error(`插入选项缺失: ${labelNeedle}`)
  return choice
}

test('无实体时暂停实体禁用，且点击后不插入', async () => {
  const form = await commandForm(
    { kind: 'wait', ms: 5 },
    {
      requireLeafFormRow: false,
    },
  )
  await openInsertMenu()
  await searchInsert('暂停')
  const noTarget = insertChoice('暂停实体')
  expect(noTarget.disabled).toBe(true)
  expect(noTarget.title).toBe('请先选择一个场景实体')
  await act(async () => noTarget.click())
  await click('关闭')
  form.pending()
})

test.each([
  {
    term: '暂停',
    label: '暂停实体',
    command: { kind: 'suspendEntity', target: { scene: 'start', entity: 'npc' }, ticks: 1 },
  },
  {
    term: '恢复',
    label: '恢复实体',
    command: { kind: 'restoreEntity', target: { scene: 'start', entity: 'npc' } },
  },
  {
    term: '移除',
    label: '移除实体',
    command: { kind: 'removeEntity', target: { scene: 'start', entity: 'npc' } },
  },
  {
    term: '页面',
    label: '实体页',
    command: {
      kind: 'selectEntityPage',
      target: { scene: 'start', entity: 'npc' },
      selection: { kind: 'inherit' },
    },
  },
] satisfies Array<{
  term: string
  label: string
  command: AuthorCommand
}>)('$label 缺省体插入在既有指令之后', async ({ term, label, command }) => {
  const form = await commandForm(
    { kind: 'wait', ms: 5 },
    {
      requireLeafFormRow: false,
      includeEntity: true,
    },
  )
  await openInsertMenu()
  await searchInsert(term)
  await act(async () => {
    insertChoice(label).click()
  })
  checkAuthorCommands([{ kind: 'wait', ms: 5 }, command], 'author insertion')
  expect(form.onChange).toHaveBeenCalledExactlyOnceWith([{ kind: 'wait', ms: 5 }, command])
  expect(document.querySelector('[role="dialog"]')).toBeNull()
})

test('搜索无匹配回显空态', async () => {
  const form = await commandForm(
    { kind: 'wait', ms: 5 },
    {
      requireLeafFormRow: false,
    },
  )
  await openInsertMenu()
  await searchInsert('不存在的指令xyz')
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain('没有匹配的指令。')
  await click('关闭')
  form.pending()
})

test('NPC 搭话先转向再生成能通过作者校验的对白', async () => {
  const form = await commandForm({ kind: 'wait', ms: 5 }, { includeEntity: true })
  await openInsertMenu()
  await act(async () => insertChoice('NPC 搭话').click())
  const written = form.onChange.mock.calls[0]?.[0]
  checkAuthorCommands(written, 'NPC 搭话')
  expect(written).toEqual([
    { kind: 'wait', ms: 5 },
    { kind: 'setEntityFacing', target: { scene: 'start', entity: 'npc' }, facing: 'down' },
    { kind: 'dialog', cue: { identity: { kind: 'narration' }, rows: [{ text: '(新对话)' }] } },
  ])
  form.unchanged()
})

test.each([
  { hasAction: true, example: false },
  { hasAction: false, example: false },
  { hasAction: true, example: true },
])('播放动作只取当前实体的精灵，当前用途有动作 $hasAction，他处有样例 $example', async ({
  hasAction,
  example,
}) => {
  const form = await commandForm(
    { kind: 'wait', ms: 5 },
    {
      includeEntity: true,
      otherScene: example
        ? {
            id: 'other',
            mapId: 'start',
            entry: { pos: { col: 9, row: 6, height: 0 }, facing: 'right' },
            entities: [{ id: 'door', sprite: 'gate', pos: { col: 3, row: 5, height: 0 } }],
            hooks: {
              onEnter: {
                variants: {
                  arrival: {
                    label: '开门',
                    order: 0,
                    flow: {
                      kind: 'stages',
                      initial: 'open',
                      stages: [
                        {
                          id: 'open',
                          body: [
                            {
                              kind: 'playEntityAction',
                              target: { scene: 'other', entity: 'door' },
                              sprite: 'gate',
                              action: 'open',
                              loop: false,
                              wait: true,
                            },
                          ],
                        },
                      ],
                    },
                  },
                },
              },
            },
          }
        : undefined,
      prepareProject(files) {
        const source = {
          asset: 'sprite.generated.starter',
          layout: { kind: 'directional', framesPerDir: 3 },
        }
        files['content/sprites.json'] = [
          {
            ...source,
            id: 'gate',
            label: '门',
            poses: { open: { label: '打开', steps: [{ frame: 1, durationMs: 40 }] } },
          },
          {
            ...source,
            id: 'hero',
            label: '主角',
            poses: hasAction
              ? { wave: { label: '招手', steps: [{ frame: 0, durationMs: 80 }] } }
              : undefined,
          },
        ]
      },
    },
  )
  await openInsertMenu()
  const option = insertChoice('播放实体动作')
  await act(async () => option.click())
  if (!hasAction) {
    expect(option.disabled).toBe(true)
    form.pending()
    return
  }
  const written = form.onChange.mock.calls[0]?.[0]
  checkAuthorCommands(written, '播放实体动作')
  const actual = written?.[1]
  const sprite = form.context.sprites?.find(({ id }) => id === 'hero')
  if (actual?.kind !== 'playEntityAction' || !sprite) throw new Error('missing action or sprite')
  expect(resolveSpriteActionBinding(sprite, actual).action.label).toBe('招手')
  expect(actual).toEqual({
    kind: 'playEntityAction',
    target: { scene: 'start', entity: 'npc' },
    sprite: 'hero',
    action: 'wave',
    wait: true,
    loop: false,
  })
  form.unchanged()
})
