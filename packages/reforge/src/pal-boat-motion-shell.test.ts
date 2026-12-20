// @vitest-environment jsdom
import type { AuthorCommand } from '@type-pal/content'
import { validateAuthorScenes, validateSprites } from '@type-pal/content'
import { expect, test, vi } from 'vitest'
import marketJson from '../../../projects/pal/content/scenes/s005.json' with { type: 'json' }
import islandJson from '../../../projects/pal/content/scenes/s014.json' with { type: 'json' }
import spritesJson from '../../../projects/pal/content/sprites.json' with { type: 'json' }
import {
  bootAutomaticScene,
  neighbor,
  sprite,
  target,
} from './__tests__/runtime-shell/automatic-scene.js'
import { drain, key } from './__tests__/runtime-shell/driver.js'
import { sceneWithCommands } from './__tests__/runtime-shell/project.js'
import { advance, state } from './__tests__/runtime-shell/scenarios.js'

test('canonical island dialogue leaves its ambient boat animation running; an added hold freezes it', async () => {
  const island = validateAuthorScenes([islandJson])[0]
  const boat = island?.entities.find((entity) => entity.id === 'e203')
  const entry = island?.hooks?.onEnter?.variants.default?.flow
  if (!boat || !('sprite' in boat) || entry?.kind !== 'stages')
    throw new Error('canonical island entry/page missing')
  const boatSprite = validateSprites(spritesJson).find((value) => value.id === boat.sprite)
  if (!boatSprite) throw new Error('canonical island boat sprite missing')
  const stage = entry.stages.find((value) => value.id === entry.initial)
  if (!stage) throw new Error('canonical island entry stage missing')
  const lastFrames = async (addHold: boolean) => {
    // 保留入场等待和两段对白的次序，在小地图重绑地址和称谓，旁船提供同帧对照。
    const body = stage.body.flatMap((command): AuthorCommand[] => {
      if (command.kind === 'takeEntity' || command.kind === 'releaseEntity') {
        expect(command.target).toEqual({ scene: 's014', entity: 'e203' })
        return [{ ...command, target }]
      }
      if (command.kind === 'dialog')
        return [
          {
            ...command,
            cue: {
              ...command.cue,
              identity: { kind: 'unbound', speaker: 'name.hero' },
              rows: command.cue.rows.map(() => ({ text: 'line.one' })),
            },
          },
        ]
      if (
        command.kind === 'wait' ||
        command.kind === 'clearDialog' ||
        command.kind === 'setPartyFacing'
      )
        return [command]
      throw new Error(`未核实的码头入场指令 ${command.kind}`)
    })
    if (addHold) {
      body.unshift({ kind: 'takeEntity', target })
      body.push({ kind: 'releaseEntity', target })
    }
    const first = sceneWithCommands('a', body)
    first.entities = [target, neighbor].map((address) => ({
      ...boat,
      id: address.entity,
      sprite: 'walker',
      pos: { col: address.entity === 'target' ? 4 : 6, row: 4, height: 0 },
      pages: boat.pages?.map((page) => ({
        ...page,
        animation: page.animation && { ...page.animation, sprite: 'walker' },
      })),
    }))
    const { h, unchanged } = await bootAutomaticScene(first, {
      presentationSprite: {
        ...boatSprite,
        id: 'walker',
        asset: 'sprite',
      },
    })
    const { WorldScenePresentation } = await import('./world-scene-presentation.js')
    const present = WorldScenePresentation.prototype.sprites
    const draws: Record<string, number | undefined>[] = []
    const rendered = vi
      .spyOn(WorldScenePresentation.prototype, 'sprites')
      .mockImplementation(function (this: InstanceType<typeof WorldScenePresentation>, input) {
        const selected = present.call(this, input)
        draws.push({
          target: this.renderedEntityFrame('target'),
          neighbor: this.renderedEntityFrame('neighbor'),
        })
        return selected
      })
    for (let turn = 0; turn < 18; turn++) {
      await h.frame(100)
      await drain()
    }
    expect(state().dialogue).toBe(true)
    const frames = (id: string) => draws.map((draw) => draw[id])
    const heldFrames = frames('target')
    expect(frames('neighbor')).toContain(1)
    for (let confirm = 0; confirm < 8; confirm++) await key(h, 'Enter')
    expect(state().script.running).toBe(false)
    draws.length = 0
    for (let turn = 0; turn < 15; turn++) {
      await h.frame(100)
      await drain()
    }
    expect(frames('target')).toContain(1)
    unchanged()
    rendered.mockRestore()
    await h.close()
    return heldFrames
  }
  const positive = await lastFrames(false)
  expect(positive.length).toBeGreaterThan(0)
  expect(positive).toContain(1)
  const counter = await lastFrames(true)
  expect(new Set(counter)).toEqual(new Set([0]))
})

