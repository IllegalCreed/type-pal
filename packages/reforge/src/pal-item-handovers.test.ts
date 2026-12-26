import { expect, test } from 'vitest'
import { dialogueRows, palInteraction, restoredWorld } from './__tests__/pal-interaction-fixture.js'
import { expectDefined } from './defined.js'
import { palPartyWorld } from './pal-scene-fixture.js'

function handover(scene: string) {
  const run = palInteraction(scene)
  // “交木剑”有背包和装备两种来源。缺物反例必须先卸掉逍遥默认的木剑。
  if (scene === 's266') delete expectDefined(run.world.party[0]).equipment.weapon
  return run
}

const itemFailures = [
  { scene: 's023', entity: 'e427', stage: 0, item: '76', required: ['76', '80', '78'] },
  { scene: 's023', entity: 'e427', stage: 1, item: '80', required: ['76', '80', '78'] },
  { scene: 's023', entity: 'e427', stage: 2, item: '78', required: ['76', '80', '78'] },
  ...['81', '83', '82', '86'].map((item) => ({
    scene: 's100',
    entity: 'e1838',
    stage: 0,
    item,
    required: ['81', '83', '82', '86'],
  })),
  { scene: 's247', entity: 'e4367', stage: 1, item: '195', required: ['195'] },
  { scene: 's266', entity: 'e4662', stage: 0, item: '166', required: ['166'] },
]

for (const entry of itemFailures)
  test(`${entry.scene}/${entry.entity} 缺 ${entry.item} 保持步骤且不执行成功副作用`, async () => {
    const run = handover(entry.scene)
    run.world.inventory = entry.required
      .filter((id) => id !== entry.item)
      .map((itemId) => ({ itemId, count: 1 }))
    for (let i = 0; i < entry.stage; i++) await run.activate(entry.entity)
    const before = structuredClone(run.world.inventory)
    const cursorBefore = run.cursor(entry.entity)
    const effects = await run.activate(entry.entity)
    expect(run.world.inventory).toEqual(before)
    expect(
      effects.filter((command) =>
        ['giveItem', 'loseItem', 'loadScene', 'setEntityState'].includes(command.kind),
      ),
    ).toEqual([])
    expect(run.cursor(entry.entity)).toEqual(cursorBefore ?? { kind: 'stage', stage: 'initial' })
    const saved = palInteraction(entry.scene, await restoredWorld(run.world, entry.scene))
    expect(await saved.activate(entry.entity)).toEqual(effects)
    expect(saved.world.inventory).toEqual(before)
  })

test('玉佛珠只放在背包里，推退两次，门障不消散', async () => {
  const run = palInteraction('s064', palPartyWorld(['li-xiaoyao', 'zhao-linger']))
  run.world.inventory.push({ itemId: '274', count: 1 })
  const effects = await run.activate('e1219')
  expect(dialogueRows(effects)).toEqual(['dlg.4345', 'dlg.4346'])
  expect(effects.filter((c) => c.kind === 'nudgeParty')).toEqual([
    { kind: 'nudgeParty', dx: 16, dy: -8 },
    { kind: 'nudgeParty', dx: 16, dy: -8 },
  ])
  expect(effects.filter((c) => c.kind === 'setEntityState' || c.kind === 'ditherScreen')).toEqual(
    [],
  )
  expect(run.cursor('e1219')).toEqual({ kind: 'stage', stage: 'initial' })
})

test('苏州连交三项，每步仅收当前物品，最后进入复谈', async () => {
  const run = palInteraction('s023')
  const items = ['76', '80', '78']
  run.world.inventory = items.map((itemId) => ({ itemId, count: 1 }))
  for (const [index, itemId] of items.entries()) {
    const effects = await run.activate('e427')
    expect(effects.filter((c) => c.kind === 'loseItem')).toEqual([{ kind: 'loseItem', itemId }])
    expect(run.world.inventory).toEqual(
      items.slice(index + 1).map((itemId) => ({ itemId, count: 1 })),
    )
  }
  expect(run.cursor('e427')).toEqual({ kind: 'stage', stage: 'legacy-004' })
})

