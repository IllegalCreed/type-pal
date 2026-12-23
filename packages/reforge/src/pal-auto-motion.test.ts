import { expect, test } from 'vitest'
import {
  denFlights,
  dingXiulanPatrol,
  dongmeiReturn,
  gardenExits,
  gardenPatrol,
  hillsideCalls,
  historicalRoute,
  roomLamp,
  scenariosFor,
  westRoomLights,
} from './__tests__/pal-auto-cases.js'
import { autos, observe } from './__tests__/pal-auto-trace.js'
import { expectDefined } from './defined.js'

test('Ding Xiulan patrol rolls on the original gate and completes both legs on the world clock', async () => {
  const patrol = autos.get(dingXiulanPatrol)
  if (!patrol) throw new Error('missing Ding Xiulan patrol')
  const target = { scene: 's008', entity: 'e177' }
  // L_2039–L_2052. At L_2040 a roll of 10 jumps, while 9 advances to the walk.
  const actual = await observe(patrol, {
    seed: 1,
    environment: false,
    rolls: [10, 9, 10],
    milliseconds: 2200,
  })
  // The host logs step dispatch one world tick before each committed step.
  expect(actual.trace).toEqual([
    { at: 100, chance: 9, result: false },
    { at: 200, chance: 9, result: true },
    ...[200, 300, 400, 500].map((at) => ({
      at,
      command: { kind: 'stepEntity', target, dir: 'down' },
    })),
    ...[1000, 1100, 1200, 1300].map((at) => ({
      at,
      command: { kind: 'stepEntity', target, dir: 'up' },
    })),
    { at: 1800, command: { kind: 'setEntityFacing', target, facing: 'right' } },
    { at: 1800, command: { kind: 'setEntityFrame', target, frame: 0 } },
    { at: 2100, chance: 9, result: false },
  ])
  expect(actual.now).toBe(2200)
  expect(actual.cursor?.kind).not.toBe('completed')
})

test.each([
  ['s021/e405/auto/legacy-001', 140],
  ['s273/e4723/auto/c8-3278127a7af6', 320],
  ['s273/e4726/auto/c8-119ab4af0281', 320],
  ['s273/e4727/auto/c8-0c47a1f79fad', 320],
  ['s273/e4728/auto/c8-900c5edf30b3', 320],
] as const)('source-defined departure %s starts at its beginning and performs %i increments', async (key, count) => {
  const flow = autos.get(key)
  if (!flow) throw new Error(key)
  const result = await observe(flow, {
    seed: 1,
    environment: false,
    effects: 1000,
    milliseconds: 100000,
  })

  // SSS 7339 and 34778 advance in opposite vertical directions. The
  // self-hide follows one extra world beat after the last stride.
  const [scene, entity] = key.split('/')
  const target = { scene, entity }
  const dy = scene === 's021' ? 1 : -1
  const end = (count + 1) * 100
  expect(result.trace).toEqual([
    ...Array.from({ length: count }, (_, tick) => ({
      at: tick * 100,
      command: { kind: 'nudgeEntity', target, dx: 2, dy },
    })),
    { at: end, command: { kind: 'setEntityState', target, state: 0 } },
  ])
  expect(result.now).toBe(end)
  expect(result.cursor).toEqual({ kind: 'completed' })
})

