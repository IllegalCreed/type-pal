// @vitest-environment jsdom
import type { AuthorCommand } from '@type-pal/content'
import { expect, test, vi } from 'vitest'
import { key } from './__tests__/runtime-shell/driver.js'
import {
  dither,
  pauseWorld,
  runPresentation,
} from './__tests__/runtime-shell/presentation-clock.js'
import { state } from './__tests__/runtime-shell/scenarios.js'

const tail: AuthorCommand = { kind: 'giveMoney', delta: 7 }

const hideLandingGuest: AuthorCommand = {
  kind: 'setEntityState',
  target: { scene: 'a', entity: 'guest' },
  state: 0,
}

test('a touch draws the committed foot and its visible guest before the hide writes', async () => {
  const r = await runPresentation([hideLandingGuest, tail], { trigger: 'touch' })
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const draws = vi.spyOn(WorldScenePresentation.prototype, 'renderWorld')
  await r.frame(0)
  draws.mockClear()

  await key(r.h, 'ArrowRight')
  expect(state().player.pos).toEqual({ col: 3, row: 2, height: 0 })
  expect(draws.mock.lastCall?.[0].sprites.filter((sprite) => sprite.eventObject)).toHaveLength(1)
  expect(state().world.script?.entityState.a?.guest).toBeUndefined()
  // A static zone scans on the next world tick and starts its body on the following one.
  await r.frame(100)
  expect(draws.mock.lastCall?.[0].sprites.filter((sprite) => sprite.eventObject)).toHaveLength(1)
  expect(state().world.script?.entityState.a?.guest).toBeUndefined()
  expect(state().world.money).toBe(50)
  await r.frame(100)
  expect(state().world.script?.entityState.a?.guest).toBe(0)
  expect(state().world.money).toBe(57)

  await r.frame(0)
  expect(draws.mock.lastCall?.[0].sprites.filter((sprite) => sprite.eventObject)).toHaveLength(0)
  r.fixture.assertInputUnchanged()
})

test('a touch can hide during an authored black hold and then reveal', async () => {
  const r = await runPresentation(
    [
      { kind: 'holdScreen', color: 'black', token: 'guest-exit' },
      hideLandingGuest,
      { kind: 'revealScreen', token: 'guest-exit', ditherMs: 40 },
      tail,
    ],
    { trigger: 'touch' },
  )
  await r.frame(0)
  await key(r.h, 'ArrowRight')
  await r.frame(100)
  expect(state().world.script?.entityState.a?.guest).toBeUndefined()
  expect(dither().active).toBe(false)
  await r.frame(100)
  expect(state().world.script?.entityState.a?.guest).toBeUndefined()
  await r.frame(0)
  expect(state().player.pos).toEqual({ col: 3, row: 2, height: 0 })
  expect(state().world.script?.entityState.a?.guest).toBe(0)
  expect(state().world.money).toBe(50)
  expect(dither()).toMatchObject({ active: true, step: 0 })
  await r.frame(40)
  expect(dither().active).toBe(false)
  expect(state().world.money).toBe(57)
  r.fixture.assertInputUnchanged()
})

test('normal dither keeps its forced zero frame and all 72 time-derived steps before resolving', async () => {
  const r = await runPresentation([{ kind: 'ditherScreen', ms: 720 }, tail])
  await r.start()
  await r.frame(0)
  expect(dither()).toMatchObject({ active: true, step: 0, pr: 0 })
  for (let step = 1; step <= 72; step++) {
    await r.frame(10)
    expect(r.steps.mock.lastCall?.[3]).toBe(step)
    if (step < 72) expect(dither()).toMatchObject({ active: true, step, pr: step / 72 })
  }
  expect(dither().active).toBe(false)
  expect(state().world.money).toBe(57)
  expect(state().script.running).toBe(false)
  r.fixture.assertInputUnchanged()
})

