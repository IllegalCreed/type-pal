import { expect, test } from 'vitest'
import {
  adaptedKeys,
  brokenRoomForeground,
  changedQ2Autos,
  dingXiulanPatrol,
  dongmeiReturn,
  eastRoomExit,
  envoyDepartures,
  forestFarewell,
  gardenExits,
  governedAutoKeys,
  historicalDeparture,
  historicalRoute,
  innAmbushRetiredAutos,
  innDepartureRetiredAutos,
  innRescueRetiredAutos,
  motionKeys,
  ordinaryRows,
  patrolKeys,
  retiredDongmei,
  retiredPalaceGuideAuto,
  retiredPondSlideAuto,
  retiredQ2Autos,
  retiredRowerAuto,
  retiredYangzhouThiefAuto,
  rowerContinuationAuto,
  suzhouArrivalAutos,
  suzhouDepartures,
  tournamentForeground,
  yueruDeparture,
} from './__tests__/pal-auto-cases.js'
import {
  autos,
  boundedAutoEffects,
  hash,
  observe,
  walkCommands,
} from './__tests__/pal-auto-trace.js'
import motionTransitions from './__tests__/pal-auto-transitions.json' with { type: 'json' }
import monsters from './__tests__/pal-monster-bindings.json' with { type: 'json' }
import { expectDefined } from './defined.js'
import { palAuthorScenes, palScenes } from './pal-scene-fixture.js'
import ledger from './pal-unified-steps-acceptance-ledger.json' with { type: 'json' }
import oracle from './pal-unified-steps-auto-oracle.json' with { type: 'json' }

test('all current scene scripts project to steps with one stage per automatic flow', () => {
  let flows = 0
  for (const scene of palScenes) {
    for (const entity of scene.entities)
      for (const group of [entity.behaviors?.trigger ?? {}, entity.behaviors?.auto ?? {}])
        for (const behavior of Object.values(group)) {
          flows++
          expect(behavior.flow.kind).toBe('stages')
        }
    for (const group of Object.values(scene.hooks ?? {}))
      for (const hook of Object.values(group.variants)) {
        flows++
        expect(hook.flow.kind).toBe('stages')
      }
  }

  expect(flows).toBe(4568)
  for (const flow of autos.values()) expect(flow.stages).toHaveLength(1)
  const text = JSON.stringify(palAuthorScenes)
  for (const retired of ['stateMachine', 'cursorHandoff', 'stopScript', 'commandOutcome'])
    expect(text).not.toContain(`"${retired}"`)
  expect(text).not.toContain('maxIterations')
})

test('the historical address set accounts for every current registration', () => {
  expect(oracle.scenarios).toEqual(
    [1, 17].flatMap((seed) => [false, true].map((environment) => ({ seed, environment }))),
  )
  const historical = new Set(oracle.cases.map(({ key }) => key))
  expect(historical.size).toBe(1314)
  expect(oracle.cases).toHaveLength(historical.size)
  for (const row of oracle.cases) expect(row.hashes, row.key).toHaveLength(oracle.scenarios.length)
  // These addresses still exist but their timing or owner changed.
  const retained = motionTransitions
    .filter((row) => row.currentFlowHash !== null)
    .map((row) => row.key)
  const current = new Set([
    ...[...historical].filter(
      (key) => !retiredQ2Autos.has(key) && !governedAutoKeys.has(key) && key !== yueruDeparture,
    ),
    ...retained,
    dingXiulanPatrol,
    's016/e218/auto/default',
    's048/e797/auto/default',
    's001/e10/auto/leave-bedroom',
    rowerContinuationAuto,
    eastRoomExit,
    dongmeiReturn,
    's250/e4409/auto/legacy-001',
    's252/e4440/auto/legacy-001',
    's252/e4440/auto/post-collision-pursuit',
    ...envoyDepartures.map((entity) => `s007/${entity}/auto/after-inn-question`),
  ])
  expect(current.size).toBe(1217)
  expect(new Set(autos.keys())).toEqual(current)
  const owners = [...ordinaryRows.map((r) => r.key), ...adaptedKeys, ...patrolKeys, ...motionKeys]
  expect(new Set(owners).size).toBe(owners.length)
  expect(owners).toHaveLength(1200)
  const replacements = new Map([
    [rowerContinuationAuto, retiredRowerAuto],
    [dongmeiReturn, retiredDongmei],
  ])
  for (const key of owners) expect(historical.has(replacements.get(key) ?? key), key).toBe(true)
})
test('Migrated foreground scripts keep one-time choreography out of recurring behavior registrations', async () => {
  expect(retiredQ2Autos.size).toBe(oracle.q2.retired.length)
  const recorded = new Set([
    ...oracle.cases.map((row) => row.key),
    ...ledger.primarySource.s231.firstMovement.map(
      ({ entity }) => `s231/${entity}/auto/${entity === 'e4168' ? 'legacy-004' : 'legacy-001'}`,
    ),
  ])
  for (const key of retiredQ2Autos) {
    expect(recorded.has(key), key).toBe(true)
    expect(autos.has(key), key).toBe(false)
  }
  expect(changedQ2Autos.size).toBe(oracle.q2.changed.length)
  for (const [key, binding] of changedQ2Autos) {
    const flow = autos.get(key)
    expect(flow, key).toBeDefined()
    expect(await hash(flow), key).toBe(binding.flowSha256)
    expect(binding.hashes, key).toHaveLength(oracle.scenarios.length)
  }
})

