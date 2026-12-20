// @vitest-environment jsdom
import { test } from 'vitest'
import { choose, commandForm, input } from './__tests__/script-command-dialog-fixture.js'

test('当前实体的定位表单仅改目标格，保持目标稳定身份与高度', async () => {
  const f = await commandForm(
    {
      kind: 'setEntityPos',
      target: { scene: 'start', entity: 'npc' },
      pos: { col: 1, row: 2, height: 3 },
    },
    { requireLeafFormRow: false, includeEntity: true },
  )
  await input('横向格坐标', 9)
  await input('纵向格坐标', 6)
  await f.finish({
    kind: 'setEntityPos',
    target: { scene: 'start', entity: 'npc' },
    pos: { col: 9, row: 6, height: 3 },
  })
})

test('实体触发方式从继承切到自定义触碰，精确保留当前目标与距离', async () => {
  const f = await commandForm(
    {
      kind: 'setEntityTriggerActivation',
      target: { scene: 'start', entity: 'npc' },
      selection: { kind: 'inherit' },
    },
    { requireLeafFormRow: false, includeEntity: true },
  )
  await choose('触发方式来源', '使用自定义方式')
  await choose('方式', '触碰')
  await input('距离', 2)
  await f.finish({
    kind: 'setEntityTriggerActivation',
    target: { scene: 'start', entity: 'npc' },
    selection: { kind: 'use', value: { on: 'touch', range: 2 } },
  })
})

test('实体页面从继承改为当前登记的 silent 页面 ID', async () => {
  const f = await commandForm(
    {
      kind: 'selectEntityPage',
      target: { scene: 'start', entity: 'npc' },
      selection: { kind: 'inherit' },
    },
    { requireLeafFormRow: false, includeEntity: true },
  )
  await choose('页面选择', '静默 · silent')
  await f.finish({
    kind: 'selectEntityPage',
    target: { scene: 'start', entity: 'npc' },
    selection: { kind: 'use', value: 'silent' },
  })
})

test('实体行为只选当前 trigger 注册表里的稳定方案，不写入显示标签', async () => {
  const f = await commandForm(
    {
      kind: 'selectEntityBehavior',
      target: { scene: 'start', entity: 'npc' },
      channel: 'trigger',
      selection: { kind: 'inherit' },
    },
    { requireLeafFormRow: false, includeEntity: true },
  )
  await choose('选择', '交谈 · talk')
  await f.finish({
    kind: 'selectEntityBehavior',
    target: { scene: 'start', entity: 'npc' },
    channel: 'trigger',
    selection: { kind: 'use', value: 'talk' },
  })
})

test('从已登记交谈改为显式禁用，不把禁用写成继承或方案编号', async () => {
  const command = {
    kind: 'selectEntityBehavior',
    target: { scene: 'start', entity: 'npc' },
    channel: 'trigger',
    selection: { kind: 'use', value: 'talk' },
  } as const
  const f = await commandForm(command, { requireLeafFormRow: false, includeEntity: true })
  await choose('选择', '显式禁用')
  await f.finish({ ...command, selection: { kind: 'disabled' } })
})

test('修改移动终点保留速度、高度与执行对象，不新增定位指令的 pos', async () => {
  const f = await commandForm(
    {
      kind: 'moveEntity',
      target: { scene: 'start', entity: 'npc' },
      to: { col: 1, row: 2, height: 3 },
      speed: 'fast',
    },
    { requireLeafFormRow: false, includeEntity: true },
  )
  await input('纵向格坐标', -4)
  await input('横向格坐标', 5)
  await f.finish({
    kind: 'moveEntity',
    target: { scene: 'start', entity: 'npc' },
    to: { col: 5, row: -4, height: 3 },
    speed: 'fast',
  })
})
