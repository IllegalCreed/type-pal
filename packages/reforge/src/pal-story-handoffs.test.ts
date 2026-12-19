import { expect, test } from 'vitest'
import { dialogueRows, palInteraction, restoredWorld } from './__tests__/pal-interaction-fixture.js'

test('求救区域的触发脚本安装月如后继，SAVE12读回只复读无署名哼声', async () => {
  const run = palInteraction('s021')
  await run.activate('e404')
  await run.activate('e403')
  const second = palInteraction('s021', await restoredWorld(run.world, 's021'))
  for (let i = 0; i < 3; i++) {
    const effects = await second.activate('e403')
    expect(dialogueRows(effects)).toEqual(['dlg.2074'])
    expect(effects.filter((command) => command.kind === 'selectEntityBehavior')).toEqual([])
    expect(effects.find((command) => command.kind === 'dialog')?.cue.speaker).toBeUndefined()
    expect(effects.find((command) => command.kind === 'dialog')?.cue.portrait).toBeUndefined()
  }
})

test('莺莺支线从施舍否分支到茶水小妹、同房嫖客和乞丐求饶，各触发脚本正确推进', async () => {
  const run = palInteraction('s121')
  await run.hook()
  run.enter('s100')
  await run.activate('e1824', false)
  run.enter('s131')
  expect(dialogueRows(await run.activate('e2293'))).toEqual(['dlg.6168', 'dlg.6169'])
  expect(dialogueRows(await run.activate('e2293'))).toEqual(['dlg.6170', 'dlg.6171'])
  expect(dialogueRows(await run.activate('e2293'))).toEqual(['dlg.6168', 'dlg.6169'])
  run.enter('s134')
  await run.activate('e2318')
  expect(dialogueRows(await run.activate('e2319'))).toEqual(['dlg.6182'])
  const saved = palInteraction('s134', await restoredWorld(run.world, 's134'))
  expect(dialogueRows(await saved.activate('e2319'))).toEqual(['dlg.6183', 'dlg.6184', 'dlg.6185'])
  expect(dialogueRows(await saved.activate('e2319'))).toEqual(['dlg.6183', 'dlg.6184', 'dlg.6185'])
  run.enter('s131')
  await run.hook()
  run.enter('s100')
  const first = await run.activate('e1824')
  expect(first.filter((command) => command.kind === 'setEntityState')).toEqual([
    { kind: 'setEntityState', state: 0, target: { scene: 's131', entity: 'e2293' } },
    { kind: 'setEntityState', state: 0, target: { scene: 's131', entity: 'e2294' } },
    { kind: 'setEntityState', state: 0, target: { scene: 's134', entity: 'e2319' } },
    { kind: 'setEntityState', state: 2, target: { scene: 's134', entity: 'e2320' } },
    { kind: 'setEntityState', state: 2, target: { scene: 's134', entity: 'e2321' } },
  ])
  const after = palInteraction('s100', await restoredWorld(run.world, 's100'))
  for (let i = 0; i < 3; i++) {
    const effects = await after.activate('e1824')
    expect(dialogueRows(effects)).toEqual(['dlg.6248'])
    expect(effects.filter((command) => command.kind === 'setEntityState')).toEqual([])
  }
})

test('嫖客默认复读仍警告偷看，不会执行邻实体给娘送茶', async () => {
  const run = palInteraction('s134')
  expect(dialogueRows(await run.activate('e2319'))).toEqual(['dlg.5441', 'dlg.5442'])
  for (let i = 0; i < 3; i++)
    expect(dialogueRows(await run.activate('e2319'))).toEqual(['dlg.5444'])
})

test('秋菊的触发脚本安装合八字剧情，后续保留源显式林忠姓名牌', async () => {
  const run = palInteraction('s035')
  await run.activate('e590')
  run.enter('s034')
  await run.activate('e573')
  const next = await run.activate('e573')
  expect(dialogueRows(next)).toEqual(['dlg.3147'])
  expect(next.find((command) => command.kind === 'dialog')?.cue.speaker).toBe('spk.林忠')
})

test('巫后触发脚本安装石长老，完整推进婚姻往事再进入催促复读', async () => {
  const run = palInteraction('s247')
  await run.activate('e4367')
  run.enter('s262')
  await run.activate('e4568')
  expect(dialogueRows(await run.activate('e4568'))).toEqual(
    Array.from({ length: 7 }, (_, i) => `dlg.${11792 + i}`),
  )
  const saved = palInteraction('s262', await restoredWorld(run.world, 's262'))
  for (let i = 0; i < 3; i++)
    expect(dialogueRows(await saved.activate('e4568'))).toEqual(['dlg.11800', 'dlg.11801'])
})
