// @vitest-environment jsdom
import type { AuthorSceneDef } from '@type-pal/content'
import { act } from 'react'
import { expect, test, vi } from 'vitest'
import { inputByLabel } from '../__tests__/form-gestures.js'
import { SetHostileVictoryTransitionCommand, UpdateEntityCommand } from '../core/commands.js'
import { mountAppProject } from './__tests__/app-project-host.js'
import {
  chooseComboboxOption,
  clickCheckboxByLabel,
  fieldControlByLabel,
  setInputValue,
} from './__tests__/dom-gestures.js'

vi.mock('./SceneCanvas.js', () => ({ SceneCanvas: () => <div /> }))

const encounter = {
  enemyTeamId: 'practice',
  onVictory: { kind: 'hide', ticks: 4 },
  onPlayerFlee: { kind: 'suspend', ticks: 6 },
} satisfies NonNullable<AuthorSceneDef['entities'][number]['hostile']>

async function inspect() {
  const scene = {
    id: 'start',
    mapId: 'start',
    entry: { pos: { col: 11, row: 1, height: 0 }, facing: 'down' },
    entries: { ferry: { label: '老家落点', pos: { col: 2, row: 5, height: 1 } } },
    entities: [
      { id: 'guard', sprite: 'hero', pos: { col: 3, row: 3, height: 0 }, hostile: encounter },
      { id: 'resident', sprite: 'hero', pos: { col: 4, row: 4, height: 0 } },
    ],
  } satisfies AuthorSceneDef
  const { host, main, history, reopen } = await mountAppProject('/?module=scene&page=workspace', {
    'content/scenes/start.json': scene,
  })
  const current = () => main.getState().scenes[0]!
  const hostile = (id = 'guard') => current().entities.find((entity) => entity.id === id)!.hostile
  async function select(text: string) {
    const node = [...host.querySelectorAll<HTMLButtonElement>('button.node')].find((candidate) =>
      candidate.textContent?.includes(text),
    )
    if (!node) throw new Error(`缺少场景节点 ${text}`)
    await act(async () => node.click())
  }
  async function behavior(id = 'guard') {
    await select(id)
    const tab = [...host.querySelectorAll<HTMLButtonElement>('[role=tab]')].find(
      (candidate) => candidate.textContent?.trim() === '行为',
    )
    if (!tab) throw new Error('未找到实体行为页')
    await act(async () => tab.click())
  }
  return { host, main, history, current, hostile, select, behavior, reopen }
}

test('开启遇敌选用首支敌队和成对的默认策略，关闭后可撤销', async () => {
  const { host, behavior, hostile, history } = await inspect()
  await behavior('resident')
  const toggle = () => clickCheckboxByLabel(host, '遇敌开战（触碰即开始战斗）')
  await toggle()
  const expected = {
    enemyTeamId: 'practice',
    onVictory: { kind: 'remove' },
    onPlayerFlee: { kind: 'remain' },
  }
  expect(hostile('resident')).toEqual(expected)
  await toggle()
  expect(hostile('resident')).toBeUndefined()
  await act(async () => expect(history.undo()).toBe(true))
  expect(hostile('resident')).toEqual(expected)
  expect(hostile()).toEqual(encounter)
})

test('隐藏和暂停仅接收正整数，逃跑策略切出再切回用默认 15 拍', async () => {
  const { host, behavior, hostile, history } = await inspect()
  await behavior()
  const ticks = inputByLabel(host, '胜利隐藏 ticks')
  await setInputValue(ticks, '0')
  expect(hostile()).toEqual(encounter)
  expect(history.canUndo()).toBe(false)
  await setInputValue(ticks, '9')
  const hidden = { ...encounter, onVictory: { kind: 'hide', ticks: 9 } }
  expect(hostile()).toEqual(hidden)
  const flee = fieldControlByLabel<HTMLButtonElement>(host, '逃跑后')
  await chooseComboboxOption(flee, '保持原样')
  expect(hostile()).toEqual({ ...hidden, onPlayerFlee: { kind: 'remain' } })
  await chooseComboboxOption(flee, '短暂暂停自动行为')
  const pause = inputByLabel(host, '逃跑暂停 ticks')
  expect(pause.value).toBe('15')
  const version = history.getVersion()
  await setInputValue(pause, '1.5')
  expect(history.getVersion()).toBe(version)
  expect(hostile()).toEqual({ ...hidden, onPlayerFlee: { kind: 'suspend', ticks: 15 } })
  await setInputValue(pause, '12')
  expect(hostile()).toEqual({ ...hidden, onPlayerFlee: { kind: 'suspend', ticks: 12 } })
})

