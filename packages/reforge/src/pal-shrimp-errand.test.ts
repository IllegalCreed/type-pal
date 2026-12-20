import { expect, test } from 'vitest'
import locale from '../../../projects/pal/content/locale.json' with { type: 'json' }
import { dialogueRows, palInteraction } from './__tests__/pal-interaction-fixture.js'
import { expectDefined } from './defined.js'
import { palAuthorScenes, palPartyWorld } from './pal-scene-fixture.js'

function entity(sceneId: string, entityId: string) {
  const value = palAuthorScenes
    .find((scene) => scene.id === sceneId)
    ?.entities.find((candidate) => candidate.id === entityId)
  if (!value) throw new Error(`missing canonical ${sceneId}/${entityId}`)
  return value
}

function triggerAt(sceneId: string, entityId: string, behavior: string) {
  const trigger = expectDefined(entity(sceneId, entityId).behaviors?.trigger?.[behavior])
  if (trigger.flow.kind !== 'stages')
    throw new Error(`缺少普通交互步骤 ${sceneId}/${entityId}/${behavior}`)
  return { label: trigger.label, stages: trigger.flow.stages }
}

test('赠酒后李大娘只发一次五十文买虾钱，复谈只催促', async () => {
  const run = palInteraction('s001', palPartyWorld(['li-xiaoyao']))
  await run.install('s003', 'e19', 'c8-74bc98f07f8e')
  const first = await run.activate('e19')
  expect(first.filter((c) => c.kind === 'giveMoney')).toEqual([{ kind: 'giveMoney', delta: 50 }])
  expect(run.cursor('e19')).toEqual({ kind: 'stage', stage: 'stage-2' })
  for (let repeat = 0; repeat < 3; repeat++) {
    const reminder = await run.activate('e19')
    expect(dialogueRows(reminder)).toEqual(['dlg.129', 'dlg.130'])
    expect(reminder.filter((c) => c.kind === 'giveMoney')).toEqual([])
    expect(run.cursor('e19')).toEqual({ kind: 'stage', stage: 'stage-2' })
    expect(run.world.money).toBe(50)
  }
})

test('鱼嫂缺虾后改推鲜鱼，两次对话都不触发报信', async () => {
  const run = palInteraction('s005')
  const noShrimp = await run.activate('e127')
  const offerFish = await run.activate('e127')
  const target = { scene: 's005', entity: 'e127' }
  expect(noShrimp).toEqual([
    { kind: 'takeEntity', target },
    { kind: 'faceEntityToParty', target },
    expect.objectContaining({ kind: 'dialog' }),
    { kind: 'clearDialog' },
    { kind: 'releaseEntity', target },
  ])
  expect(dialogueRows(noShrimp)).toEqual(['dlg.603', 'dlg.604', 'dlg.605', 'dlg.606'])
  expect(dialogueRows(offerFish)).toEqual(['dlg.607', 'dlg.608'])
  expect(offerFish).toEqual([expect.objectContaining({ kind: 'dialog' })])
})

