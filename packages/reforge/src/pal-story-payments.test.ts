import { validateSkills } from '@type-pal/content'
import { expect, test } from 'vitest'
import skillsJson from '../../../projects/pal/content/skills.json' with { type: 'json' }
import { dialogueRows, palInteraction, restoredWorld } from './__tests__/pal-interaction-fixture.js'
import { palPartyWorld } from './pal-scene-fixture.js'

const paymentSteps = [
  { scene: 's005', entity: 'e128', stage: 'initial', cost: 25, choices: [true] },
  { scene: 's029', entity: 'e536', stage: 'initial', cost: 50, choices: [true] },
  { scene: 's029', entity: 'e536', stage: 'phase-002', cost: 50, choices: [true] },
  { scene: 's100', entity: 'e1824', stage: 'initial', cost: 10, choices: [true] },
  { scene: 's127', entity: 'e2228', stage: 'legacy-002', cost: 500, choices: [] },
  { scene: 's131', entity: 'e2292', stage: 'initial', cost: 2000, choices: [true] },
]

async function reachPaymentStep(entry: (typeof paymentSteps)[number], money: number) {
  const run = palInteraction(entry.scene)
  run.world.money = money
  if (entry.stage === 'phase-002') await run.activate(entry.entity, false)
  if (entry.stage === 'legacy-002') await run.activate(entry.entity)
  if (entry.stage !== 'initial')
    expect(run.cursor(entry.entity)).toEqual({ kind: 'stage', stage: entry.stage })
  return run
}

for (const entry of paymentSteps)
  test(`${entry.scene}/${entry.entity}/${entry.stage} 不足余额不会扣部分钱或进入成功尾`, async () => {
    for (const money of [0, entry.cost - 1]) {
      const run = await reachPaymentStep(entry, money)
      const cursorBefore = run.cursor(entry.entity)
      const effects = await run.activate(entry.entity, ...entry.choices)
      expect(run.world.money).toBe(money)
      expect(
        effects.filter((command) =>
          ['giveMoney', 'giveItem', 'selectEntityBehavior', 'loadScene'].includes(command.kind),
        ),
      ).toEqual([])
      expect(run.cursor(entry.entity)).toEqual(cursorBefore ?? { kind: 'stage', stage: 'initial' })
      const saved = palInteraction(entry.scene, await restoredWorld(run.world, entry.scene))
      expect(await saved.activate(entry.entity, ...entry.choices)).toEqual(effects)
      expect(saved.world.money).toBe(money)
    }
  })

for (const entry of paymentSteps)
  test(`${entry.scene}/${entry.entity}/${entry.stage} 恰好足额才执行一次付款`, async () => {
    const run = await reachPaymentStep(entry, entry.cost)
    const effects = await run.activate(entry.entity, ...entry.choices)
    expect(run.world.money).toBe(0)
    expect(effects.filter((command) => command.kind === 'giveMoney')).toEqual([
      { kind: 'giveMoney', delta: -entry.cost },
    ])
    if (entry.scene === 's005') expect(run.world.inventory).toEqual([{ itemId: '92', count: 1 }])
    if (entry.scene === 's029')
      expect(effects.filter((command) => command.kind === 'selectEntityBehavior')).toEqual([
        {
          kind: 'selectEntityBehavior',
          channel: 'trigger',
          target: { scene: 's029', entity: 'e537' },
          selection: { kind: 'use', value: 'legacy-001' },
        },
        {
          kind: 'selectEntityBehavior',
          channel: 'auto',
          target: { scene: 's029', entity: 'e536' },
          selection: { kind: 'use', value: 'legacy-001' },
        },
      ])
    if (entry.scene === 's131')
      expect(
        effects.some((command) => command.kind === 'loadScene' && command.scene === 's133'),
      ).toBe(true)
  })

for (const entry of paymentSteps.filter((value) => value.choices.length))
  test(`${entry.scene}/${entry.entity}/${entry.stage} 取消确认不付款`, async () => {
    const run = await reachPaymentStep(entry, entry.cost)
    const effects = await run.activate(entry.entity, false)
    expect(run.world.money).toBe(entry.cost)
    expect(
      effects.filter((command) => ['giveMoney', 'giveItem', 'loadScene'].includes(command.kind)),
    ).toEqual([])
  })

test.each([
  { present: false, money: 400, paid: false },
  { present: true, money: 0, paid: false },
  { present: true, money: 399, paid: false },
  { present: true, money: 400, paid: true },
])('玉器赠送，灵儿在队 $present，余额 $money，购买 $paid', async ({ present, money, paid }) => {
  const world = palPartyWorld(present ? ['li-xiaoyao', 'zhao-linger'] : ['li-xiaoyao'])
  world.money = money
  const effects = await palInteraction('s023', world).activate('e433')
  expect(world.money).toBe(money - (paid ? 400 : 0))
  expect(world.inventory).toEqual(paid ? [{ itemId: '199', count: 1 }] : [])
  expect(effects.filter((c) => c.kind === 'openShop')).toEqual(
    paid ? [] : [{ kind: 'openShop', mode: 'buy', shop: 7 }],
  )
  expect(effects.filter((c) => c.kind === 'giveMoney')).toEqual(
    paid ? [{ kind: 'giveMoney', delta: -400 }] : [],
  )
})

