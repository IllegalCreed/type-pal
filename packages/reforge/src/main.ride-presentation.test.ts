// @vitest-environment jsdom
import type { AuthorCommand, Facing, SpriteDef } from '@type-pal/content'
import { afterEach, expect, test, vi } from 'vitest'
import type { ShellHost } from './__tests__/runtime-shell/dom-host.js'
import { drain } from './__tests__/runtime-shell/driver.js'
import { sceneWithCommands, shellProject } from './__tests__/runtime-shell/project.js'
import {
  advance,
  bootScenario,
  installShellHost,
  state,
} from './__tests__/runtime-shell/scenarios.js'
import { loadCurrentProjectFrom } from './project-loader.js'

let host: ShellHost | undefined
afterEach(async () => {
  await host?.close()
  host = undefined
})

async function travelling(
  ride: boolean,
  options: { pose?: Facing; walkBetweenLegs?: boolean } = {},
) {
  host = await installShellHost()
  const target = { scene: 'a', entity: 'carrier' }
  const start = { col: 3, row: 2, height: 0 }
  const turn = { col: 6, row: 2, height: 0 }
  const end = ride ? { col: 6, row: 5, height: 0 } : turn
  const initialPose: AuthorCommand[] = options.pose
    ? [{ kind: 'setPartyFacing', facing: options.pose }]
    : []
  const transfer: AuthorCommand[] = options.walkBetweenLegs
    ? [
        { kind: 'moveParty', to: { ...turn, col: 5 }, speed: 'fast' },
        { kind: 'mountParty', target, dx: 0, dy: 0 },
      ]
    : []
  const body: AuthorCommand[] = ride
    ? [
        ...initialPose,
        { kind: 'mountParty', target, dx: 0, dy: 0 },
        { kind: 'ride', target, to: start, speed: 'slow' },
        { kind: 'wait', ms: 200 },
        { kind: 'ride', target, to: turn, speed: 'slow' },
        ...transfer,
        { kind: 'ride', target, to: end, speed: 'slow' },
      ]
    : [{ kind: 'moveEntity', target, to: end, speed: 'slow' }]
  const scene = sceneWithCommands('a', body)
  scene.entry.facing = 'left'
  scene.entities = [
    {
      id: 'carrier',
      sprite: 'carrier-sprite',
      pages: [
        {
          id: 'default',
          label: 'Default',
          animation: { sprite: 'carrier-sprite', action: 'bob', loop: true },
        },
      ],
      initialPage: 'default',
      facing: 'down',
      pos: start,
    },
  ]
  const f = await shellProject({ first: scene, party: ['hero'] })
  const definition: SpriteDef = {
    id: 'carrier-sprite',
    label: 'Carrier',
    asset: 'sprite',
    layout: ride ? { kind: 'static' } : { kind: 'directional', framesPerDir: 2 },
    poses: {
      bob: {
        label: 'Bob',
        order: 0,
        steps: [
          { frame: 0, durationMs: 200 },
          { frame: 1, durationMs: 200 },
        ],
        loopFrom: 0,
      },
    },
  }
  f.files['content/sprites.json'] = [
    definition,
    {
      id: 'walker',
      label: 'Hero',
      asset: 'sprite',
      layout: { kind: 'directional', framesPerDir: 2 },
    },
  ]
  const before = structuredClone(f.files)
  const project = await loadCurrentProjectFrom(f.source)
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const present = WorldScenePresentation.prototype.sprites
  const draws: {
    carrier: typeof start
    player: { pos: typeof start; facing: Facing; walking: boolean; frame: number | undefined }
    frame: number | undefined
    gait: number | undefined
  }[] = []
  // Observe the actual painter after its original implementation; no business function is replaced.
  vi.spyOn(WorldScenePresentation.prototype, 'sprites').mockImplementation(function (
    this: InstanceType<typeof WorldScenePresentation>,
    input,
  ) {
    const output = present.call(this, input)
    const entity = input.entities.find((value) => value.id === 'carrier')
    if (entity) {
      const leader = input.party[0]
      const visual = leader ? input.partyVisual(leader) : undefined
      const leaderDraw = output.find((draw) => draw.occlusionTrigger)
      draws.push({
        carrier: { ...entity.pos },
        player: {
          pos: { ...input.player.pos },
          facing: input.player.facing,
          walking: input.player.walking,
          frame: leaderDraw && visual?.frames.frames.indexOf(leaderDraw.frame),
        },
        frame: this.renderedEntityFrame('carrier'),
        gait: input.entityGait('carrier'),
      })
    }
    return output
  })
  await (await import('./main.js')).bootGame(project, {
    kind: 'project',
    projectId: 'shell-project',
  })
  await advance(host, () =>
    state().entities.some(
      (entity) =>
        entity.id === 'carrier' && entity.pos.col === end.col && entity.pos.row === end.row,
    ),
  )
  await drain()
  expect(f.files).toEqual(before)
  return draws
}

