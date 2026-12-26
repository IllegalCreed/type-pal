// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'

import {
  encounterScene,
  installBattleShell,
  screenContext,
} from './__tests__/runtime-shell/battle.js'
import { drain, key } from './__tests__/runtime-shell/driver.js'
import { hostileEncounterClaimed } from './__tests__/runtime-shell/motion-observation.js'
import { sceneWithCommands, shellScene } from './__tests__/runtime-shell/project.js'
import { advance, bootScenario, state } from './__tests__/runtime-shell/scenarios.js'
import { landingZone } from './__tests__/runtime-shell/scene-entry.js'

test('a world hostile takes quarter-steps and only claims near contact at the next step', async () => {
  const host = await installBattleShell()
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const sprites = vi.spyOn(WorldScenePresentation.prototype, 'sprites')
  const first = sceneWithCommands('a', [
    { kind: 'animEntity', target: { scene: 'a', entity: 'chaser' } },
  ])
  first.entities = [
    {
      id: 'chaser',
      sprite: 'walker',
      pos: { col: 5, row: 2, height: 0 },
      hostile: {
        enemyTeamId: 'encounter',
        chase: { range: 3, speed: 2 },
        onVictory: { kind: 'remain' },
        onPlayerFlee: { kind: 'remain' },
      },
    },
  ]
  const fixture = await bootScenario(host, { first })
  const enemyCol = () => state().entities.find((entity) => entity.id === 'chaser')?.pos.col
  const drawnFrame = () => {
    const painter = sprites.mock.contexts.at(-1)
    if (!(painter instanceof WorldScenePresentation))
      throw new Error('world painter was not called')
    return painter.renderedEntityFrame('chaser')
  }
  await host.frame(100)
  await drain()
  // Exactly at the chase radius, the authored idle pose still owns the draw.
  expect(state().player.pos).toEqual({ col: 2, row: 2, height: 0 })
  expect(enemyCol()).toBe(5)
  expect(drawnFrame()).toBe(1)
  await key(host, 'ArrowRight')
  expect(state().player.pos).toEqual({ col: 3, row: 2, height: 0 })
  expect(enemyCol()).toBe(5)
  // At 1.5 there is no pre-step contact. At 1.25 there is no post-step contact.
  for (const [phase, col] of [4.75, 4.5, 4.25].entries()) {
    await host.frame(100)
    await drain()
    expect(enemyCol()).toBe(col)
    expect(hostileEncounterClaimed()).toBe(false)
    // The authored animEntity left frame one. The first chase tick continues that register.
    expect(drawnFrame()).toBe(2 + phase)
  }
  await host.frame(100)
  await drain()
  expect(enemyCol()).toBe(4.25)
  expect(hostileEncounterClaimed()).toBe(true)
  await advance(host, () => state().renderDebug.inBattle)
  expect(state().player.pos).toEqual({ col: 3, row: 2, height: 0 })
  fixture.assertInputUnchanged()
})

test.each([
  {
    name: 'stands for four ticks and starts a fresh stride',
    cadence: { moveTicks: 2, restTicks: 4 },
    expected: [
      [4.75, 1],
      [4.5, 2],
      [4.5, 0],
      [4.5, 0],
      [4.5, 0],
      [4.5, 0],
      [4.25, 1],
      [4, 2],
    ],
  },
  {
    name: 'holds its facing and frame during a reset-only beat, then takes the next stride',
    cadence: { moveTicks: 1, restTicks: 1, holdOnRest: true },
    expected: [
      [4.75, 1],
      [4.75, 1],
      [4.5, 2],
      [4.5, 2],
      [4.25, 3],
      [4.25, 3],
      [4, 4],
      [4, 4],
    ],
  },
])('a pursuer $name', async ({ cadence, expected }) => {
  const host = await installBattleShell()
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const sprites = vi.spyOn(WorldScenePresentation.prototype, 'sprites')
  const first = sceneWithCommands('a', [])
  first.entities = [
    {
      id: 'chaser',
      sprite: 'walker',
      pos: { col: 5, row: 2, height: 0 },
      hostile: {
        enemyTeamId: 'encounter',
        chase: { range: 8, speed: 2, cadence },
        onVictory: { kind: 'remain' },
        onPlayerFlee: { kind: 'remain' },
      },
    },
  ]
  const fixture = await bootScenario(host, { first })
  const beats = []
  for (let i = 0; i < 8; i++) {
    await host.frame(100)
    await drain()
    const painter = sprites.mock.contexts.at(-1)
    if (!(painter instanceof WorldScenePresentation))
      throw new Error('world painter was not called')
    const enemy = state().entities.find((entity) => entity.id === 'chaser')
    beats.push([enemy?.pos.col, painter.renderedEntityFrame('chaser')])
  }
  expect(beats).toEqual(expected)
  fixture.assertInputUnchanged()
})

