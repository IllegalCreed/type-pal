// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'

import {
  automaticTimer,
  encounterScene,
  finishBattle,
  installBattleShell,
  screenContext,
} from './__tests__/runtime-shell/battle.js'
import { drain, key, paintedText } from './__tests__/runtime-shell/driver.js'
import { hostileEncounterClaimed } from './__tests__/runtime-shell/motion-observation.js'
import { sceneWithCommands } from './__tests__/runtime-shell/project.js'
import {
  advance,
  bootScenario,
  combatActor,
  opponent,
  session,
  state,
} from './__tests__/runtime-shell/scenarios.js'
import { expectDefined } from './defined.js'

test('an authored victory fade darkens the last drawn prompt then reveals the committed map', async () => {
  const host = await installBattleShell()
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
  const first = encounterScene({ kind: 'hide', ticks: 800 })
  const fixture = await bootScenario(host, {
    first,
    hostileVictoryTransition: 'fade',
    enemies: [
      opponent({
        onDefeated: [
          {
            kind: 'dialog',
            cue: {
              identity: { kind: 'narration' },
              slot: 'narration',
              rows: [{ text: 'line.one' }],
            },
          },
        ],
      }),
    ],
  })
  host.trackVictory(hostileEncounterClaimed)
  await key(host, 'ArrowRight')
  await advance(host, () => state().renderDebug.inBattle)
  await finishBattle(host)
  await advance(host, () => paintedText(host, (text) => text === 'First'))
  expect(state().world.party[0]?.hp).toBe(80)
  expect(state().dialogue).toBe(true)
  const ctx = screenContext()
  const tint = vi.spyOn(await import('./ambience-compositor.js'), 'compositeAmbienceTint')
  const labels = host.text.mock.calls.length
  await host.frame()
  expect(host.text.mock.calls.length).toBeGreaterThan(labels)
  expect(tint).toHaveBeenCalledTimes(1)
  expect(tint.mock.invocationCallOrder[0]).toBeGreaterThan(
    expectDefined(host.text.mock.invocationCallOrder.at(-1)),
  )
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const drawWorld = vi.spyOn(WorldScenePresentation.prototype, 'renderWorld')
  const readPixels = vi.spyOn(ctx, 'getImageData')
  const drawPixels = vi.spyOn(ctx, 'putImageData')
  const fill = ctx.fillRect.bind(ctx)
  const fadeFrames: { alpha: number; worldDrawn: boolean }[] = []
  let assignedAlpha: number | undefined
  let assignedStyle: string | CanvasGradient | CanvasPattern | undefined
  let alpha = ctx.globalAlpha
  let fillStyle = ctx.fillStyle
  // Inspect actual Canvas API calls; do not mistake the map's black clear for a fade overlay.
  Object.defineProperty(ctx, 'globalAlpha', {
    get: () => alpha,
    set: (value: number) => {
      alpha = value
      assignedAlpha = value
    },
  })
  Object.defineProperty(ctx, 'fillStyle', {
    get: () => fillStyle,
    set: (value: typeof fillStyle) => {
      fillStyle = value
      assignedStyle = value
    },
  })
  vi.spyOn(ctx, 'fillRect').mockImplementation((x, y, width, height) => {
    fill(x, y, width, height)
    if (
      assignedAlpha !== undefined &&
      assignedStyle === '#000' &&
      x === 0 &&
      y === 0 &&
      width === ctx.canvas.width &&
      height === ctx.canvas.height
    ) {
      fadeFrames.push({ alpha: assignedAlpha, worldDrawn: drawWorld.mock.calls.length > 0 })
    }
    assignedAlpha = undefined
    assignedStyle = undefined
  })
  await key(host, 'Enter')
  expect(hostileEncounterClaimed(), 'exploration is fenced until the return fade finishes').toBe(
    true,
  )
  expect(state().world.party[0]?.hp).toBe(90)
  expect(state().entities.find(({ id }) => id === 'chaser')?.hidden).toBe(true)
  const held = readPixels.mock.results.at(-1)?.value
  expect(held).toBeDefined()
  expect(drawPixels.mock.calls.at(-1)?.[0]).toBe(held)
  // Sample the 600 ms fade at exact eighths. The palette has levels 0..60 over 64.
  function expectPaletteShade(light: number, worldDrawn: boolean): void {
    expect(fadeFrames.at(-1)).toEqual({ alpha: 1 - light / 64, worldDrawn })
  }
  expectPaletteShade(60, false)
  for (const level of [52, 45, 37, 30, 22, 15, 7, 0]) {
    drawPixels.mockClear()
    tint.mockClear()
    await key(host, 'Escape', 75)
    expect(state().renderDebug.menuActive).toBe(false)
    expect(drawWorld).not.toHaveBeenCalled()
    expect(tint).not.toHaveBeenCalled()
    expect(drawPixels.mock.lastCall?.[0]).toBe(held)
    expectPaletteShade(level, false)
  }
  // The first paint of the committed world is still completely hidden.
  drawPixels.mockClear()
  for (const level of [0, 7, 15, 22, 30, 37, 45, 52]) {
    await key(host, 'Escape', 75)
    expect(state().renderDebug.menuActive).toBe(false)
    expect(hostileEncounterClaimed()).toBe(true)
    expect(drawPixels).not.toHaveBeenCalled()
    expectPaletteShade(level, true)
  }
  const darkFrames = fadeFrames.length
  const worldFrames = drawWorld.mock.calls.length
  await key(host, 'Escape', 75)
  expect(drawWorld.mock.calls.length).toBeGreaterThan(worldFrames)
  expect(fadeFrames).toHaveLength(darkFrames)
  expect(hostileEncounterClaimed()).toBe(false)
  expect(state().renderDebug.menuActive).toBe(false)
  await key(host, 'Escape')
  expect(state().renderDebug.menuActive).toBe(true)
  fixture.assertInputUnchanged()
})

