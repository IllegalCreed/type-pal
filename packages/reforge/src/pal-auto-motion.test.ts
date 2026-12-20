import { expect, test } from 'vitest'
import { dingXiulanPatrol } from './__tests__/pal-auto-cases.js'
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
