// @vitest-environment jsdom
import { type AuthorCommand, validateAuthorScenes } from '@type-pal/content'
import { afterEach, expect, test, vi } from 'vitest'
import templeGrounds from '../../../projects/pal/content/scenes/s007.json' with { type: 'json' }
import type { ShellHost } from './__tests__/runtime-shell/dom-host.js'
import { drain, key } from './__tests__/runtime-shell/driver.js'
import { sceneWithCommands, shellScene } from './__tests__/runtime-shell/project.js'
import {
  advance,
  bootScenario,
  installShellHost,
  state,
} from './__tests__/runtime-shell/scenarios.js'
import { interactiveWalker } from './__tests__/runtime-shell/scene-entry.js'
import { IndexedDbSaveStore } from './save/store.js'

let host: ShellHost | undefined
afterEach(async () => {
  await host?.close()
  host = undefined
})
const target = { scene: 'a', entity: 'npc' }
const initialPos = { col: 4, row: 4, height: 0 }

test('the two temple envoys depart on consecutive world beats and continue walking after control returns', async () => {
  const [authored] = validateAuthorScenes([templeGrounds])
  const ids = ['e172', 'e171']
  const envoys = ids.map((id) => {
    const entity = authored?.entities.find((e) => e.id === id)
    if (!entity?.behaviors?.auto) throw new Error(`missing temple envoy ${id}`)
    return entity
  })
  const foreground = envoys[1]?.behaviors?.trigger?.default?.flow
  if (!foreground || foreground.kind !== 'stages') throw new Error('missing last reply')
  const body = foreground.stages[0]!.body
  const lastPage = body.map((entry) => entry.kind).lastIndexOf('dialog')
  expect(lastPage).toBeGreaterThanOrEqual(0)
  const first = sceneWithCommands('s007', [
    ...ids.map(
      (entity): AuthorCommand => ({ kind: 'takeEntity', target: { scene: 's007', entity } }),
    ),
    { kind: 'giveMoney', delta: 1 },
    ...body.slice(lastPage + 1),
  ])
  first.mapId = 'map-a'
  first.entities = envoys.map((entity, index) => ({
    id: entity.id,
    sprite: 'walker',
    pos: { col: index === 0 ? 105.25 : 103, row: 12, height: 0 },
    facing: index === 0 ? 'down' : 'left',
    behaviors: { auto: entity.behaviors!.auto },
  }))
  host = await installShellHost()
  const fixture = await bootScenario(host, { first })
  await advance(host, () => state().world.money === 51)
  const frame = async (ms: number) => {
    await host!.frame(ms)
    await drain()
  }
  const feet = () => ids.map((id) => state().entities.find((entity) => entity.id === id)?.pos.col)
  expect(feet()).toEqual([105.25, 103])
  // The first late frame lands 14ms into the next beat. Later steps still belong
  // to the same 100ms world cadence, including the handoff to the automatic walk.
  let elapsed = 0
  let due = 100
  for (const positions of [
    [105.5, 103],
    [105.5, 103.25],
    [105.75, 103.25],
    [105.75, 103.5],
  ]) {
    const prior = feet()
    await frame(due - elapsed - 1)
    expect(feet()).toEqual(prior)
    await frame(15)
    expect(feet()).toEqual(positions)
    elapsed = due + 14
    due += 100
  }
  expect(state().script.running).toBe(false)
  await frame(100)
  expect(feet()).toEqual([106, 103.5])
  await frame(100)
  expect(feet()).toEqual([106, 103.75])
  await key(host, 'F5', 1)
  const store = new IndexedDbSaveStore({ kind: 'project', projectId: 'shell-project' })
  for (let turn = 0; turn < 20 && !(await store.getPayload('quick')); turn++) await host.settleIO()
  const saved = await store.getPayload('quick')
  expect(ids.map((id) => saved?.world.script?.entityPos?.s007?.[id]?.col)).toEqual([106, 103.75])
  await frame(100)
  expect(feet()).toEqual([106.25, 103.75])
  await key(host, 'F9', 1)
  for (let turn = 0; turn < 10; turn++) {
    await drain()
    await host.settleIO()
  }
  expect(feet()).toEqual([106, 103.75])
  await advance(host, () => state().entities.every((entity) => entity.hidden), 90)
  expect(feet()).toEqual([112, 112])
  fixture.assertInputUnchanged()
})

