/** In-world restoration, health scaling and effect results. */

import { describe, expect, test } from 'vitest'
import {
  expectInputsUnchanged,
  hero,
  item as makeItem,
  poisonDefs,
  world,
} from './__tests__/item-world-fixtures.js'
import { deepSnapshot } from './__tests__/value-snapshot.js'
import type { ItemData, ItemDataMap, ItemUseEffect, UseSpec } from './item.js'
import { resolveWorldItemUse } from './item.js'

const useItem = (
  effects: ItemUseEffect[],
  use: Partial<Omit<UseSpec, 'effects'>> = {},
  id = 'use-item',
): ItemData =>
  makeItem({
    id,
    name: '试用物品',
    use: { target: 'oneAlly', consuming: true, effects, ...use },
  })

describe('healHp/healMp：资源上限', () => {
  test('healHp：不足上限加满差额；恰好上限 HP 零变化但消耗照扣', () => {
    const base = world([{ itemId: 'use-item', count: 1 }], 60)
    const items: ItemDataMap = {
      'use-item': useItem([{ kind: 'healHp', amount: 50 }]),
    }
    const outcome = resolveWorldItemUse(base, 'hero', 'use-item', items)
    expect(outcome.status).toBe('success')
    expect(outcome.world.party[0]!.hp).toBe(100)
    // 恰好上限：HP 零变化但消耗本身使 changed=true；效果对 HP 无贡献。
    const atCap = world([{ itemId: 'use-item', count: 1 }], 100)
    const capOutcome = resolveWorldItemUse(atCap, 'hero', 'use-item', items)
    expect(capOutcome.status).toBe('success')
    expect(capOutcome.world.party[0]!.hp).toBe(100)
    expect(capOutcome.world.inventory).toEqual([])
  })

  test('healMp：加 MP 钳 maxMP（30+40 → maxMP 50）', () => {
    const base = world([{ itemId: 'use-item', count: 1 }], 100, 30)
    const items: ItemDataMap = {
      'use-item': useItem([{ kind: 'healMp', amount: 40 }]),
    }
    const outcome = resolveWorldItemUse(base, 'hero', 'use-item', items)
    expect(outcome.world.party[0]!.mp).toBe(50)
  })

  test.each([
    true,
    false,
  ])('treats both allies while consuming=%s controls one shared inventory charge', (consuming) => {
    const base = world([{ itemId: 'group-tonic', count: 2 }], 60)
    base.party.push(hero(80, 50, 'ally'))
    const item = useItem(
      [{ kind: 'healHp', amount: 5 }],
      { target: 'allAllies', consuming },
      'group-tonic',
    )
    const before = deepSnapshot(base)
    const outcome = resolveWorldItemUse(base, 'hero', item.id, { [item.id]: item })
    expect(outcome.status).toBe('success')
    expect(outcome.consumed).toBe(consuming)
    expect(outcome.world.party.map(({ hp }) => hp)).toEqual([65, 85])
    expect(outcome.world.inventory).toEqual([{ itemId: 'group-tonic', count: consuming ? 1 : 2 }])
    expect(base).toEqual(before)
  })
})

describe('scaleCurrentHp：分数缩放', () => {
  test('scaleCurrentHp trunc 截断（99→49）与满血减半（100→50）', () => {
    const items: ItemDataMap = {
      'use-item': useItem([{ kind: 'scaleCurrentHp', numerator: 1, denominator: 2 }]),
    }
    // 99 HP → trunc(49.5)=49。
    const base = world([{ itemId: 'use-item', count: 1 }], 99)
    const outcome = resolveWorldItemUse(base, 'hero', 'use-item', items)
    expect(outcome.world.party[0]!.hp).toBe(49)
    // 满血 100 → 50（真减半，非零变化）。
    const full = world([{ itemId: 'use-item', count: 1 }], 100)
    const half = resolveWorldItemUse(full, 'hero', 'use-item', items)
    expect(half.world.party[0]!.hp).toBe(50)
    expect(half.changed).toBe(true)
  })

  test('满血 ×2/1 仍钳 maxHP 不越界', () => {
    const items: ItemDataMap = {
      'use-item': useItem([{ kind: 'scaleCurrentHp', numerator: 2, denominator: 1 }]),
    }
    const outcome = resolveWorldItemUse(
      world([{ itemId: 'use-item', count: 1 }], 100),
      'hero',
      'use-item',
      items,
    )
    expect(outcome.world.party[0]!.hp).toBe(100)
  })
})

