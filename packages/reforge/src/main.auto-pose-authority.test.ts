// @vitest-environment jsdom
import type { AuthorCommand, Facing } from '@type-pal/content'
import { expect, test, vi } from 'vitest'
import { deferred } from './__tests__/deferred.js'
import {
  automatic,
  bootAutomaticScene,
  neighbor,
  target,
} from './__tests__/runtime-shell/automatic-scene.js'
import { drain, key } from './__tests__/runtime-shell/driver.js'
import { sceneWithCommands, shellScene } from './__tests__/runtime-shell/project.js'
import { quickRestoreAfterStep } from './__tests__/runtime-shell/quick-restore.js'
import { advance, state } from './__tests__/runtime-shell/scenarios.js'
import { IndexedDbSaveStore } from './save/store.js'

test('take preserves the remaining automatic wait while the neighbor continues, then release resumes it', async () => {
  const first = sceneWithCommands('a', [
    { kind: 'wait', ms: 300 },
    { kind: 'takeEntity', target },
    { kind: 'wait', ms: 2000 },
    { kind: 'releaseEntity', target },
    { kind: 'giveMoney', delta: 9 },
  ])
  first.entities = [
    automatic('target', [
      { kind: 'wait', ms: 1300 },
      { kind: 'setEntityFrame', target, frame: 1 },
      { kind: 'giveMoney', delta: 7 },
    ]),
    automatic('neighbor', [
      { kind: 'wait', ms: 500 },
      { kind: 'giveMoney', delta: 17 },
    ]),
  ]
  const { h, unchanged } = await bootAutomaticScene(first)
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const drawnFrame = vi.spyOn(WorldScenePresentation.prototype, 'setEntityFrame')
  await advance(h, () => state().world.money === 67)
  expect(state().script.running).toBe(true)
  expect(drawnFrame.mock.calls).toEqual([])
  await advance(h, () => !state().script.running)
  expect(state().world.money).toBe(76)
  expect(drawnFrame.mock.calls).toEqual([])
  for (let turn = 0; turn < 9; turn++) {
    await h.frame(100)
    await drain()
  }
  expect(state().world.money).toBe(76)
  expect(drawnFrame.mock.calls).toEqual([])
  await h.frame(100)
  await drain()
  expect(state().world.money).toBe(83)
  expect(drawnFrame.mock.calls).toEqual([['target', 1]])
  unchanged()
})

test('a taken automatic owner evaluates its branch only after release', async () => {
  const order: string[] = []
  const first = sceneWithCommands('a', [
    { kind: 'takeEntity', target },
    { kind: 'wait', ms: 500 },
    { kind: 'giveMoney', delta: 10 },
    { kind: 'releaseEntity', target },
  ])
  first.entities = [
    automatic('target', [
      {
        kind: 'branch',
        cond: { kind: 'hasMoney', atLeast: 60 },
        then: [{ kind: 'giveMoney', delta: 7 }],
        else: [{ kind: 'giveMoney', delta: 11 }],
      },
    ]),
  ]
  const { h, unchanged } = await bootAutomaticScene(first, {
    observe: async () => {
      const { BaseProjectScriptRuntimeHost } = await import('./script-project-core.js')
      const { MotionRuntimeCoordinator } = await import('./motion-runtime-coordinator.js')
      const evaluate = BaseProjectScriptRuntimeHost.prototype.evalCondition
      vi.spyOn(BaseProjectScriptRuntimeHost.prototype, 'evalCondition').mockImplementation(
        function (this: InstanceType<typeof BaseProjectScriptRuntimeHost>, ...args) {
          order.push('branch')
          return evaluate.apply(this, args)
        },
      )
      const take = MotionRuntimeCoordinator.prototype.setAuthority
      vi.spyOn(MotionRuntimeCoordinator.prototype, 'setAuthority').mockImplementation(function (
        this: InstanceType<typeof MotionRuntimeCoordinator>,
        ...args
      ) {
        order.push(`take:${args[0]}`)
        return take.apply(this, args)
      })
      const release = MotionRuntimeCoordinator.prototype.releaseAuthority
      vi.spyOn(MotionRuntimeCoordinator.prototype, 'releaseAuthority').mockImplementation(function (
        this: InstanceType<typeof MotionRuntimeCoordinator>,
        ...args
      ) {
        order.push(`release:${args[0]}`)
        return release.apply(this, args)
      })
    },
  })
  await advance(h, () => !state().script.running)
  expect(order).toEqual(['take:target', 'release:target', 'branch'])
  expect(state().world.money).toBe(67)
  unchanged()
})

