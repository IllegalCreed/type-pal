import type { RuntimeCommand } from '@type-pal/content'
import { expect } from 'vitest'
import oracle from '../pal-unified-steps-auto-oracle.json' with { type: 'json' }
import motionTransitions from './pal-auto-transitions.json' with { type: 'json' }
export const retiredPalaceGuideAuto = 's019/e270/auto/legacy-001'
export const retiredYangzhouThiefAuto = 's093/e1759/auto/legacy-001'
export const duetCallers = ['s006/e168/auto/default', 's007/e173/auto/default']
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
const openingForegroundAutos = [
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
export const openingLakeAutos = new Map<
  string,
  { entity: string; program: (typeof oracle.openingLake.programs)[number] }
>(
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
