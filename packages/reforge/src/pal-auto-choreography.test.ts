import { resolveAuthorDialogueTree } from '@type-pal/content'
import { expect, test } from 'vitest'
import {
  type AutoCase,
  adaptedKeys,
  historicalDeparture,
  openingLakeAutos,
  pondAutoPoses,
  rowerContinuationAuto,
  scenariosFor,
  suzhouArrivalAutos,
  suzhouDepartures,
  yueruDeparture,
} from './__tests__/pal-auto-cases.js'
import { actors, autos, boundedAutoEffects, hash, observe } from './__tests__/pal-auto-trace.js'
import { palAuthorScenes as scenes } from './pal-scene-fixture.js'
import oracle from './pal-unified-steps-auto-oracle.json' with { type: 'json' }

async function verifyYueruDeparture(entry: AutoCase) {
  const owner = scenes.find((s) => s.id === 's021')?.entities.find((e) => e.id === 'e396')
  const flow = owner?.behaviors?.trigger?.default?.flow
  if (flow?.kind !== 'stages') throw new Error('missing L_5981 revival trigger')
  expect(owner?.pages?.[0]).toMatchObject({
    trigger: 'default',
    triggerActivation: { on: 'touch', range: 3 },
  })
  const target = { scene: 's021', entity: 'e397' }
  // L_6181–6184: two opening strides then the repeated (8,-4) stride.
  // Reproduce the bounded oracle before applying L_6027's visible lifetime.
  const source = Array.from({ length: boundedAutoEffects / 2 }, (_, i) => {
    const at = i * 100
    const dx = [3, 5][i] ?? 8
    const dy = [-1, -3][i] ?? -4
    return [
      { at, command: { kind: 'nudgeEntity', target, dx, dy } },
      { at, command: { kind: 'animEntity', target } },
    ]
  }).flat()
  expect(await hash(source)).toBe(entry.expected)
  const actual = await observe(resolveAuthorDialogueTree(flow, actors), {
    ...entry,
    timing: 'interactive',
  })
  const drop = actual.trace.find(
    ({ command }) => command?.kind === 'playSound' && command.asset === 'sound.pal.014',
  )
  if (!drop) throw new Error('missing L_6022 sword drop')
  const departure = actual.trace.filter(
    ({ command }) =>
      command &&
      'target' in command &&
      command.target !== 'self' &&
      command.target?.entity === target.entity,
  )
  // L_6024 redraws the up pose. L_6026 advances all sixteen movements at
  // 10 Hz. L_6027 runs after the last animEntity and before the next draw.
  expect(departure.map(({ at, command }) => ({ at: at - drop.at, command }))).toEqual([
    { at: -100, command: { kind: 'setEntityState', target, state: 1 } },
    { at: -100, command: { kind: 'setEntityFacing', target, facing: 'left' } },
    { at: -100, command: { kind: 'setEntityFrame', target, frame: 0 } },
    { at: 0, command: { kind: 'setEntityFacing', target, facing: 'up' } },
    { at: 0, command: { kind: 'setEntityFrame', target, frame: 0 } },
    ...source.slice(0, 16 * 2).map(({ at, command }) => ({ at: at + 200, command })),
    { at: 1700, command: { kind: 'setEntityState', target, state: 0 } },
  ])
  // The 025 save retains e397 at [93,34.5] after six quarter steps.
  let x = 936,
    y = 1020
  const positions = departure.flatMap(({ at, command }) => {
    if (command?.kind !== 'nudgeEntity') return []
    x += command.dx
    y += command.dy
    return [[at - drop.at, x, y]]
  })
  expect(positions.slice(-2)).toEqual([
    [1600, 1048, 964], // last visible draw
    [1700, 1056, 960], // final committed position on the hide tick
  ])
  expect(actual.trace.some(({ chance, condition }) => chance !== undefined || condition)).toBe(
    false,
  )
}

