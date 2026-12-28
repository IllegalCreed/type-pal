import type { WorldState } from '@type-pal/content'
import { expect, test } from 'vitest'
import { dialogueRows, palInteraction, restoredWorld } from './__tests__/pal-interaction-fixture.js'

type PaymentCase = {
  sceneId: string
  entityId: string
  cost: number
} & ({ kind: 'item'; itemId: string } | { kind: 'gate' | 'information' | 'admission' })

const payments: PaymentCase[] = [
  { sceneId: 's023', entityId: 'e437', kind: 'item', cost: 20, itemId: '80' },
  { sceneId: 's050', entityId: 'e845', kind: 'item', cost: 100, itemId: '75' },
  { sceneId: 's050', entityId: 'e846', kind: 'item', cost: 100, itemId: '75' },
  { sceneId: 's084', entityId: 'e1583', kind: 'gate', cost: 100 },
  { sceneId: 's084', entityId: 'e1584', kind: 'gate', cost: 100 },
  { sceneId: 's111', entityId: 'e2085', kind: 'item', cost: 30, itemId: '80' },
  { sceneId: 's127', entityId: 'e2224', kind: 'item', cost: 100, itemId: '86' },
  { sceneId: 's100', entityId: 'e1825', kind: 'information', cost: 100 },
]

type PaymentRun = ReturnType<typeof palInteraction>
async function prepare(entry: PaymentCase, money: number) {
  const run = palInteraction(entry.kind === 'gate' ? 's081' : entry.sceneId)
  run.world.money = entry.kind === 'information' ? money * 2 : money
  if (entry.kind === 'gate') {
    // 原盘 14541、14542 对应认罪和否认后再认罪两条路径。让实际审讯走完，核两名看守。
    await run.hook(...(entry.entityId === 'e1583' ? [true] : [false, true]))
    expect(
      run.effects.filter(
        (c) =>
          c.kind === 'selectEntityBehavior' &&
          c.target.scene === 's084' &&
          c.channel === 'trigger' &&
          ['e1583', 'e1584'].includes(c.target.entity),
      ),
    ).toEqual(
      ['e1583', 'e1584'].map((entity) => ({
        kind: 'selectEntityBehavior',
        target: { scene: 's084', entity },
        channel: 'trigger',
        selection: { kind: 'use', value: 'legacy-001' },
      })),
    )
    run.enter('s084')
    expect(run.world.money).toBe(money)
  }
  if (entry.kind === 'information') {
    await run.activate(entry.entityId, true, true)
    expect(run.world.money).toBe(money)
    expect(run.cursor(entry.entityId)).toEqual({ kind: 'stage', stage: 'legacy-002' })
  }
  return run
}

async function restore(entry: PaymentCase, world: WorldState) {
  return palInteraction(entry.sceneId, await restoredWorld(world, entry.sceneId))
}

function gateSelections(world: WorldState) {
  return ['e1583', 'e1584'].map((entityId) => {
    const binding = world.script?.behaviors.entities?.s084?.[entityId]
    return { trigger: binding?.trigger?.selection, auto: binding?.auto?.selection }
  })
}

