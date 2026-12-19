import { expect, test } from 'vitest'
import { body, intent, open, party, partyIntent, pos } from './__tests__/motion-plan-fixture.js'
import { motionActorKey, planEntityMotion, type SideStick } from './entity-motion.js'

test('非安全整数 tick 在规划前拒绝（含 NaN/Infinity/小数）', () => {
  const input = {
    actors: [party(pos(0))],
    intents: [],
    terrainBlocked: open,
  }
  for (const tick of [1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53]) {
    expect(() => planEntityMotion({ ...input, tick })).toThrowError(
      'entity-motion: tick must be a safe integer',
    )
  }
  expect(planEntityMotion({ ...input, tick: 0 })).toEqual({
    outcomes: [],
    nextSideSticks: [],
    logicalSubphases: [],
  })
})

test('拒绝同名移动主体与空足迹', () => {
  expect(() =>
    planEntityMotion({
      tick: 0,
      actors: [body('e1', pos(0, 0)), body('e1', pos(1, 0))],
      intents: [],
      terrainBlocked: open,
    }),
  ).toThrow('entity-motion: duplicate snapshot actor 1:e1')
  expect(() =>
    planEntityMotion({
      tick: 0,
      actors: [{ ...body('e1', pos(0, 0)), footprints: [] }],
      intents: [],
      terrainBlocked: open,
    }),
  ).toThrow('entity-motion: actor 1:e1 has no footprint')
})

test('拒绝重复请求、未知主体、过期起点、非法步幅和代次', () => {
  const a = body('e1', pos(0, 0))
  const base = { tick: 0, actors: [a], terrainBlocked: open }
  expect(() =>
    planEntityMotion({
      ...base,
      intents: [intent('e1', pos(0, 0), pos(1, 0)), intent('e1', pos(0, 0), pos(2, 0))],
    }),
  ).toThrow('entity-motion: duplicate intent for 1:e1')
  expect(() =>
    planEntityMotion({ ...base, intents: [intent('ghost', pos(0, 0), pos(1, 0))] }),
  ).toThrow('entity-motion: intent references missing actor 1:ghost')
  expect(() =>
    planEntityMotion({ ...base, intents: [intent('e1', pos(5, 0), pos(1, 0))] }),
  ).toThrow('entity-motion: stale intent origin for 1:e1')
  expect(() =>
    planEntityMotion({
      ...base,
      intents: [intent('e1', pos(0, 0), pos(1, 0), { quantum: 0 })],
    }),
  ).toThrow('entity-motion: invalid quantum for 1:e1')
  expect(() =>
    planEntityMotion({ ...base, intents: [intent('e1', pos(0), pos(1), { quantum: Number.NaN })] }),
  ).toThrow('entity-motion: invalid quantum for 1:e1')
  expect(() =>
    planEntityMotion({
      ...base,
      intents: [intent('e1', pos(0, 0), pos(1, 0), { epoch: 1.5 })],
    }),
  ).toThrow('entity-motion: invalid command epoch for 1:e1')
})

test('侧避锁按主体唯一，剩余有效拍数只能为一至三', () => {
  const stick: SideStick = {
    actor: { kind: 'entity', id: 'walker' },
    epoch: 1,
    side: 'negative',
    remainingEligibleTicks: 2,
  }
  const plan = (...sideSticks: SideStick[]) =>
    planEntityMotion({
      tick: 1,
      actors: [body('walker', pos(0))],
      intents: [intent('walker', pos(0), pos(1), { allowSidestep: true })],
      sideSticks,
      terrainBlocked: (p) => p.col > 0,
    })
  expect(() => plan({ ...stick, actor: { kind: 'entity', id: 'ghost' } })).toThrow(
    'entity-motion: side-stick references missing actor 1:ghost',
  )
  expect(() => plan(stick, { ...stick, side: 'positive' })).toThrow(
    'entity-motion: duplicate side-stick for 1:walker',
  )
  for (const epoch of [0.5, Number.NaN])
    expect(() => plan({ ...stick, epoch })).toThrow(
      'entity-motion: invalid side-stick epoch for 1:walker',
    )
  for (const remainingEligibleTicks of [-1, 0, 1.5, 4])
    expect(() => plan({ ...stick, remainingEligibleTicks })).toThrow(
      'entity-motion: invalid side-stick duration for 1:walker',
    )
  for (const remainingEligibleTicks of [1, 2, 3]) {
    const valid = { ...stick, remainingEligibleTicks }
    expect(plan(valid).nextSideSticks).toEqual([valid])
  }
})

test('同一争用组拒绝小数轮次', () => {
  expect(() =>
    planEntityMotion({
      tick: 0,
      actors: [body('a', pos(0)), body('b', pos(2))],
      intents: [intent('a', pos(0), pos(1)), intent('b', pos(2), pos(1))],
      terrainBlocked: open,
      fairnessTickForGroup: () => 1.25,
    }),
  ).toThrow('entity-motion: fairness tick must be a safe integer')
})

test('队伍和同名实体各有独立身份，结果始终先列队伍', () => {
  const plan = planEntityMotion({
    tick: 0,
    actors: [body('party', pos(0)), party(pos(5))],
    intents: [intent('party', pos(0), pos(1)), partyIntent(pos(5), pos(6))],
    terrainBlocked: open,
  })
  expect(plan.outcomes.map((outcome) => motionActorKey(outcome.actor))).toEqual([
    '0:party',
    '1:party',
  ])
})