test('automatic map IO ready during take commits neither canonical nor live map until release', async () => {
  const first = sceneWithCommands('a', [
    { kind: 'wait', ms: 300 },
    { kind: 'takeEntity', target },
    { kind: 'giveMoney', delta: 1 },
    { kind: 'wait', ms: 1000 },
    { kind: 'releaseEntity', target },
  ])
  first.entities = [
    automatic('target', [
      { kind: 'wait', ms: 200 },
      { kind: 'setSceneMapOverride', mapId: 'map-b' },
      { kind: 'giveMoney', delta: 7 },
    ]),
  ]
  const { h, fixture, unchanged } = await bootAutomaticScene(first)
  const { ActiveScene } = await import('./active-scene.js')
  const replacement = vi.spyOn(ActiveScene.prototype, 'replaceMap')
  let started = false
  const readGate = deferred()
  fixture.hooks.read = async (path) => {
    if (path !== 'content/maps/b.json') return
    started = true
    await readGate.promise
  }
  try {
    await advance(h, () => state().world.money !== 50)
    expect({
      started,
      money: state().world.money,
      overrides: state().world.script?.mapOverride,
    }).toEqual({ started: true, money: 51, overrides: undefined })
    expect(replacement).not.toHaveBeenCalled()
    readGate.resolve()
    await drain()
    await h.settleIO()
    for (let turn = 0; turn < 5; turn++) {
      await h.frame(100)
      await drain()
    }
    expect(state().script.running).toBe(true)
    expect(state().world.script?.mapOverride?.a).toBeUndefined()
    expect(replacement).not.toHaveBeenCalled()
    expect(state().world.money).toBe(51)
    await advance(h, () => !state().script.running && state().world.money === 58)
    expect(state().world.script?.mapOverride?.a).toBe('map-b')
    expect(replacement).toHaveBeenCalledTimes(1)
    unchanged()
  } finally {
    readGate.resolve()
  }
})

test.each<AuthorCommand>([
  { kind: 'moveEntity', target, to: { col: 8, row: 4, height: 0 }, speed: 'normal' },
  {
    kind: 'playEntityAction',
    target,
    sprite: 'walker',
    action: 'gesture',
    loop: false,
    wait: true,
  },
])('taking an automatic caller pauses its in-flight $kind on a different target', async (command) => {
  const first = sceneWithCommands('a', [
    { kind: 'wait', ms: 400 },
    { kind: 'takeEntity', target: { scene: 'a', entity: 'caller' } },
    { kind: 'giveMoney', delta: 1 },
    { kind: 'wait', ms: 1000 },
    { kind: 'releaseEntity', target: { scene: 'a', entity: 'caller' } },
    { kind: 'giveMoney', delta: 9 },
  ])
  first.entities = [
    { id: 'target', sprite: 'walker', pos: { col: 4, row: 4, height: 0 }, facing: 'down' },
    automatic('caller', [command, { kind: 'giveMoney', delta: 7 }]),
    automatic('neighbor', [
      { kind: 'wait', ms: 700 },
      { kind: 'giveMoney', delta: 17 },
    ]),
  ]
  const { h, unchanged } = await bootAutomaticScene(first)
  const { EntityActionPlayer } = await import('./entity-action-player.js')
  const actions = vi.spyOn(EntityActionPlayer.prototype, 'advance')
  await advance(h, () => state().world.money === 51)
  const player = actions.mock.contexts.find((value) => value instanceof EntityActionPlayer)
  if (!(player instanceof EntityActionPlayer)) throw new Error('actual action player missing')
  const snapshot = () => ({
    pos: structuredClone(state().entities.find((entity) => entity.id === 'target')?.pos),
    actions: player.capture(),
  })
  const held = snapshot()
  if (command.kind === 'moveEntity') expect(held.pos?.col).toBeGreaterThan(4)
  else
    expect(
      held.actions.find((track) => track.entity === 'target')?.override?.elapsedInStepMs,
    ).toBeGreaterThan(0)
  for (let turn = 0; turn < 9; turn++) {
    await h.frame(100)
    await drain()
    expect(snapshot()).toEqual(held)
  }
  expect(state().world.money).toBe(68)
  await advance(h, () => !state().script.running && state().world.money === 84)
  if (command.kind === 'moveEntity') expect(snapshot().pos).toEqual(command.to)
  unchanged()
})