test('巫后托付后收回天蛇杖，转入 s253', async () => {
  const run = palInteraction('s247')
  run.world.inventory = [{ itemId: '195', count: 1 }]
  await run.activate('e4367')
  expect(run.world.inventory).toEqual([{ itemId: '195', count: 1 }])
  const effects = await run.activate('e4367')
  expect(effects.filter((c) => c.kind === 'loseItem')).toEqual([
    { kind: 'loseItem', itemId: '195' },
  ])
  expect(run.world.inventory).toEqual([])
  expect(effects.find((c) => c.kind === 'loadScene')?.scene).toBe('s253')
})

test('四样齐全时一次收走全套，回到目标场景', async () => {
  const run = palInteraction('s100')
  const items = ['81', '83', '82', '86']
  run.world.inventory = items.map((itemId) => ({ itemId, count: 1 }))
  const effects = await run.activate('e1838')
  expect(effects.filter((c) => c.kind === 'loseItem')).toEqual(
    items.map((itemId) => ({ kind: 'loseItem', itemId })),
  )
  expect(run.world.inventory).toEqual([])
  expect(effects.find((c) => c.kind === 'loadScene')?.scene).toBe('s115')
})

test('灵儿装上玉佛珠后先消散阴气，原位换成可反复入冢的石阶', async () => {
  const world = palPartyWorld(['li-xiaoyao', 'zhao-linger'])
  expectDefined(world.party.find((m) => m.id === 'zhao-linger')).equipment.accessory = '274'
  const gate = palInteraction('s064', world)
  const opened = await gate.activate('e1219')
  expect(opened).toEqual([
    { kind: 'setEntityState', state: 0, target: { scene: 's064', entity: 'e1220' } },
    { kind: 'ditherScreen', ms: 720 },
    { kind: 'setEntityState', state: 0, target: { scene: 's064', entity: 'e1219' } },
    { kind: 'setEntityState', state: 1, target: { scene: 's064', entity: 'tomb-stairs' } },
  ])
  expect(gate.world.script?.entityState.s064).toMatchObject({
    e1219: 0,
    e1220: 0,
    'tomb-stairs': 1,
  })
  const stairs = await gate.activate('tomb-stairs')
  expect(stairs.filter((c) => c.kind !== 'wait')).toEqual([
    { kind: 'setPartyFacing', facing: 'down', gesture: 1 },
    { kind: 'nudgeParty', dx: -10, dy: 10 },
    { kind: 'nudgeParty', dx: -6, dy: 6 },
    { kind: 'nudgeParty', dx: -10, dy: 10 },
    { kind: 'nudgeParty', dx: -6, dy: 6 },
    expect.objectContaining({ kind: 'loadScene', scene: 's060', entryId: 'pal-entry-8e6c4f36' }),
  ])
  // The old doorway stays open after removing the bead on a return trip.
  delete expectDefined(gate.world.party.find((m) => m.id === 'zhao-linger')).equipment.accessory
  const returned = palInteraction('s064', await restoredWorld(gate.world, 's064'))
  expect(await returned.activate('tomb-stairs')).toEqual(stairs)
})

test.each(['背包', '装备'])('木剑从%s交出，交换后不留旧剑', async (source) => {
  const run = source === '装备' ? palInteraction('s266') : handover('s266')
  if (source === '背包') run.world.inventory = [{ itemId: '166', count: 1 }]
  const hero = expectDefined(run.world.party[0])
  expect(hero.equipment.weapon).toBe(source === '装备' ? '166' : undefined)
  const effects = await run.activate('e4662')
  expect(effects.filter((c) => c.kind === 'loseItem')).toEqual([
    { kind: 'loseItem', itemId: '166' },
  ])
  expect(hero.equipment.weapon).toBeUndefined()
  expect(run.world.inventory).toEqual([{ itemId: '265', count: 1 }])
  expect(effects.find((c) => c.kind === 'loadScene')?.scene).toBe('s203')
})