describe('菜单去向与携带状态', () => {
  test('menuAfterUse 透传到成功 outcome（close）', () => {
    const items: ItemDataMap = {
      'use-item': useItem([{ kind: 'healHp', amount: 5 }], { menuAfterUse: 'close' }),
    }
    const outcome = resolveWorldItemUse(
      world([{ itemId: 'use-item', count: 1 }], 50),
      'hero',
      'use-item',
      items,
    )
    expect(outcome.menu).toBe('close')
  })

  test('携带状态写入本次效果的目标世界', () => {
    const items: ItemDataMap = {
      'use-item': useItem([{ kind: 'applyStatus', status: 'sleep', turns: 2 }]),
    }
    const outcome = resolveWorldItemUse(
      world([{ itemId: 'use-item', count: 1 }]),
      'hero',
      'use-item',
      items,
    )
    expect(outcome.world.party[0]!.extraStatuses).toEqual([{ status: 'sleep', turns: 2 }])
  })
})

describe('全队携带效果', () => {
  test.each([
    {
      effect: { kind: 'applyStatus', status: 'sleep', turns: 2 },
      field: 'extraStatuses',
      expected: [{ status: 'sleep', turns: 2 }],
    },
    {
      effect: { kind: 'extraPoisonRes', amount: 30 },
      field: 'extraPoisonRes',
      expected: 30,
    },
  ] as const)('$effect.kind 作用于每个队员并只消耗一份物品', ({ effect, field, expected }) => {
    const base = world([{ itemId: 'group-tonic', count: 2 }])
    base.party.push(hero(90, 50, 'ally'))
    const item = useItem([effect], { target: 'allAllies' }, 'group-tonic')
    const outcome = expectInputsUnchanged(
      () => resolveWorldItemUse(base, 'hero', item.id, { [item.id]: item }),
      [base],
    )
    expect(outcome.status).toBe('success')
    expect(outcome.world.party.map((character) => character[field])).toEqual([expected, expected])
    expect(outcome.world.inventory).toEqual([{ itemId: 'group-tonic', count: 1 }])
  })
})

test('资源抽取区分未登记和真实登记的同名资源', () => {
  const item = useItem(
    [
      {
        kind: 'drawFromResourcePool',
        resource: 'constructor',
        maxRoll: 1,
        rewards: [{ itemId: 'prize', count: 1 }],
      },
    ],
    { target: 'scene', consuming: false },
  )
  const base = { ...world([{ itemId: item.id, count: 1 }]), resources: { other: 3 } }
  const declared = { ...base, resources: { ...base.resources, constructor: 1 } }
  const draw = (input: typeof base) =>
    resolveWorldItemUse(input, 'hero', item.id, { [item.id]: item }, undefined, () => 0)

  expect(expectInputsUnchanged(() => draw(declared), [declared]).world).toMatchObject({
    inventory: [
      { itemId: item.id, count: 1 },
      { itemId: 'prize', count: 1 },
    ],
    resources: { other: 3, constructor: 0 },
  })
  const missing = expectInputsUnchanged(() => draw(base), [base])
  expect(missing).toMatchObject({
    status: 'failure',
    reason: 'empty-resource-pool',
    consumed: false,
  })
  expect(missing.world).toBe(base)
})

describe('复合链顺序与 gate 显式阈值', () => {
  test('gate 显式 chance=50：rng 命中（roll<50）放行后续 healHp', () => {
    const items: ItemDataMap = {
      'use-item': useItem([
        { kind: 'gate', chance: 50 },
        { kind: 'healHp', amount: 10 },
      ]),
    }
    // rng=0.25 → roll=26 < 50 → 放行。
    const outcome = resolveWorldItemUse(
      world([{ itemId: 'use-item', count: 1 }], 60),
      'hero',
      'use-item',
      items,
      undefined,
      () => 0.25,
    )
    expect(outcome.status).toBe('success')
    expect(outcome.world.party[0]!.hp).toBe(70)
  })

  test('applyPoison 登记没有额外逐拍效果的已定义毒', () => {
    const items: ItemDataMap = {
      'use-item': useItem([{ kind: 'applyPoison', poisonId: '551' }]),
    }
    const outcome = resolveWorldItemUse(
      world([{ itemId: 'use-item', count: 1 }]),
      'hero',
      'use-item',
      items,
      poisonDefs(),
      () => 0,
    )
    expect(outcome.world.party[0]!.poisons).toEqual([{ poisonId: 551, tickIndex: 0 }])
    expect(outcome.world.inventory).toEqual([])
  })

  test('an omitted probability accepts roll 99 and rejects roll 100', () => {
    const tonic = useItem([{ kind: 'gate' }, { kind: 'healHp', amount: 10 }])
    const items = { [tonic.id]: tonic }
    const base = world([{ itemId: tonic.id, count: 1 }], 60)
    const accepted = expectInputsUnchanged(
      () => resolveWorldItemUse(base, 'hero', tonic.id, items, undefined, () => 0.98),
      [base, items],
    )
    expect(accepted.status).toBe('success')
    expect(accepted.world.party[0]?.hp).toBe(70)
    expect(accepted.world.inventory).toEqual([])

    const rejected = expectInputsUnchanged(
      () => resolveWorldItemUse(base, 'hero', tonic.id, items, undefined, () => 0.999999),
      [base, items],
    )
    expect(rejected).toMatchObject({
      status: 'failure',
      reason: 'gate-failed',
      consumed: false,
      effectResults: [{ gate: { chance: 100, roll: 100, passed: false } }],
    })
    expect(rejected.world).toBe(base)
  })
})