test.each([
  false,
  true,
])('landing touch present=%s owns the slot before post-step contact', async (touch) => {
  const host = await installBattleShell()
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const sprites = vi.spyOn(WorldScenePresentation.prototype, 'sprites')
  const first = encounterScene({ kind: 'remain' })
  if (touch) first.entities.push(landingZone('landing', 3, 2, [{ kind: 'giveMoney', delta: 7 }]))
  const fixture = await bootScenario(host, { first })
  expect(state().player.pos).toEqual({ col: 2, row: 2, height: 0 })
  await key(host, 'ArrowRight')
  expect(state().player.pos).toEqual({ col: 3, row: 2, height: 0 })
  expect(hostileEncounterClaimed()).toBe(!touch)
  expect(state().world.money).toBe(50)
  if (touch) {
    await advance(host, () => state().world.money === 57)
    expect(hostileEncounterClaimed()).toBe(false)
  } else {
    const landing = sprites.mock.calls.find(([{ player }]) => player.pos.col === 3)
    expect(landing?.[0].player).toMatchObject({
      pos: { col: 3, row: 2, height: 0 },
      facing: 'right',
      walking: true,
    })
    await advance(host, () => state().renderDebug.inBattle)
  }
  fixture.assertInputUnchanged()
})

test('a stationary chase advances each live world tick across a static frame strip or a directional group', async () => {
  const host = await installBattleShell()
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const sprites = vi.spyOn(WorldScenePresentation.prototype, 'sprites')
  const first = shellScene('a')
  const pos = { col: 7, row: 7, height: 0 }
  first.entities = ['strip', 'directions'].map((id) => ({
    id,
    sprite: id,
    pos: { ...pos },
    facing: 'left',
    hostile: {
      enemyTeamId: 'encounter',
      chase: { range: 2, speed: 2 },
      onVictory: { kind: 'remain' },
      onPlayerFlee: { kind: 'remain' },
    },
  }))
  const fixture = await bootScenario(host, {
    first,
    sprites: [
      { id: 'walker', label: 'Walker', asset: 'sprite', layout: { kind: 'static' } },
      { id: 'strip', label: 'Strip', asset: 'sprite', layout: { kind: 'static' } },
      {
        id: 'directions',
        label: 'Four directions',
        asset: 'sprite',
        layout: { kind: 'directional', framesPerDir: 2 },
      },
    ],
  })
  const drawn = () => {
    const world = sprites.mock.contexts.at(-1)
    if (!(world instanceof WorldScenePresentation)) throw new Error('world has not painted')
    return [world.renderedEntityFrame('strip'), world.renderedEntityFrame('directions')]
  }
  await host.frame(100)
  await drain()
  expect(drawn()).toEqual([1, 3])
  for (let n = 1; n <= 12; n++) {
    await host.frame(100)
    await drain()
    expect(drawn()).toEqual([(1 + n) % 11, 2 + ((1 + n) % 2)])
  }
  for (const entity of state().entities) expect(entity.pos).toEqual(pos)
  fixture.assertInputUnchanged()
})