test.each([
  { label: 'free rider', first: 'right', firstFrame: 6, second: 'down', secondFrame: 0 },
  {
    label: 'authored standing rider',
    pose: 'left' as const,
    first: 'left',
    firstFrame: 2,
    second: 'left',
    secondFrame: 2,
  },
  {
    label: 'authored rider who walks before boarding again',
    pose: 'left' as const,
    walkBetweenLegs: true,
    first: 'left',
    firstFrame: 2,
    second: 'down',
    secondFrame: 0,
  },
])('$label draws the correct frame on both legs while the carrier bobs', async (scenario) => {
  const draws = await travelling(true, scenario)
  const stationary = draws.filter(
    ({ carrier, player }) => carrier.col === 3 && player.pos.col === 3,
  )
  expect(stationary.length).toBeGreaterThan(0)
  expect(new Set(stationary.map(({ player }) => player.facing))).toEqual(new Set(['left']))
  expect(new Set(stationary.map(({ player }) => player.frame))).toEqual(new Set([2]))
  const first = draws.filter(({ carrier }) => carrier.col > 3 && carrier.col < 6)
  const second = draws.filter(({ carrier }) => carrier.row > 2 && carrier.row < 5)
  expect(first.length).toBeGreaterThan(4)
  expect(second.length).toBeGreaterThan(4)
  expect(new Set(first.map(({ player }) => player.frame))).toEqual(new Set([scenario.firstFrame]))
  expect(new Set(second.map(({ player }) => player.frame))).toEqual(new Set([scenario.secondFrame]))
  expect(new Set(first.map(({ player }) => player.facing))).toEqual(new Set([scenario.first]))
  expect(new Set(second.map(({ player }) => player.facing))).toEqual(new Set([scenario.second]))
  const moving = [...first, ...second]
  expect([...new Set(moving.map((draw) => draw.frame))].sort()).toEqual([0, 1])
  expect(moving.every((draw) => draw.gait === undefined)).toBe(true)
  expect(moving.every(({ player }) => !player.walking)).toBe(true)
  expect(moving.map(({ player }) => player.pos)).toEqual(moving.map(({ carrier }) => carrier))
  expect(state().player.pos).toEqual({ col: 6, row: 5, height: 0 })
  const observer: unknown = Reflect.get(window, '__tpObserve')
  if (
    !observer ||
    typeof observer !== 'object' ||
    !('readRuntime' in observer) ||
    typeof observer.readRuntime !== 'function'
  )
    throw new Error('real steering observation missing')
  expect(observer.readRuntime()).toMatchObject({ facing: 'down' })
  expect(state().entities.find((entity) => entity.id === 'carrier')?.facing).toBe('down')
})

test('ordinary walking still owns gait presentation over a concurrently authored action', async () => {
  const draws = (await travelling(false)).filter(
    ({ carrier }) => carrier.col > 3 && carrier.col < 6,
  )
  expect(draws.length).toBeGreaterThan(4)
  expect(draws.every((draw) => draw.gait !== undefined)).toBe(true)
  expect(new Set(draws.map((draw) => draw.frame)).size).toBeGreaterThan(1)
  expect(state().player.pos).toEqual({ col: 2, row: 2, height: 0 })
})

test('a mounted crew pose changes on the paint of its completed ride boundary', async () => {
  host = await installShellHost()
  const carrier = { scene: 'a', entity: 'carrier' }
  const rower = { scene: 'a', entity: 'rower' }
  const point = (row: number) => ({ col: 4, row, height: 0 })
  const first = sceneWithCommands('a', [
    { kind: 'mountParty', target: carrier, riders: [{ target: rower, dx: -1, dy: 1 }] },
    { kind: 'ride', target: carrier, speed: 'slow', to: point(3.5) },
    { kind: 'setEntityFrame', target: rower, frame: 1 },
    { kind: 'ride', target: carrier, speed: 'slow', to: point(2.5) },
    { kind: 'setEntityFrame', target: rower, frame: 0 },
    { kind: 'ride', target: carrier, speed: 'slow', to: point(2.25) },
  ])
  first.entities = [
    { id: 'carrier', sprite: 'walker', pos: point(4) },
    { id: 'rower', sprite: 'walker', pos: { col: 3, row: 5, height: 0 } },
  ]
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const original = WorldScenePresentation.prototype.sprites
  const draws: { ship: number; rower: number; frame: number }[] = []
  vi.spyOn(WorldScenePresentation.prototype, 'sprites').mockImplementation(function (
    this: InstanceType<typeof WorldScenePresentation>,
    input,
  ) {
    const sprites = original.call(this, input)
    const hull = input.entities.find(({ id }) => id === carrier.entity)
    const crew = input.entities.find(({ id }) => id === rower.entity)
    const frame = this.renderedEntityFrame(rower.entity)
    if (hull && crew && frame !== undefined)
      draws.push({ ship: hull.pos.row, rower: crew.pos.row, frame })
    return sprites
  })
  const fixture = await bootScenario(host, { first })
  await advance(host, () => !state().script.running && state().player.pos.row === 2.25)
  const distinct = draws.filter(
    ({ ship, frame }, index) =>
      ship !== draws[index - 1]?.ship || frame !== draws[index - 1]?.frame,
  )
  expect(distinct).toEqual(
    [
      { ship: 4, frame: 0 },
      { ship: 3.75, frame: 0 },
      { ship: 3.5, frame: 1 },
      { ship: 3.25, frame: 1 },
      { ship: 3, frame: 1 },
      { ship: 2.75, frame: 1 },
      { ship: 2.5, frame: 0 },
      { ship: 2.25, frame: 0 },
    ].map(({ ship, frame }) => ({ ship, rower: ship + 1, frame })),
  )
  fixture.assertInputUnchanged()
})