test('an explicit poison cure removes only the named poison and preserves the other continuation', () => {
  const cure = useItem([{ kind: 'curePoison', poisonId: '551' }], {}, 'cure')
  const base = world([{ itemId: 'cure', count: 1 }])
  const target = base.party[0]
  if (!target) throw new Error('Missing target fixture')
  target.poisons = [
    { poisonId: 551, tickIndex: 0 },
    { poisonId: 552, tickIndex: 1 },
  ]
  const before = deepSnapshot(base)
  const outcome = resolveWorldItemUse(base, 'hero', 'cure', { cure })
  expect(outcome.world.party[0]?.poisons).toEqual([{ poisonId: 552, tickIndex: 1 }])
  expect(base).toEqual(before)
})

test('a scene effect updates hostile awareness independently of the selected character', () => {
  const incense = useItem(
    [{ kind: 'modifyHostileAwareness', rangeMultiplier: 0, durationMs: 60_000 }],
    { target: 'scene', consuming: false },
  )
  const items = { [incense.id]: incense }
  const base = world([{ itemId: incense.id, count: 1 }])
  const applied = expectInputsUnchanged(
    () => resolveWorldItemUse(base, 'nobody', incense.id, items),
    [base, items],
  )
  expect(applied).toMatchObject({
    status: 'success',
    changed: true,
    world: { hostileAwareness: { rangeMultiplier: 0, remainingMs: 60_000 } },
  })
  const same = expectInputsUnchanged(
    () => resolveWorldItemUse(applied.world, 'hero', incense.id, items),
    [applied.world, items],
  )
  expect(same.changed).toBe(false)
  expect(same.world).toBe(applied.world)
})

test('revival consumes the item only for a fallen ally and clears curable poison and carried status', () => {
  const medicine = useItem([{ kind: 'revive', hpPercent: 50 }])
  const items = { [medicine.id]: medicine }
  const definitions = {
    ...poisonDefs(),
    561: { id: 561, name: '附身', curability: 'incurable' as const, color: 0 },
  }
  const downed = {
    ...world([{ itemId: medicine.id, count: 1 }]),
    party: [
      {
        ...hero(0, 40),
        extraStatuses: [{ status: 'protect' as const, turns: 7 }],
        poisons: [
          { poisonId: 551, tickIndex: 0 },
          { poisonId: 555, tickIndex: 0 },
          { poisonId: 561, tickIndex: 0 },
        ],
      },
    ],
  }
  const revived = expectInputsUnchanged(
    () => resolveWorldItemUse(downed, 'hero', medicine.id, items, definitions),
    [downed, items, definitions],
  )
  expect(revived.consumed).toBe(true)
  expect(revived.world.inventory).toEqual([])
  expect(revived.world.party[0]).toMatchObject({
    hp: 50,
    mp: 40,
    equipment: { accessory: 'oldRing' },
    extraStatuses: [],
    poisons: [{ poisonId: 561, tickIndex: 0 }],
  })
  expect(revived.effectResults[0]?.targetCharIds).toEqual(['hero'])

  const healthy = world([{ itemId: medicine.id, count: 1 }])
  const unchanged = expectInputsUnchanged(
    () => resolveWorldItemUse(healthy, 'hero', medicine.id, items, definitions),
    [healthy, items, definitions],
  )
  expect(unchanged).toMatchObject({ status: 'success', consumed: false, changed: false })
  expect(unchanged.world).toBe(healthy)
})

