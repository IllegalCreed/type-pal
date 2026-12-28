// PAL_RunAutoScript advances on a 100 ms world clock. The 39 one-off
// registrations below now run alongside their callers. Measure each lane
// from its own dialogue or camera cut, retaining the original object IDs.
import type { RuntimeCommand, SceneTimelineAction } from '@type-pal/content'
import { expect } from 'vitest'
import { boundedAutoEffects } from './pal-auto-trace.js'

type Direction = 'up' | 'down' | 'left' | 'right'
const facing = (facing: Direction): SceneTimelineAction => ({ kind: 'setEntityFacing', facing })
const frame = (frame: number): SceneTimelineAction => ({ kind: 'setEntityFrame', frame })
const nudge = (dx: number, dy: number): SceneTimelineAction => ({ kind: 'nudgeEntity', dx, dy })
const state = (state: number): SceneTimelineAction => ({ kind: 'setEntityState', state })
const animate: SceneTimelineAction = { kind: 'animEntity' }
const stand = frame(0)
const at = (tick: number, ...body: SceneTimelineAction[]) => ({ atMs: 100 * tick, body })
type Lane = ReturnType<typeof at>[]
const run = (first: number, count: number, interval: number, ...body: SceneTimelineAction[]) =>
  Array.from({ length: count }, (_, i) => at(first + i * interval, ...body))
const walk = (first: number, count: number, dx: number, dy: number, interval = 1) =>
  run(first, count, interval, nudge(dx, dy), animate)

type Role = {
  scene: string
  entity: string
  owner: string
  scheme: string
  stage: string
  lane: number
  tracks: Lane[]
  total: number
}
export const capitalRoles = new Map<string, Role>()
function assign(
  scene: string,
  id: number,
  owner: string,
  tracks: Lane[],
  options: {
    auto?: string
    scheme?: string
    stage?: string
    lane?: number
    total?: number
  } = {},
) {
  const entity = `e${id}`
  capitalRoles.set([scene, entity, 'auto', options.auto ?? 'default'].join('/'), {
    scene,
    entity,
    owner,
    tracks,
    scheme: options.scheme ?? 'default',
    stage: options.stage ?? 'initial',
    lane: options.lane ?? 0,
    total: options.total ?? tracks.length,
  })
}
const first = 'legacy-001'
const second = 'legacy-002'
const third = 'legacy-003'
const hook = 'hook'
// L20390 → L20520. The initial height adjustment is separate from
// the 128 px escape, with an eight-pixel remainder and a final hide.
assign(
  's100',
  1834,
  'e1837',
  [
    [
      at(1, facing('right'), nudge(6, 3), animate),
      ...walk(2, 19, 6, 3),
      at(21, nudge(8, 4), stand),
      at(22, state(0)),
    ],
  ],
  { auto: first },
)

// L19217–52. Three family members enter together. The two maids
// flank Liu on the way out. The last walk of his mother remains automatic.
function escort(id: number, auto: string, lane: number, cues: Lane) {
  assign('s108', id, 'e2005', [cues], { auto, lane, total: id === 2005 ? 2 : 3 })
}
for (const id of [2002, 2003, 2004])
  escort(id, 'default', 0, [at(9, state(2)), ...walk(10, 8, 8, -4)])
assign(
  's108',
  2002,
  'e2005',
  [
    [at(2, facing('right')), at(4, facing('up'))],
    [
      at(30, facing('right')),
      at(41, facing('up'), nudge(8, -4), animate),
      ...walk(43, 4, 8, -4, 2),
      at(51, nudge(8, -4), stand),
    ],
  ],
  { auto: first, lane: 1, total: 3 },
)
for (const id of [2003, 2004])
  escort(id, first, 1, [
    ...walk(1, 12, 6, -3),
    at(13, nudge(8, -4), stand),
    at(14, facing(id === 2003 ? 'right' : 'left')),
  ])