const inputs = [...adaptedKeys].flatMap((key) => {
  const all = scenariosFor(key)
  if (openingLakeAutos.has(key)) return all.filter((input) => !input.environment)
  if (new Set(all.map((row) => row.expected)).size !== 1)
    throw new Error(`expected a fixed path for ${key}`)
  return all.slice(0, 1)
})
test.each(inputs)('adapted automatic choreography at $key seed=$seed', async (entry) => {
  if (entry.key === yueruDeparture) return verifyYueruDeparture(entry)
  const flow = autos.get(entry.key)
  if (!flow || !entry.expected) throw new Error(`missing oracle case ${entry.key}`)

  const departure = suzhouDepartures.get(entry.key)
  if (departure) {
    const original = structuredClone(flow)
    const stage = original.stages[0]
    if (!stage) throw new Error(entry.key)
    stage.body = historicalDeparture(stage.body, departure.sourceWaits)
    const before = await observe(original, entry)
    expect(before.hash).toBe(entry.expected)
    expect(before.trace).toHaveLength(departure.dispatch.length)
    const current = await observe(flow, entry)
    expect(current.trace).toEqual(
      before.trace.map((row, i) => ({ ...row, at: departure.dispatch[i] })),
    )
    expect(current.now).toBe(departure.dispatch.at(-1))
    expect(current.cursor?.kind).toBe('completed')
    return
  }
  const openingWait = suzhouArrivalAutos.has(entry.key) ? 100 : 0
  if (openingWait) {
    // At Suzhou the first free frame precedes L_7316 and L_7335.
    expect(flow.stages[0]?.body[0]).toEqual({ kind: 'wait', ms: openingWait })
    const actual = await observe(flow, { ...entry, milliseconds: 30_000 + openingWait })
    expect(actual.trace[0]?.at).toBe(openingWait)
    expect(await hash(actual.trace.map((row) => ({ ...row, at: row.at - openingWait })))).toBe(
      entry.expected,
    )
    return
  }
  if (entry.key === rowerContinuationAuto) {
    const target = { scene: 's005', entity: 'e117' }
    // 006 and 019 leave the jetty at L_36154. Nine unanimated strides precede the old cycle.
    const remaining = Array.from({ length: 9 }, (_, index) => ({
      at: index * 100,
      command: { kind: 'nudgeEntity', target, dx: 4, dy: -2 },
    }))
    const resumeMs = remaining.length * 100
    const actual = await observe(flow, {
      ...entry,
      effects: boundedAutoEffects + remaining.length,
      milliseconds: 30_000 + resumeMs,
    })
    expect(actual.trace.slice(0, remaining.length)).toEqual(remaining)
    const originalCycle = actual.trace.slice(remaining.length).map((row) => ({
      ...row,
      at: row.at - resumeMs,
    }))
    expect(await hash(originalCycle)).toBe(entry.expected)
    return
  }
  const lake = openingLakeAutos.get(entry.key)
  if (lake) {
    const actual = await observe(flow, entry)
    expect(actual.trace.some((row) => row.condition !== undefined)).toBe(false)
    const committed = actual.trace.map(({ at, command, chance, result }) => {
      if (!command) return [at, 'chance', chance, result]
      if (!('target' in command)) throw new Error(`unexpected lake command ${command.kind}`)
      expect(command.target).toEqual({ scene: entry.key.split('/')[0], entity: lake.entity })
      switch (command.kind) {
        // The host logs dispatch before advancing its 100ms motion slot. Original SSS logs the committed step.
        case 'stepEntity':
          return [at + 100, command.kind, command.dir]
        case 'nudgeEntity':
          return [at, command.kind, command.dx, command.dy]
        case 'animEntity':
          return [at, command.kind]
        case 'setEntityFacing':
          return [at, command.kind, command.facing]
        case 'setEntityFrame':
          return [at, command.kind, command.frame]
        default:
          throw new Error(`unexpected lake command ${command.kind}`)
      }
    })
    const scenario = oracle.openingLake.seeds.indexOf(entry.seed)
    expect(scenario).toBeGreaterThanOrEqual(0)
    expect(await hash(committed)).toBe(lake.program.scenarioHashes[scenario])
    return
  }
  const pose = pondAutoPoses.get(entry.key)
  const actual = await observe(flow, { ...entry, ...(pose ? { milliseconds: pose.windowMs } : {}) })
  if (entry.key === 's004/e83/auto/legacy-002') {
    const target = { scene: 's004', entity: 'e83' }
    const settled = { col: 140, row: 44, height: 0 }
    const face = { kind: 'setEntityFacing', target, facing: 'right' }
    const still = { kind: 'setEntityFrame', target, frame: 0 }
    // L_888–L_890: face right, stop on the last half-step, then reach the L_890 destination.
    expect(actual.trace.slice(0, 4)).toEqual([
      { at: 200, command: face },
      { at: 200, command: still },
      {
        at: 300,
        command: {
          kind: 'moveEntity',
          target,
          to: { col: 139.5, row: 43.5, height: 0 },
          speed: 'slow',
        },
      },
      { at: 500, command: { kind: 'moveEntity', target, to: settled, speed: 'fast' } },
    ])
    // Rebuild the old three-effect lead-in to verify the entire unchanged tail against its oracle.
    const previousTrace = [
      { at: 100, command: face },
      { at: 100, command: still },
      { at: 100, command: { kind: 'moveEntity', target, to: settled, speed: 'slow' } },
      ...actual.trace.slice(4).map((row) => ({ ...row, at: row.at - 400 })),
    ]
    expect(await hash(previousTrace)).toBe(entry.expected)
    expect(actual.cursor?.kind).toBe('completed')
    return
  }
  if (entry.key === 's020/e342/auto/legacy-001') {
    // PAL 4949–4950 advance the position and pose together on each 100 ms world tick.
    const target = { scene: 's020', entity: 'e342' }
    const expected = Array.from({ length: 45 }, (_, index) => {
      const at = (index + 1) * 100
      return [
        { at, command: { kind: 'nudgeEntity', target, dx: 12, dy: -6 } },
        { at, command: { kind: 'animEntity', target } },
      ]
    }).flat()
    expect(actual.trace).toEqual(expected)
    expect(actual.now).toBe(4500)
    expect(actual.cursor?.kind).not.toBe('completed')
    return
  }

  if (!pose) throw new Error(`unclaimed choreography ${entry.key}`)
  const target = { scene: 's016', entity: 'e219' }
  const expected = [
    { at: 0, command: { kind: 'setEntityFacing', target, facing: 'down' } },
    ...pose.frames.map((frame, index) => ({
      at: 100 + index * pose.frameIntervalMs,
      command: { kind: 'setEntityFrame', target, frame },
    })),
  ]
  expect(actual.trace).toEqual(expected)
  expect(actual.now).toBe(pose.elapsedMs)
  expect(actual.cursor?.kind === 'completed').toBe(pose.completes)
})