test('a held black screen reveals the world through submitted dither frames before the script continues', async () => {
  const r = await runPresentation([
    { kind: 'holdScreen', color: 'black', token: 'night' },
    { kind: 'wait', ms: 100 },
    { kind: 'revealScreen', token: 'night', ditherMs: 720 },
    tail,
  ])
  const ctx = document.querySelector('canvas')?.getContext('2d')
  if (!ctx) throw new Error('missing game canvas')
  ctx.canvas.width = 4
  ctx.canvas.height = 4
  // The shell's Canvas adapter has no rasterizer. Give its world image a visible gray
  // palette sample, then let the real full-screen curtain and dither writes replace it.
  const world = 15
  let shown = -1
  vi.spyOn(ctx, 'drawImage').mockImplementation(() => {
    shown = world
  })
  vi.spyOn(ctx, 'fillRect').mockImplementation((x, y, w, h) => {
    if (
      x === 0 &&
      y === 0 &&
      w === ctx.canvas.width &&
      h === ctx.canvas.height &&
      ctx.fillStyle === 'rgba(0,0,0,1.000)'
    )
      shown = 0
  })
  vi.spyOn(ctx, 'getImageData').mockImplementation((_x, _y, w, h) => {
    const image = ctx.createImageData(w, h)
    image.data.set([shown, shown, shown, 255])
    return image
  })
  vi.spyOn(ctx, 'putImageData').mockImplementation((image) => {
    shown = image.data[0] ?? -1
  })
  await r.frame(0)
  expect(shown).toBe(world)
  await r.start()
  await r.frame(0)
  expect(shown).toBe(0)
  await r.frame(100)
  await r.frame(0)
  expect(dither()).toMatchObject({ active: true, step: 0 })
  expect(shown).toBe(0)
  await r.frame(360)
  expect(r.steps.mock.lastCall?.[3]).toBe(36)
  expect(shown).toBeGreaterThan(0)
  expect(shown).toBeLessThan(world)
  expect(state().script.running).toBe(true)
  expect(state().world.money).toBe(50)
  await r.frame(360)
  expect(r.steps.mock.lastCall?.[3]).toBe(72)
  expect(shown).toBe(world)
  expect(state().script.running).toBe(false)
  expect(state().world.money).toBe(57)
  r.fixture.assertInputUnchanged()
})

test.each([
  false,
  true,
])('dither UI progress agrees with real output and finishes while gameplay lags or pauses: %s', async (paused) => {
  const r = await runPresentation([{ kind: 'ditherScreen', ms: 720 }, tail], { query: '?debug' })
  if (paused) pauseWorld()
  await r.frame(3000)
  await r.frame(3000)
  await r.start()
  await r.frame(0)
  expect(dither()).toMatchObject({ active: true, step: 0, pr: 0 })
  await r.frame(360)
  expect(dither()).toMatchObject({ active: true, step: 36, pr: 0.5 })
  expect(r.steps.mock.lastCall?.[3]).toBe(36)
  expect(state().world.money).toBe(50)
  await r.frame(360)
  expect(r.steps.mock.lastCall?.[3]).toBe(72)
  expect(dither().active).toBe(false)
  expect(state().world.money).toBe(57)
  expect(state().script.running).toBe(false)
  r.fixture.assertInputUnchanged()
})

test('palette preparation cost is excluded from the existing 720ms dither budget', async () => {
  const r = await runPresentation([{ kind: 'ditherScreen', ms: 720 }, tail])
  const transition = await import('./dither-transition.js'),
    build = transition.buildDitherPalettePlan
  vi.spyOn(transition, 'buildDitherPalettePlan').mockImplementation((...args) => {
    const result = build(...args)
    r.cost(2000) // Transparent real implementation; only model elapsed external CPU work.
    return result
  })
  await r.start()
  await r.frame(0)
  expect(dither()).toMatchObject({ active: true, step: 0, pr: 0, prepareMs: 2000 })
  await r.frame(0)
  expect(dither()).toMatchObject({ active: true, step: 0, pr: 0 })
  await r.frame(10)
  expect(r.steps.mock.lastCall?.[3]).toBe(1)
  await r.frame(710)
  expect(r.steps.mock.lastCall?.[3]).toBe(72)
  expect(state().world.money).toBe(57)
  r.fixture.assertInputUnchanged()
})

test('a long world dissolve catches up one real output at a time after stalled draws', async () => {
  const r = await runPresentation([{ kind: 'ditherScreen', ms: 2160 }, tail])
  await r.start()
  await r.frame(0)
  // The wall clock reaches phase 3 before the second output. Spare frames
  // recover the cadence. The last two phases also need distinct submissions.
  for (const dt of [92, 12, 12, 4]) await r.frame(dt)
  for (let i = 5; i <= 70; i++) await r.frame(30)
  await r.frame(60)
  expect(dither()).toMatchObject({ active: true, step: 71 })
  expect(state().world.money).toBe(50)
  await r.frame(16)
  expect(r.steps.mock.calls.map((call) => call[3])).toEqual(Array.from({ length: 73 }, (_, i) => i))
  expect(dither().active).toBe(false)
  expect(state().world.money).toBe(57)
  r.fixture.assertInputUnchanged()
})