escort(2005, first, 0, [
  at(1, facing('right'), nudge(6, 3), animate),
  ...walk(2, 6, 6, 3),
  at(8, nudge(6, 3), stand),
  at(9, facing('down'), nudge(-6, 3), animate),
  at(10, nudge(-10, 5), stand),
])
for (const [id, t, lead] of [
  [2003, 14, 4],
  [2004, 1, 0],
  [2005, 8, 2],
] as const) {
  escort(id, second, id === 2005 ? 1 : 2, [
    ...run(t - 2 * lead, lead, 2, facing('right'), nudge(8, 4), animate),
    at(t, facing('down'), stand, nudge(-8, 4), animate),
    ...walk(t + 2, 18, -8, 4, 2),
    at(t + 38, nudge(-8, 4), stand),
    at(t + 39, state(0)),
  ])
}
// L19683. The second flight spans a double move during the redraw
// and a one-tick pause when the camera follows Li.
assign(
  's108',
  2006,
  hook,
  [
    Array.from({ length: 21 }, (_, i) =>
      i % 2 === 0
        ? at(i + 1, nudge(12, -5), ...(i === 20 ? [state(0)] : []))
        : at(i + 1, frame(i % 4 === 1 ? 5 : 4), nudge(10, -6)),
    ),
  ],
  { scheme: first },
)
const flight = [
  at(2, frame(4), nudge(12, -5)),
  at(3, frame(5), nudge(10, -6)),
  at(4, frame(5), nudge(12, -5)),
  at(5, frame(4), nudge(10, -6)),
  at(6, frame(5), nudge(22, -11)),
]
for (let i = 0; i < 60; i++)
  flight.push(
    at(
      i + 7 + Number(i >= 41),
      frame(i % 4 === 0 || i % 4 === 3 ? 5 : 4),
      i % 2 ? nudge(10, -6) : nudge(12, -5),
    ),
  )
assign('s108', 2009, 'e2009', [flight], { auto: first })

// L15571–79. The ladies' quarter-cell strides straddle two dialogue cuts.
assign(
  's111',
  2074,
  'e2071',
  [
    [
      ...walk(1, 16, 4, -2, 2),
      at(33, facing('right'), nudge(4, 2), animate),
      at(35, nudge(4, 2), animate),
    ],
    walk(1, 3, 4, 2, 2),
    walk(2, 3, 4, 2, 2),
  ],
  { scheme: first },
)
for (const [id, t] of [
  [2075, 2],
  [2076, 1],
] as const)
  assign(
    's111',
    id,
    'e2071',
    [walk(t, 18, 4, -2, 2), [...walk(t, 2, 4, -2, 2), at(t + 3, facing('right'), stand)]],
    { scheme: first },
  )

// L17343, L18928 → L18950. The two forms of Caiyi cross the room at
// different speeds. The leaning pose uses vertical offsets, not walk frames.
assign('s124', 2206, 'e2208', [
  [
    ...walk(1, 8, -8, -4, 2),
    at(16, facing('up'), stand),
    ...walk(20, 10, 16, -8),
    at(30, facing('left'), nudge(-16, -8), frame(1)),
    at(31, nudge(-16, -8), stand),
  ],
])
assign(
  's124',
  2207,
  hook,
  [
    [
      ...walk(1, 4, -4, -2, 2),
      at(9, facing('up'), stand),
      ...[2, 2, 4, 4, 2, 2].map((dy, i) => at(i + 18, nudge(0, dy))),
      at(28, facing('left'), stand),
      at(29, facing('down'), stand),
      ...walk(30, 25, -6, 3),
      at(55, nudge(-10, 5), stand),
      at(56, facing('right'), nudge(6, 3), animate),
      ...walk(57, 4, 6, 3),
    ],
    [...walk(1, 15, 6, 3), at(16, nudge(8, 4), stand)],
  ],
  { auto: first, scheme: first },
)
// L19022 → L19049. Liu's path continues while the party turns to watch.
assign(
  's125',
  2214,
  hook,
  [
    [
      at(1, facing('right'), nudge(6, 3), animate),
      at(2, nudge(10, 5), stand),
      at(3, facing('down'), nudge(-6, 3), animate),
      ...walk(4, 11, -6, 3),
    ],
    walk(1, 6, -6, 3),
    [
      ...walk(1, 10, -6, 3),
      at(11, nudge(-8, 4), stand),
      at(12, facing('right'), nudge(6, 3), animate),
    ],
    [...walk(1, 19, 6, 3), at(20, nudge(8, 4), stand)],
  ],
  { auto: first },
)
// L19658 and L19661. L19664 starts during a later foreground shot.
assign('s126', 2220, hook, [
  [at(6, state(1), frame(1)), at(7, nudge(-10, 5), animate)],
  [...walk(1, 19, -10, 5), at(20, state(0))],
])
assign(
  's126',
  2216,
  hook,
  [
    [
      at(9, facing('right'), nudge(6, 3), animate),
      ...walk(10, 3, 6, 3),
      at(13, nudge(8, 4), stand),
      at(14, facing('down'), nudge(-6, 3), animate),
      ...walk(15, 6, -6, 3),
      at(21, nudge(-6, 3), stand),
    ],
    [
      ...walk(1, 14, -6, 3),
      at(15, nudge(-6, 3), animate, nudge(-6, 3), animate),
      ...walk(16, 4, -6, 3),
      at(20, nudge(-8, 4), stand),
      at(21, facing('right'), nudge(6, 3), animate),
      ...walk(22, 13, 6, 3),
      // L19591 waits two ticks. L19665 advances on both before the dialogue.
      ...walk(36, 2, 6, 3),
    ],
  ],
  { auto: first },
)

