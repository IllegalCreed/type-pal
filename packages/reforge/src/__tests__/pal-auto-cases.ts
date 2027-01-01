import type { RuntimeCommand } from '@type-pal/content'
import { expect } from 'vitest'
import oracle from '../pal-unified-steps-auto-oracle.json' with { type: 'json' }
import { guiyinForeground, templeForeground } from './pal-auto-return.js'
import { hash, type observe } from './pal-auto-trace.js'
import motionTransitions from './pal-auto-transitions.json' with { type: 'json' }
export const retiredPalaceGuideAuto = 's019/e270/auto/legacy-001'
export const retiredYangzhouThiefAuto = 's093/e1759/auto/legacy-001'
export const duetCallers = ['s006/e168/auto/default', 's007/e173/auto/default']
export const threeStageCallers = [
  's061/e1179/auto/default',
  's063/e1206/auto/default',
  's064/e1221/auto/default',
]
// SSS 38622–38639, 38641–38656 38658–38672 and 38733–38740, PAL_RunAutoScript and the original 10 fps world clock.
// An authored branch can run immediately; the source only advances free of
// charge on a nonzero jump, so compare both draw and sound clocks.
export function sourceAmbientTrace(
  source: 'duet' | 'three-stage' | 'night' | 'mountain',
  seed: number,
  milliseconds = 30_000,
  effectLimit = 90,
): Record<string, unknown>[] {
  const start =
    source === 'mountain' ? 38733 : source === 'duet' ? 38641 : source === 'night' ? 38622 : 38658
  const opcodes =
    source === 'mountain'
      ? ([
          [6, 8],
          [71, 80],
          [9, 16],
          [6, 40, 38733],
          [6, 5],
          [71, 74],
          [9, 8],
          [2, 38733],
        ] as const)
      : source === 'duet'
        ? ([
            [9, 8],
            [71, 66],
            [6, 60, 38648],
            [9, 6],
            [6, 20],
            [71, 66],
            [9, 8],
            [6, 8],
            [6, 33, 38641],
            [9, 20],
            [71, 73],
            [9, 20],
            [6, 70, 38641],
            [71, 73],
            [6, 2],
            [2, 38641],
          ] as const)
        : source === 'night'
          ? ([
              [9, 20],
              [71, 52],
              [9, 10],
              [6, 8],
              [6, 50, 38634],
              [71, 53],
              [9, 15],
              [6, 50, 38637],
              [6, 4],
              [71, 53],
              [9, 10],
              [6, 8],
              [71, 52],
              [9, 30],
              [6, 6],
              [71, 53],
              [6, 3],
              [2, 38622],
            ] as const)
          : ([
              [9, 20],
              [6, 6],
              [71, 60],
              [9, 15],
              [6, 50, 38666],
              [6, 10],
              [71, 61],
              [9, 12],
              [6, 10],
              [71, 62],
              [9, 20],
              [6, 4],
              [6, 30, 38662],
              [6, 2],
              [2, 38658],
            ] as const)
  const trace: Record<string, unknown>[] = []
  let ip = start
  let at = 0
  let effects = 0
  let random = seed
  while (at < milliseconds && effects < effectLimit) {
    const row = opcodes[ip - start]
    if (!row) throw new Error(`unexpected source entry ${ip}`)
    const [opcode, operand] = row
    if (opcode === 6) {
      random ^= random << 13
      random ^= random >>> 17
      random ^= random << 5
      const roll = 1 + Math.floor(((random >>> 0) / 2 ** 32) * 100)
      // Only L38629 branches out of the inner loop on the jump.
      // Reforge draws for the exit edge (51 of 100 outcomes) there.
      const exit = ip === 38629
      const chance = exit ? 101 - operand : operand - 1
      const result = roll <= chance
      trace.push({ at, chance, result })
      if (result !== exit) ip++
      else if (row[2]) {
        ip = row[2]
        continue
      }
    } else if (opcode === 9) {
      at += operand * 100
      ip++
      continue
    } else if (opcode === 71) {
      trace.push({
        at,
        command: { kind: 'playSound', asset: `sound.pal.${String(operand).padStart(3, '0')}` },
      })
      effects++
      ip++
    } else {
      ip = operand
    }
    at += 100
  }
  return trace
}

