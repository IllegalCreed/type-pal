// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'

import { deferred } from './__tests__/deferred.js'
import {
  automaticTimer,
  encounterScene,
  finishBattle,
  installBattleShell,
  screenContext,
} from './__tests__/runtime-shell/battle.js'
import { drain, key } from './__tests__/runtime-shell/driver.js'
import { hostileEncounterClaimed } from './__tests__/runtime-shell/motion-observation.js'
import { sceneWithCommands, shellScene } from './__tests__/runtime-shell/project.js'
import { advance, bootScenario, session, state } from './__tests__/runtime-shell/scenarios.js'
import { interactiveWalker } from './__tests__/runtime-shell/scene-entry.js'
import { expectDefined } from './defined.js'

// Make the endpoints distinguishable in the DOM shim. The shell owns capture, timing and drawing.
function observeReveal() {
  const ctx = screenContext()
  const readPixels = ctx.getImageData.bind(ctx)
  const getPixels = vi.spyOn(ctx, 'getImageData').mockImplementation((...args) => {
    const pixels = readPixels(...args)
    pixels.data.fill(getPixels.mock.calls.length === 1 ? 11 : 83)
    return pixels
  })

  const draw = vi.spyOn(ctx, 'putImageData')
  return { capture: getPixels, draw }
}

// SDLPal VIDEO_SwitchScreen advances through a flat 320×200 framebuffer. A logical pixel
// occupies a full 4×4 block here. The byte values chosen above are independent of endianness.
function expectReveal(frame: ImageData | undefined, visible: readonly number[]) {
  const { width, height, data } = expectDefined(frame)
  expect([width, height, data.length]).toEqual([1280, 800, 1280 * 800 * 4])
  const actual = new Uint32Array(data.buffer, data.byteOffset, width * height)
  for (let pixel = 0; pixel < 320 * 200; pixel++) {
    const expected = visible.includes(pixel % 6) ? 0x53535353 : 0x0b0b0b0b
    const origin = (Math.floor(pixel / 320) * width + (pixel % 320)) * 4
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        const offset = origin + y * width + x
        if (actual[offset] !== expected)
          expect(actual[offset], `logical pixel ${pixel}, subpixel (${x},${y})`).toBe(expected)
      }
    }
  }
}

test('a native hostile reveal replaces six whole pixel bands before command input opens', async () => {
  const host = await installBattleShell()
  const first = encounterScene({ kind: 'remain' })
  const fixture = await bootScenario(host, { first })
  const { capture: getPixels, draw } = observeReveal()
  await key(host, 'ArrowRight')
  expect(hostileEncounterClaimed()).toBe(true)
  expect(getPixels).toHaveBeenCalledTimes(1)
  expect(draw, 'the landing paints before the held world image').not.toHaveBeenCalled()
  const revealed: number[] = []
  for (const dt of [100, 99]) {
    await key(host, 'Escape', dt)
    expectReveal(draw.mock.lastCall?.[0], revealed)
    expect(state().renderDebug.inBattle).toBe(false)
    expect(state().renderDebug.menuActive).toBe(false)
  }
  // Preparation may require a browser IO turn. Each completed reveal band is inspected as drawn.
  for (let i = 0; i < 60 && getPixels.mock.calls.length < 2; i++) {
    await host.frame(1)
    await host.settleIO()
  }
  expect(getPixels).toHaveBeenCalledTimes(2)
  for (const [round, column] of [0, 3, 1, 5, 2, 4].entries()) {
    if (round) await key(host, 'Escape', round === 5 ? 77 : 60)
    revealed.push(column)
    expectReveal(draw.mock.lastCall?.[0], revealed)
    expect(state().renderDebug.inBattle).toBe(false)
    expect(state().renderDebug.menuActive).toBe(false)
  }
  await key(host, 'Escape', 59)
  expect(state().renderDebug.inBattle).toBe(false)
  await key(host, 'Escape', 1)
  expect(state().renderDebug.inBattle).toBe(true)
  expect(state().renderDebug.menuActive).toBe(false)
  fixture.assertInputUnchanged()
})