test('a cure by tier removes only poisons whose definitions match the tier', () => {
  const cure = useItem([{ kind: 'curePoison', curesTier: 'common' }], { consuming: false })
  const items = { [cure.id]: cure }
  const defs = poisonDefs()
  const poisoned = {
    ...world([{ itemId: cure.id, count: 1 }]),
    party: [
      {
        ...hero(),
        poisons: [
          { poisonId: 551, tickIndex: 0 },
          { poisonId: 999, tickIndex: 1 },
        ],
      },
    ],
  }
  const missing = expectInputsUnchanged(
    () => resolveWorldItemUse(poisoned, 'hero', cure.id, items),
    [poisoned, items],
  )
  expect(missing.changed).toBe(false)
  expect(missing.world).toBe(poisoned)

  const treated = expectInputsUnchanged(
    () => resolveWorldItemUse(poisoned, 'hero', cure.id, items, defs),
    [poisoned, items, defs],
  )
  expect(treated.changed).toBe(true)
  expect(treated.world.party[0]?.poisons).toEqual([{ poisonId: 999, tickIndex: 1 }])

  const healthy = world([{ itemId: cure.id, count: 1 }])
  const untreated = expectInputsUnchanged(
    () => resolveWorldItemUse(healthy, 'hero', cure.id, items, defs),
    [healthy, items, defs],
  )
  expect(untreated.changed).toBe(false)
  expect(untreated.world).toBe(healthy)
})

test('removing a status leaves unrelated carried statuses in place', () => {
  const cure = useItem([{ kind: 'removeStatus', statuses: ['protect'] }], { consuming: false })
  const items = { [cure.id]: cure }
  const base = {
    ...world([{ itemId: cure.id, count: 1 }]),
    party: [
      {
        ...hero(80),
        extraStatuses: [
          { status: 'protect' as const, turns: 7 },
          { status: 'haste' as const, turns: 5 },
        ],
      },
    ],
  }
  const changed = expectInputsUnchanged(
    () => resolveWorldItemUse(base, 'hero', cure.id, items),
    [base, items],
  )
  expect(changed.world.party[0]?.extraStatuses).toEqual([{ status: 'haste', turns: 5 }])
  expect(changed.changed).toBe(true)

  const healthy = world([{ itemId: cure.id, count: 1 }])
  const unchanged = expectInputsUnchanged(
    () => resolveWorldItemUse(healthy, 'hero', cure.id, items),
    [healthy, items],
  )
  expect(unchanged.changed).toBe(false)
  expect(unchanged.world).toBe(healthy)
})

test('permanent stat changes cap maxima at their floors and preserve an unchanged world', () => {
  const boost = useItem([
    { kind: 'permanentStatBoost', stat: 'maxHP', delta: -999 },
    { kind: 'permanentStatBoost', stat: 'maxMP', delta: -5 },
    { kind: 'permanentStatBoost', stat: 'attack', delta: 3 },
  ])
  const items = { [boost.id]: boost }
  const base = {
    ...world([{ itemId: boost.id, count: 1 }]),
    party: [{ ...hero(8, 1), maxHP: 10, maxMP: 2 }],
  }
  const changed = expectInputsUnchanged(
    () => resolveWorldItemUse(base, 'hero', boost.id, items),
    [base, items],
  )
  expect(changed.world.party[0]).toMatchObject({ maxHP: 1, maxMP: 0, attack: 13 })
  expect(changed.changed).toBe(true)

  const decrease = useItem([{ kind: 'permanentStatBoost', stat: 'maxHP', delta: -1 }], {
    consuming: false,
  })
  const atFloor = {
    ...world([{ itemId: decrease.id, count: 1 }]),
    party: [{ ...hero(1), maxHP: 1 }],
  }
  const floorItems = { [decrease.id]: decrease }
  const unchanged = expectInputsUnchanged(
    () => resolveWorldItemUse(atFloor, 'hero', decrease.id, floorItems),
    [atFloor, floorItems],
  )
  expect(unchanged.changed).toBe(false)
  expect(unchanged.world).toBe(atFloor)
})

test.each([
  { stat: 'maxHP', current: 'hp', limit: 90, belowLimit: 80 },
  { stat: 'maxMP', current: 'mp', limit: 40, belowLimit: 30 },
] as const)('lowering $stat clamps only allies above the new maximum', ({
  stat,
  current,
  limit,
  belowLimit,
}) => {
  const item = useItem([{ kind: 'permanentStatBoost', stat, delta: -10 }], { target: 'allAllies' })
  const base = world([{ itemId: item.id, count: 1 }])
  base.party.push(hero(80, 30, 'ally'))
  const outcome = expectInputsUnchanged(
    () => resolveWorldItemUse(base, 'hero', item.id, { [item.id]: item }),
    [base],
  )
  expect(outcome.status).toBe('success')
  expect(outcome.world.party.map((member) => [member[stat], member[current]])).toEqual([
    [limit, limit],
    [limit, belowLimit],
  ])
  expect(outcome.world.inventory).toEqual([])
})

