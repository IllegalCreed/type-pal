// @vitest-environment jsdom
import type { AuthorCommand } from '@type-pal/content'
import { expect, test, vi } from 'vitest'
import {
  automatic,
  bootAutomaticScene,
  neighbor,
  sprite,
  target,
} from './__tests__/runtime-shell/automatic-scene.js'
import type { ShellHost } from './__tests__/runtime-shell/dom-host.js'
import { drain, key } from './__tests__/runtime-shell/driver.js'
import { sceneWithCommands, shellScene } from './__tests__/runtime-shell/project.js'
import { advance, state } from './__tests__/runtime-shell/scenarios.js'
import { interactiveWalker } from './__tests__/runtime-shell/scene-entry.js'
import { expectDefined } from './defined.js'

test('foreground nudges keep the motion phase across a late frame but do not shorten a separate hold', async () => {
  const step = { kind: 'nudgeEntity', target, dx: 0, dy: 2 } as const
  const beat = { kind: 'wait', ms: 100 } as const
  const first = sceneWithCommands('a', [
    { kind: 'takeEntity', target },
    beat,
    step,
    beat,
    { kind: 'clearDialog' },
    step,
    beat,
    step,
    beat,
    beat,
    { kind: 'giveMoney', delta: 7 },
  ])
  first.entities = [automatic('target', [{ kind: 'wait', ms: 3000 }])]
  const { h, unchanged } = await bootAutomaticScene(first)
  const col = () => state().entities.find(({ id }) => id === target.entity)?.pos.col
  await advance(h, () => col() === 4.125)
  await h.frame(99.9)
  expect(col()).toBe(4.125)
  await h.frame(16.8)
  expect(col()).toBe(4.25)
  await h.frame(83.2)
  expect(col()).toBe(4.25)
  await h.frame(16.8)
  expect(col()).toBe(4.375)
  await h.frame(100)
  await h.frame(99)
  expect(state().world.money).toBe(50)
  await h.frame(1)
  expect(state().world.money).toBe(57)
  unchanged()
})

test('a late pose preserves its next beat without shortening the hold after a separate effect', async () => {
  const first = shellScene('a')
  first.entities = [
    automatic(target.entity, [
      { kind: 'wait', ms: 100 },
      { kind: 'setEntityFrame', target, frame: 1 },
      { kind: 'wait', ms: 200 },
      { kind: 'giveMoney', delta: 7 },
      { kind: 'wait', ms: 100 },
      { kind: 'giveMoney', delta: 9 },
    ]),
  ]
  const { h, unchanged } = await bootAutomaticScene(first)
  await h.frame(83)
  await h.frame(34) // First draw after the 100 ms boundary, 17 ms late.
  await h.frame(100)
  await h.frame(82)
  expect(state().world.money).toBe(50)
  await h.frame(16) // 315 ms crosses the second deadline, but not 317 ms.
  expect(state().world.money).toBe(57)
  await h.frame(99)
  expect(state().world.money).toBe(57)
  await h.frame(1)
  expect(state().world.money).toBe(66)
  unchanged()
})

test.each([
  { kind: 'stepEntity', target, dir: 'down' },
  { kind: 'moveEntity', target, to: { col: 4, row: 4.25, height: 0 }, speed: 'slow' },
] as const)('a one-beat wait after automatic $kind resumes on the next world tick under uneven frames', async (walk) => {
  const first = shellScene('a')
  first.entities = [
    automatic(target.entity, [
      walk,
      { kind: 'wait', ms: 100 },
      { kind: 'nudgeEntity', target, dx: 0, dy: 2 },
      { kind: 'animEntity', target },
      { kind: 'wait', ms: 100 },
      { kind: 'giveMoney', delta: 7 },
    ]),
  ]
  const { h, unchanged } = await bootAutomaticScene(first)
  const pos = () => state().entities.find(({ id }) => id === target.entity)?.pos
  const start = { col: 4, row: 4, height: 0 }
  const stepped = { col: 4, row: 4.25, height: 0 }
  await h.frame(99)
  expect(pos()).toEqual(start)
  await h.frame(51)
  expect(pos()).toEqual(stepped)
  await h.frame(49)
  expect(pos()).toEqual(stepped)
  await h.frame(17)
  expect(pos()).toEqual({ col: 4.125, row: 4.375, height: 0 })
  await h.frame(99)
  expect(state().world.money).toBe(50)
  await h.frame(1)
  expect(state().world.money).toBe(57)
  unchanged()
})