test('a scripted battle asset failure releases the held world and resumes a pending auto wait', async () => {
  const host = await installBattleShell()
  const first = shellScene('a')
  first.entities = [
    interactiveWalker('ambush', 1, [
      { kind: 'startBattle', enemyTeamId: 'encounter' },
      { kind: 'giveMoney', delta: 100 },
    ]),
    automaticTimer('timer', [
      { kind: 'wait', ms: 350 },
      { kind: 'giveMoney', delta: 7 },
    ]),
  ]
  const fixture = await bootScenario(host, { first })
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const drawWorld = vi.spyOn(WorldScenePresentation.prototype, 'renderWorld')
  const ctx = screenContext()
  const drawHeld = vi.spyOn(ctx, 'putImageData')
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const assetRead = deferred()
  let requested = false
  fixture.fixture.hooks.read = async (path) => {
    if (path !== 'assets/generated/fighter.rle') return
    requested = true
    await assetRead.promise
    throw new Error('fighter file unavailable')
  }
  try {
    await key(host, ' ')
    await advance(host, () => requested)
    expect(state().script.running).toBe(true)
    const held = drawHeld.mock.calls.at(-1)?.[0]
    expect(held).toBeDefined()
    drawWorld.mockClear()
    await key(host, 'Escape', 400)
    expect(drawHeld.mock.calls.at(-1)?.[0]).toBe(held)
    expect(drawWorld).not.toHaveBeenCalled()
    expect(state().world.money).toBe(50)
    expect(state().renderDebug).toMatchObject({ inBattle: false, menuActive: false })

    assetRead.resolve()
    await advance(host, () => !state().script.running && drawWorld.mock.calls.length > 0)
    expect(error).toHaveBeenCalledExactlyOnceWith(
      '[script]',
      'ambush',
      new Error(
        '工程 "shell-project" 读取 AssetId "fighter" 失败:期望 kind=battle-sprite，登记 path=assets/generated/fighter.rle；fighter file unavailable',
      ),
    )
    const heldDraws = drawHeld.mock.calls.length
    expect(state().world.money).toBe(50)
    await advance(host, () => state().world.money === 57)
    expect(drawHeld.mock.calls).toHaveLength(heldDraws)
    expect(state().sceneId).toBe('a')
    expect(state().world.party[0]?.hp).toBe(80)
    await key(host, 'Escape')
    expect(state().renderDebug).toMatchObject({ inBattle: false, menuActive: true })
    fixture.assertInputUnchanged()
  } finally {
    assetRead.resolve()
  }
})

test('replacing a scripted battle mid-reveal discards its canvas and its continuation', async () => {
  const host = await installBattleShell()
  const fixture = await bootScenario(host, {
    first: sceneWithCommands('a', [
      { kind: 'wait', ms: 200 },
      { kind: 'startBattle', enemyTeamId: 'encounter' },
      { kind: 'giveMoney', delta: 100 },
    ]),
  })
  const { capture, draw } = observeReveal()
  await advance(host, () => capture.mock.calls.length === 2)
  const firstBand = draw.mock.calls.at(-1)?.[0]
  expect(firstBand).toBe(capture.mock.results[0]?.value)
  expectReveal(firstBand, [0])
  expect(state().script.running).toBe(true)
  expect(state().renderDebug.inBattle).toBe(false)

  const replacement = state()
    .startBattle('encounter')
    .catch((reason: unknown) => reason)
  try {
    draw.mockClear()
    await advance(host, () => state().renderDebug.inBattle && !state().script.running)
    await finishBattle(host)
    expect(await replacement).toBe('victory')
    expect(draw.mock.calls.some(([frame]) => frame === firstBand)).toBe(false)
    expect(state().world.money).toBe(57)
    expect(state().sceneId).toBe('a')
    fixture.assertInputUnchanged()
  } finally {
    if (state().renderDebug.inBattle) session().cancel()
    await replacement
  }
})

test('delayed battle sprite cannot commit a battle after the scene owner has changed', async () => {
  const host = await installBattleShell()
  const fixture = await bootScenario(host)
  const before = structuredClone(state().world)
  let entered = 0
  let completed = 0
  const sprite = deferred()
  fixture.fixture.hooks.read = async (path) => {
    if (path === 'assets/generated/fighter.rle') {
      entered++
      await sprite.promise
      completed++
    }
  }
  const observed: { settled: boolean; error?: unknown; result?: unknown } = { settled: false }
  const pending = state().startBattle('encounter')
  const outcome = pending.then(
    (result) => {
      observed.settled = true
      observed.result = result
    },
    (error: unknown) => {
      observed.settled = true
      observed.error = error
    },
  )
  try {
    await advance(host, () => entered > 0)
    expect(completed).toBe(0)
    expect(state().renderDebug.inBattle).toBe(false)
    await key(host, ']')
    await advance(host, () => state().sceneId === 'b')
    sprite.resolve()
    // Either actual rejection or an illicit late session is observable without awaiting
    // a mutated battle that would stay open forever. Cleanup never masks this assertion.
    await advance(host, () => observed.settled || state().renderDebug.inBattle)
    expect(observed).toMatchObject({ settled: true, error: { name: 'AbortError' } })
    await drain()
    expect(completed).toBe(entered)
    expect(state().sceneId).toBe('b')
    expect(state().renderDebug.inBattle).toBe(false)
    expect(state().world).toEqual(before)
    fixture.assertInputUnchanged()
  } finally {
    sprite.resolve()
    if (state().renderDebug.inBattle) session().cancel()
    await outcome
  }
})