test('world automation preserves its pending wait and contact-frame action through a hostile victory', async () => {
  const host = await installBattleShell()
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
  const first = encounterScene({ kind: 'hide', ticks: 800 })
  first.entities.push(
    automaticTimer('world-timer', [
      { kind: 'wait', ms: 200 },
      { kind: 'giveMoney', delta: 10 },
      { kind: 'wait', ms: 200 },
      { kind: 'giveMoney', delta: 20 },
    ]),
    automaticTimer('world-continuation', [
      { kind: 'wait', ms: 450 },
      { kind: 'giveMoney', delta: 40 },
    ]),
  )
  const fixture = await bootScenario(host, {
    first,
    hostileVictoryTransition: 'fade',
    enemies: [opponent({ onDefeated: [{ kind: 'giveMoney', delta: 1 }] })],
  })
  await advance(host, () => state().world.money === 60, 3)
  await host.frame(100)
  await key(host, 'ArrowRight')
  expect(hostileEncounterClaimed()).toBe(true)
  expect(state().world.money).toBe(60)
  await advance(host, () => state().renderDebug.inBattle)
  expect(state().world.money).toBe(60)
  await finishBattle(host)
  await advance(host, () => state().entities.find(({ id }) => id === 'chaser')?.hidden === true)
  expect(hostileEncounterClaimed()).toBe(true)
  expect(state().world.money).toBe(68)
  await advance(host, () => !hostileEncounterClaimed())
  expect(state().world.money).toBe(88)
  await host.frame(49)
  expect(state().world.money).toBe(88)
  await host.frame(1)
  expect(state().world.money).toBe(128)
  await host.frame(100)
  expect(state().world.money).toBe(128)
  fixture.assertInputUnchanged()
})