test.each<{ col: number; row: number; facing: Facing }>([
  { col: 8, row: 7, facing: 'up' },
  { col: 8, row: 9, facing: 'down' },
  { col: 7, row: 8, facing: 'left' },
  { col: 9, row: 8, facing: 'right' },
  { col: 8, row: 8, facing: 'left' },
  { col: 7, row: 7, facing: 'left' },
  { col: 9, row: 9, facing: 'down' },
  { col: 9, row: 7, facing: 'up' },
  { col: 7, row: 9, facing: 'left' },
])('faceEntityToParty uses live positions and preserves pose at $col/$row', async ({
  col,
  row,
  facing,
}) => {
  const first = sceneWithCommands('a', [
    { kind: 'setEntityPos', target, pos: { col: 8, row: 8, height: 4 } },
    { kind: 'setEntityFacing', target, facing: 'left' },
    { kind: 'setEntityFrame', target, frame: 1 },
    { kind: 'teleportParty', pos: { col, row, height: 0 }, facing: 'left' },
    { kind: 'faceEntityToParty', target },
    { kind: 'giveMoney', delta: 9 },
  ])
  first.entities = [
    { id: 'target', sprite: 'walker', pos: { col: 4, row: 4, height: 0 }, facing: 'down' },
  ]
  const { h, unchanged } = await bootAutomaticScene(first)
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const draws = vi.spyOn(WorldScenePresentation.prototype, 'sprites')
  await advance(h, () => !state().script.running && state().world.money === 59)
  await h.frame(1)
  const presentation = draws.mock.contexts.at(-1)
  if (!(presentation instanceof WorldScenePresentation))
    throw new Error('actual presentation missing')
  expect(presentation.entityFrame('target')).toBe(1)
  expect(presentation.renderedEntityFrame('target')).toBe(1)
  expect(state().entities.find((entity) => entity.id === 'target')).toMatchObject({
    pos: { col: 8, row: 8, height: 4 },
    facing,
  })
  unchanged()
})

const poseCommands: AuthorCommand[] = [
  { kind: 'faceEntityToParty', target },
  { kind: 'setEntityFacing', target, facing: 'left' },
  { kind: 'setEntityFrame', target, frame: 1 },
  { kind: 'animEntity', target },
  {
    kind: 'playEntityAction',
    target,
    sprite: 'walker',
    action: 'gesture',
    loop: true,
    wait: false,
  },
  { kind: 'stopEntityAction', target, reset: true },
]