test('明雷胜利回场覆盖只改变当前实体，恢复继承和撤销不改变项目规则', async () => {
  const { host, main, behavior, hostile, history, reopen } = await inspect()
  await act(async () => main.dispatch(new SetHostileVictoryTransitionCommand('fade')))
  await behavior()
  const field = fieldControlByLabel<HTMLButtonElement>(host, '胜利回场转场')
  expect(field.textContent).toContain('沿用默认：淡出淡入')
  await chooseComboboxOption(field, '直接返回地图')
  const direct = { ...encounter, victoryTransition: 'direct' }
  expect(hostile()).toEqual(direct)
  expect(main.getState().manifest.hostileVictoryTransition).toBe('fade')
  await chooseComboboxOption(field, '沿用默认：淡出淡入')
  expect(hostile()).toEqual(encounter)
  await act(async () => expect(history.undo()).toBe(true))
  expect(hostile()).toEqual(direct)
  const saved = await reopen()
  expect(saved.project.manifest.hostileVictoryTransition).toBe('fade')
  expect(saved.scenes[0]!.entities[0]!.hostile).toEqual(direct)
})

test('默认落点修改列和高度保留原行与朝向，撤销只还原最后一轴，重做可保存', async () => {
  const { host, select, current, history, reopen } = await inspect()
  await select('默认落点')
  await setInputValue(inputByLabel(host, 'col'), '7')
  const first = { pos: { col: 7, row: 1, height: 0 }, facing: 'down' }
  expect(current().entry).toEqual(first)
  await setInputValue(inputByLabel(host, 'height'), '2')
  const second = { pos: { col: 7, row: 1, height: 2 }, facing: 'down' }
  expect(current().entry).toEqual(second)
  await act(async () => expect(history.undo()).toBe(true))
  expect(current().entry).toEqual(first)
  await act(async () => expect(history.redo()).toBe(true))
  expect((await reopen()).scenes[0]!.entry).toEqual(second)
})

test('命名落点的空白名称不写入工程，单改行保存后保留列和高度', async () => {
  const { host, select, current, reopen } = await inspect()
  await select('老家落点')
  const name = [...host.querySelectorAll('input')].find((input) => input.value === '老家落点')
  if (!name) throw new Error('缺少落点名称')
  await setInputValue(name, '新渡口')
  expect(current().entries?.ferry).toEqual({ label: '新渡口', pos: { col: 2, row: 5, height: 1 } })
  await setInputValue(name, '  ')
  expect(current().entries?.ferry?.label).toBeUndefined()
  await setInputValue(
    host.querySelector<HTMLInputElement>('input[id^="entry-row-"][id$="ferry"]')!,
    '6',
  )
  expect((await reopen()).scenes[0]!.entries?.ferry).toStrictEqual({
    pos: { col: 2, row: 6, height: 1 },
  })
})

test('编辑中失联的敌队仍能辨认并改选工程里真实的敌队', async () => {
  const { host, main, behavior, hostile } = await inspect()
  await act(async () =>
    main.dispatch(
      new UpdateEntityCommand('start', 'guard', {
        hostile: { ...encounter, enemyTeamId: 'ghost-team' },
      }),
    ),
  )
  await behavior()
  const team = fieldControlByLabel<HTMLButtonElement>(host, '敌队')
  expect(team.textContent).toContain('ghost-team（缺数据）')
  await chooseComboboxOption(team, 'practice')
  expect(hostile()).toEqual(encounter)
})

test('启动追逐生成默认值，逐轴修改后停用和撤销保留最后的范围、速度', async () => {
  const { host, behavior, hostile, history } = await inspect()
  await behavior()
  const toggle = () => clickCheckboxByLabel(host, '见人就追（不勾为原地怪）')
  await toggle()
  expect(hostile()?.chase).toEqual({ range: 6, speed: 2 })
  await setInputValue(inputByLabel(host, 'range 格'), '9')
  expect(hostile()?.chase).toEqual({ range: 9, speed: 2 })
  await setInputValue(inputByLabel(host, 'speed'), '3')
  expect(hostile()?.chase).toEqual({ range: 9, speed: 3 })
  await toggle()
  expect(hostile()?.chase).toBeUndefined()
  await act(async () => expect(history.undo()).toBe(true))
  expect(hostile()?.chase).toEqual({ range: 9, speed: 3 })
})

test.each([
  ['range 格', '-1', '不能小于 0。', '0', { range: 0, speed: 2 }],
  ['speed', '0', '速度必须大于 0。', '0.5', { range: 6, speed: 0.5 }],
] as const)('追逐参数 %s 在提交前提示，原值和撤销历史保持有效', async (label, invalid, message, valid, updated) => {
  const { host, behavior, hostile, history, reopen } = await inspect()
  await behavior()
  await clickCheckboxByLabel(host, '见人就追（不勾为原地怪）')
  const before = history.getVersion()
  const input = inputByLabel(host, label)
  await setInputValue(input, invalid)
  expect(history.getVersion()).toBe(before)
  expect(hostile()?.chase).toEqual({ range: 6, speed: 2 })
  expect(input.title).toBe(message)
  expect((await act(reopen)).scenes[0]!.entities[0]!.hostile?.chase).toEqual({ range: 6, speed: 2 })
  await setInputValue(input, valid)
  expect(hostile()?.chase).toEqual(updated)
  expect(input.title).not.toBe(message)
  expect((await act(reopen)).scenes[0]!.entities[0]!.hostile?.chase).toEqual(updated)
  await act(async () => expect(history.undo()).toBe(true))
  expect(hostile()?.chase).toEqual({ range: 6, speed: 2 })
})