// L17579 and L21663 are direct movements in the caller. They do not
// have separate timeline lanes. The test checks their command windows.
assign('s131', 2294, hook, [], { scheme: first })
assign('s139', 2347, 'e2346', [])
// L16034 and L16042. The host splits the exit at the door.
assign(
  's133',
  2316,
  hook,
  [
    [
      ...walk(1, 3, -6, -3),
      at(4, nudge(-8, -4), stand),
      ...run(5, 12, 1, facing('up'), nudge(6, -3), animate),
      at(17, nudge(8, -4), stand),
      ...run(18, 12, 1, facing('left'), nudge(-6, -3), animate),
      at(30, nudge(-8, -4), stand),
      at(31, facing('up'), stand),
      at(37, facing('right'), stand),
    ],
  ],
  { total: 3 },
)
assign(
  's133',
  2316,
  hook,
  [
    [
      ...run(1, 9, 1, facing('down'), nudge(-6, 3), animate),
      at(10, nudge(-10, 5), stand),
      ...run(11, 7, 1, facing('right'), nudge(6, 3), animate),
      at(18, nudge(6, 3), facing('up'), stand),
    ],
    [
      ...run(1, 9, 1, facing('right'), nudge(6, 3), animate),
      at(10, nudge(10, 5), stand),
      at(11, facing('down'), nudge(-6, 3), animate),
      at(12, nudge(-10, 5), stand),
      at(13, facing('right'), nudge(6, 3), animate),
      at(14, nudge(10, 5), stand),
      at(15, state(0)),
    ],
  ],
  { auto: first, lane: 1, total: 3 },
)

// L22118, L22341. The foreground handoff interrupts the breathing
// sequence on frame 8. It resumes with frames 2, 1 and 0 after the line.
assign('s140', 2371, hook, [run(1, 48, 1, nudge(0, -1))], { auto: first })
assign(
  's140',
  2372,
  hook,
  [
    [2, 5, 8, 16, 18, 20, 22, 29, 32, 35, 41].map((t, i) => at(t, frame(i < 7 ? i + 1 : 13 - i))),
    [1, 3, 5].map((t, i) => at(t, frame(2 - i))),
  ],
  { auto: first },
)
// L22121–88 crosses two memory cuts. Keep independent clocks on the
// three entrances, including the interrupted leg on the first departure.
function leg(tick: number, dir: Direction, count: number, last: number) {
  const x = dir === 'right' || dir === 'up' ? 1 : -1
  const y = dir === 'up' || dir === 'left' ? -1 : 1
  return [
    ...run(tick, count - 1, 1, facing(dir), nudge(6 * x, 3 * y), animate),
    at(tick + count - 1, nudge(last * x, (last * y) / 2), stand),
  ]
}
assign('s140', 2376, hook, [
  [
    ...run(1, 20, 1, animate),
    ...leg(21, 'down', 5, 8),
    ...leg(26, 'right', 5, 8),
    ...leg(31, 'up', 10, 10),
    ...leg(41, 'left', 10, 10),
    ...run(51, 9, 1, facing('down'), nudge(-6, 3), animate),
  ],
])
export const remainingFlight = new Map([
  [
    second,
    [
      ...leg(1, 'right', 2, 10),
      ...leg(3, 'down', 2, 10),
      ...leg(5, 'right', 8, 6),
      ...leg(13, 'up', 10, 10),
      ...leg(23, 'left', 5, 8),
      ...leg(28, 'down', 5, 8),
      at(33, facing('right'), stand),
      at(34, nudge(4, 2), animate),
      at(35, nudge(2, 1), animate),
      ...run(36, 12, 1, animate),
      at(48, nudge(1, 1), animate),
      at(49, animate),
    ],
  ],
  [
    third,
    [
      at(1, nudge(1, 1), animate),
      at(2, animate),
      ...walk(3, 2, 1, 1),
      at(5, animate),
      at(6, nudge(1, 1), animate),
      ...run(7, 6, 1, animate),
      at(13, facing('down'), stand),
      at(14, animate),
      at(15, nudge(-2, 1), animate),
      at(16, nudge(-4, 1), animate),
      ...walk(17, 63, -6, 2),
    ],
  ],
])
assign('s140', 2377, hook, [[...walk(1, 28, -6, -3), at(29, nudge(-8, -4), stand)]], {
  stage: second,
})
assign('s140', 2378, hook, [[...walk(1, 33, -6, -3), at(34, nudge(-10, -5), stand)]], {
  stage: second,
})