test('转入专门演出的自动动作逐项核旧采样与现行归属', async () => {
  expect(new Set(motionTransitions.map((row) => row.key)).size).toBe(13)
  for (const row of motionTransitions) {
    const previous = oracle.cases.find((entry) => entry.key === row.key)
    expect(row.oldOracleHashes, row.key).toHaveLength(oracle.scenarios.length)
    expect(
      row.oldOracleHashes.every((value) => /^[a-f0-9]{64}$/.test(value)),
      row.key,
    ).toBe(true)
    expect(previous?.hashes, row.key).toEqual(row.oldOracleHashes)
    const current = autos.get(row.key)
    if (row.currentFlowHash === null) expect(current, row.key).toBeUndefined()
    else expect(await hash(expectDefined(current)), row.key).toBe(row.currentFlowHash)
  }
  for (const key of [
    retiredPalaceGuideAuto,
    retiredYangzhouThiefAuto,
    retiredPondSlideAuto,
    yueruDeparture,
    ...innRescueRetiredAutos,
    ...innAmbushRetiredAutos,
    ...innDepartureRetiredAutos,
    ...tournamentForeground,
    ...brokenRoomForeground,
    ...forestFarewell,
    retiredDongmei,
  ]) {
    expect(oracle.cases.find((row) => row.key === key)?.hashes).toHaveLength(
      oracle.scenarios.length,
    )
    expect(autos.has(key)).toBe(false)
  }
})

test.each(
  ledger.removedTerminalWaits.filter(
    (row) => !governedAutoKeys.has(row.key) && !retiredQ2Autos.has(row.key),
  ),
)('settles directly after self state 0 at the generated completion tail: $key', (row) => {
  const flow = autos.get(row.key)
  const stage = flow?.stages.find((value) => value.id === row.stage)
  if (!stage) throw new Error(row.key)
  const arrivalHold = suzhouArrivalAutos.has(row.key)
  if (arrivalHold) expect(stage.body[0]).toEqual({ kind: 'wait', ms: 100 })
  let found = false
  const timing = suzhouDepartures.get(row.key)
  let body = arrivalHold ? stage.body.slice(1) : stage.body
  const exit = gardenExits.get(row.key)
  if (exit) body = historicalRoute(body, exit.length)
  if (timing) {
    const [scene, entity] = row.key.split('/')
    expect(row.sourceOccurrences).toBe(1)
    expect(body.slice(-3)).toEqual([
      { kind: 'wait', ms: 100 },
      { kind: 'setEntityState', state: 0, target: { scene, entity } },
      { kind: 'finishStep', next: { kind: 'complete' } },
    ])
    body = historicalDeparture(body, timing.sourceWaits)
  }
  walkCommands(body, (command, siblings, index, path) => {
    if (JSON.stringify(path) !== JSON.stringify(row.path)) return
    found = true
    const [scene, entity] = row.key.split('/')
    expect(command).toEqual({ target: { scene, entity }, kind: 'setEntityState', state: 0 })
    expect(siblings.slice(index + 1)).toEqual([{ kind: 'finishStep', next: { kind: 'complete' } }])
    expect(row.removedMilliseconds).toBe(100)
  })
  expect(found).toBe(true)
})

// These are the stationary cave encounters from the original L_35624.
// 0x87 advances the animation. The next update executes the reset at L_35625.
const caveGuards = new Map<string, { scene: string; entity: string }>(
  Object.entries(monsters)
    .filter(([scene]) => ['s040', 's041', 's044', 's045'].includes(scene))
    .flatMap(([scene, ids]) =>
      ids.map((entity) => [`${scene}/${entity}/auto/default`, { scene, entity }] as const),
    ),
)

// A trace depends on a seed only if the runner drew a random value and on
// the environment only if it read a non-random condition. Check every stored
// result, reusing an execution solely when its unused inputs differ.
test.each(ordinaryRows)('bounded automatic effects, random decisions and time for $key', async ({
  key,
  hashes,
}) => {
  const flow = expectDefined(autos.get(key))
  const covered = new Set<number>()
  for (const [i, input] of oracle.scenarios.entries()) {
    if (covered.has(i)) continue
    const actual = await observe(flow, input)
    let historicalHash = actual.hash
    const guard = caveGuards.get(key)
    if (guard) {
      // Check all live dispatches before reconstructing the historical
      // 140 ms migration sample. Preserve the actual command and target.
      expect(actual.trace).toEqual(
        Array.from({ length: boundedAutoEffects }, (_, i) => ({
          at: 200 * i,
          command: { kind: 'animEntity', target: guard },
        })),
      )
      historicalHash = await hash(
        actual.trace.map(({ at, command }) => ({ at: (at / 200) * 140, command })),
      )
    }
    const sampled = actual.trace.some((event) => event.chance !== undefined)
    const queried = actual.trace.some((event) => event.condition !== undefined)
    for (const [j, scenario] of oracle.scenarios.entries()) {
      if (sampled && scenario.seed !== input.seed) continue
      if (queried && scenario.environment !== input.environment) continue
      expect(historicalHash, JSON.stringify(scenario)).toBe(hashes[j])
      covered.add(j)
    }
  }
})