test.each(
  poseCommands,
)('automatic $kind waits for the actual target owner, including a different automatic caller', async (command) => {
  const first = sceneWithCommands('a', [
    { kind: 'takeEntity', target },
    { kind: 'wait', ms: 1200 },
    { kind: 'releaseEntity', target },
    { kind: 'giveMoney', delta: 9 },
  ])
  first.entities = [
    automatic('target', [
      { kind: 'wait', ms: 300 },
      { kind: 'giveMoney', delta: 7 },
      command,
      { kind: 'giveMoney', delta: 11 },
    ]),
    automatic('caller', [{ kind: 'wait', ms: 300 }, command, { kind: 'giveMoney', delta: 13 }]),
    automatic('neighbor', [
      { kind: 'wait', ms: 300 },
      { kind: 'setEntityFacing', target: neighbor, facing: 'up' },
      { kind: 'giveMoney', delta: 17 },
    ]),
  ]
  const { h, unchanged } = await bootAutomaticScene(first)
  await advance(h, () => state().world.money === 67)
  for (let turn = 0; turn < 3; turn++) {
    await h.frame(100)
    await drain()
  }
  expect(state().script.running).toBe(true)
  expect(state().world.money).toBe(67)
  expect(state().entities.find((entity) => entity.id === 'neighbor')?.facing).toBe('up')
  expect(state().world.script?.behaviors.entities?.a?.target?.auto?.cursor?.resume?.frames).toEqual(
    [{ index: 0 }],
  )
  expect(state().world.script?.behaviors.entities?.a?.caller?.auto?.cursor?.resume?.frames).toEqual(
    [{ index: 1 }],
  )
  await key(h, 'F5')
  expect(state().renderDebug.menuActive).toBe(false)
  const store = new IndexedDbSaveStore({ kind: 'project', projectId: 'shell-project' })
  expect(await store.getPayload('quick')).toBeNull()
  await advance(h, () => !state().script.running && state().world.money === 107)
  expect(state().world.script?.behaviors.entities?.a?.target?.auto?.cursor?.at).toEqual({
    kind: 'completed',
  })
  expect(state().world.script?.behaviors.entities?.a?.caller?.auto?.cursor?.at).toEqual({
    kind: 'completed',
  })
  const saved = await quickRestoreAfterStep(h)
  expect(saved.world.money).toBe(107)
  expect(state().world.money).toBe(107)
  unchanged()
})

test('switching the automatic binding while a pose waits invalidates the old owner and never writes its old frame or reward', async () => {
  const first = sceneWithCommands('a', [
    { kind: 'takeEntity', target },
    { kind: 'wait', ms: 500 },
    {
      kind: 'selectEntityBehavior',
      target,
      channel: 'auto',
      selection: { kind: 'use', value: 'new' },
    },
    { kind: 'wait', ms: 500 },
    { kind: 'releaseEntity', target },
    { kind: 'giveMoney', delta: 9 },
  ])
  const entity = automatic('target', [
    { kind: 'giveMoney', delta: 7 },
    { kind: 'setEntityFrame', target, frame: 1 },
    { kind: 'giveMoney', delta: 11 },
  ])
  if (!entity.behaviors?.auto) throw new Error('fixture automatic behavior missing')
  entity.behaviors.auto.new = {
    label: 'New pose',
    order: 1,
    flow: {
      kind: 'stages',
      initial: 'new',
      stages: [
        {
          id: 'new',
          body: [
            { kind: 'setEntityFrame', target, frame: 4 },
            { kind: 'giveMoney', delta: 19 },
          ],
          next: { kind: 'complete' },
        },
      ],
    },
  }
  first.entities = [entity]
  const { h, unchanged } = await bootAutomaticScene(first)
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const frames = vi.spyOn(WorldScenePresentation.prototype, 'setEntityFrame')
  await advance(h, () => !state().script.running && state().world.money === 78)
  expect(frames.mock.calls).toEqual([['target', 4]])
  expect(state().world.script?.behaviors.entities?.a?.target?.auto?.cursor).toEqual({
    behavior: 'new',
    at: { kind: 'completed' },
  })
  unchanged()
})

test('a new scene with the same entity id cannot receive the previous scene automatic pose or tail', async () => {
  const first = sceneWithCommands('a', [
    { kind: 'takeEntity', target },
    { kind: 'wait', ms: 500 },
    { kind: 'loadScene', scene: 'b' },
    { kind: 'giveMoney', delta: 9 },
  ])
  first.entities = [
    automatic('target', [
      { kind: 'giveMoney', delta: 7 },
      { kind: 'setEntityFrame', target, frame: 1 },
      { kind: 'giveMoney', delta: 11 },
    ]),
  ]
  const second = shellScene('b')
  second.entities = [
    automatic('target', [
      { kind: 'setEntityFrame', target: { scene: 'b', entity: 'target' }, frame: 4 },
      { kind: 'giveMoney', delta: 5 },
    ]),
  ]
  const { h, unchanged } = await bootAutomaticScene(first, { second })
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const frames = vi.spyOn(WorldScenePresentation.prototype, 'setEntityFrame')
  await advance(h, () => state().sceneId === 'b' && !state().script.running)
  expect(state().world.money).toBe(64)
  expect(frames.mock.calls).toEqual([['target', 4]])
  unchanged()
})