test('a poisoned ally continues to the next healing effect', () => {
  const medicine = useItem([{ kind: 'dieIfNotPoisoned' }, { kind: 'healHp', amount: 20 }])
  const items = { [medicine.id]: medicine }
  const base = {
    ...world([{ itemId: medicine.id, count: 1 }]),
    party: [{ ...hero(40), poisons: [{ poisonId: 551, tickIndex: 0 }] }],
  }
  const result = expectInputsUnchanged(
    () => resolveWorldItemUse(base, 'hero', medicine.id, items),
    [base, items],
  )
  expect(result.world.party[0]).toMatchObject({
    hp: 60,
    poisons: [{ poisonId: 551, tickIndex: 0 }],
  })
  expect(result.changed).toBe(true)
})

test('a single-target tonic heals only the chosen ally', () => {
  const tonic = useItem([{ kind: 'healHp', amount: 10 }])
  const items = { [tonic.id]: tonic }
  const base = {
    ...world([{ itemId: tonic.id, count: 1 }]),
    party: [hero(80), hero(70, 40, 'mage')],
  }
  const result = expectInputsUnchanged(
    () => resolveWorldItemUse(base, 'mage', tonic.id, items),
    [base, items],
  )
  expect(result.world.party.map(({ hp }) => hp)).toEqual([80, 80])
  expect(result.effectResults[0]?.targetCharIds).toEqual(['mage'])
})

test('a group revival skips an ally whose earlier effect stopped the chain', () => {
  const medicine = useItem([{ kind: 'dieIfNotPoisoned' }, { kind: 'revive', hpPercent: 40 }], {
    target: 'allAllies',
  })
  const items = { [medicine.id]: medicine }
  const base = {
    ...world([{ itemId: medicine.id, count: 1 }]),
    party: [hero(60), { ...hero(0, 40, 'mage'), poisons: [{ poisonId: 551, tickIndex: 0 }] }],
  }
  const result = expectInputsUnchanged(
    () => resolveWorldItemUse(base, 'hero', medicine.id, items),
    [base, items],
  )
  expect(result.status).toBe('success')
  expect(result.world.party.map(({ hp }) => hp)).toEqual([0, 40])
  expect(result.world.party[1]?.poisons).toEqual([{ poisonId: 551, tickIndex: 0 }])
  expect(result.effectResults[1]?.targetCharIds).toEqual(['mage'])
})

test('a level-up item grows a healthy character without requiring experience or refilling current health', () => {
  const medicine = useItem([{ kind: 'levelUp', levels: 1 }])
  const items = { [medicine.id]: medicine }
  const base = world([{ itemId: medicine.id, count: 1 }])
  let draws = 0
  const result = expectInputsUnchanged(
    () =>
      resolveWorldItemUse(base, 'hero', medicine.id, items, undefined, () => {
        draws += 1
        return 0.5
      }),
    [base, items],
  )
  expect(draws).toBe(6)
  expect(result.changed).toBe(true)
  expect(result.world.party[0]).toMatchObject({
    level: 2,
    hp: 100,
    maxHP: 114,
    mp: 50,
    maxMP: 61,
    attack: 15,
    magicAttack: 15,
    defense: 13,
    speed: 13,
    luck: 12,
    exp: 0,
  })
})

test('升级道具在 65535 级仍按级掷点，多一级则在消耗前报错', () => {
  const base = world([{ itemId: 'use-item', count: 1 }])
  const before = deepSnapshot(base)
  let draws = 0
  function useLevels(levels: number) {
    const medicine = useItem([{ kind: 'levelUp', levels }])
    return resolveWorldItemUse(
      base,
      'hero',
      medicine.id,
      { [medicine.id]: medicine },
      undefined,
      () => {
        draws++
        return 0
      },
    )
  }
  const applied = useLevels(65535)
  expect(applied.world.party[0]).toMatchObject({ level: 99, attack: 999 })
  expect(draws).toBe(6 * 65535)
  draws = 0
  expect(() => useLevels(65536)).toThrow('单次升级次数不能超过 65535')
  expect(draws).toBe(0)
  expect(base).toEqual(before)
})
