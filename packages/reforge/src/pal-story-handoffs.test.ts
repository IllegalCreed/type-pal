import { expect, test } from 'vitest'
import { dialogueRows, palInteraction, restoredWorld } from './__tests__/pal-interaction-fixture.js'
import { palPresentationHost } from './pal-presentation-host.js'
import { palStageBody } from './pal-scene-fixture.js'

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

async function submit(run: ReturnType<typeof palPresentationHost>, entity: string) {
  run.effects.length = 0
  expect(await run.activate(entity)).toBe(true)
  return run.effects.map(({ command }) => command)
}

function turn(scene: string, entity: string) {
  const target = { scene, entity }
  return [
    { kind: 'faceEntityToParty', target },
    { kind: 'setEntityFrame', target, frame: 0 },
    { kind: 'wait', ms: 100 },
  ]
}

// The search turns the speaker before L10869 / L10878. The response
// switches to the lower slot without clearing the upper question.
test.each([
  { entity: 'e879', speaker: 'spk.少女', ask: [3889, 3890], reply: [3892, 3893, 3894] },
  { entity: 'e880', speaker: 'spk.村姑', ask: [3896, 3897, 3898], reply: [3900] },
])('工坊 $entity 先转身站定，再保留上栏提问和下栏回答', async ({ entity, speaker, ask, reply }) => {
  const rows = (ids: number[]) => ids.map((id) => ({ text: `dlg.${id}` }))
  expect(await submit(palPresentationHost('s051'), entity)).toEqual([
    ...turn('s051', entity),
    { kind: 'dialog', cue: { slot: 'top', speaker, rows: rows(ask) } },
    { kind: 'dialog', cue: { speaker: 'spk.李逍遥', rows: rows(reply) } },
  ])
})

test('韩医仙求援后读回仍可再次托付，两名守卫均改为盘问并在战后让路', async () => {
  const doctor = palPresentationHost('s059')
  await submit(doctor, 'e1048')
  expect(doctor.world.script?.entityState.s053?.e906).toBe(2)
  doctor.enter('s053')
  await submit(doctor, 'e906')
  const saved = await restoredWorld(doctor.world, 's053')
  // L10761–65 replace the seated doctor and install L10805 on both guards.
  expect(saved.script?.entityState.s053).toMatchObject({ e906: 0, e907: 2 })
  const plea = palPresentationHost('s053', { restoredWorld: structuredClone(saved) })
  for (let i = 0; i < 2; i++) {
    expect(await submit(plea, 'e907')).toEqual([
      ...turn('s053', 'e907'),
      { kind: 'dialog', cue: { slot: 'top', speaker: 'spk.韩医仙', rows: [{ text: 'dlg.3845' }] } },
    ])
  }
  for (const id of ['e934', 'e935']) {
    const run = palPresentationHost('s055', { restoredWorld: structuredClone(saved) })
    const orders = await submit(run, id)
    expect(orders.slice(0, 3)).toEqual(turn('s055', id))
    expect(dialogueRows(orders)).toEqual(
      [3847, 3849, 3850, 3852, 3853, 3854, 3856, 3857, 3858, 3860].map((n) => `dlg.${n}`),
    )
    expect(palStageBody('s055', id, 'legacy-001', 'initial').slice(-3)).toEqual([
      { kind: 'startBattle', boss: true, fieldId: 45, enemyTeamId: 'team-33' },
      ...['e934', 'e935'].map((entity) => ({
        kind: 'setEntityState',
        target: { scene: 's055', entity },
        state: 0,
      })),
    ])
    expect(run.world.script?.entityState.s055).toMatchObject({ e934: 0, e935: 0 })
  }
})

test('石门两处调查均自动收字，韩梦慈示警后石门和调查区一起撤下', async () => {
  const run = palPresentationHost('s067', { battleResult: 'defeat' })
  // L12818 to L12819 takes 14 world ticks without a confirmation.
  for (const id of ['e1340', 'e1341']) {
    expect(await submit(run, id)).toEqual([
      {
        kind: 'dialog',
        cue: { rows: [{ text: 'dlg.4467' }], slot: 'narration', autoAdvance: 1400 },
      },
    ])
  }
  const target = { scene: 's067', entity: 'e1342' }
  const encounter = await submit(run, target.entity)
  expect(encounter.slice(0, 6)).toEqual([
    { kind: 'setEntityTriggerActivation', target, selection: { kind: 'disabled' } },
    { kind: 'faceEntityToParty', target },
    { kind: 'wait', ms: 100 },
    { kind: 'stopMusic' },
    {
      kind: 'dialog',
      cue: {
        speaker: 'spk.韩梦慈',
        portrait: { asset: 'portrait.pal.051', side: 'right' },
        rows: [{ text: 'dlg.4402' }],
      },
    },
    { kind: 'clearDialog' },
  ])
  expect(run.world.script?.entityState.s067).toMatchObject({ e1340: 0, e1341: 0 })
  expect(encounter.at(-1)).toEqual({ kind: 'loadScene', scene: 's077' })
})

test('盖罗娇两次问路都接管转身并在清屏后释放，读回复问只播放最后一句', async () => {
  const target = { scene: 's083', entity: 'e1572' }

  const run = palPresentationHost(target.scene)
  const page = (hero: boolean, ...rows: number[]) => [
    {
      kind: 'dialog',
      cue: {
        speaker: hero ? 'spk.李逍遥' : 'spk.盖罗娇',
        portrait: hero
          ? { asset: 'portrait.pal.001', side: 'right' }
          : { asset: 'portrait.pal.044', side: 'left' },
        ...(!hero && { slot: 'top' }),
        rows: rows.map((n) => ({ text: `dlg.${n}` })),
      },
    },
    { kind: 'clearDialog' },
  ]
  const opening = [{ kind: 'takeEntity', target }, ...turn(target.scene, target.entity)]
  const ending = [...page(false, 5123), { kind: 'releaseEntity', target }]
  // L15046 advances the next conversation to L15047.
  expect(await submit(run, target.entity)).toEqual([
    ...opening,
    ...page(true, 5116),
    ...page(false, 5118, 5119),
    ...page(true, 5121),
    ...ending,
  ])
  const restored = palPresentationHost(target.scene, {
    restoredWorld: await restoredWorld(run.world, target.scene),
  })
  expect(await submit(restored, target.entity)).toEqual([...opening, ...ending])
})