test.each([
  true,
  false,
])('automatic selection respects the target scene slot (earlier: %s)', async (earlier) => {
  const first = shellScene('a')
  const moving = automatic(target.entity, [
    { kind: 'nudgeEntity', target, dx: 2, dy: 1 },
    { kind: 'wait', ms: 1000 },
  ])
  moving.pages = [{ id: 'normal', label: 'Normal' }]
  const selector = automatic(neighbor.entity, [
    { kind: 'wait', ms: 200 },
    {
      kind: 'selectEntityBehavior',
      target,
      channel: 'auto',
      selection: { kind: 'use', value: 'routine' },
    },
  ])
  first.entities = earlier ? [moving, selector] : [selector, moving]
  const { h } = await bootAutomaticScene(first)
  const { WorldMotionRuntime } = await import('./world-motion-runtime.js')
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const cadence = vi.spyOn(WorldMotionRuntime.prototype, 'advanceCadence')
  const painted = vi.spyOn(WorldScenePresentation.prototype, 'sprites')
  let selectedOn: number | undefined
  let movedOn: number | undefined
  for (let i = 0; i < 80 && movedOn === undefined; i++) {
    await h.frame(20)
    await drain()
    await h.settleIO()
    const motion = cadence.mock.contexts.at(-1)
    const presentation = painted.mock.contexts.at(-1)
    if (!(motion instanceof WorldMotionRuntime && presentation instanceof WorldScenePresentation))
      continue
    const current = state()
    const selection = current.world.script?.behaviors?.entities?.a?.target?.auto?.selection
    if (selection?.kind === 'use') selectedOn ??= motion.worldTick
    const visible = current.entities.find(({ id }) => id === target.entity)
    if (
      visible &&
      visible.pos.col > 4 &&
      presentation.renderedEntityFrame(target.entity) !== undefined
    )
      movedOn = motion.worldTick
  }
  if (selectedOn === undefined) throw new Error('automatic selection did not commit')
  expect(movedOn).toBe(selectedOn + Number(earlier))
})

const cast = [
  { address: neighbor, col: 6 },
  { address: target, col: 4 },
]

function departureScene(preWait: number) {
  const aligned = preWait > 0
  const first = sceneWithCommands('a', [
    ...(aligned ? [{ kind: 'wait', ms: preWait } satisfies AuthorCommand] : []),
    ...cast.map(({ address }): AuthorCommand => ({ kind: 'takeEntity', target: address })),
    ...cast.map(
      ({ address }): AuthorCommand => ({
        kind: 'selectEntityBehavior',
        target: address,
        channel: 'auto',
        selection: { kind: 'use', value: 'routine' },
      }),
    ),
    { kind: 'wait', ms: 100, ...(aligned ? { alignWorldCadence: true } : {}) },
    { kind: 'setEntityFacing', target: neighbor, facing: 'right' },
    { kind: 'nudgeEntity', target: neighbor, dx: 4, dy: 2 },
    { kind: 'animEntity', target: neighbor },
    {
      kind: 'moveEntity',
      target,
      to: { col: 4.25, row: 4, height: 0 },
      speed: 'slow',
    },
    { kind: 'animEntity', target },
    ...cast.flatMap(({ address, col }): AuthorCommand[] => [
      {
        kind: 'moveEntity',
        target: address,
        to: { col: col + 0.5, row: 4, height: 0 },
        speed: 'slow',
      },
      { kind: 'releaseEntity', target: address },
    ]),
  ])
  first.entities = cast.map(({ address, col }) => ({
    ...automatic(address.entity, [
      {
        kind: 'moveEntity',
        target: address,
        to: { col: col + 3, row: 4, height: 0 },
        speed: 'slow',
      },
    ]),
    pages: [{ id: 'normal', label: 'Normal' }],
  }))
  if (aligned)
    first.entities.push(
      automatic('ambient', [
        { kind: 'wait', ms: 251 },
        { kind: 'giveMoney', delta: 17 },
      ]),
    )
  return first
}