test.each([
  ['s250/e4409', 'default'],
  ['s252/e4440', 'post-collision-pursuit'],
] as const)('%s has four complete reaction cycles before restoring touch and pursuit', async (address, behavior) => {
  const flow = expectDefined(autos.get(`${address}/auto/legacy-001`))
  const result = await observe(flow, { seed: 1, environment: false })
  const [scene, entity] = address.split('/')
  const target = { scene, entity }
  // SSS 33644–33666: each 23-beat cycle has two four-beat shakes.
  const shakes = [0, 1, 2, 3].flatMap((cycle) =>
    [8, 9, 10, 11, 18, 19, 20, 21].map((beat) => ({
      at: (cycle * 23 + beat) * 100,
      command: { kind: 'nudgeEntity', target, dx: beat % 2 === 0 ? 1 : -1, dy: 0 },
    })),
  )
  expect(result.trace).toEqual([
    ...shakes,
    {
      at: 9200,
      command: {
        kind: 'setEntityTriggerActivation',
        target,
        selection: { kind: 'use', value: { on: 'touch', range: 3 } },
      },
    },
    {
      at: 9300,
      command: {
        kind: 'selectEntityBehavior',
        target,
        channel: 'auto',
        selection: { kind: 'use', value: behavior },
      },
    },
  ])
  expect(result.cursor).toEqual({ kind: 'completed' })
})
test('water maze preserves the distinct slow initial and faster post-collision pursuit', async () => {
  for (const [behavior, speed] of [
    ['default', 2],
    ['post-collision-pursuit', 4],
  ] as const) {
    const flow = autos.get(`s252/e4440/auto/${behavior}`)
    if (!flow) throw new Error(behavior)
    const result = await observe(flow, { seed: 1, environment: false, effects: 1 })
    expect(result.trace[0]?.command).toEqual({
      kind: 'chasePlayer',
      range: 128,
      floating: true,
      speed,
    })
  }
})

test.each(westRoomLights)('west room $entity advances one 0x14 per world beat', async ({
  entity,
  first,
}) => {
  const flow = expectDefined(autos.get(`s036/${entity}/auto/default`))
  const target = { scene: 's036', entity }
  const result = await observe(flow, { seed: 1, environment: false, milliseconds: 700 })
  expect(result.trace).toEqual(
    Array.from({ length: 7 }, (_, i) => [
      { at: i * 100, command: { kind: 'setEntityFacing', target, facing: 'down' } },
      {
        at: i * 100,
        command: { kind: 'setEntityFrame', target, frame: ((first + i - 1) % 3) + 1 },
      },
    ]).flat(),
  )
})

test('Dongmei clears the aisle after the alarm and then stands still', async () => {
  const result = await observe(expectDefined(autos.get(dongmeiReturn)), {
    seed: 1,
    environment: false,
  })
  const target = { scene: 's034', entity: 'e581' }
  const step = (at: number, dx: number, dy: number, frame: number) => [
    { at: at - 100, command: { kind: 'stepEntity', target, dir: dx > 0 ? 'up' : 'left' } },
    { at, command: { kind: 'nudgeEntity', target, dx: dx - Math.sign(dx) * 4, dy: dy + 2 } },
    { at, command: { kind: 'setEntityFrame', target, frame } },
  ]
  // The bounded host records dispatch at 100ms then advances one slot before the nudge.
  // The two short legs snap the final ten pixels in one world step.
  expect(result.trace).toEqual([
    ...step(200, 6, -3, 1),
    ...step(300, 10, -5, 0),
    ...step(600, -6, -3, 1),
    ...step(700, -10, -5, 0),
    { at: 800, command: { kind: 'setEntityFacing', target, facing: 'right' } },
  ])
  expect(result.cursor).toEqual({ kind: 'completed' })
})

test('garden patrol follows L_9046–9075, holds on the chance gate and resumes', async () => {
  const result = await observe(expectDefined(autos.get(gardenPatrol)), {
    seed: 1,
    environment: false,
    rolls: [10, 70, 100],
    effects: 25,
  })
  const target = { scene: 's035', entity: 'e591' }
  // Columns are original tile X/Y, half-tile and explicit 0x09 hold ticks.
  const route = [
    [34, 7, 1, 5],
    [33, 8, 1, 4],
    [54, 29, 1],
    [56, 28, 0],
    [56, 28, 1],
    [55, 30, 0, 7],
    [41, 16, 1],
    [34, 23, 1],
    [34, 23, 1],
    [34, 23, 0, 3],
    [29, 27, 1],
    [31, 29, 0],
    [28, 31, 1],
    [33, 36, 0],
    [38, 31, 0],
    [33, 26, 0, 7],
    [40, 18, 1],
    [39, 17, 0],
    [40, 16, 0, 4],
    [33, 9, 0],
    [34, 7, 1],
  ] as const
  let at = 0
  const expected: typeof result.trace = []
  const move = (x: number, y: number, h: number) => {
    expected.push({
      at,
      command: {
        kind: 'moveEntity',
        target,
        speed: 'slow',
        to: { col: x + y + h, row: y - x, height: 0 },
      },
    })
    at += 100 // Bounded host dispatch slot, independent of route distance.
  }
  for (const [i, [x, y, h, hold = 0]] of route.entries()) {
    move(x, y, h)
    if (i === 0 || i === 8)
      expected.push({ at, command: { kind: 'setEntityFacing', target, facing: 'right' } })
    at += 100 * hold
  }
  at += 200
  for (const hit of [true, true, false]) {
    expected.push({ at, chance: 91, result: hit })
    if (hit) at += 100
  }
  move(34, 7, 1)
  expected.push({ at, command: { kind: 'setEntityFacing', target, facing: 'right' } })
  expect(result.trace).toEqual(expected)
})