test('a mounted ride preserves the carrier facing through every move; a normal move still turns it', async () => {
  for (const kind of ['ride', 'moveEntity'] as const) {
    const first = sceneWithCommands('a', [
      { kind: 'setPartyFacing', facing: 'up' },
      { kind: 'mountParty', target, dx: 1, dy: 2 },
      { kind, target, to: { col: 4, row: 1, height: 0 }, speed: 'normal' },
      { kind: 'giveMoney', delta: 9 },
    ])
    first.entities = [
      { id: 'target', sprite: 'walker', pos: { col: 4, row: 4, height: 0 }, facing: 'left' },
    ]
    const { h, unchanged } = await bootAutomaticScene(first)
    const observed: string[] = []
    await advance(h, () => {
      const carrier = state().entities.find((entity) => entity.id === 'target')
      if (!carrier) throw new Error('missing carrier')
      if (carrier.pos.row !== 4) observed.push(carrier.facing)
      return state().world.money === 59
    })
    expect(state().entities.find((entity) => entity.id === 'target')?.pos).toEqual({
      col: 4,
      row: 1,
      height: 0,
    })
    expect(observed.length).toBeGreaterThan(1)
    expect(new Set(observed)).toEqual(new Set([kind === 'ride' ? 'left' : 'up']))
    unchanged()
    await h.close()
  }
})

test('canonical boarding steps advance one continuous phase through their authored waits and settle when released', async () => {
  const market = validateAuthorScenes([marketJson])[0]
  const entry = market?.entities.find((entity) => entity.id === 'e123')?.behaviors?.trigger?.[
    'legacy-002'
  ]?.flow
  if (entry?.kind !== 'stages') throw new Error('canonical boarding counsel missing')
  const stage = entry.stages.find((value) => value.id === entry.initial)
  if (!stage) throw new Error('canonical boarding counsel stage missing')
  const walks = stage.body.filter((command) => command.kind === 'repeat')
  expect(walks.map((walk) => walk.count)).toEqual([4, 4])
  const body: AuthorCommand[] = [
    { kind: 'wait', ms: 200 },
    { kind: 'setEntityFrame', target, frame: 0 },
    ...walks.map((walk) => ({
      ...walk,
      body: walk.body.map((command) => {
        if (command.kind === 'stepEntity') return { ...command, target }
        if (command.kind === 'wait' || command.kind === 'clearDialog') return command
        throw new Error('unclassified canonical boarding step effect')
      }),
    })),
    { kind: 'wait', ms: 300 },
    { kind: 'giveMoney', delta: 9 },
  ]
  const first = sceneWithCommands('a', body)
  first.entities = [{ id: 'target', sprite: 'walker', pos: { col: 4, row: 4, height: 0 } }]
  const draws: {
    col: number
    row: number
    frame: number | undefined
    phase: number | undefined
  }[] = []
  const { h, unchanged } = await bootAutomaticScene(first, {
    observe: async () => {
      const { WorldScenePresentation } = await import('./world-scene-presentation.js')
      const present = WorldScenePresentation.prototype.sprites
      vi.spyOn(WorldScenePresentation.prototype, 'sprites').mockImplementation(function (
        this: InstanceType<typeof WorldScenePresentation>,
        input,
      ) {
        const rendered = present.call(this, input)
        const entity = input.entities.find((value) => value.id === 'target')
        if (entity)
          draws.push({
            col: entity.pos.col,
            row: entity.pos.row,
            frame: this.renderedEntityFrame('target'),
            phase: input.entityGait('target'),
          })
        return rendered
      })
    },
    // Eight legal frames in the shell asset; phase, independent of layout, must reach 1..8.
    presentationSprite: { ...sprite, layout: { kind: 'directional', framesPerDir: 2 } },
  })
  await advance(h, () => state().world.money === 59)
  for (let step = 1; step <= 8; step++) {
    const at = draws.filter(
      (draw) =>
        draw.col === 4 + Math.min(step, 4) * 0.25 &&
        draw.row === 4 + Math.max(step - 4, 0) * 0.25 &&
        draw.phase !== undefined,
    )
    expect(at.length, JSON.stringify({ step, draws })).toBeGreaterThan(0)
    expect(new Set(at.map((draw) => draw.phase))).toEqual(new Set([step]))
    expect(new Set(at.map((draw) => draw.frame))).toEqual(
      new Set([(step <= 4 ? 6 : 0) + (step % 2)]),
    )
  }
  await h.frame(100)
  await drain()
  expect(draws.at(-1)?.phase).toBeUndefined()
  unchanged()
})