// L22189–22222. The authored local timeline starts on its second beat.
// The Game comparator separately uses the native staggered global tick.
assign('s141', 2379, hook, [[...walk(2, 16, -4, 2, 2), at(36, facing('left'), stand)]], {
  total: 2,
})
assign('s141', 2379, hook, [[...walk(5, 4, -6, -3), at(9, nudge(-8, -4), stand)]], {
  auto: first,
  lane: 1,
  total: 2,
})
assign(
  's141',
  2380,
  hook,
  [
    [1, 2, 8, 12, 13, 19, 23, 24, 30, 34, 35].map((t) => at(t, animate)),
    [1, 5, 6, 12].map((t) => at(t, animate)),
  ],
  { total: 3 },
)
assign(
  's141',
  2380,
  hook,
  [
    [
      at(1, nudge(6, 3), animate),
      at(2, nudge(4, 2), animate),
      ...walk(3, 3, 1, 1),
      at(6, animate),
      at(7, facing('right'), stand),
      ...run(8, 10, 1, animate),
      at(18, nudge(2, 1), animate),
      at(19, nudge(4, 2), animate),
      at(20, nudge(6, 3), animate),
      ...walk(21, 15, 8, 4),
    ],
  ],
  { auto: first, lane: 2, total: 3 },
)
// L22267–74. The forms exchange visibility on the fourth beat.
assign('s142', 2382, hook, [walk(1, 30, -1, 4)])
const turn = (tick: number) => [
  at(tick, facing('left'), stand),
  at(tick + 1, facing('up'), stand),
  at(tick + 2, facing('right'), stand),
]
assign('s142', 2383, hook, [[...turn(1), at(4, facing('down'), stand, state(0))]], { auto: first })
assign('s142', 2384, hook, [[at(4, state(1)), ...turn(5), at(8, facing('down'), stand)]])
assign('s155', 2517, hook, [[at(4, facing('right')), at(6, facing('down'))]], { total: 2 })
assign(
  's155',
  2517,
  hook,
  [[...run(1, 10, 2, facing('up'), nudge(8, -4), animate), at(20, state(0))]],
  { auto: first, lane: 1, total: 2 },
)

// Former set-state-to-zero tail positions in the migration ledger.
// The final three actors still have a residual automatic walk.
export const capitalHides = new Map([
  ['s100/e1834/auto/legacy-001', 2],
  ['s108/e2003/auto/legacy-002', 5],
  ['s108/e2004/auto/legacy-002', 2],
  ['s108/e2005/auto/legacy-002', 5],
  ['s125/e2214/auto/legacy-001', 6],
  ['s133/e2316/auto/legacy-001', 8],
  ['s155/e2517/auto/legacy-001', 2],
])
export const capitalWrites = new Map([
  ['s100/e1806/auto/default', { previous: 3, current: 2 }],
  ['s100/e1807/auto/default', { previous: 3, current: 2 }],
  ['s126/e2216/auto/legacy-002', { previous: 4, current: 2 }],
])