interface Stride {
  tick: number
  atMs: number
  position: { col: number; row: number; height: number }
  facing: string
  phase: number | undefined
  frame: number | undefined
}

async function trackDepartures(h: ShellHost, intervals: number[]) {
  const { WorldMotionRuntime } = await import('./world-motion-runtime.js')
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const cadence = vi.spyOn(WorldMotionRuntime.prototype, 'advanceCadence')
  const rendered = vi.spyOn(WorldScenePresentation.prototype, 'sprites')
  const samples = cast.map((): Stride[] => [])
  // bootAutomaticScene 已提交开场的 100ms，后续按传入帧间隔推进。
  let atMs = 100
  let ambientFinishedAt: number | undefined
  for (let i = 0; i < 80 && samples.some((actor) => actor.length < 5); i++) {
    const dt = expectDefined(intervals[i % intervals.length])
    await h.frame(dt)
    atMs += dt
    await drain()
    await h.settleIO()
    const current = state()
    if (current.world.money === 67) ambientFinishedAt ??= atMs
    const motion = cadence.mock.contexts.at(-1)
    const renderer = rendered.mock.contexts.at(-1)
    if (!(motion instanceof WorldMotionRuntime) || !(renderer instanceof WorldScenePresentation))
      throw new Error('actual world movement and drawing missing')
    for (const [index, { address, col }] of cast.entries()) {
      const npc = current.entities.find(({ id }) => id === address.entity)
      const actor = samples[index]
      if (!npc || !actor) throw new Error('active cast missing')
      if (npc.pos.col <= (actor.at(-1)?.position.col ?? col) || actor.length >= 5) continue
      actor.push({
        tick: motion.worldTick,
        atMs,
        position: structuredClone(npc.pos),
        facing: npc.facing,
        phase: motion.gaitPhase(address.entity) ?? motion.explicitAnimation(address.entity),
        frame: renderer.renderedEntityFrame(address.entity),
      })
    }
  }
  return { samples, ambientFinishedAt }
}

function expectStrides(samples: Stride[][]) {
  for (const [index, { col }] of cast.entries()) {
    const actual = samples[index]
    const start = actual?.[0]?.tick
    if (!actual || start === undefined) throw new Error('expected five painted strides')
    expect(actual.map(({ atMs: _atMs, ...draw }) => draw)).toEqual(
      [1, 2, 3, 4, 5].map((stride) => ({
        tick: start + (stride - 1) * 2,
        position: { col: col + stride * 0.25, row: 4, height: 0 },
        facing: 'right',
        phase: stride,
        frame: 6 + (stride % 2),
      })),
    )
  }
  expect(samples[1]?.[0]?.tick).toBe(expectDefined(samples[0]?.[0]?.tick) + 1)
}

function expectAlignedWaits(
  samples: Stride[][],
  waitStarted: Map<number, number>,
  ambientFinishedAt: number | undefined,
) {
  const alignmentStarted = waitStarted.get(100)
  const ambientStarted = waitStarted.get(251)
  if (
    alignmentStarted === undefined ||
    ambientStarted === undefined ||
    ambientFinishedAt === undefined
  )
    throw new Error('foreground and background wait receipts missing')
  const ambientElapsed = ambientFinishedAt - Math.max(100, ambientStarted)
  expect(ambientStarted).toBeLessThan(alignmentStarted)
  expect(ambientElapsed).toBeGreaterThanOrEqual(251)
  expect(ambientElapsed).toBeLessThan(267)

  const renderedTimes = samples
    .flatMap((actor) => actor.map((draw) => draw.atMs))
    .sort((a, b) => a - b)
  for (const [index, time] of renderedTimes.slice(0, 6).entries()) {
    const due = alignmentStarted + (index + 1) * 100
    expect(time).toBeGreaterThanOrEqual(due)
    expect(time).toBeLessThan(due + 16)
  }
}