test('水生叔只介绍一次，张四初谈后才启用村口报信，复谈从催回店推进到祈愿', async () => {
  const run = palInteraction('s005')
  const before = await run.activate('e123')
  expect(dialogueRows(before)).toEqual(['dlg.511', 'dlg.512', 'dlg.513'])
  expect(before.every((c) => c.kind === 'dialog')).toBe(true)
  const first = await run.activate('e124')
  expect(first[0]).toEqual({
    kind: 'faceEntityToParty',
    target: { scene: 's005', entity: 'e124' },
  })
  expect(first).toContainEqual({
    kind: 'selectEntityBehavior',
    target: { scene: 's005', entity: 'e123' },
    channel: 'trigger',
    selection: { kind: 'use', value: 'legacy-001' },
  })
  expect(first.filter((command) => command.kind === 'selectSceneHooks')).toEqual([])
  const repeat = await run.activate('e124')
  expect(dialogueRows(repeat)).toEqual(['dlg.567', 'dlg.568', 'dlg.569'])
  expect(repeat.filter((command) => command.kind === 'selectEntityBehavior')).toEqual([])

  expect(run.world.script?.behaviors.scenes?.s004?.onEnter).toBeUndefined()
  // 原盘 1451、1458 推进，1464 停留。只从水生叔安装的实际入口连续访问。
  const island = await run.activate('e123')
  expect(dialogueRows(island)).toEqual([
    'dlg.515',
    'dlg.516',
    'dlg.517',
    'dlg.518',
    'dlg.519',
    'dlg.521',
    'dlg.522',
  ])
  expect(island.at(-1)).toEqual({
    kind: 'selectSceneHooks',
    scene: 's004',
    selection: { onEnter: { kind: 'use', value: 'legacy-003' } },
  })
  expect(run.cursor('e123')).toEqual({ kind: 'stage', stage: 'return-to-inn' })
  const reminder = await run.activate('e123')
  expect(dialogueRows(reminder)).toEqual(['dlg.524', 'dlg.525', 'dlg.526', 'dlg.527'])
  expect(run.cursor('e123')).toEqual({ kind: 'stage', stage: 'pray-for-catch' })
  const prayer = await run.activate('e123')
  expect(run.cursor('e123')).toEqual({ kind: 'stage', stage: 'pray-for-catch' })
  const again = await run.activate('e123')
  expect(dialogueRows(prayer)).toEqual(['dlg.529', 'dlg.530', 'dlg.531'])
  expect(again).toEqual(prayer)
  expect(run.cursor('e123')).toEqual({ kind: 'stage', stage: 'pray-for-catch' })
  expect([...reminder, ...prayer, ...again].every((command) => command.kind === 'dialog')).toBe(
    true,
  )
})

test('张四的催促和祈愿保留原台词、称谓与左侧肖像', () => {
  const restored = {
    'dlg.524': '逍遥老弟，店里没事吗？',
    'dlg.525': '你不回去帮忙，还在这闲逛',
    'dlg.526': '要是给李大娘知道了，你一',
    'dlg.527': '定挨骂的',
    'dlg.529': '老天保佑．．保佑我今天出海',
    'dlg.530': '能打到鱼，再这么下去，一家',
    'dlg.531': '老小都要喝西北风了．．',
  }
  for (const [key, text] of Object.entries(restored)) expect(locale).toHaveProperty([key], text)
  const restoredSteps = triggerAt('s005', 'e123', 'legacy-001').stages.slice(1)
  expect(
    restoredSteps.flatMap((stage) =>
      stage.body.flatMap((command) =>
        command.kind === 'dialog'
          ? command.cue.rows.map((row) => ('text' in row ? row.text : undefined))
          : [],
      ),
    ),
  ).toEqual(Object.keys(restored))
  for (const step of restoredSteps) {
    expect(step.body).toHaveLength(1)
    expect(step.body[0]).toMatchObject({
      kind: 'dialog',
      cue: {
        identity: {
          kind: 'unbound',
          speaker: 'spk.张四',
          portrait: { asset: 'portrait.pal.039', side: 'left' },
        },
        slot: 'top',
      },
    })
  }
})

test('买虾途中使用的实体、触发方案及步骤都有可读名称', () => {
  for (const [sceneId, entityId, label] of [
    ['s003', 'e44', '客栈大门出口'],
    ['s003', 'e53', '厨房入口'],
    ['s004', 'e83', '丁香兰'],
    ['s004', 'e94', '客栈入口'],
    ['s004', 'e95', '码头市集入口'],
    ['s005', 'e115', '盛渔村出口'],
    ['s005', 'e123', '张四'],
    ['s005', 'e124', '水生叔'],
    ['s005', 'e127', '鱼嫂'],
  ] as const)
    expect(entity(sceneId, entityId).label).toBe(label)
  for (const [sceneId, entityId, behavior] of [
    ['s001', 'e19', 'c8-74bc98f07f8e'],
    ['s003', 'e44', 'default'],
    ['s003', 'e53', 'default'],
    ['s004', 'e94', 'default'],
    ['s004', 'e95', 'default'],
    ['s005', 'e115', 'default'],
    ['s005', 'e123', 'default'],
    ['s005', 'e123', 'legacy-001'],
    ['s005', 'e124', 'default'],
    ['s005', 'e127', 'default'],
  ] as const) {
    const trigger = triggerAt(sceneId, entityId, behavior)
    expect(trigger.label.trim()).not.toBe('')
    expect(trigger.label).not.toMatch(/默认触发行为|触发行为 \d/)
    expect(trigger.stages.length).toBeGreaterThan(0)
    for (const stage of trigger.stages) expect(stage.label?.trim()).toBeTruthy()
  }
})