test.each([
  ...gardenExits,
  ...denFlights,
])('route %s turns without losing a beat and performs its arrival actions', async (key, residuals) => {
  const interactive = denFlights.has(key)
  const flow = expectDefined(autos.get(key))
  const historical = structuredClone(flow)
  const stage = expectDefined(historical.stages[0])
  stage.body = historicalRoute(stage.body, residuals.length, interactive)
  const scenario = { seed: 1, environment: false }
  const before = await observe(historical, scenario)
  expect(scenariosFor(key).every((row) => row.expected === before.hash)).toBe(true)
  const result = await observe(flow, scenario)
  const expected: typeof result.trace = []
  // This bounded host spends exactly one slot on dispatching each movement.
  for (const [i, [dx, dy]] of residuals.entries()) {
    const move = before.trace[i]?.command
    if (move?.kind !== 'moveEntity') throw new Error('missing route leg')
    const to = {
      ...move.to,
      col: move.to.col - dx / 32 - dy / 16,
      row: move.to.row + dx / 32 - dy / 16,
    }
    expected.push({ at: i * 100, command: { ...move, to } })
    if (dx || dy)
      expected.push({
        at: (i + 1) * 100,
        command: { kind: 'nudgeEntity', target: move.target, dx, dy },
      })
  }
  const at = (residuals.length + 1) * 100
  const tail = before.trace.slice(residuals.length)
  expect(tail.map(({ command }) => command?.kind)).toEqual(
    interactive
      ? ['setEntityFacing', 'setEntityFrame', 'setEntityTriggerActivation']
      : ['setEntityState'],
  )
  for (const [i, event] of tail.entries()) expected.push({ ...event, at: i === 2 ? at + 100 : at })
  expect(result.trace).toEqual(expected)
  expect(result.now).toBe(interactive ? at + 200 : at)
  expect(result.cursor?.kind).toBe('completed')
})

test('the west lamp uses one complete L35650–35652 pose per beat and repeats', async () => {
  const target = { scene: 's037', entity: 'e613' }
  const result = await observe(expectDefined(autos.get(roomLamp)), {
    seed: 1,
    environment: false,
    milliseconds: 600,
  })
  expect(result.trace).toEqual(
    [1, 2, 3, 1, 2, 3].flatMap((frame, index) => [
      { at: index * 100, command: { kind: 'setEntityFacing', target, facing: 'down' } },
      { at: index * 100, command: { kind: 'setEntityFrame', target, frame } },
    ]),
  )
})

test.each(
  hillsideCalls,
)('%s L38724–38731 repeats on a taken jump, then replies once', async (key) => {
  const result = await observe(expectDefined(autos.get(key)), {
    seed: 1,
    environment: false,
    rolls: [61, 62],
    milliseconds: 4500,
  })
  const call = { kind: 'playSound', asset: 'sound.pal.079' }
  expect(result.trace).toEqual([
    { at: 300, command: call },
    { at: 1000, chance: 61, result: true },
    { at: 1300, command: call },
    { at: 2000, chance: 61, result: false },
    { at: 2300, command: { kind: 'playSound', asset: 'sound.pal.067' } },
    { at: 4400, command: call },
  ])
})