export const retiredQ2Autos = new Set(oracle.q2.retired)
export const changedQ2Autos = new Map(oracle.q2.changed.map((row) => [row.key, row]))
export const miaoDepartures = [
  { entity: 'e59', auto: 'c8-9013d2e11d8c', firstMoveMs: 300, steps: [5, 9, 1] },
  { entity: 'e60', auto: 'c8-460397709cd4', firstMoveMs: 200, steps: [5, 13] },
  { entity: 'e61', auto: 'c8-714c2db7894a', firstMoveMs: 500, steps: [4, 9, 1, 2] },
]
// The original L_3969 slow walk advances a quarter grid cell every other eligible tick.
export const envoyDepartures = ['e171', 'e172']
export const retiredWeddingAutos = ['s020/e344/auto/legacy-001', 's020/e344/auto/default']
export const retiredRowerAuto = 's005/e117/auto/legacy-001'
export const retiredPondSlideAuto = 's016/e220/auto/default'
export const rowerContinuationAuto = 's005/e117/auto/row-away'
export const dingXiulanPatrol = 's008/e177/auto/default'
export const suzhouArrivalAutos = new Set(['s021/e405/auto/default', 's021/e406/auto/default'])
export const jinyuanForeground = ['s026/e505/auto/default', 's026/e509/auto/legacy-001']
export const tournamentForeground = [
  's034/e576/auto/default',
  's034/e576/auto/legacy-001',
  's038/e623/auto/default',
  's038/e624/auto/default',
]
export const eastRoomExit = 's038/e624/auto/leave-room'
export const retiredDongmei = 's034/e581/auto/default'
export const dongmeiReturn = 's034/e581/auto/stand-aside'
export const gardenPatrol = 's035/e591/auto/default'
export const westRoomLights = [
  { entity: 'e604', first: 3 },
  { entity: 'e605', first: 1 },
  { entity: 'e606', first: 2 },
]
// The seven entrances and exits at L8857–9002 now belong to the room hook.
// L10728 begins one finite procession after the invitation.
export const forestFarewell = [790, 791, 792, 793, 794].map((id) => `s048/e${id}/auto/default`)
export const brokenRoomForeground = [
  's037/e616/auto/legacy-001',
  's037/e616/auto/legacy-002',
  's037/e617/auto/default',
  's037/e617/auto/legacy-001',
  's037/e618/auto/default',
  's037/e618/auto/legacy-001',
  's037/e619/auto/default',
]
// L9077–9090. Residual pixels for the last 0x10 step on each leg.
export const gardenExits = new Map<string, [number, number][]>([
  [
    's035/e597/auto/default',
    [
      [0, 0],
      [4, -2],
      [4, 2],
    ],
  ],
  [
    's035/e598/auto/default',
    [
      [4, -2],
      [0, 0],
    ],
  ],
  [
    's035/e599/auto/default',
    [
      [-2, 1],
      [2, 1],
      [-2, 1],
      [2, 1],
    ],
  ],
])
// The last 0x10 stride in the den is a 6 by 3 pixel step or its remainder.
// Unlike the garden actors these four turn, stand and become interactive.
export const denFlights = new Map<string, [number, number][]>([
  [
    's047/e770/auto/legacy-001',
    [
      [-4, 2],
      [-2, -1],
      [0, 0],
      [0, 0],
      [0, 0],
    ],
  ],
  [
    's047/e771/auto/legacy-001',
    [
      [-2, -1],
      [0, 0],
      [0, 0],
    ],
  ],
  // L_9630–9642 start at (752, 1016). Each leg spends its final
  // 6 × 3 stride on the same tick as any remaining pixel correction.
  [
    's047/e771/auto/legacy-002',
    [
      [4, -2],
      [2, 1],
      [-4, 2],
      [2, 1],
      [0, 0],
      [4, 2],
      [0, 0],
      [0, 0],
      [0, 0],
      [-4, -2],
      [-2, 1],
      [0, 0],
      [0, 0],
    ],
  ],
  [
    's047/e772/auto/legacy-001',
    [
      [2, -1],
      [0, 0],
      [-2, 1],
      [0, 0],
    ],
  ],
  [
    's047/e773/auto/legacy-001',
    [
      [-2, -1],
      [-4, 2],
      [-2, -1],
    ],
  ],
])
export const roomLamp = 's037/e613/auto/legacy-001'
export const hillsideCalls = ['s039/e634/auto/default', 's042/e695/auto/default']
export const motionKeys = new Set([
  ...gardenExits.keys(),
  ...denFlights.keys(),
  roomLamp,
  ...hillsideCalls,
  dongmeiReturn,
  gardenPatrol,
  ...westRoomLights.map(({ entity }) => `s036/${entity}/auto/default`),
])
export const yueruDeparture = 's021/e397/auto/legacy-001'
export const innRescueRetiredAutos = [
  's001/e25/auto/legacy-001',
  's001/e26/auto/legacy-001',
  's001/e25/auto/legacy-002',
  's001/e26/auto/legacy-002',
]
export const innAmbushRetiredAutos = ['s003/e56/auto/legacy-005', 's003/e56/auto/legacy-001']
export const innDepartureRetiredAutos = [
  's002/e38/auto/legacy-001',
  's003/e56/auto/legacy-002',
  's003/e56/auto/legacy-003',
  's003/e56/auto/legacy-004',
  's003/e68/auto/legacy-001',
]
export const releasedDeer = 's048/e796/auto/legacy-007'
// L11221 and L11223 are the foreground announcement and return. Only
// L11225 remains active after the player regains control.
export const zhizeForeground = ['s056/e938/auto/legacy-001', 's056/e938/auto/legacy-002']
const openingForegroundAutos = [
  ...zhizeForeground,
  ...templeForeground,
  ...guiyinForeground,
  releasedDeer,
  ...retiredWeddingAutos,
  ...jinyuanForeground,
  ...tournamentForeground,
  ...brokenRoomForeground,
  ...forestFarewell,
  retiredDongmei,
  retiredRowerAuto,
  retiredPondSlideAuto,
  ...miaoDepartures.map(({ entity, auto }) => `s003/${entity}/auto/${auto}`),
  ...innRescueRetiredAutos,
  ...innAmbushRetiredAutos,
  ...innDepartureRetiredAutos,
]
type LakeAuto = { entity: string; program: (typeof oracle.openingLake.programs)[number] }