function story(commands: AuthorCommand[]) {
  const scene = sceneWithCommands('a', [
    { kind: 'wait', ms: 200 },
    ...commands,
    { kind: 'giveMoney', delta: 9 },
  ])
  scene.entities = [
    { id: 'npc', sprite: 'walker', pos: { ...initialPos }, facing: 'down', collide: false },
  ]
  return scene
}

test.each([
  {
    label: 'absolute',
    command: {
      kind: 'setEntityPos',
      target,
      pos: { col: 5, row: 4, height: 0 },
    } satisfies AuthorCommand,
    expected: { col: 5, row: 4, height: 0 },
  },
  {
    label: 'party-relative',
    command: { kind: 'setEntityPosRelParty', target, dcol: 1, drow: 2 } satisfies AuthorCommand,
    expected: { col: 3, row: 4, height: 0 },
  },
])('$label entity position reaches both durable state and live projection before continuation', async ({
  command,
  expected,
}) => {
  host = await installShellHost()
  const h = await bootScenario(host, { first: story([command]) })
  const party = structuredClone(state().world.party)
  expect(state().entities[0]!.pos).toEqual(initialPos)
  await advance(host, () => !state().script.running && state().world.money === 59)
  expect(state().entities[0]!.pos).toEqual(expected)
  expect(state().world.script?.entityPos).toEqual({ a: { npc: expected } })
  expect(state().world.party).toEqual(party)
  h.assertInputUnchanged()
})

test('authored move waits for exact endpoint and persists it without mutating scene definition', async () => {
  host = await installShellHost()
  const endpoint = { col: 5, row: 4, height: 0 }
  const h = await bootScenario(host, {
    first: story([{ kind: 'moveEntity', target, to: endpoint, speed: 'slow' }]),
  })
  await advance(host, () => state().entities[0]!.pos.col > 4)
  expect(state().entities[0]!.pos.col).toBeLessThan(5)
  expect(state().world.money).toBe(50)
  expect(state().world.script?.entityPos?.a?.npc).toBeUndefined()
  await advance(host, () => !state().script.running && state().world.money === 59)
  expect(state().entities[0]!.pos).toEqual(endpoint)
  expect(state().world.script?.entityPos).toEqual({ a: { npc: endpoint } })
  h.assertInputUnchanged()
})

test('hide then restore keeps entity identity and resumes the next authored command', async () => {
  host = await installShellHost()
  const h = await bootScenario(host, {
    first: story([
      { kind: 'hideEntity', target, ticks: 30 },
      { kind: 'wait', ms: 300 },
      { kind: 'restoreEntity', target },
    ]),
  })
  await advance(host, () => state().world.entityLifecycles?.a?.npc?.phase === 'despawned')
  expect(state().world.money).toBe(50)
  expect(state().entities[0]!.id).toBe('npc')
  expect(state().entities[0]!.hidden).toBe(true)
  await advance(host, () => !state().script.running && state().world.money === 59)
  expect(state().world.entityLifecycles?.a?.npc).toBeUndefined()
  expect(state().entities[0]!.hidden).toBe(false)
  expect(state().entities[0]!.pos).toEqual(initialPos)
  h.assertInputUnchanged()
})

test('authored state commands persist and show an entity with a special object key', async () => {
  host = await installShellHost()
  const addressed = { scene: 'a', entity: '__proto__' }
  const first = story([{ kind: 'setEntityState', target: addressed, state: 2 }])
  first.entities = [
    {
      id: addressed.entity,
      sprite: 'walker',
      pos: initialPos,
      facing: 'down',
      collide: false,
      hidden: true,
    },
  ]
  const h = await bootScenario(host, { first })
  expect(state().entities[0]).toMatchObject({ id: addressed.entity, hidden: true })

  await advance(host, () => !state().script.running && state().world.money === 59)
  expect(state().world.script?.entityState.a).toEqual({ [addressed.entity]: 2 })
  expect(state().entities[0]).toMatchObject({ id: addressed.entity, hidden: false })
  h.assertInputUnchanged()
})