test('a directional hostile keeps its departing stride and paints its contact turn before battle capture', async () => {
  const host = await installBattleShell()
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const sprites = vi.spyOn(WorldScenePresentation.prototype, 'sprites')
  const drawWorld = WorldScenePresentation.prototype.renderWorld
  const visits: { scene: string; frames: (number | undefined)[]; party: string[] }[] = []
  vi.spyOn(WorldScenePresentation.prototype, 'renderWorld').mockImplementation(function (
    this: InstanceType<typeof WorldScenePresentation>,
    input,
  ) {
    const camera = drawWorld.call(this, input)
    const scene = state().sceneId
    if (visits.at(-1)?.scene !== scene) visits.push({ scene, frames: [], party: [] })
    visits.at(-1)?.frames.push(this.renderedEntityFrame('chaser'))
    const world = sprites.mock.lastCall?.[0]
    if (world) visits.at(-1)?.party.push(world.player.facing)
    return camera
  })
  const first = shellScene('a')
  first.entities = [
    {
      id: 'chaser',
      sprite: 'walker',
      pos: { col: 5, row: 2, height: 0 },
      hostile: {
        enemyTeamId: 'encounter',
        chase: { range: 3, speed: 2 },
        onVictory: { kind: 'remain' },
        onPlayerFlee: { kind: 'remain' },
      },
    },
    landingZone('exit', 3, 3, [{ kind: 'loadScene', scene: 'b' }]),
  ]
  const fixture = await bootScenario(host, {
    first,
    second: sceneWithCommands('b', [
      { kind: 'wait', ms: 200 },
      { kind: 'loadScene', scene: 'a', pos: { col: 4, row: 3, height: 0 }, facing: 'right' },
    ]),
    sprites: [
      {
        id: 'walker',
        label: 'Walker',
        asset: 'sprite',
        layout: { kind: 'directional', framesPerDir: 2 },
      },
    ],
  })
  const ctx = screenContext()
  const read = ctx.getImageData.bind(ctx)
  const contact: (number | undefined)[] = []
  vi.spyOn(ctx, 'getImageData').mockImplementation((...args) => {
    if (hostileEncounterClaimed()) contact.push(visits.at(-1)?.frames.at(-1))
    return read(...args)
  })
  // One stationary chase tick makes the departing stride visibly different from standing.
  await host.frame(100)
  await drain()
  await key(host, 'ArrowRight')
  await key(host, 'ArrowDown')
  host.key('ArrowUp')
  try {
    await advance(host, () => state().renderDebug.inBattle)
  } finally {
    host.release('ArrowUp')
  }
  expect(visits.map((v) => v.scene)).toEqual(['a', 'b', 'a'])
  expect(visits[0]?.frames.at(-1)).toBe(3)
  expect(visits[2]?.frames[0]).toBe(3)
  expect(state().entities.find((e) => e.id === 'chaser')?.facing).toBe('down')
  expect(contact[0]).toBe(0)
  expect([...new Set(visits[2]?.party)]).toEqual(['right'])
  fixture.assertInputUnchanged()
})

test('offscreen respawn clears the contact frame and the next chase tick advances in place', async () => {
  const host = await installBattleShell()
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const sprites = vi.spyOn(WorldScenePresentation.prototype, 'sprites')
  const target = { scene: 'a', entity: 'watch' }
  const first = sceneWithCommands('a', [
    { kind: 'setEntityFrame', target, frame: 0 },
    { kind: 'hideEntity', target, ticks: 2 },
  ])
  const pos = { col: 24, row: 2, height: 0 }
  first.entities = [
    {
      id: target.entity,
      sprite: 'walker',
      pos: { ...pos },
      facing: 'left',
      hostile: {
        enemyTeamId: 'encounter',
        chase: { range: 2, speed: 2, cadence: { moveTicks: 1, restTicks: 1, holdOnRest: true } },
        onVictory: { kind: 'hide', ticks: 2 },
        onPlayerFlee: { kind: 'remain' },
      },
    },
  ]
  const fixture = await bootScenario(host, {
    first,
    mapSize: 16,
    sprites: [
      {
        id: 'walker',
        label: 'Walker',
        asset: 'sprite',
        layout: { kind: 'directional', framesPerDir: 3 },
      },
    ],
  })
  const frame = () => {
    const world = sprites.mock.contexts.at(-1)
    if (!(world instanceof WorldScenePresentation)) throw new Error('world has not painted')
    return world.renderedEntityFrame(target.entity)
  }
  await advance(host, () => state().world.entityLifecycles?.a?.watch?.phase === 'awaitingExit')
  expect(frame()).toBeUndefined()
  // The 3-frame group runs 0,1,0,2. Every rest beat holds its last pose.
  for (const expected of [3, 4, 4, 3, 3, 5]) {
    await host.frame(100)
    await drain()
    expect(frame()).toBe(expected)
    expect(state().world.entityLifecycles?.a?.watch).toBeUndefined()
    expect(state().entities[0]?.pos).toEqual(pos)
  }
  fixture.assertInputUnchanged()
})
