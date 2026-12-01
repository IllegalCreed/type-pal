// @vitest-environment jsdom
import { test } from 'vitest'
import { checkbox, choose, commandForm, input } from './__tests__/script-command-dialog-fixture.js'

test('镜头从跟随切为定位后提交精确二维落点', async () => {
  const initial = { kind: 'cameraSnap' } as const
  const f = await commandForm(initial, { requireLeafFormRow: false })
  await choose('镜头位置', '定位到指定格子')
  await input('横向格坐标', 7)
  await input('纵向格坐标', -2)
  await f.finish({ kind: 'cameraSnap', to: { col: 7, row: -2, height: 0 } })
})

test('镜头从显式位置恢复跟随时只去掉位置，不制造零点坐标', async () => {
  const f = await commandForm(
    { kind: 'cameraSnap', to: { col: 7, row: 8, height: 2 } },
    { requireLeafFormRow: false },
  )
  await choose('镜头位置', '回到队伍并继续跟随')
  await f.finish({ kind: 'cameraSnap', to: undefined })
})

test('追逐距离、速度和穿越地形三个输入保留独立意义', async () => {
  const f = await commandForm(
    { kind: 'chasePlayer' },
    { requireLeafFormRow: false, includeEntity: true },
  )
  await input('开始追逐的格数', 3)
  await input('移动速度', 5)
  await checkbox('追击时忽略地形与阻挡实体')
  await f.finish({ kind: 'chasePlayer', range: 3, speed: 5, floating: true })
})

test('跟随者逐行输入只保留有效精灵身份和原有顺序', async () => {
  const f = await commandForm({ kind: 'setFollowers', sprites: [] }, { requireLeafFormRow: false })
  await input('跟随者精灵（每行一个，留空表示清除）', '  hero  \n\n  alternate  ')
  await f.finish({ kind: 'setFollowers', sprites: ['hero', 'alternate'] })
})

test('地图覆写明确选择另一场景，保留当前项目地图身份', async () => {
  const f = await commandForm(
    { kind: 'setSceneMapOverride', mapId: 'start' },
    { requireLeafFormRow: false },
  )
  await choose('场景', 'other')
  await f.finish({ kind: 'setSceneMapOverride', scene: 'other', mapId: 'start' })
})

test('切换两个场景脚本槽时，禁用和继承各保存自己的选择', async () => {
  const form = await commandForm(
    {
      kind: 'selectSceneHooks',
      scene: 'start',
      selection: { onEnter: { kind: 'use', value: 'arrival' } },
    },
    { requireLeafFormRow: false },
  )
  await choose('进入场景', '显式禁用')
  await choose('传送出口', '恢复继承')
  await form.finish({
    kind: 'selectSceneHooks',
    scene: 'start',
    selection: { onEnter: { kind: 'disabled' }, onTeleport: { kind: 'inherit' } },
  })
})

test('从不修改的场景槽选择实际登记的方案，提交其稳定 ID', async () => {
  const form = await commandForm(
    {
      kind: 'selectSceneHooks',
      scene: 'start',
      selection: { onTeleport: { kind: 'inherit' } },
    },
    { requireLeafFormRow: false },
  )
  await choose('进入场景', '进门 · arrival')
  await form.finish({
    kind: 'selectSceneHooks',
    scene: 'start',
    selection: { onEnter: { kind: 'use', value: 'arrival' }, onTeleport: { kind: 'inherit' } },
  })
})

test('最后一个场景脚本槽改为不修改时，不提交空选择', async () => {
  const form = await commandForm(
    {
      kind: 'selectSceneHooks',
      scene: 'start',
      selection: { onEnter: { kind: 'disabled' } },
    },
    { requireLeafFormRow: false },
  )
  await choose('进入场景', '不修改此槽')
  await form.finishUnchanged()
})