test('a replacement battle discards the old victory fade and never draws its held frame again', async () => {
  const host = await installBattleShell()
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
  const first = encounterScene({ kind: 'hide', ticks: 800 }, 'fade')
  const fixture = await bootScenario(host, { first, hostileVictoryTransition: 'direct' })
  await key(host, 'ArrowRight')
  await advance(host, () => state().renderDebug.inBattle)
  const ctx = screenContext()
  const draw = vi.spyOn(ctx, 'putImageData')
  await finishBattle(host)
  await advance(host, () => draw.mock.calls.length > 0)
  expect(state().entities.find(({ id }) => id === 'chaser')?.hidden).toBe(true)
  expect(hostileEncounterClaimed()).toBe(true)
  const oldFrame = draw.mock.calls.at(-1)?.[0]
  expect(oldFrame).toBeDefined()
  const result = state()
    .startBattle('encounter')
    .catch((error: unknown) => error)
  try {
    await advance(host, () => state().renderDebug.inBattle)
    expect(hostileEncounterClaimed()).toBe(false)
    draw.mockClear()
    for (let i = 0; i < 15; i++) await host.frame(100)
    expect(draw.mock.calls.some(([frame]) => frame === oldFrame)).toBe(false)
    expect(state().renderDebug.inBattle).toBe(true)
  } finally {
    if (state().renderDebug.inBattle) session().cancel()
    await result
  }
  fixture.assertInputUnchanged()
})

const directReturnCases = [
  {
    name: 'a battle-end upper dialogue leaves with its battle frame on a direct world return',
    projectTransition: undefined,
    victoryTransition: undefined,
  },
  {
    name: 'an explicit hostile direct return overrides the project fade',
    projectTransition: 'fade' as const,
    victoryTransition: 'direct' as const,
  },
] as const

for (const { name, projectTransition, victoryTransition } of directReturnCases)
  test(name, async () => {
    const host = await installBattleShell()
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    const first = encounterScene({ kind: 'hide', ticks: 800 }, victoryTransition)
    const fixture = await bootScenario(host, {
      first,
      hostileVictoryTransition: projectTransition,
      enemies: [
        opponent({
          onDefeated: [
            {
              kind: 'dialog',
              cue: {
                identity: { kind: 'narration' },
                slot: 'top',
                rows: [{ text: 'line.one', speed: 0 }],
              },
            },
          ],
        }),
      ],
    })
    host.trackVictory(hostileEncounterClaimed)
    const drawsUpperDialogue = () => paintedText(host, (text) => text === 'First')
    await key(host, 'ArrowRight')
    await advance(host, () => state().renderDebug.inBattle)
    await finishBattle(host)
    await advance(host, drawsUpperDialogue)
    expect(state().dialogue).toBe(true)
    await key(host, 'Enter')
    expect(hostileEncounterClaimed(), 'the direct return must not start a fade').toBe(false)
    host.text.mockClear()
    await host.frame()
    expect(drawsUpperDialogue(), 'battle-end dialogue drew over the resumed world').toBe(false)
    await key(host, 'Escape')
    expect(state().renderDebug.menuActive).toBe(true)
    fixture.assertInputUnchanged()
  })