function assertNoPurchase(entry: PaymentCase, run: PaymentRun, money: number) {
  expect(run.world.money).toBe(money)
  expect(run.world.inventory).toEqual([])
  expect(run.order.filter((k) => k === 'confirm')).toEqual(['confirm'])
  const vendor =
    (entry.sceneId === 's023' && entry.entityId === 'e437') ||
    (entry.sceneId === 's111' && entry.entityId === 'e2085')
  if (vendor) {
    const target = { scene: entry.sceneId, entity: entry.entityId }
    expect(run.effects.slice(0, 2)).toEqual([
      { kind: 'faceEntityToParty', target },
      { kind: 'setEntityFrame', target, frame: 0 },
    ])
    expect(run.order.slice(2, 4)).toEqual(['dialog', 'confirm'])
  }
  const attended = entry.sceneId === 's050' || entry.kind === 'gate'
  if (attended) {
    const target = { scene: entry.sceneId, entity: entry.entityId }
    expect(run.effects.slice(0, 3)).toEqual([
      { kind: 'takeEntity', target },
      { kind: 'faceEntityToParty', target },
      { kind: 'setEntityFrame', target, frame: 0 },
    ])
    expect(run.order.slice(3)).toEqual([
      'dialog',
      'confirm',
      'clearDialog',
      'dialog',
      'clearDialog',
      'releaseEntity',
    ])
    expect(run.effects.at(-1)).toEqual({ kind: 'releaseEntity', target })
  }
  let response = run.effects
  if (entry.kind === 'information') {
    const target = { scene: entry.sceneId, entity: entry.entityId }
    expect(run.effects[0]).toEqual({ kind: 'takeEntity', target })
    expect(run.effects.slice(-2)).toEqual([
      { kind: 'clearDialog' },
      { kind: 'releaseEntity', target },
    ])
    expect(dialogueRows(run.effects)).toEqual(
      money < entry.cost
        ? ['dlg.6301', 'dlg.6302', 'dlg.6303', 'dlg.6305']
        : ['dlg.6301', 'dlg.6302', 'dlg.6303'],
    )
    response = run.effects.slice(1, -1)
  } else if (attended) response = run.effects.slice(3, -1)
  else if (vendor) response = run.effects.slice(2)
  expect(
    response.every((command) => command.kind === 'dialog' || command.kind === 'clearDialog'),
  ).toBe(true)
  expect(run.cursor(entry.entityId)).toEqual({
    kind: 'stage',
    stage: entry.kind === 'information' ? 'legacy-002' : 'initial',
  })
  if (entry.kind === 'gate')
    expect(gateSelections(run.world)).toEqual([
      { trigger: { kind: 'use', value: 'legacy-001' }, auto: undefined },
      { trigger: { kind: 'use', value: 'legacy-001' }, auto: undefined },
    ])
  if (entry.kind === 'information')
    expect(run.world.script?.behaviors.entities?.s132?.e2313?.trigger).toBeUndefined()
}

function assertPurchase(entry: PaymentCase, run: PaymentRun, money: number) {
  expect(run.world.money).toBe(money - entry.cost)
  expect(run.effects.filter((command) => command.kind === 'giveMoney')).toEqual([
    { kind: 'giveMoney', delta: -entry.cost },
  ])
  expect(run.order.filter((k) => k === 'confirm' || k === 'giveMoney')).toEqual([
    'confirm',
    'giveMoney',
  ])
  if (entry.kind === 'item') {
    expect(run.world.inventory).toEqual([{ itemId: entry.itemId, count: 1 }])
    expect(run.cursor(entry.entityId)).toEqual({ kind: 'stage', stage: 'initial' })
  }
  if (entry.kind === 'gate') {
    expect(gateSelections(run.world)).toEqual([
      { trigger: { kind: 'use', value: 'legacy-002' }, auto: { kind: 'use', value: 'legacy-001' } },
      { trigger: { kind: 'use', value: 'legacy-002' }, auto: { kind: 'use', value: 'legacy-001' } },
    ])
    expect(run.effects.filter((command) => command.kind === 'selectEntityBehavior')).toHaveLength(4)
  }
  if (entry.kind === 'information') {
    expect(run.world.script?.behaviors.entities?.s132?.e2313?.trigger?.selection).toEqual({
      kind: 'use',
      value: 'legacy-001',
    })
    expect(run.cursor(entry.entityId)).toEqual({ kind: 'stage', stage: 'legacy-003' })
  }
}

const failureCases = payments.flatMap((entry) =>
  [
    { scenario: 'decline', money: entry.cost + 37, answer: false },
    { scenario: 'zero balance', money: 0, answer: true },
    { scenario: 'one short', money: entry.cost - 1, answer: true },
  ].map((scenario) => ({ ...entry, ...scenario })),
)

test.each(
  failureCases,
)('$sceneId/$entityId $scenario neither spends nor grants, and restore retains the payable step', async (entry) => {
  const run = await prepare(entry, entry.money)
  await run.activate(entry.entityId, entry.answer)
  assertNoPurchase(entry, run, entry.money)
  const restored = await restore(entry, run.world)
  await restored.activate(entry.entityId, entry.answer)
  assertNoPurchase(entry, restored, entry.money)
  // A later legitimate payment succeeds from the same retained step, not the
  // initial half-money rumor or a prematurely advanced finished interaction.
  restored.world.money = entry.cost
  await restored.activate(entry.entityId, true)
  assertPurchase(entry, restored, entry.cost)
})