test('an authored scene with an inherited name starts without prior state and projects new writes', async () => {
  host = await installShellHost()
  const addressed = { scene: 'constructor', entity: 'npc' }
  const first = story([{ kind: 'setEntityState', target: addressed, state: 2 }])
  first.id = addressed.scene
  const h = await bootScenario(host, { first })
  expect(state().sceneId).toBe(addressed.scene)
  expect(state().world.script?.entityState).toEqual({})

  await advance(host, () => !state().script.running && state().world.money === 59)
  expect(state().world.script?.entityState).toEqual({ [addressed.scene]: { npc: 2 } })
  expect(state().entities[0]).toMatchObject({ id: 'npc', hidden: false, collide: true })
  h.assertInputUnchanged()
})

test.each([
  { scene: 'constructor', entity: 'snapshot-actor' },
  { scene: 'a', entity: '__proto__' },
])('a return to $scene restores the recorded pose of $entity', async (addressed) => {
  host = await installShellHost()
  const first = sceneWithCommands(addressed.scene, [
    {
      kind: 'branch',
      cond: { kind: 'not', cond: { kind: 'hasMoney', atLeast: 59 } },
      then: [
        { kind: 'giveMoney', delta: 9 },
        { kind: 'setEntityFacing', target: addressed, facing: 'left' },
        { kind: 'loadScene', scene: 'b' },
        { kind: 'wait', ms: 300 },
        { kind: 'loadScene', scene: addressed.scene },
        { kind: 'giveMoney', delta: 1 },
      ],
    },
  ])
  first.mapId = 'map-a'
  first.entities = [{ id: addressed.entity, sprite: 'walker', pos: initialPos, facing: 'down' }]

  // The rejected implementation may have written to Object while capturing the previous scene.
  const original = Object.getOwnPropertyDescriptor(Object, addressed.entity)
  try {
    const h = await bootScenario(host, { first })
    await advance(host, () => state().sceneId === 'b')
    expect(state().world.script?.entityPos?.[addressed.scene]).toEqual({
      [addressed.entity]: initialPos,
    })
    await advance(host, () => !state().script.running && state().world.money === 60)
    expect(state().sceneId).toBe(addressed.scene)
    expect(state().entities[0]).toMatchObject({
      id: addressed.entity,
      pos: initialPos,
      facing: 'left',
      hidden: false,
    })
    h.assertInputUnchanged()
  } finally {
    if (original) Object.defineProperty(Object, addressed.entity, original)
    else Reflect.deleteProperty(Object, addressed.entity)
  }
})

test.each([
  { label: 'default', destination: {}, expected: { col: 4, row: 3, height: 0 } },
  {
    label: 'explicit',
    destination: { pos: { col: 6, row: 2, height: 0 }, facing: 'up' as const },
    expected: { col: 6, row: 2, height: 0 },
  },
])('authored loadScene uses $label arrival and continues after the actual map commit', async ({
  destination,
  expected,
}) => {
  host = await installShellHost()
  const h = await bootScenario(host, {
    first: story([{ kind: 'loadScene', scene: 'b', ...destination }]),
  })
  const party = structuredClone(state().world.party)
  await advance(host, () => state().sceneId === 'b' && !state().script.running)
  expect(state().player.pos).toEqual(expected)
  expect(state().world.money).toBe(59)
  expect(state().world.party).toEqual(party)
  expect(h.fixture.reads).toContain('content/maps/b.json')
  h.assertInputUnchanged()
})

test('script movement owns keyboard until completion and then releases the exploration menu', async () => {
  host = await installShellHost()
  const h = await bootScenario(host, {
    first: story([
      { kind: 'moveEntity', target, to: { col: 5, row: 4, height: 0 }, speed: 'slow' },
    ]),
  })
  const pos = structuredClone(state().player.pos)
  await advance(host, () => state().entities[0]!.pos.col > 4)
  await key(host, 'Escape')
  await key(host, 'ArrowUp')
  expect(state().renderDebug.menuActive).toBe(false)
  expect(state().player.pos).toEqual(pos)
  await advance(host, () => !state().script.running)
  await key(host, 'Escape')
  expect(state().renderDebug.menuActive).toBe(true)
  h.assertInputUnchanged()
})