test('normal hostile defeat keeps the battle frame through confirmation and black fade before reload', async () => {
  const host = await installBattleShell()
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const drawWorld = vi.spyOn(WorldScenePresentation.prototype, 'renderWorld')
  let blackAlpha = 0
  const reload = vi.fn(() => blackAlpha)
  vi.stubGlobal('location', { ...location, reload })
  const hero = combatActor()
  if (!hero.battler) throw new Error('missing battler')
  hero.battler.baseStats.hp = 1
  const foe = opponent()
  foe.stats.health = 999
  foe.stats.attackStrength = 300
  const first = encounterScene({ kind: 'remain' })
  const fixture = await bootScenario(host, { first, actors: [hero], enemies: [foe] })
  await key(host, 'ArrowRight')
  await advance(host, () => state().renderDebug.inBattle)
  const battle = session()
  const worldFrames = drawWorld.mock.calls.length
  await key(host, 'd')
  await advance(host, () => battle.debugPlayers()[0]?.hp === 0)
  expect(battle.debugReadiness().phase).toBe('acting')
  expect(state().renderDebug.inBattle).toBe(true)
  await advance(host, () => battle.debugReadiness().phase === 'over')
  expect(state().renderDebug.inBattle).toBe(false)
  await advance(host, () => !state().renderDebug.inBattle && state().dialogue)
  expect(state().world.party[0]?.hp).toBe(0)
  expect(drawWorld.mock.calls.length).toBe(worldFrames)
  const ctx = screenContext()
  const fillRect = ctx.fillRect.bind(ctx)
  vi.spyOn(ctx, 'fillRect').mockImplementation((x, y, width, height) => {
    fillRect(x, y, width, height)
    if (
      ctx.fillStyle === '#000' &&
      x === 0 &&
      y === 0 &&
      width === ctx.canvas.width &&
      height === ctx.canvas.height
    )
      blackAlpha = ctx.globalAlpha
  })
  for (let i = 0; i < 6 && state().dialogue; i++) await key(host, 'Enter', 200)
  expect(state().dialogue).toBe(false)
  for (let i = 0; i < 5; i++) {
    await host.frame(100)
    await drain()
  }
  expect(reload).not.toHaveBeenCalled()
  expect(blackAlpha).toBeCloseTo(5 / 6)
  await advance(host, () => reload.mock.calls.length > 0)
  expect(reload).toHaveBeenCalledOnce()
  expect(reload).toHaveReturnedWith(1)
  fixture.assertInputUnchanged()
})

test('the first authored postbattle hold starts after the first world placement is drawn', async () => {
  const host = await installBattleShell()
  const { RuntimeFrameSession } = await import('./runtime-frame-session.js')
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const id = 'relative'
  const target = { scene: 'a', entity: id }
  const scenario = sceneWithCommands('a', [
    { kind: 'startBattle', enemyTeamId: 'encounter', auto: true },
    { kind: 'setEntityPos', target, pos: { col: 4, row: 2, height: 0 } },
    { kind: 'wait', ms: 100 },
    { kind: 'nudgeEntity', target, dx: 6, dy: -3 },
  ])
  scenario.entities = [
    {
      id,
      sprite: 'walker',
      pos: { col: 3, row: 2, height: 0 },
    },
  ]
  const order: Array<'first-pose' | 'timer' | 'step'> = []
  const timer = RuntimeFrameSession.prototype.scheduleWait
  const draw = WorldScenePresentation.prototype.renderWorld
  vi.spyOn(RuntimeFrameSession.prototype, 'scheduleWait').mockImplementation(function (
    this: InstanceType<typeof RuntimeFrameSession>,
    ms,
    signal,
  ) {
    const relative = state().entities.find((actor) => actor.id === id)
    if (ms === 100 && relative?.pos.col === 4) order.push('timer')
    return timer.call(this, ms, signal)
  })
  vi.spyOn(WorldScenePresentation.prototype, 'renderWorld').mockImplementation(function (
    this: InstanceType<typeof WorldScenePresentation>,
    input,
  ) {
    const output = draw.call(this, input)
    const relative = input.sprites.find(({ eventObject }) => eventObject)
    if (relative?.worldX === 32 && relative.worldY === 48 && !order.includes('first-pose'))
      order.push('first-pose')
    if (relative?.worldX === 38 && relative.worldY === 45 && !order.includes('step'))
      order.push('step')
    return output
  })
  const fixture = await bootScenario(host, { first: scenario })
  await advance(host, () => state().renderDebug.inBattle)
  await finishBattle(host)
  await advance(host, () => !state().script.running)
  expect(order).toEqual(['first-pose', 'timer', 'step'])
  fixture.assertInputUnchanged()
})
