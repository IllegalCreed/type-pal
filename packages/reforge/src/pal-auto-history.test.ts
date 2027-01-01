import { emptyWorldScriptState, type RuntimeCommand } from '@type-pal/content'
import { expect, test } from 'vitest'
import {
  capitalHides,
  capitalRoles,
  capitalTrace,
  capitalWrites,
  checkDirect,
  hallTransitions,
  remainingFlight,
} from './__tests__/pal-auto-capital.js'
import {
  adaptedKeys,
  baiheSamples,
  brokenRoomForeground,
  changedQ2Autos,
  dingXiulanPatrol,
  dongmeiReturn,
  eastRoomExit,
  envoyDepartures,
  forestFarewell,
  gardenExits,
  governedAutoKeys,
  hillsideCalls,
  historicalDeparture,
  historicalRoute,
  innAmbushRetiredAutos,
  innDepartureRetiredAutos,
  innRescueRetiredAutos,
  miaoLakeAutos,
  motionKeys,
  ordinaryRows,
  patrolKeys,
  releasedDeer,
  retiredDongmei,
  retiredPalaceGuideAuto,
  retiredPondSlideAuto,
  retiredQ2Autos,
  retiredRowerAuto,
  retiredYangzhouThiefAuto,
  rowerContinuationAuto,
  sourceAmbientTrace,
  suzhouArrivalAutos,
  suzhouDepartures,
  threeStageCallers,
  tournamentForeground,
  verifyLakeTrace,
  westRoomLights,
  yueruDeparture,
  zhizeForeground,
} from './__tests__/pal-auto-cases.js'
import {
  dandanExit,
  miaoTrace,
  miaoWrites,
  q2Monkey,
  retiredSeeker,
  seekRestart,
} from './__tests__/pal-auto-miao.js'
import { addresses } from './__tests__/pal-auto-miao-source.js'
import {
  decks,
  exitWrites,
  guiyinForeground,
  guiyinTracks,
  king,
  returnTrace,
  stillMonsters,
  templeExit,
  templeForeground,
  templeTracks,
  tombDoors,
} from './__tests__/pal-auto-return.js'
import { shushanTrace } from './__tests__/pal-auto-shushan.js'
import {
  autos,
  boundedAutoEffects,
  hash,
  observe,
  walkCommands,
} from './__tests__/pal-auto-trace.js'
import motionTransitions from './__tests__/pal-auto-transitions.json' with { type: 'json' }
import { resting, yangzhouTrace, yangzhouWrites } from './__tests__/pal-auto-yangzhou.js'
import monsters from './__tests__/pal-monster-bindings.json' with { type: 'json' }
import { expectDefined } from './defined.js'
import { palAuthorScenes, palScene, palScenes, palStageBody } from './pal-scene-fixture.js'
import ledger from './pal-unified-steps-acceptance-ledger.json' with { type: 'json' }
import oracle from './pal-unified-steps-auto-oracle.json' with { type: 'json' }
import { entityAt, validatedBaseEntity } from './runtime-scene-bindings.js'
import { resolveEntityBehavior, selectEntityBehavior } from './script-flow-bindings.js'

// Each historical address still has its own parameterized case. A
// foreground movement must have one owner and no residual auto cursor.
const foregroundWalks = new Set([
  's147/e2409/auto/default',
  's148/e2434/auto/default',
  's158/e2648/auto/legacy-001',
  's158/e2648/auto/legacy-002',
  's158/e2649/auto/legacy-001',
  's159/e2650/auto/legacy-001',
])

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

  // The twelve one-off temple registrations moved into two triggers.
  // The unlocked cemetery staircase now has its own touch trigger.
  expect(templeForeground).toHaveLength(12)
  expect(guiyinForeground).toHaveLength(4)
  expect(
    palStageBody('s064', 'tomb-stairs', 'default', 'initial').some(
      (c) => c.kind === 'loadScene' && c.scene === 's060',
    ),
  ).toBe(true)
  // The Yangzhou desk touch and the resting pose each have a separate entry.
  expect(
    palScene('s081').entities.find((e) => e.id === 'e1518-desk')?.behaviors?.trigger?.default,
  ).toBeDefined()
  const previous = 4565 - templeForeground.length - guiyinForeground.length + 1 + 2
  // One coordinator for the six dancers and a separate revisit hook.
  expect(capitalRoles.size).toBe(39)
  expect(autos.has('s130/e2275/auto/default')).toBe(true)
  expect(palScene('s130').hooks?.onEnter?.variants.revisit).toBeDefined()
  expect(foregroundWalks.size).toBe(6)
  // L28639 now runs in the auto channel so the memory uses world beats.
  expect(autos.has('s193/e3331/auto/default')).toBe(true)
  // e3475 now has one address. e3476 restores its L29228 entry directly.
  expect(autos.has(retiredSeeker)).toBe(false)
  const removedSeeker = 1
  expect(flows).toBe(
    previous - capitalRoles.size - hallTransitions.size + 3 - foregroundWalks.size - removedSeeker,
  )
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
    .filter((row) => row.currentFlowHash !== null && !hallTransitions.has(row.key))
    .map((row) => row.key)
  const current = new Set([
    ...[...historical].filter(
      (key) =>
        !retiredQ2Autos.has(key) &&
        !governedAutoKeys.has(key) &&
        !capitalRoles.has(key) &&
        !foregroundWalks.has(key) &&
        key !== yueruDeparture,
    ),
    ...retained,
    's130/e2275/auto/default',
    's193/e3331/auto/default',
    resting,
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
  expect(current.delete(retiredSeeker)).toBe(true)
  const previous = 1215 - templeForeground.length - guiyinForeground.length - 1
  expect(current.size).toBe(
    previous - capitalRoles.size - hallTransitions.size + 2 - foregroundWalks.size,
  )
  expect(new Set(autos.keys())).toEqual(current)
  const owners = [
    ...ordinaryRows.map((r) => r.key),
    ...adaptedKeys,
    ...patrolKeys,
    ...motionKeys,
    ...templeForeground,
    ...guiyinForeground,
  ]
  expect(new Set(owners).size).toBe(owners.length)
  expect(owners).toHaveLength(1197)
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
    const flow = expectDefined(autos.get(key))
    // Reconstruct the Q2 title only for the two renamed fox idle loops.
    let recordedFlow = q2Monkey(key, flow)
    if (key === 's148/e2436/auto/default' || key === 's165/e2716/auto/default') {
      expect(flow.stages, key).toHaveLength(1)
      const stage = expectDefined(flow.stages[0])
      expect(stage.label, key).toBe('循环播放狐狸精的待机动作')
      recordedFlow = { ...flow, stages: [{ ...stage, label: '持续自动动作' }] }
    }
    expect(await hash(recordedFlow), key).toBe(binding.flowSha256)
    expect(binding.hashes, key).toHaveLength(oracle.scenarios.length)
  }
})