// The bounded host measures one dispatch slot per movement. E2E measures
// travel, saved phase and visibility on the actual world clock.
export function capitalTrace(key: string) {
  const [scene, entity] = key.split('/')
  const target = { scene, entity }
  const trace: Record<string, unknown>[] = []
  const emit = (tick: number, command: Record<string, unknown>) => {
    if (tick < 300 && trace.length < boundedAutoEffects)
      trace.push({ at: tick * 100, command: { ...command, target } })
  }
  const move = (t: number, col: number, row: number, speed = 'slow') =>
    emit(t, { kind: 'moveEntity', to: { col, row, height: 0 }, speed })
  const depart = (col: number, row: number, speed: string) => {
    move(0, col, row, speed)
    emit(2, state(0))
    return { trace, now: 200 }
  }
  switch (key) {
    case 's100/e1806/auto/default':
    case 's100/e1807/auto/default':
      // L15583–85. The street entry already paid for the initial hold.
      return depart(29, 5, 'slow')
    case 's126/e2216/auto/legacy-002':
      return depart(71, 18, 'normal')
    case 's115/e2146/auto/legacy-001':
      return depart(70, 11, 'normal')
    case 's100/e1824/auto/default':
    case 's100/e1825/auto/default':
      // L17538–40. Animation, three waited ticks and the reset.
      for (let t = 0; t < 300; t += 5) emit(t, animate)
      return { trace }
    case 's108/e2002/auto/legacy-002':
      // L19244–52. Both direction and frame change at the end of the wait.
      emit(9, facing('up'))
      emit(9, stand)
      move(16, 114, 69)
      move(18, 102, 69)
      move(20, 102, 58)
      move(22, 100, 58)
      emit(24, facing('up'))
      emit(25, stand)
      return { trace, now: 2600 }
    case 's115/e2136/auto/legacy-001':
      // L20707–11. Six ticks remain when control returns.
      for (let t = 6; t < 300; t += 12) {
        emit(t, frame(5))
        emit(t + 2, frame(4))
      }
      return { trace }
    case 's131/e2293/auto/default': {
      // L16181–97. Reset skips the first two legs. L16189, L16191
      // and L16196 add nine, five and two idle beats respectively.
      move(0, 90, 7)
      move(2, 90, 16)
      for (let t = 4; t < 300; t += 41) {
        move(t, 82, 16)
        move(t + 2, 82, 28)
        move(t + 4, 78, 28)
        move(t + 6, 78, 39)
        move(t + 8, 63, 39)
        move(t + 10, 63, 37)
        move(t + 22, 63, 39)
        move(t + 30, 79, 39)
        move(t + 32, 79, 25)
        move(t + 34, 83, 24)
        move(t + 36, 83, 16)
      }
      return { trace }
    }
  }
}

export const hallTransitions = new Set([
  's130/e2276/auto/default',
  's130/e2278/auto/default',
  's130/e2280/auto/default',
])

// These actor-specific commands execute directly in the foreground body.
export function checkDirect(body: readonly RuntimeCommand[], scene: string, entity: string) {
  const target = { scene, entity }
  if (entity === 'e1834') {
    const i = body.findIndex((q) => q.kind === 'sceneTimeline')
    expect(body.slice(0, i)).toContainEqual({ ...nudge(0, -48), target })
  }
  if (entity === 'e2294') {
    const i = body.findIndex((c) => c.kind === 'moveEntity' && c.target.entity === entity)
    expect(i).toBeGreaterThan(1)
    expect(body.slice(i - 2, i + 5)).toEqual([
      { kind: 'wait', ms: 600 },
      { ...state(2), target },
      { kind: 'moveEntity', speed: 'fast', target, to: { col: 59, row: 40, height: 0 } },
      { kind: 'wait', ms: 100 },
      { ...facing('down'), target },
      { ...stand, target },
      { kind: 'wait', ms: 200 },
    ])
  }
  if (entity === 'e2347') {
    const i = body.findIndex((c) => c.kind === 'setEntityState' && c.target.entity === entity)
    expect(i).toBeGreaterThan(0)
    const fall = [
      { ...state(1), target },
      { kind: 'playSound', asset: 'sound.pal.182' },
      ...[2, 4, 8, 12, 16, 18, 18, 18].flatMap((dy, j) => [
        { kind: 'wait', ms: 100 },
        { ...nudge(0, dy), target },
        ...(j >= 3 && j < 7 ? [{ kind: 'nudgeParty', dx: 8, dy: 4 }] : []),
      ]),
      { kind: 'wait', ms: 100 },
    ]
    expect(body.slice(i, i + fall.length)).toStrictEqual(fall)
    expect(body[i + fall.length]?.kind).toBe('dialog')
    expect(body[i + fall.length + 1]).toEqual({ ...state(0), target })
    expect(body[i + fall.length + 2]?.kind).toBe('startBattle')
  }
}