test.each([
  {
    timing: 'jittered frames',
    intervals: [17, 48, 37, 62, 35, 76, 54, 41, 54, 26, 19, 33],
    preWait: 0,
  },
  { timing: '77ms frames', intervals: [77], preWait: 0 },
  { timing: 'world alignment after a short foreword', intervals: [16], preWait: 4 },
  { timing: 'world alignment later in the cadence', intervals: [16], preWait: 38 },
])('two scheduled departures inherit their foreground stride with $timing', async ({
  intervals,
  preWait,
}) => {
  const waitStarted = new Map<number, number>()
  const observeWaits = async () => {
    const { RuntimeFrameSession } = await import('./runtime-frame-session.js')
    const schedule = RuntimeFrameSession.prototype.scheduleWait
    vi.spyOn(RuntimeFrameSession.prototype, 'scheduleWait').mockImplementation(function (
      this: InstanceType<typeof RuntimeFrameSession>,
      ms,
      signal,
    ) {
      if (!waitStarted.has(ms)) waitStarted.set(ms, this.now)
      return schedule.call(this, ms, signal)
    })
  }
  const { h, unchanged } = await bootAutomaticScene(departureScene(preWait), {
    observe: preWait > 0 ? observeWaits : undefined,
    presentationSprite: {
      ...sprite,
      layout: { kind: 'directional', framesPerDir: 2 },
    },
  })
  const { samples, ambientFinishedAt } = await trackDepartures(h, intervals)
  expectStrides(samples)
  if (preWait > 0) expectAlignedWaits(samples, waitStarted, ambientFinishedAt)
  expect(state().script.running).toBe(false)
  unchanged()
})

test('a moving trigger owner meets each scripted party step before takeover on uneven frames', async () => {
  const scene = shellScene('a')
  const owner = interactiveWalker('target', 1, [
    {
      kind: 'selectEntityBehavior',
      target,
      channel: 'auto',
      selection: { kind: 'use', value: 'routine' },
    },
    { kind: 'moveParty', to: { col: 4, row: 2, height: 0 }, speed: 'fast' },
    { kind: 'takeEntity', target },
    { kind: 'wait', ms: 800 },
  ])
  const routine = automatic('target', [
    {
      kind: 'loop',
      mode: 'forever',
      body: [
        { kind: 'wait', ms: 100 },
        { kind: 'nudgeEntity', target, dx: 0, dy: -4 },
        { kind: 'animEntity', target },
      ],
    },
  ])
  owner.behaviors = { ...owner.behaviors, auto: expectDefined(routine.behaviors?.auto) }
  scene.entities = [owner]
  const { h, unchanged } = await bootAutomaticScene(scene)
  await key(h, 'Enter', 118)
  const pose = () => [
    state().player.pos.col,
    state().entities.find((q) => q.id === target.entity)?.pos.col,
  ]
  expect(pose()).toEqual([2, 2])
  const samples = []
  for (const ms of [83, 117, 88, 94, 100, 100]) {
    await h.frame(ms)
    samples.push(pose())
  }
  expect(samples).toEqual([
    [2, 2],
    [2.5, 1.75],
    [3, 1.5],
    [3.5, 1.25],
    [4, 1],
    [4, 1],
  ])
  unchanged()
})

test('a trigger changes routine before a due automatic effect from its previous owner', async () => {
  const scene = shellScene('a')
  const owner = interactiveWalker('target', 1, [
    { kind: 'setEntityTriggerActivation', target, selection: { kind: 'disabled' } },
    {
      kind: 'selectEntityBehavior',
      target,
      channel: 'auto',
      selection: { kind: 'use', value: 'next' },
    },
    { kind: 'wait', ms: 400 },
  ])
  const old = automatic('target', [
    { kind: 'wait', ms: 100 },
    { kind: 'giveMoney', delta: 5 },
  ])
  const next = automatic('target', [{ kind: 'giveMoney', delta: 7 }])
  owner.pos = { col: 4, row: 2, height: 0 }
  const page = expectDefined(owner.pages?.[0])
  page.auto = 'routine'
  page.triggerActivation = { on: 'touch', range: 1 }
  owner.behaviors = {
    ...owner.behaviors,
    auto: {
      ...old.behaviors?.auto,
      next: { ...expectDefined(next.behaviors?.auto?.routine), order: 1, label: 'Next' },
    },
  }
  scene.entities = [owner]
  const { h, unchanged } = await bootAutomaticScene(scene)
  expect(state().world.money).toBe(50)
  await key(h, 'ArrowRight', 100)
  expect(state().world.money).toBe(57)
  await h.frame(100)
  expect(state().world.money).toBe(57)
  unchanged()
})