// One oracle for the original lake and later callers using the same programs.
// A sampled address belongs to one suite even when it shares this projection.
export async function verifyLakeTrace(
  key: string,
  lake: LakeAuto,
  seed: number,
  trace: Awaited<ReturnType<typeof observe>>['trace'],
) {
  expect(trace.some((row) => row.condition !== undefined)).toBe(false)
  const committed = trace.map(({ at, command, chance, result }) => {
    if (!command) return [at, 'chance', chance, result]
    if (!('target' in command)) throw new Error(`unexpected lake command ${command.kind}`)
    expect(command.target).toEqual({ scene: key.split('/')[0], entity: lake.entity })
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
  const scenario = oracle.openingLake.seeds.indexOf(seed)
  expect(scenario).toBeGreaterThanOrEqual(0)
  expect(await hash(committed)).toBe(lake.program.scenarioHashes[scenario])
}

export const openingLakeAutos = new Map<string, LakeAuto>(
  oracle.openingLake.programs.flatMap((program) =>
    program.entities.map((entity) => [`s019/${entity}/auto/default`, { entity, program }] as const),
  ),
)
// The three garden fish use the same SSS programs as the island lake.
for (const [entity, entry] of [
  ['e583', 35725],
  ['e584', 35799],
  ['e585', 35799],
] as const) {
  const program = oracle.openingLake.programs.find((row) => row.entry === entry)
  if (!program) throw new Error(`missing SSS program ${entry}`)
  openingLakeAutos.set(`s035/${entity}/auto/default`, { entity, program })
}
export const miaoLakeAutos = new Map<string, LakeAuto>()
// L35725/35799 use the same original commands and landing clocks as
// the lake. Keep both seeds and assert the actual owner on every write.
for (const [entry, keys] of [
  [
    35725,
    [
      's176/e2932/auto/default',
      's176/e2934/auto/default',
      's176/e2936/auto/default',
      's176/e2940/auto/default',
      's176/e2942/auto/default',
      's186/e3138/auto/default',
      's186/e3140/auto/default',
      's186/e3142/auto/default',
      's186/e3144/auto/default',
    ],
  ],
  [
    35799,
    [
      's176/e2933/auto/default',
      's176/e2935/auto/default',
      's176/e2937/auto/default',
      's176/e2938/auto/default',
      's176/e2939/auto/default',
      's176/e2941/auto/default',
      's176/e2943/auto/default',
      's186/e3139/auto/default',
      's186/e3141/auto/default',
      's186/e3143/auto/default',
    ],
  ],
] as const) {
  const program = oracle.openingLake.programs.find((p) => p.entry === entry)
  if (!program) throw new Error(`missing lake oracle ${entry}`)
  for (const key of keys) {
    const entity = key.split('/')[1]
    if (!entity) throw new Error(key)
    miaoLakeAutos.set(key, { entity, program })
  }
}
export const governedAutoKeys = new Set([
  ...openingForegroundAutos,
  ...motionTransitions.map((row) => row.key),
  // The original chance gate and patrol ticks supersede the migrated trace.
  dingXiulanPatrol,
  // The foreground ferry now owns the rider handoff in pal-boat-motion-shell.test.ts.
  's005/e116/auto/default',
  's016/e218/auto/default',
  's016/e218/auto/legacy-001',
  // The real trap host in pal-deer-trap.test.ts verifies consumption and re-entry.
  's048/e797/auto/default',
  // pal-world-waits.test.ts checks the foreground guide movement.
  retiredPalaceGuideAuto,
  // Q2 scripted defeat: actual flight now belongs to the e1759 trigger.
  retiredYangzhouThiefAuto,
])
// The frozen host budgets 100 ms per move, independent of its distance. The
// three original routes only wait for scripted holds and the final hide tick.
export const suzhouDepartures = new Map([
  [
    's034/e575/auto/legacy-001', // L_9027–9029: start next beat, turn without a pause.
    { sourceWaits: [100, 100], dispatch: [100, 200, 400] },
  ],
  [
    's024/e466/auto/legacy-001', // L_7541–7552: face left, stand, hold three beats.
    {
      sourceWaits: [100, 100, 100, 100, 100, 320, 100, 100, 100, 100, 100],
      dispatch: [0, 100, 200, 300, 500, 500, 800, 900, 1000, 1100, 1200, 1400],
    },
  ],
  [
    's024/e467/auto/legacy-001', // L_7554–7564: four beats, six beats, then run.
    {
      sourceWaits: [100, 100, 100, 360, 440, 100, 100, 100],
      dispatch: [0, 100, 200, 300, 800, 1500, 1600, 1700, 1900],
    },
  ],
  [
    's029/e536/auto/legacy-001', // L_7492–7495: three consecutive runs.
    { sourceWaits: [100, 100, 100], dispatch: [0, 100, 200, 400] },
  ],
])

// Undo each same-tick residual to recover the original full destination.
// The historical trace and terminal-wait path must still identify that route.
export function historicalRoute(body: RuntimeCommand[], legs: number, restoreInteraction = false) {
  const original: RuntimeCommand[] = []
  for (const command of body) {
    if (command.kind !== 'nudgeEntity') {
      original.push(structuredClone(command))
      continue
    }
    const prior = original.at(-1)
    if (prior?.kind !== 'moveEntity') throw new Error('detached final step')
    prior.to.col += command.dx / 32 + command.dy / 16
    prior.to.row += command.dy / 16 - command.dx / 32
  }
  if (!restoreInteraction) return historicalDeparture(original, Array(legs).fill(100))
  const previous = historicalDeparture(original, Array(legs + 2).fill(100))
  previous.splice(-1, 0, { kind: 'wait', ms: 100 })
  return previous
}

export function historicalDeparture(body: RuntimeCommand[], sourceWaits: number[]) {
  const effects = body.filter((command) => command.kind !== 'wait')
  expect(effects).toHaveLength(sourceWaits.length + 2)
  const previous: RuntimeCommand[] = []
  for (const [index, command] of effects.entries()) {
    // Preserve the original JSON property order for the two L_7545 commands.
    if (command.kind === 'setEntityFacing')
      previous.push({ facing: command.facing, kind: command.kind, target: command.target })
    else if (command.kind === 'setEntityFrame')
      previous.push({ frame: command.frame, kind: command.kind, target: command.target })
    else previous.push(command)
    const ms = sourceWaits[index]
    if (ms !== undefined) previous.push({ kind: 'wait', ms })
  }
  return previous
}

// L_5582–L_5586 resumes from the held frame3 on the next exploration beat.
export const pondAutoPoses = new Map([
  [
    's016/e219/auto/default',
    {
      frames: [0, 1, 2, 3, 0, 1, 2, 3],
      frameIntervalMs: 100,
      windowMs: 900,
      elapsedMs: 900,
      completes: false,
    },
  ],
  [
    's016/e219/auto/legacy-001',
    {
      frames: [4, 5, 6, 7, 8, 9, 10],
      frameIntervalMs: 200,
      windowMs: 1500,
      elapsedMs: 1400,
      completes: true,
    },
  ],
])

export const streetAutos = new Set([
  's022/e408/auto/default',
  's022/e409/auto/default',
  's023/e425/auto/default',
  's023/e427/auto/default',
  's023/e434/auto/default',
  's025/e482/auto/default',
  's028/e524/auto/default',
])

export const patrolKeys = new Set([
  ...streetAutos,
  's022/e410/auto/default',
  's022/e411/auto/default',
  's023/e460/auto/default',
  's023/e425/auto/legacy-001',
  's025/e480/auto/default',
  's023/e429/auto/default',
])
export const adaptedKeys = new Set([
  ...suzhouDepartures.keys(),
  ...suzhouArrivalAutos,
  ...openingLakeAutos.keys(),
  ...pondAutoPoses.keys(),
  rowerContinuationAuto,
  yueruDeparture,
  's004/e83/auto/legacy-002',
  's020/e342/auto/legacy-001',
])

// Each sampled address has one current owner. The two duet callers
// use the original sound clock, and retired motions have separate checks.
const activeRows = oracle.cases.flatMap((row) => {
  if (
    (governedAutoKeys.has(row.key) && row.key !== retiredRowerAuto) ||
    retiredQ2Autos.has(row.key) ||
    duetCallers.includes(row.key)
  )
    return []
  const key = row.key === retiredRowerAuto ? rowerContinuationAuto : row.key
  const hashes = changedQ2Autos.get(row.key)?.hashes ?? row.hashes
  return [{ key, hashes }]
})
export const ordinaryRows = activeRows.filter(
  (row) => !adaptedKeys.has(row.key) && !patrolKeys.has(row.key) && !motionKeys.has(row.key),
)
export function scenariosFor(key: string) {
  const row = activeRows.find((row) => row.key === key)
  if (!row) throw new Error(`missing sample ${key}`)
  return oracle.scenarios.map(({ seed, environment }, i) => {
    const expected = row.hashes[i]
    if (!expected) throw new Error(`missing sample ${key} at index ${i}`)
    return { key, seed, environment, expected }
  })
}

export type AutoCase = ReturnType<typeof scenariosFor>[number]

// Independent samples from the PAL automatic programs, keyed by start IP.
// One command costs 100 ms, plus a 100 ms movement slot for the bounded host.
// Advance/reset costs 40 ms. 0x09 adds 100 + 40 * operand to the prior wait.
// 0x06 retries only the preceding gesture. Both outcomes consume one beat.
// L36205 instead holds the four poses for 300/300/400/300 ms (037).
// Identical programs share a trace only after checking every target address.
// See scripts/e2e/baihe-ambient.test.mjs for the full circuit including tails
// beyond the 90-effect sample. These digests cover all dispatch times,
// commands, chance thresholds and branch outcomes for seeds 1 and 17.
export const baiheSamples = new Map<string, ReadonlyMap<number, string>>()
function sourceSample(actors: Record<string, number[]>, one: string, seventeen: string) {
  const samples = new Map([
    [1, one],
    [17, seventeen],
  ])
  for (const [scene, ids] of Object.entries(actors))
    for (const id of ids) baiheSamples.set(`${scene}/e${id}/auto/default`, samples)
}
// L_36205
sourceSample(
  { s048: [795] },
  'c4271a5fb5aa6d823f7fb1120cdaa3cd0e8cb60904d17ed2c6762c82f7bffa21',
  'c4271a5fb5aa6d823f7fb1120cdaa3cd0e8cb60904d17ed2c6762c82f7bffa21',
)
// L_36235
sourceSample(
  { s049: [822] },
  'b6e9e242e8c01a45b5b5de271028287aa0c4efad661bcc57cd035ddf2f9ab135',
  '60fa7a68069da3a5012cfd7f7d1ad1de16e1ab070bddf75518197f4f7e08342e',
)
// L_36252
sourceSample(
  { s049: [823, 826], s206: [3489, 3491] },
  '7f3ef22d08f632d18ef9590b0fbd22ff877dd3a0a0ad0d2a51e4a34861c0ab38',
  '4a6fbbc39f4560190e7d2710787fb5348b8edc3885bb22b6c757f81c4b20a66e',
)
// L_36275
sourceSample(
  { s049: [821, 824], s206: [3492] },
  'e0196d3d0040b99752c3f61286813d180375d19e6badbc38a9920681298f68e0',
  'e92d51ba8da989d5e83830afeb9e886dda7e67c9bc94eebd53d1f35a06845d9c',
)
// Flying actors (L35858 and L35931) retry on the decision tick. A
// successful step dispatches one beat before its visible landing.
// Nudge and animation occupy the same beat. The final reset costs one.
// L_35858
sourceSample(
  {
    s049: [840, 841, 842],
    s052: [898, 899],
    s108: [2012, 2013, 2015, 2017, 2019, 2020, 2022, 2024, 2026, 2027, 2030, 2032, 2033],
  },
  '130cdf5d8dfddb78d3b0db9ab1b21d50fb731a32e15646352fbff77b2b47a0fd',
  '2756d8112706cd2ab2bec4ebf8109be16098e03dab70e15125c1fff761b34d91',
)
// L_35931
sourceSample(
  { s052: [900, 901, 902], s108: [2014, 2016, 2018, 2021, 2023, 2025, 2028, 2029, 2031] },
  '25ebaa7b05e85587cae18474fabe45c9b75547748a4630b2f327d510e04c4430',
  '5fbaf23b35cd78a33d3f23afdf4508efae7d279344a780ee945b88dce7dff6c0',
)
// L_10032
sourceSample(
  { s053: [908] },
  '6da4240a8d9473569704307296501aeb27b612fa5089b422195ad6497ed420ed',
  '3292fe9c343c6c78aeb1a17b1c3a06ddb8f97434f490e3e477dbc294b9457c8c',
)