test('转入专门演出的自动动作逐项核旧采样与现行归属', async () => {
  expect(new Set(motionTransitions.map((row) => row.key)).size).toBe(13)
  // Freeze the earlier four-scenario samples independently of current content.
  const capital = oracle.cases.filter(({ key }) => capitalRoles.has(key) || capitalTrace(key))
  expect(capital).toHaveLength(48)
  expect(await hash(capital)).toBe(
    'bb6d2e1b5226ac067381189152c4b702119c9cfe226e6a9070e49bd6e0ce8808',
  )
  const originals = oracle.cases.filter(({ key }) => foregroundWalks.has(key))
  expect(await hash(originals)).toBe(
    'cb07ec58c9e596b37abec58fa11704b738c504236be876a0cb29073fd51db53d',
  )
  expect(ordinaryRows.filter(({ key }) => foregroundWalks.has(key))).toEqual(originals)
  const dancers = motionTransitions.filter(({ key }) => hallTransitions.has(key))
  expect(dancers).toHaveLength(3)
  expect(await hash(dancers)).toBe(
    '3491dae731f52d4da6be3143c3244f2b74e4def092811015f7c076124f87af75',
  )
  for (const row of motionTransitions) {
    const previous = oracle.cases.find((entry) => entry.key === row.key)
    expect(row.oldOracleHashes, row.key).toHaveLength(oracle.scenarios.length)
    expect(
      row.oldOracleHashes.every((value) => /^[a-f0-9]{64}$/.test(value)),
      row.key,
    ).toBe(true)
    expect(previous?.hashes, row.key).toEqual(row.oldOracleHashes)
    const current = autos.get(row.key)
    if (row.currentFlowHash === null || hallTransitions.has(row.key))
      expect(current, row.key).toBeUndefined()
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
    ...zhizeForeground,
    releasedDeer,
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
  if (row.key === 's175/e2898/auto/legacy-001') {
    expect(row).toStrictEqual({
      key: row.key,
      stage: 'initial',
      path: [2],
      sourceOccurrences: 1,
      removedMilliseconds: 100,
    })
    dandanExit()
    return
  }
  if (['s192/e3298/auto/legacy-002', 's192/e3299/auto/legacy-002'].includes(row.key)) {
    expect(row).toStrictEqual({
      key: row.key,
      stage: 'initial',
      path: [9],
      sourceOccurrences: 1,
      removedMilliseconds: 100,
    })
    const stage = expectDefined(autos.get(row.key)?.stages[0])
    expect(stage.id).toBe(row.stage)
    expect(stage.next).toEqual({ kind: 'complete' })
    expect(stage.body).toHaveLength(9)
    expect(stage.body[8]).toEqual({
      kind: 'setEntityState',
      target: { scene: 's192', entity: row.key.split('/')[1] },
      state: 0,
    })
    return
  }
  if (row.key === 's159/e2650/auto/legacy-001') {
    // L23018–19. The two state writes share the last movement tick.
    expect(row).toEqual({
      key: 's159/e2650/auto/legacy-001',
      stage: 'initial',
      path: [4],
      removedMilliseconds: 100,
      sourceOccurrences: 1,
    })
    const body = palStageBody('s159', 'e2650', 'legacy-001', 'initial')
    expect(body[76]?.kind).toBe('sceneTimeline')
    expect(entityLanes(body, 's159', 'e2650').at(-1)?.at(-1)).toStrictEqual({
      atMs: 600,
      body: [{ kind: 'setEntityState', state: 0 }],
    })
    expect(body[77]).toStrictEqual({
      kind: 'setEntityState',
      target: { scene: 's160', entity: 'e2678' },
      state: 2,
    })
    return
  }
  const oldIndex = capitalHides.get(row.key)
  if (oldIndex !== undefined) {
    expect(row).toEqual({
      key: row.key,
      stage: 'initial',
      sourceOccurrences: 1,
      removedMilliseconds: 100,
      path: [oldIndex],
    })
    const { scene, entity, owner, scheme, stage } = expectDefined(capitalRoles.get(row.key))
    const body = palStageBody(scene, owner, scheme, stage)
    if (entity === 'e2214') {
      // L19052 follows the pause after Liu leaves the bedroom.
      const finalShot = body.map((c) => c.kind).lastIndexOf('sceneTimeline')
      expect(finalShot).toBeGreaterThanOrEqual(0)
      expect(body.slice(finalShot + 1, finalShot + 4)).toEqual([
        { kind: 'setPartyFacing', member: 1, facing: 'up' },
        { kind: 'wait', ms: 100 },
        { kind: 'setEntityState', target: { scene, entity }, state: 0 },
      ])
    } else {
      const cues = expectDefined(entityLanes(body, scene, entity).at(-1))
      const hides = cues.filter((c) =>
        c.body.some((q) => q.kind === 'setEntityState' && q.state === 0),
      )
      expect(hides).toEqual([
        { atMs: expectDefined(cues.at(-1)).atMs, body: [{ kind: 'setEntityState', state: 0 }] },
      ])
    }
    return
  }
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
  const write =
    miaoWrites.get(row.key) ??
    exitWrites.get(row.key) ??
    yangzhouWrites.get(row.key) ??
    capitalWrites.get(row.key)
  if (write) {
    expect(row.sourceOccurrences).toBe(1)
    expect(row.path).toEqual([write.previous])
  }
  const location = write ? [write.current] : row.path
  walkCommands(body, (command, siblings, index, path) => {
    if (JSON.stringify(path) !== JSON.stringify(location)) return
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

// The motion oracle starts at a selected flow. Exercise the caller separately:
// an intact flow can still be invisible, unbound, or running before its cue.
interface ActorEntry {
  scene: string
  entity: string
  hidden?: boolean
  initial?: string
  calls?: { body: RuntimeCommand[]; expected: (number | string)[] }[]
}

const alarm = palStageBody('s034', 'e573', 'legacy-001', 'initial')
const ruinedRoom = palStageBody('s037', 'hook', 'legacy-002', 'initial')
const guestRoom = palStageBody('s038', 'hook', 'default', 'initial')
const farewell = palStageBody('s048', 'hook', 'default', 'initial')
const actorEntries: ActorEntry[] = [
  ...[...caveGuards.values()].map((address) => ({ ...address, initial: 'default' })),
  ...['e583', 'e584', 'e585', 'e591'].map((entity) => ({
    scene: 's035',
    entity,
    initial: 'default',
  })),
  ...hillsideCalls.map((key) => {
    const [scene, entity] = key.split('/')
    return { scene: expectDefined(scene), entity: expectDefined(entity), initial: 'default' }
  }),
  {
    scene: 's034',
    entity: 'e576',
    hidden: true,
    calls: [
      { body: palStageBody('s034', 'hook', 'default', 'initial'), expected: [2, 'nudge', 0] },
    ],
  },
  {
    scene: 's034',
    entity: 'e581',
    hidden: true,
    calls: [{ body: alarm, expected: [2, 'track', 'stand-aside'] }],
  },
  ...['e597', 'e598', 'e599'].map((entity) => ({
    scene: 's035',
    entity,
    hidden: true,
    initial: 'default',
    calls: [{ body: alarm, expected: [2] }],
  })),
  ...westRoomLights.map(({ entity }) => ({
    scene: 's036',
    entity,
    initial: 'default',
    calls: [{ body: alarm, expected: ['disabled'] }],
  })),
  { scene: 's037', entity: 'e613', calls: [{ body: ruinedRoom, expected: ['legacy-001'] }] },
  {
    scene: 's037',
    entity: 'e616',
    calls: [{ body: ruinedRoom, expected: ['track', 'track', 'track', 'track', 0] }],
  },
  ...['e617', 'e618', 'e619'].map((entity) => ({
    scene: 's037',
    entity,
    hidden: true,
    calls: [
      {
        body: ruinedRoom,
        expected: entity === 'e618' ? [2, 'track', 'track', 'track', 0] : [2, 'track', 'track', 0],
      },
    ],
  })),
  { scene: 's038', entity: 'e623', calls: [{ body: guestRoom, expected: ['track'] }] },
  {
    scene: 's038',
    entity: 'e624',
    calls: [{ body: guestRoom, expected: ['track', 'leave-room'] }],
  },
  ...['e770', 'e771', 'e772', 'e773'].map((entity) => ({
    scene: 's047',
    entity,
    calls: (entity === 'e771' ? ['initial', 'legacy-002'] : ['initial']).map((stage) => ({
      body: palStageBody('s047', entity, 'default', stage),
      expected: [stage === 'initial' ? 'legacy-001' : 'legacy-002'],
    })),
  })),
  ...['e790', 'e791', 'e792', 'e793', 'e794'].map((entity) => ({
    scene: 's048',
    entity,
    calls: [{ body: farewell, expected: ['track', 0] }],
  })),
]

test.each(actorEntries)('chapter two caller and initial binding at $scene/$entity', (entry) => {
  const target = { scene: entry.scene, entity: entry.entity }
  const actor = validatedBaseEntity(entityAt(palScene(entry.scene), target))
  const world = emptyWorldScriptState()
  const active = () => resolveEntityBehavior(actor, world, target, 'auto')?.behaviorId
  expect(actor.hidden ?? false).toBe(entry.hidden ?? false)
  expect(active()).toBe(entry.initial)
  for (const { body, expected } of entry.calls ?? []) {
    const actual: (number | string)[] = []
    for (const command of body) {
      if (command.kind === 'sceneTimeline') {
        for (const track of command.tracks) {
          if (track.target?.scene === target.scene && track.target.entity === target.entity) {
            expect(track.cues.length).toBeGreaterThan(0)
            actual.push('track')
          }
        }
      }
      if (
        command.kind !== 'setEntityState' &&
        command.kind !== 'nudgeEntity' &&
        command.kind !== 'selectEntityBehavior'
      )
        continue
      if (command.target.scene !== target.scene || command.target.entity !== target.entity) continue
      if (command.kind === 'setEntityState') actual.push(command.state)
      else if (command.kind === 'nudgeEntity') actual.push('nudge')
      else if (command.channel === 'auto') {
        selectEntityBehavior(world, actor, target, 'auto', command.selection)
        actual.push(active() ?? 'disabled')
      }
    }
    expect(actual).toEqual(expected)
  }
})

test('Miao corrections retain the old automatic inputs including Q2 and retired variants', async () => {
  const original9 = ({ key }: { key: string }) => addresses.has(key) || miaoLakeAutos.has(key)
  expect(await hash([oracle.cases.filter(original9), oracle.q2.changed.filter(original9)])).toBe(
    'd491099a184c825220fdddd0fd503c40aba7542440cd72f06a6e4d4710ca92fb',
  )
})

// Keep the content21 samples immutable, including all four results at
// every corrected address. Never bless a new recording as the old oracle.
test('Baihe corrections retain the historical records at the same addresses', async () => {
  const source = oracle.cases.filter((row) => baiheSamples.has(row.key))
  expect(source).toHaveLength(40)
  expect(ordinaryRows.filter((row) => baiheSamples.has(row.key)).map((row) => row.key)).toEqual(
    source.map((row) => row.key),
  )
  expect(await hash(source)).toBe(
    '951fcf4cf9de7a078403964b7b35cea67d97aefaa6a91effee211b5543ee4527',
  )
})

async function baiheTrace(key: string, trace: Awaited<ReturnType<typeof observe>>['trace']) {
  const [scene, entity] = key.split('/')
  return hash(
    trace.map((event) => {
      const cmd = event.command
      if (!cmd) return event
      if (!('target' in cmd)) throw new Error(`Missing automatic action target for ${key}`)
      const { target, ...command } = cmd
      expect(target, key).toEqual({ scene, entity })
      return { ...event, command }
    }),
  )
}

// L10377–L10399. The bounded host accounts one world beat per target.
// In-game geometry and each intervening foot are checked on the real route.
// L10382 follows the left diagonal to (52,36) before the short vertical landing.
const startledDeer = new Map([
  [
    's048/e796/auto/legacy-001',
    [
      [72, 38],
      [72, 36],
    ],
  ],
  [
    's048/e796/auto/legacy-002',
    [
      [52, 36],
      [51, 35],
      [51, 21],
      [59, 21],
      [61, 2],
    ],
  ],
  [
    's048/e796/auto/legacy-003',
    [
      [59, 2],
      [59, -4],
      [72, -4],
    ],
  ],
  [
    's048/e796/auto/legacy-004',
    [
      [72, -3],
      [66, -3],
      [66, -6],
      [62, -6],
      [62, -9],
      [59, -9],
    ],
  ],
])
function deerSample(key: string, points: number[][]) {
  const target = { scene: 's048', entity: 'e796' }
  const expected: unknown[] = points.map(([col, row], i) => ({
    at: i * 100,
    command: {
      kind: 'moveEntity',
      target,
      to: { col, row, height: 0 },
      speed: (key.endsWith('001') ? i === 1 : i === 0 && !key.endsWith('002')) ? 'normal' : 'run',
    },
  }))
  let at = points.length * 100
  const turn = key.endsWith('001')
  if (key.endsWith('002')) {
    // L10384 lands at [61,20] a beat after [59,21], before continuing north.
    at += 100
    expected.splice(
      4,
      1,
      { at: 500, command: { kind: 'nudgeEntity', target, dx: 48, dy: 8 } },
      {
        at: 500,
        command: { kind: 'moveEntity', target, speed: 'run', to: { col: 61, row: 2, height: 0 } },
      },
    )
  }
  if (turn) {
    at += 100
    expected.push(
      { at, command: { kind: 'setEntityFacing', target, facing: 'right' } },
      { at: at + 100, command: { kind: 'setEntityFrame', target, frame: 0 } },
    )
    at += 200
  }
  expected.push({
    at,
    command: {
      kind: 'setEntityTriggerActivation',
      target,
      selection: { kind: 'use', value: { on: 'touch', range: turn ? 3 : 4 } },
    },
  })
  return expected
}

// L36491: the retry returns directly to the half-step. The other branch
// enters L36493, then consumes one tick per retry before L36495.
// L9882–9897. observe accounts one beat for a whole normal move.
// World coordinates and intervening feet are also checked on the route.
function riderSample(first: boolean, seed: number) {
  const target = { scene: 's049', entity: first ? 'e816' : 'e817' }
  const trace: Awaited<ReturnType<typeof observe>>['trace'] = []
  let at = 0
  let count = 0
  const emit = (command: RuntimeCommand) => {
    if (count++ < boundedAutoEffects) trace.push({ at, command })
  }
  const face = (facing: 'left' | 'down') => {
    emit({ kind: 'setEntityFacing', target, facing })
    emit({ kind: 'setEntityFrame', target, frame: 0 })
  }
  const arrive = (col: number, row: number) => {
    emit({ kind: 'moveEntity', target, speed: 'normal', to: { col, row, height: 0 } })
    at += 100
  }
  let random = seed
  while (count < boundedAutoEffects) {
    if (first) {
      face('left')
      if (count >= boundedAutoEffects) break
      at += 100
      random ^= random << 13
      random ^= random >>> 17
      random ^= random << 5
      const result = ((random >>> 0) / 2 ** 32) * 100 < 51
      trace.push({ at, chance: 51, result })
      if (result) continue
      arrive(87, 11)
      arrive(87, 12)
      arrive(97, 12)
      arrive(97, 11)
      at += 100
    } else {
      at += 300
      arrive(87, 9)
      at += 100
      face('down')
      arrive(98, 9)
      at += 100
      face('down')
      at += 100
      face('left')
      arrive(97, 9)
    }
  }
  return trace
}

const zhizeExit = 's056/e938/auto/legacy-003'
function exitSample() {
  const target = { scene: 's056', entity: 'e938' }
  return [
    { at: 100, command: { kind: 'setEntityFacing', target, facing: 'left' } },
    { at: 100, command: { kind: 'setEntityFrame', target, frame: 0 } },
    {
      at: 200,
      command: {
        kind: 'moveEntity',
        target,
        speed: 'normal',
        to: { col: 103, row: 27, height: 0 },
      },
    },
    { at: 400, command: { kind: 'setEntityState', target, state: 0 } },
  ]
}

test('Zhize reports and returns in the foreground, then hands off only the final exit', async () => {
  const target = { scene: 's056', entity: 'e938' }
  const entity = entityAt(palScene('s056'), target)
  const actor = validatedBaseEntity(entity)
  const world = emptyWorldScriptState()
  const active = () => resolveEntityBehavior(actor, world, target, 'auto')?.behaviorId
  expect(active()).toBeUndefined()
  const trigger = entity.behaviors?.trigger?.default
  const { trace } = await observe(expectDefined(trigger).flow, {
    seed: 1,
    environment: false,
    timing: 'interactive',
    effects: 300,
  })
  const actions = trace.flatMap(({ command: c }) =>
    c &&
    'target' in c &&
    typeof c.target === 'object' &&
    'entity' in c.target &&
    c.target.entity === target.entity &&
    c.target.scene === target.scene
      ? [c]
      : [],
  )
  const out = Array.from({ length: 20 }, () => [6, -3])
  const back = Array.from({ length: 8 }, () => [-16, 8])
  expect(actions.flatMap((c) => (c.kind === 'nudgeEntity' ? [[c.dx, c.dy]] : []))).toEqual([
    ...out,
    [8, -4],
    ...back,
  ])
  const switches = actions.filter((c) => c.kind === 'selectEntityBehavior' && c.channel === 'auto')
  const selection = { kind: 'use', value: 'legacy-003' } as const
  expect(switches).toEqual([{ kind: 'selectEntityBehavior', target, channel: 'auto', selection }])
  expect(actions.at(-1)).toBe(switches[0])
  selectEntityBehavior(world, actor, target, 'auto', selection)
  expect(active()).toBe('legacy-003')
})

function chaseSample(seed: number) {
  let at = 0
  const expected: unknown[] = []
  const chance = (percent: number) => {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    const result = ((seed >>> 0) / 2 ** 32) * 100 < percent
    expected.push({ at, chance: percent, result })
    return result
  }
  for (let i = 0; i < boundedAutoEffects; i++) {
    expected.push({ at, command: { kind: 'chasePlayer', range: 24, speed: 4, worldStep: true } })
    at += 100
    if (i + 1 === boundedAutoEffects || chance(91)) continue
    at += 200
    while (chance(81)) at += 100
    at += 200
  }
  return expected
}

// Hash only immutable content-21 inputs, never replacement observations.
// All four stored outcomes of every changed address must still exist.
const mountainSentinels = new Set([
  's101/e1851/auto/default',
  's101/e1857/auto/default',
  's102/e1892/auto/default',
  's102/e1896/auto/default',
  's104/e1932/auto/default',
  's104/e1941/auto/default',
  's104/e1948/auto/default',
])
test('the temple and return corrections retain every historical input', async () => {
  const changed = new Set([
    ...templeForeground,
    ...exitWrites.keys(),
    ...decks,
    ...tombDoors,
    ...stillMonsters,
    king,
    ...threeStageCallers,
  ])
  const source = oracle.cases.filter((row) => changed.has(row.key))
  expect(changed.size).toBe(82)
  expect(source).toHaveLength(changed.size)
  expect(await hash(source)).toBe(
    'fb852620e18d8371ff51bcf7db2892b5fbbf801348b39ebea296943e5edcbcee',
  )
})

function entityLanes(body: readonly RuntimeCommand[], scene: string, entity: string) {
  return body.flatMap((c) =>
    c.kind === 'sceneTimeline'
      ? c.tracks
          .filter((t) => t.target?.scene === scene && t.target.entity === entity)
          .map((track) =>
            track.cues.flatMap((cue) =>
              Array.from({ length: cue.repeat?.count ?? 1 }, (_, index) => ({
                atMs: cue.atMs + index * (cue.repeat?.intervalMs ?? 0),
                body: cue.body,
              })),
            ),
          )
      : [],
  )
}

test('鬼阴坛救治保留旧自动采样，入场揭幕时四人已各走一步', async () => {
  const keys = new Set(['s077/e1488/auto/default', ...guiyinForeground])
  const historical = oracle.cases.filter((row) => keys.has(row.key))
  expect(historical).toHaveLength(5)
  expect(await hash(historical)).toBe(
    'a23c9aed927e22e4e9853d495ea0e91c32e8af591868ddd1e025567f362c562b',
  )
  const enter = palScene('s077').hooks?.onEnter?.variants.default?.flow.stages[0]
  expect(enter?.entry?.reveal).toEqual({ kind: 'fade', outMs: 1200, inMs: 600, color: 'black' })
  const entities = ['e1488', 'e1489', 'e1490', 'e1491']
  expect(enter?.entry?.prepare.slice(5)).toEqual(
    entities.flatMap((entity) => {
      const target = { scene: 's077', entity }
      return [
        { kind: 'nudgeEntity', dx: 6, dy: -3, target },
        { kind: 'setEntityFrame', frame: 1, target },
      ]
    }),
  )
  expect(enter?.next).toEqual({ kind: 'complete' })
})

test.each(guiyinForeground)('救治一次演出逐拍替代 %s', (key) => {
  const id = expectDefined(key.split('/')[1])
  expect(autos.has(key)).toBe(false)
  const body = palStageBody('s077', 'hook', 'default', 'initial')
  expect(entityLanes(body, 's077', id)).toStrictEqual(guiyinTracks.get(key))
})

// Exercise the actual caller. A deleted registration alone cannot prove
// that the actor will ever perform its part of the scene.
test.each(templeForeground)('foreground owner and every scheduled beat replacing %s', (key) => {
  expect(autos.has(key)).toBe(false)
  const [scene, entity] = key.split('/')
  if (!scene || !entity) throw new Error(key)
  const body = palStageBody(scene, scene === 's056' ? 'e941' : 'e958', 'default', 'initial')
  const lanes = entityLanes(body, scene, entity)
  const current = expectDefined(templeTracks.get(key))
  // Only the rescued villagers had separate approach and exit registrations.
  const prefix = `${scene}/${entity}/auto/`
  const paired = templeTracks.has(`${prefix}default`) && templeTracks.has(`${prefix}legacy-001`)
  const actual = !paired ? lanes : key.endsWith('/default') ? lanes.slice(0, -1) : lanes.slice(-1)
  expect(actual, key).toStrictEqual(current)
  if (entity === 'e942') {
    expect(body.at(-1)).toEqual({
      kind: 'selectEntityBehavior',
      channel: 'auto',
      target: { scene, entity },
      selection: { kind: 'use', value: templeExit.split('/')[3] },
    })
  }
})

function checkForegroundWalk(key: string) {
  const [scene, entity] = key.split('/')
  if (!scene || !entity) throw new Error(key)
  expect(autos.has(key)).toBe(false)
  const target = { scene, entity }
  const at = (tick: number, ...body: Record<string, unknown>[]) => ({ atMs: tick * 100, body })
  const turn = (facing: string) => [
    { kind: 'setEntityFacing', facing },
    { kind: 'setEntityFrame', frame: 0 },
  ]
  const step = (dx: number, dy: number) => [{ kind: 'nudgeEntity', dx, dy }, { kind: 'animEntity' }]
  const walk = (first: number, count: number, dx: number, dy: number) =>
    Array.from({ length: count }, (_, i) => at(first + 2 * i, ...step(dx, dy)))
  const clear = { kind: 'clearDialog' }
  const wait = (ms: number) => ({ kind: 'wait', ms })
  if (scene === 's147' || scene === 's148') {
    const door = scene === 's148'
    const body = door
      ? palStageBody(scene, 'e2429', 'legacy-001', 'initial')
      : palStageBody(scene, 'e2407', 'default', 'initial')
    const index = door ? 4 : 35
    const first = body[index]
    if (first?.kind !== 'sceneTimeline') throw new Error(key)
    expect(first.tracks.map((t) => t.target)).toEqual([target, undefined])
    const nudge = door
      ? { kind: 'nudgeParty', dx: 8, dy: 4, facing: 'right' }
      : { kind: 'nudgeParty', dx: -4, dy: -2, facing: 'left' }
    expect(first.tracks[1]?.cues).toStrictEqual([
      { ...at(door ? 6 : 10, nudge), repeat: { count: door ? 7 : 3, intervalMs: 100 } },
      at(13, nudge, { kind: 'setPartyFacing', facing: 'left' }),
    ])
    expect(body[door ? 0 : 33]).toStrictEqual({ kind: 'setEntityState', target, state: 1 })
    const lanes = entityLanes(body, scene, entity)
    if (!door) {
      // L23503–07, the first pose holds for three ticks before the walk.
      expect(body[34]).toStrictEqual({ kind: 'ditherScreen', ms: 720 })
      expect(lanes).toStrictEqual([[at(3, ...turn('up')), ...walk(7, 7, 4, -2)]])
      return
    }
    // L23617 selects L23297. L23288–93 only advance during the holds.
    expect(palStageBody(scene, 'e2433', 'default', 'initial').at(-1)).toStrictEqual({
      kind: 'selectEntityBehavior',
      target: { scene, entity: 'e2429' },
      channel: 'trigger',
      selection: { kind: 'use', value: 'legacy-001' },
    })
    expect(body[3]).toStrictEqual(clear)
    expect(body.slice(5, 7)).toStrictEqual([
      wait(100),
      { kind: 'setPartyFacing', member: 1, facing: 'left' },
    ])
    expect(body[7]?.kind).toBe('sceneTimeline')
    expect(body.slice(8, 10)).toStrictEqual([
      wait(700),
      { kind: 'setEntityState', target, state: 0 },
    ])
    expect(lanes).toStrictEqual([
      walk(2, 7, -8, 4),
      [at(1, ...step(-8, 4)), at(3, ...turn('left')), ...walk(7, 2, -8, -4)],
    ])
    return
  }
  if (scene === 's159') {
    // L23017 pauses across two conversations before the final hide.
    const body = palStageBody(scene, entity, 'legacy-001', 'initial')
    for (const i of [51, 72, 76]) {
      expect(body[i - 1]).toStrictEqual(clear)
      expect(body[i]?.kind).toBe('sceneTimeline')
    }
    expect(entityLanes(body, scene, entity)).toStrictEqual([
      [at(2, ...turn('left'), ...step(-8, -4)), ...walk(4, 21, -8, -4)],
      walk(1, 4, -8, -4),
      [...walk(2, 2, -8, -4), at(6, { kind: 'setEntityState', state: 0 })],
    ])
    expect(entityLanes(body, scene, 'e2651')).toStrictEqual([
      [at(20, ...turn('up')), at(24, ...turn('left')), at(36, ...turn('right'))],
    ])
    return
  }
  const body = palStageBody('s158', 'hook', 'legacy-001', 'initial')
  const lanes = entityLanes(body, scene, entity)
  if (entity === 'e2649') {
    // L23257 activates L23286 alongside the last part of L23281.
    const last = body[39]
    if (last?.kind !== 'sceneTimeline') throw new Error(key)
    expect(last.tracks.map((t) => t.target?.entity)).toEqual(['e2648', entity])
    const move = (dx: number, dy: number) => ({ kind: 'nudgeEntity', dx, dy })
    expect(lanes).toStrictEqual([
      [3, 4, 5, 6, 7].map((tick) => at(tick, tick === 7 ? move(8, 4) : move(6, 3))),
    ])
    return
  }
  expect(lanes).toHaveLength(3)
  if (key.endsWith('legacy-001')) {
    expect(palStageBody('s159', 'e2650', 'legacy-001', 'initial').at(-2)).toStrictEqual({
      kind: 'selectSceneHooks',
      scene,
      selection: { onEnter: { kind: 'use', value: 'legacy-001' } },
    })
    expect(lanes[0]).toStrictEqual(walk(2, 12, -4, 2))
  } else {
    expect(lanes.slice(1)).toStrictEqual([
      [at(1, ...turn('left'), ...step(-4, -2)), ...walk(3, 7, -4, -2)],
      walk(2, 4, -4, -2),
    ])
  }
  for (const i of key.endsWith('legacy-001') ? [13] : [33, 39]) {
    expect(body[i - 1]).toStrictEqual(clear)
    expect(body[i]?.kind).toBe('sceneTimeline')
    expect(body[i + 1]).toStrictEqual(wait(i === 39 ? 200 : 100))
  }
}

// A trace depends on a seed only if the runner drew a random value and on
// the environment only if it read a non-random condition. Check every stored
// result, reusing an execution solely when its unused inputs differ.
test.each([
  ...ordinaryRows,
  { key: resting, hashes: [] },
])('bounded automatic effects, random decisions and time for $key', async ({ key, hashes }) => {
  if (key === retiredSeeker) return seekRestart()
  if (foregroundWalks.has(key)) return checkForegroundWalk(key)
  const role = capitalRoles.get(key)
  if (role) {
    expect(autos.has(key)).toBe(false)
    const { scene, entity, owner, scheme, stage, lane, tracks, total } = role
    const body = palStageBody(scene, owner, scheme, stage)
    const lanes = entityLanes(body, scene, entity)
    expect(lanes, key).toHaveLength(total)
    expect(lanes.slice(lane, lane + tracks.length), key).toStrictEqual(tracks)
    checkDirect(body, scene, entity)
    if (entity === 'e2376') {
      for (const [step, expected] of remainingFlight) {
        const next = palStageBody(scene, owner, scheme, step)
        expect(entityLanes(next, scene, entity)).toStrictEqual([expected])
      }
    }
    return
  }
  const flow = expectDefined(autos.get(key))
  const lake = miaoLakeAutos.get(key)
  if (lake) {
    // The trace check rejects any environment read. Each seed therefore
    // covers both environment variants for this historical address.
    for (const input of oracle.scenarios) {
      if (input.environment) continue
      const actual = await observe(flow, input)
      await verifyLakeTrace(key, lake, input.seed, actual.trace)
    }
    return
  }
  const covered = new Set<number>()
  for (const [i, input] of oracle.scenarios.entries()) {
    if (covered.has(i)) continue
    const actual = await observe(flow, input)
    const local =
      capitalTrace(key) ??
      yangzhouTrace(key, input.seed) ??
      shushanTrace(key, input.seed) ??
      miaoTrace(key, input.seed)
    if (local) {
      expect(actual.trace, JSON.stringify(input)).toStrictEqual(local.trace)
      if ('now' in local) {
        expect(actual.now, key).toBe(local.now)
        expect(actual.cursor?.kind, key).toBe('completed')
      } else expect(actual.effects === boundedAutoEffects || actual.now >= 30000, key).toBe(true)
      continue
    }
    const finite = returnTrace(key)
    if (finite) {
      expect({ trace: actual.trace, now: actual.now }, key).toStrictEqual(finite)
      expect(actual.cursor?.kind, key).toBe('completed')
      continue
    }
    if (threeStageCallers.includes(key)) {
      expect(actual.trace, key).toStrictEqual(sourceAmbientTrace('three-stage', input.seed))
      continue
    }
    if (key === 's083/e1572/auto/default') {
      // L35630 sets both values on a single tick. The next tick resets
      // the cursor at L35631. The archived split 100/140 ms clock was wrong.
      const target = { scene: 's083', entity: 'e1572' }
      expect(actual.trace, key).toStrictEqual(
        Array.from({ length: boundedAutoEffects }, (_, i) => ({
          at: Math.floor(i / 2) * 200,
          command:
            i % 2 === 0
              ? { kind: 'setEntityFacing', target, facing: 'up' }
              : { kind: 'setEntityFrame', target, frame: 0 },
        })),
      )
      continue
    }
    if (key === king) {
      expect(actual.trace, key).toStrictEqual(
        Array.from({ length: boundedAutoEffects }, (_, i) => ({
          at: i * 100,
          command: { kind: 'animEntity', target: { scene: 's059', entity: 'e1048' } },
        })),
      )
      continue
    }
    if (key === zhizeExit || key === 's049/e816/auto/default' || key === 's049/e817/auto/default') {
      const expected =
        key === zhizeExit ? exitSample() : riderSample(key === 's049/e816/auto/default', input.seed)
      expect(actual.trace, JSON.stringify(input)).toStrictEqual(expected)
      continue
    }
    const patrol = startledDeer.get(key)
    const corrected = patrol
      ? deerSample(key, patrol)
      : key === 's049/e831/auto/default'
        ? chaseSample(input.seed)
        : undefined
    // These registrations have a source-derived command vector for every
    // scenario, including addresses, branch results and dispatch times.
    if (corrected) {
      expect(actual.trace, JSON.stringify(input)).toStrictEqual(corrected)
      continue
    }
    const source = baiheSamples.get(key)
    let observedHash = actual.hash
    // L35624 animates, then L35625 spends a beat resetting the loop.
    const guard =
      key === 's052/e897/auto/default' || stillMonsters.has(key) || mountainSentinels.has(key)
        ? { scene: key.split('/')[0], entity: key.split('/')[1] }
        : caveGuards.get(key)
    if (source) observedHash = await baiheTrace(key, actual.trace)
    else if (guard) {
      // Check all live dispatches before reconstructing the historical
      // 140 ms migration sample. Preserve the actual command and target.
      expect(actual.trace).toEqual(
        Array.from({ length: boundedAutoEffects }, (_, i) => ({
          at: 200 * i,
          command: { kind: 'animEntity', target: guard },
        })),
      )
      observedHash = await hash(
        actual.trace.map(({ at, command }) => ({ at: (at / 200) * 140, command })),
      )
    }
    const sampled = actual.trace.some((event) => event.chance !== undefined)
    const queried = actual.trace.some((event) => event.condition !== undefined)
    for (const [j, scenario] of oracle.scenarios.entries()) {
      if (sampled && scenario.seed !== input.seed) continue
      if (queried && scenario.environment !== input.environment) continue
      const expected = source ? expectDefined(source.get(scenario.seed)) : hashes[j]
      expect(observedHash, JSON.stringify(scenario)).toBe(expected)
      covered.add(j)
    }
  }
})
