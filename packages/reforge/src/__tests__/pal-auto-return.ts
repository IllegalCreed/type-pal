// The addresses refer to the frozen migration sample. One-off paths now
// live in the foreground. Retain the original endpoints and the overlap
// with dialogue, including the final residual of a six-pixel walk.
type Direction = 'left' | 'right' | 'up' | 'down'
const turn = (tick: number, facing: Direction) => ({
  atMs: tick * 100,
  body: [{ kind: 'setEntityFacing', facing }],
})
function strides(
  tick: number,
  facing: Direction,
  distance: number,
  step = 16,
  phase: 'whole' | 'start' | 'middle' | 'end' = 'whole',
) {
  const count = Math.floor(distance / step)
  return Array.from({ length: count }, (_, i) => {
    const end = i === count - 1
    const size = end ? distance - i * step : step
    const dx = facing === 'up' || facing === 'right' ? size : -size
    const dy = (facing === 'up' || facing === 'left' ? -size : size) / 2
    return {
      atMs: (tick + i) * 100,
      body: [
        ...((phase === 'whole' || phase === 'start') && i === 0 ? turn(tick, facing).body : []),
        { kind: 'nudgeEntity', dx, dy },
        end && (phase === 'whole' || phase === 'end')
          ? { kind: 'setEntityFrame', frame: 0 }
          : { kind: 'animEntity' },
      ],
    }
  })
}
// L11361–11378. The chase is split by the spectator's first line.
// L11346 hands the guide L11379. L11347 shows 20 updates, then L11353
// and L11355 grant ten more before free control. Seven run steps have
// already been paid for when the residual L11384 auto takes over.
const guide = 's056/e942/auto/default'
const villagers = ['e968', 'e969', 'e970', 'e971']
export const templeTracks = new Map([
  [
    guide,
    [
      [...strides(1, 'right', 160), turn(11, 'up'), turn(12, 'left')],
      [
        ...strides(4, 'up', 48),
        ...strides(7, 'left', 48),
        ...strides(10, 'down', 128),
        turn(18, 'right'),
        turn(19, 'up'),
      ],
      [
        ...strides(1, 'left', 32, 6),
        ...strides(6, 'up', 64, 6),
        turn(16, 'right'),
        ...strides(19, 'up', 12, 6, 'start'),
      ],
      [...strides(1, 'up', 20, 6, 'end'), ...strides(4, 'left', 112, 16, 'start')],
    ],
  ],
  [
    's056/e943/auto/default',
    [
      strides(1, 'right', 192, 16, 'middle'),
      [
        ...strides(1, 'right', 64, 16, 'end'),
        turn(6, 'up'),
        ...strides(10, 'up', 48),
        ...strides(13, 'left', 48),
        ...strides(16, 'down', 32),
      ],
    ],
  ],
  // L11460 → L11395–97. L11756 brings the other monk six steps from the doorway.
  [
    's058/e959/auto/legacy-001',
    [[...strides(1, 'up', 32, 6), ...strides(6, 'left', 64, 6), ...strides(16, 'up', 160, 6)]],
  ],
  ['s058/e960/auto/default', [strides(1, 'left', 96)]],
])
// L11698–11706 and L11732–11742. The left and right step programs
// advance every beat, with a separate two-step approach by Jiang Shaoyun.
for (const entity of villagers) {
  templeTracks.set(`s058/${entity}/auto/default`, [
    strides(1, 'left', 64, 4, 'start'),
    ...(entity === 'e969' ? [strides(0, 'left', 16, 8, 'middle')] : []),
  ])
  templeTracks.set(`s058/${entity}/auto/legacy-001`, [strides(1, 'right', 80, 4, 'start')])
}
export const templeForeground = [...templeTracks.keys()]