async function recordArrivalFrames(actor: { scene: string; entity: string }) {
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const drawWorld = WorldScenePresentation.prototype.renderWorld
  const poses: number[] = []
  vi.spyOn(WorldScenePresentation.prototype, 'renderWorld').mockImplementation(function (
    this: InstanceType<typeof WorldScenePresentation>,
    input,
  ) {
    const camera = drawWorld.call(this, input)
    const frame = this.renderedEntityFrame(actor.entity)
    if (frame !== undefined && state().sceneId === actor.scene && poses.at(-1) !== frame)
      poses.push(frame)
    return camera
  })
  return poses
}

test('a pose prepared before travel is visible on the first draw of the destination actor only', async () => {
  host = await installShellHost()
  const actor = { scene: 'b', entity: 'npc' }
  const poses = await recordArrivalFrames(actor)
  const first = story([
    { kind: 'setEntityFacing', target: actor, facing: 'left' },
    { kind: 'setEntityFrame', target: actor, frame: 2 },
    { kind: 'wait', ms: 300 },
    { kind: 'loadScene', scene: 'b' },
  ])
  const second = sceneWithCommands('b', [{ kind: 'wait', ms: 100 }])
  const pos = { col: 5, row: 3, height: 0 }
  second.entities = [{ id: 'npc', sprite: 'walker', pos, facing: 'down' }]
  const fixture = await bootScenario(host, { first, second })
  await advance(host, () => state().world.script?.entityPos?.b?.npc !== undefined)
  expect(state().sceneId).toBe('a')
  expect(state().entities[0]).toMatchObject({ id: 'npc', facing: 'down', pos: initialPos })
  expect(state().world.script?.entityPos?.b?.npc).toEqual(pos)
  await advance(host, () => state().sceneId === 'b' && !state().script.running)
  expect(state().entities[0]).toMatchObject({ id: 'npc', facing: 'left', pos })
  expect(poses).toEqual([2])
  fixture.assertInputUnchanged()
})

test.each([
  { row: 1, reward: 3 },
  { row: 0, reward: 0 },
])('scene arrival checks the prepared touch range once without another player step (row $row)', async ({
  row,
  reward,
}) => {
  host = await installShellHost()
  const greeter = { scene: 'b', entity: 'greeter' }
  const poses = await recordArrivalFrames(greeter)
  const second = sceneWithCommands('b', [
    { kind: 'wait', ms: 100 },
    { kind: 'setEntityState', target: greeter, state: 1 },
    { kind: 'setEntityFrame', target: greeter, frame: 1 },
  ])
  second.entities = [
    {
      id: 'greeter',
      sprite: 'walker',
      hidden: true,
      pos: { col: 4, row, height: 0 },
      initialPage: 'waiting',
      pages: [
        {
          id: 'waiting',
          label: 'Waiting',
          trigger: 'greet',
          triggerActivation: { on: 'touch', range: 2 },
        },
      ],
      behaviors: {
        trigger: {
          greet: {
            label: 'Greet',
            order: 0,
            flow: {
              kind: 'stages',
              initial: 'greet',
              stages: [
                {
                  id: 'greet',
                  body: [
                    { kind: 'setEntityFrame', target: greeter, frame: 2 },
                    { kind: 'giveMoney', delta: 3 },
                  ],
                },
              ],
            },
          },
        },
      },
    },
  ]
  const fixture = await bootScenario(host, {
    first: sceneWithCommands('a', [{ kind: 'loadScene', scene: 'b' }]),
    second,
  })
  await advance(host, () => state().sceneId === 'b' && !state().script.running)
  for (let i = 0; i < 5; i++) await host.frame(100)
  expect(state().player.pos).toEqual(second.entry.pos)
  expect(state().world.money).toBe(50 + reward)
  expect(poses).toEqual(reward ? [1, 2] : [1])
  fixture.assertInputUnchanged()
})

test.each([
  's:a',
  'hostile:guard',
])('interacting with %s runs its trigger, regardless of its ID prefix', async (id) => {
  host = await installShellHost()
  const first = shellScene('a')
  first.entities = [interactiveWalker(id, 2, [{ kind: 'giveMoney', delta: 7 }])]
  const h = await bootScenario(host, { first })
  expect(state().world.money).toBe(50)
  await key(host, 'Enter')
  await advance(host, () => !state().script.running)
  expect(state().world.money).toBe(57)
  expect(state().world.script?.behaviors.entities?.a?.[id]?.trigger?.cursor?.behavior).toBe('go')
  h.assertInputUnchanged()
})