test('少女求助须确认且满一百文，余额不足或取消均不付款', async () => {
  for (const money of [0, 99, 100])
    for (const answer of [false, true]) {
      const run = palInteraction('s030')
      run.world.money = money
      const effects = await run.activate('e540', answer)
      expect(effects.filter((c) => c.kind === 'giveMoney')).toEqual(
        answer && money === 100 ? [{ kind: 'giveMoney', delta: -100 }] : [],
      )
      expect(run.world.money).toBe(money - (answer && money >= 100 ? 100 : 0))
    }
})

test('两次拒借后存读档仍能借五十文，居民改口提醒被骗', async () => {
  const run = palInteraction('s029')
  run.world.money = 50
  for (let i = 0; i < 2; i++) {
    expect(dialogueRows(await run.activate('e536', false))).toEqual([
      'dlg.2647',
      'dlg.2644',
      'dlg.2645',
    ])
    expect(run.world.money).toBe(50)
  }
  const saved = palInteraction('s029', await restoredWorld(run.world, 's029'))
  expect(dialogueRows(await saved.activate('e536', true))).toEqual(['dlg.2647', 'dlg.2648'])
  expect(saved.world.money).toBe(0)
  expect(saved.world.script?.behaviors.entities?.s029?.e536?.auto?.selection).toEqual({
    kind: 'use',
    value: 'legacy-001',
  })
  expect(dialogueRows(await saved.activate('e537'))).toEqual(['dlg.2654', 'dlg.2655', 'dlg.2656'])
})

test('两次答应帮忙但钱不足，存读档补足一百文仍能付药钱，复谈不再收费', async () => {
  const run = palInteraction('s030')
  run.world.money = 99
  for (let i = 0; i < 2; i++) {
    expect(dialogueRows(await run.activate('e540', true))).toEqual([
      'dlg.2626',
      'dlg.2627',
      'dlg.2628',
      'dlg.2630',
      'dlg.2644',
      'dlg.2645',
    ])
    expect(run.world.money).toBe(99)
  }
  const saved = palInteraction('s030', await restoredWorld(run.world, 's030'))
  saved.world.money = 100
  expect(dialogueRows(await saved.activate('e540', true))).toEqual([
    'dlg.2626',
    'dlg.2627',
    'dlg.2628',
    'dlg.2630',
    'dlg.2632',
    'dlg.2633',
    'dlg.2634',
    'dlg.2636',
  ])
  expect(saved.world.money).toBe(0)
  saved.world.money = 100
  expect(dialogueRows(await saved.activate('e540'))).toEqual(['dlg.2636'])
  expect(saved.world.money).toBe(100)
})

test('原19266及19286只测试三万文余额，源扣回加回不增加隐含费用', async () => {
  const run = palInteraction('s108')
  await run.activate('e2002')
  expect(run.world.money).toBe(30000)
  const full = await run.activate('e2002')
  expect(full.filter((command) => command.kind === 'giveMoney')).toEqual([
    { kind: 'giveMoney', delta: -30000 },
    { kind: 'giveMoney', delta: 30000 },
  ])
  expect(run.world.money).toBe(30000)
  for (const topUp of [false, true]) {
    const second = palInteraction('s108')
    await second.activate('e2002')
    second.world.money = 29999
    await second.activate('e2002', topUp)
    expect(second.world.money).toBe(topUp ? 59999 : 29999)
    if (topUp) {
      second.world.money = 29999
      await second.activate('e2002', false)
      expect(second.world.money).toBe(29999)
      const third = palInteraction('s108')
      await third.activate('e2002')
      third.world.money = 0
      await third.activate('e2002', true)
      const exact = await third.activate('e2002')
      expect(exact.filter((command) => command.kind === 'giveMoney')).toEqual([
        { kind: 'giveMoney', delta: -30000 },
        { kind: 'giveMoney', delta: 30000 },
      ])
      expect(third.world.money).toBe(30000)
    }
  }
})

test('原19353由刘府触发脚本安装收费道士，两次询价不足或拒绝均不扣钱', async () => {
  for (const money of [0, 14999, 15000])
    for (const answer of [false, true]) {
      const run = palInteraction('s108')
      await run.activate('e2005')
      run.enter('s128')
      run.world.money = money
      const first = await run.activate('e2245', answer)
      const paid = answer && money >= 15000
      expect(run.world.money).toBe(money - (paid ? 15000 : 0))
      expect(first.find((c) => c.kind === 'loadScene')?.scene).toBe(paid ? 's119' : undefined)
      if (!paid) {
        const saved = palInteraction('s128', await restoredWorld(run.world, 's128'))
        const repeat = await saved.activate('e2245', true)
        expect(saved.world.money).toBe(money - (money >= 15000 ? 15000 : 0))
        expect(repeat.find((c) => c.kind === 'loadScene')?.scene).toBe(
          money >= 15000 ? 's119' : undefined,
        )
      }
    }
})

test('两条法术私有负金额由当前成本模型消费，不恢复场景扣钱脚本', () => {
  const skills = validateSkills(skillsJson).skills
  expect(skills.find((skill) => skill.id === '344')?.cost).toEqual({ mp: 1, money: 500 })
  // Source 43068 subtracts one solely to test nonzero funds, 43069 restores it,
  // then 43070 invokes the capped money-damage effect. It is not an extra one-wen fee.
  expect(skills.find((skill) => skill.id === '394')?.cost).toEqual({ mp: 1 })
  expect(skills.find((skill) => skill.id === '394')?.effects).toEqual([
    { kind: 'moneyDamage', maxSpend: 5000, num: 2, den: 5, elemental: 0 },
  ])
})