// L12911–24. The first six pixels are shown throughout the reveal.
// L12836 consumes a redraw before the five left steps and the turn in L12913–14.
export const guiyinTracks = new Map([
  [
    's077/e1488/auto/legacy-001',
    [strides(1, 'up', 144 - 6, 6, 'end'), [...strides(2, 'left', 32, 6, 'end'), turn(7, 'up')]],
  ],
  ['s077/e1489/auto/default', [strides(1, 'up', 128 - 6, 6, 'end')]],
  ['s077/e1490/auto/default', [[...strides(1, 'up', 160 - 6, 6, 'end'), turn(26, 'left')]]],
  ['s077/e1491/auto/default', [[...strides(1, 'up', 192 - 6, 6, 'end'), turn(33, 'right')]]],
])
export const guiyinForeground = [...guiyinTracks.keys()]

export const templeExit = 's056/e942/auto/legacy-001'
const childExit = 's049/e810/auto/legacy-001'
// The terminal ledger locates the state write in the pre-correction body.
// Three inter-leg waits disappeared at L9817. At L11384 only the run
// remains after splitting out the dialogue-bound foreground movement.
export const exitWrites = new Map([
  [childExit, { previous: 8, current: 5 }],
  [templeExit, { previous: 12, current: 2 }],
])

function addresses(scene: string, ids: number[], mode: string) {
  return ids.map((id) => `${scene}/e${id}/auto/${mode}`)
}
// L12246–12346 select 36513 with one-based addresses. Skip the empty
// e1032 deck which has no registered auto. L12001–12139 and L26595
// select 36518. These are independent of the executable flow catalogue.
export const decks = new Set(
  addresses(
    's059',
    [
      985, 987, 988, 989, 990, 993, 996, 998, 999, 1000, 1001, 1002, 1005, 1008, 1011, 1014, 1015,
      1019, 1020, 1024, 1025, 1029, 1035, 1037, 1038, 1039, 1042, 1044, 1045,
    ],
    'legacy-001',
  ),
)
export const tombDoors = new Set([
  ...addresses('s060', [1129, 1131, 1133, 1135, 1137, 1139], 'legacy-001'),
  ...addresses(
    's065',
    Array.from({ length: 18 }, (_, i) => 1248 + i * 2),
    'legacy-001',
  ),
  ...addresses('s187', [3152], 'legacy-001'),
])
// L35625 resets on its own tick. L35628 is a zero-delay goto.
export const stillMonsters = new Set([
  ...addresses('s059', [1052, 1054, 1056, 1062, 1063, 1066, 1067, 1068, 1071], 'default'),
  's064/e1220/auto/default',
])
export const king = 's059/e1048/auto/default'

// In the bounded host a complete move costs one dispatch slot, regardless
// of distance. Both L9821 and L11385 hide their actors one world tick
// after their last movement commits, even when the guide is offscreen.
export function returnTrace(key: string) {
  const door = tombDoors.has(key)
  if (!exitWrites.has(key) && !door && !decks.has(key)) return
  const [scene, entity] = key.split('/')
  const target = { scene, entity }
  if (exitWrites.has(key)) {
    const child = key === childExit
    const path = child
      ? [
          [117, 63],
          [114, 63],
          [114, 62],
          [111, 62],
        ]
      : [[68, 5]]
    const now = (path.length + 1) * 100
    return {
      now,
      trace: [
        ...path.map(([col, row], i) => ({
          at: i * 100,
          command: {
            kind: 'moveEntity',
            speed: child ? 'normal' : 'run',
            to: { col, row, height: 0 },
            target,
          },
        })),
        { at: now, command: { kind: 'setEntityState', state: 0, target } },
      ],
    }
  }
  // L36513–17 lower a bridge 3,2,1,0. A tomb switch starts the
  // sound one beat later, then L36519–22 open the door 1,2,3,4.
  // Opcode 0x14 writes both direction and frame on one tick.
  const frames = door ? [1, 2, 3, 4] : [3, 2, 1, 0]
  return {
    now: door ? 600 : 400,
    trace: [
      ...(door ? [{ at: 100, command: { kind: 'playSound', asset: 'sound.pal.113' } }] : []),
      ...frames.flatMap((frame, i) => {
        const at = (i + (door ? 2 : 0)) * 100
        return [
          { at, command: { kind: 'setEntityFacing', facing: 'down', target } },
          { at, command: { kind: 'setEntityFrame', frame, target } },
        ]
      }),
    ],
  }
}