test('boarding mount and ride keep the rower at the dock until the carrier starts', async () => {
  const market = validateAuthorScenes([marketJson])[0]
  const entry = market?.entities.find((entity) => entity.id === 'e116')?.behaviors?.trigger?.[
    'legacy-001'
  ]?.flow
  if (entry?.kind !== 'stages') throw new Error('canonical boat boarding missing')
  const stage = entry.stages.find((value) => value.id === entry.initial)
  if (!stage) throw new Error('canonical boat boarding stage missing')
  expect(stage.body.slice(-2)).toEqual([
    { kind: 'loadScene', scene: 's014' },
    {
      kind: 'selectEntityBehavior',
      target: { scene: 's005', entity: 'e117' },
      channel: 'auto',
      selection: { kind: 'use', value: 'row-away' },
    },
  ])
  const carrier = { scene: 's005', entity: 'e116' }
  const rower = { scene: 's005', entity: 'e117' }
  const mounts = stage.body.filter((c) => c.kind === 'mountParty')
  expect(mounts.map((c) => c.riders?.map((r) => r.target))).toEqual([undefined, [rower]])
  expect(stage.body.filter((c) => c.kind === 'takeEntity').map((c) => c.target)).toEqual([rower])
  // 仅重放接管、搭载和行船。完整入场与划桨指令另由 pal-island-boarding 核对。
  const body: AuthorCommand[] = [
    { kind: 'wait', ms: 200 },
    ...stage.body.flatMap((command): AuthorCommand[] => {
      if (command.kind === 'takeEntity') return [{ ...command, target: neighbor }]
      if (command.kind === 'mountParty') {
        expect(command.target).toEqual(carrier)
        return [
          {
            ...command,
            target,
            riders: command.riders?.map((rider) => ({ ...rider, target: neighbor })),
          },
        ]
      }
      if (command.kind === 'ride') {
        expect(command.target).toEqual(carrier)
        return [
          {
            ...command,
            target,
            to: { col: command.to.col - 122, row: command.to.row - 48, height: 0 },
          },
        ]
      }
      return []
    }),
    { kind: 'giveMoney', delta: 9 },
  ]
  const first = sceneWithCommands('a', body)
  first.entities = [
    { id: 'target', sprite: 'walker', pos: { col: 4, row: 4, height: 0 }, facing: 'down' },
    {
      id: 'neighbor',
      sprite: 'walker',
      pos: { col: 2, row: 6, height: 0 },
      facing: 'up',
    },
  ]
  const draws: { boat: number; rower: number }[] = []
  const { h, unchanged } = await bootAutomaticScene(first, {
    observe: async () => {
      const { WorldScenePresentation } = await import('./world-scene-presentation.js')
      const present = WorldScenePresentation.prototype.sprites
      vi.spyOn(WorldScenePresentation.prototype, 'sprites').mockImplementation(function (
        this: InstanceType<typeof WorldScenePresentation>,
        input,
      ) {
        const rendered = present.call(this, input)
        const boat = input.entities.find((value) => value.id === 'target')
        const rower = input.entities.find((value) => value.id === 'neighbor')
        if (boat && rower) draws.push({ boat: boat.pos.row, rower: rower.pos.row })
        return rendered
      })
    },
  })
  await advance(h, () => state().world.money === 59, 110)
  expect(draws.length).toBeGreaterThan(1)
  const departure = draws.findIndex((draw) => draw.boat !== 4)
  expect(departure).toBeGreaterThan(0)
  expect(new Set(draws.slice(0, departure).map((draw) => draw.rower))).toEqual(new Set([6]))
  expect(draws.slice(departure).every((draw) => draw.boat !== 4)).toBe(true)
  let previousRow = 6
  for (const draw of draws) {
    expect(draw.rower).toBeLessThanOrEqual(previousRow)
    previousRow = draw.rower
  }
  expect(state().entities.find((entity) => entity.id === 'neighbor')?.pos).toEqual({
    col: 2,
    row: -11.75,
    height: 0,
  })
  unchanged()
})