const successCases = payments.flatMap((entry) =>
  [entry.cost, entry.cost * 2 + 7].map((money) => ({ ...entry, money })),
)

test.each(
  successCases,
)('$sceneId/$entityId with $money spends exactly the agreed amount and restores the proper next activation', async (entry) => {
  const run = await prepare(entry, entry.money)
  await run.activate(entry.entityId, true)
  assertPurchase(entry, run, entry.money)
  const restored = await restore(entry, run.world)
  const remaining = entry.money - entry.cost
  const repeat = await restored.activate(entry.entityId, ...(entry.kind === 'item' ? [true] : []))
  if (entry.kind === 'item') {
    const canBuyAgain = remaining >= entry.cost
    expect(restored.world.money).toBe(canBuyAgain ? remaining - entry.cost : remaining)
    expect(restored.world.inventory).toEqual([{ itemId: entry.itemId, count: canBuyAgain ? 2 : 1 }])
    expect(repeat.filter((command) => command.kind === 'giveMoney')).toHaveLength(
      canBuyAgain ? 1 : 0,
    )
  } else {
    expect(restored.world.money).toBe(remaining)
    if (entry.kind === 'gate') {
      const target = { scene: entry.sceneId, entity: entry.entityId }
      expect(repeat).toEqual([
        { kind: 'faceEntityToParty', target },
        { kind: 'setEntityFrame', target, frame: 0 },
        {
          kind: 'dialog',
          cue: { rows: [{ text: 'dlg.4937' }], speaker: 'spk.衙役', slot: 'top' },
        },
      ])
    } else {
      const target = { scene: entry.sceneId, entity: entry.entityId }
      expect(repeat).toEqual([
        { kind: 'takeEntity', target },
        { kind: 'dialog', cue: { rows: [{ text: 'dlg.6327' }], slot: 'top', speaker: 'spk.乞丐' } },
        { kind: 'clearDialog' },
        { kind: 'releaseEntity', target },
      ])
    }
  }
})

const admission: PaymentCase = { sceneId: 's091', entityId: 'e1682', kind: 'admission', cost: 300 }

test.each(
  [0, 299, 300, 301].flatMap((money) => [false, true].map((answer) => ({ money, answer }))),
)('prison admission with $money and confirmation $answer settles the correct repeat, including save/restore', async ({
  money,
  answer,
}) => {
  const run = await prepare(admission, money)
  await run.activate(admission.entityId, answer)
  const paid = answer && money >= 300
  const stage = paid ? 'legacy-002' : 'recovered-001'
  expect(run.world.money).toBe(money - (paid ? 300 : 0))
  expect(run.world.inventory).toEqual([])
  expect(run.effects.filter((command) => command.kind === 'giveMoney')).toEqual(
    paid ? [{ kind: 'giveMoney', delta: -300 }] : [],
  )
  expect(run.cursor(admission.entityId)).toEqual({ kind: 'stage', stage })
  const spoken = dialogueRows(run.effects)
  expect(spoken).toEqual(
    paid
      ? ['dlg.5337', 'dlg.5338', 'dlg.5340']
      : ['dlg.5337', 'dlg.5338', 'dlg.5344', 'dlg.5346', 'dlg.5347', 'dlg.5348'],
  )
  expect(run.order.filter((k) => k === 'confirm' || k === 'giveMoney')).toEqual(
    paid ? ['confirm', 'giveMoney'] : ['confirm'],
  )

  for (const current of [run, await restore(admission, run.world)]) {
    const balance = current.world.money
    for (let attempt = 0; attempt < 2; attempt++) {
      const repeat = await current.activate(admission.entityId)
      expect(repeat.every((command) => command.kind === 'dialog')).toBe(true)
      expect(dialogueRows(repeat)).toEqual([paid ? 'dlg.5342' : 'dlg.5350'])
      expect(current.world.money).toBe(balance)
      expect(current.cursor(admission.entityId)).toEqual({ kind: 'stage', stage })
    }
  }
})
