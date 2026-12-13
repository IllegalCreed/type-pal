// @vitest-environment jsdom
import type { AuthorCommand } from '@type-pal/content'
import { afterEach, expect, test, vi } from 'vitest'
import type { ShellHost } from './__tests__/runtime-shell/dom-host.js'
import { key } from './__tests__/runtime-shell/driver.js'
import { sceneWithCommands, shellScene } from './__tests__/runtime-shell/project.js'
import {
  advance,
  bootScenario,
  installShellHost,
  state,
} from './__tests__/runtime-shell/scenarios.js'
import { IndexedDbSaveStore } from './save/store.js'

let host: ShellHost | undefined
afterEach(async () => {
  await host?.close()
  host = undefined
})

async function bootNudge(commands: AuthorCommand[]) {
  host = await installShellHost()
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const sprites = vi.spyOn(WorldScenePresentation.prototype, 'sprites')
  const gesture = vi.spyOn(WorldScenePresentation.prototype, 'setPartyGesture')
  const fixture = await bootScenario(host, {
    first: sceneWithCommands('a', [
      { kind: 'wait', ms: 200 },
      { kind: 'setPartyFacing', facing: 'right' },
      ...commands,
      { kind: 'giveMoney', delta: 9 },
    ]),
  })
  return { ...fixture, sprites, gesture }
}

test('nonzero authored nudge keeps actual gait during its wait and settles after script ownership ends', async () => {
  const h = await bootNudge([
    { kind: 'nudgeParty', dx: 10, dy: 10 },
    { kind: 'wait', ms: 320 },
    { kind: 'nudgeParty', dx: 6, dy: 6 },
    { kind: 'wait', ms: 320 },
  ])
  await advance(h.h, () => state().player.pos.col !== 2)
  const first = structuredClone(state().player.pos)
  const start = h.sprites.mock.calls.length
  await h.h.frame(16)
  await h.h.frame(16)
  const held = h.sprites.mock.calls.slice(start).map(([input]) => input.player)
  expect(held).toHaveLength(2)
  expect(held.every((player) => player.walking)).toBe(true)
  expect(held[0]?.stepFrame).toBe(held[1]?.stepFrame)
  expect(state().player.pos).toEqual(first)
  await advance(h.h, () => !state().script.running && state().world.money === 59)
  await h.h.frame(16)
  expect(h.sprites.mock.lastCall?.[0].player.walking).toBe(false)
  expect(state().player.pos).toEqual({ col: 3.5, row: 2.5, height: 0 })
  h.assertInputUnchanged()
})

test.each([
  'touch',
  'moveParty',
] as const)('%s landing is drawn before the following nudge', async (entry) => {
  host = await installShellHost()
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const rendered = vi.spyOn(WorldScenePresentation.prototype, 'renderWorld')
  const landing = { col: 3, row: 2, height: 0 }
  const body: AuthorCommand[] = [
    { kind: 'nudgeParty', dx: 10, dy: 10 },
    { kind: 'wait', ms: 200 },
    { kind: 'giveMoney', delta: 9 },
  ]
  const first =
    entry === 'moveParty'
      ? sceneWithCommands('a', [{ kind: 'moveParty', speed: 'run', to: landing }, ...body])
      : shellScene('a')
  if (entry === 'touch') {
    first.entities = [
      {
        id: 'stairs',
        pos: landing,
        zone: true,
        initialPage: 'normal',
        pages: [
          {
            id: 'normal',
            label: 'Stairs',
            trigger: 'step',
            triggerActivation: { on: 'touch', range: 0 },
          },
        ],
        behaviors: {
          trigger: {
            step: {
              label: 'Step',
              order: 0,
              flow: { kind: 'stages', initial: 'once', stages: [{ id: 'once', body }] },
            },
          },
        },
      },
    ]
  }
  const fixture = await bootScenario(host, { first, party: ['hero'] })
  if (entry === 'touch') await key(host, 'ArrowRight')
  await advance(host, () => !state().script.running && state().world.money === 59)
  const leaderFeet = rendered.mock.calls.flatMap(([pass]) =>
    pass.sprites
      .filter((sprite) => sprite.occlusionTrigger)
      .map((sprite) => [sprite.worldX, sprite.worldY]),
  )
  const positions = leaderFeet.filter(
    ([x, y], i) => x !== leaderFeet[i - 1]?.[0] || y !== leaderFeet[i - 1]?.[1],
  )
  expect(positions).toEqual([
    [0, 32],
    [16, 40],
    [26, 50],
  ])
  fixture.assertInputUnchanged()
})

test('a zero nudge preserves pose and phase; explicit leader pose supersedes preceding gait', async () => {
  const h = await bootNudge([
    { kind: 'nudgeParty', dx: 10, dy: 10 },
    { kind: 'setPartyFacing', facing: 'down', gesture: 2 },
    { kind: 'nudgeParty', dx: 0, dy: 0 },
    { kind: 'wait', ms: 320 },
  ])
  await advance(h.h, () => state().player.pos.col !== 2)
  await h.h.frame(16)
  expect(h.sprites.mock.lastCall?.[0].player.walking).toBe(false)
  const first = h.sprites.mock.lastCall?.[0]
  expect(h.gesture.mock.lastCall).toEqual([2])
  const phase = first?.player.stepFrame
  await h.h.frame(16)
  expect(h.sprites.mock.lastCall?.[0].player.stepFrame).toBe(phase)
  h.assertInputUnchanged()
})

test('the authored party depth survives a quick save and resets on ordinary scene entry', async () => {
  host = await installShellHost()
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const sprites = vi.spyOn(WorldScenePresentation.prototype, 'sprites')
  const first = sceneWithCommands('a', [{ kind: 'nudgeParty', dx: 0, dy: 0, layer: 6 }])
  first.entities = [
    {
      id: 'door',
      sprite: 'walker',
      pos: { col: 2, row: 3, height: 0 },
      initialPage: 'open',
      pages: [
        {
          id: 'open',
          label: 'Open',
          trigger: 'exit',
          triggerActivation: { on: 'interact', range: 2 },
        },
      ],
      behaviors: {
        trigger: {
          exit: {
            label: 'Exit',
            order: 0,
            flow: {
              kind: 'stages',
              initial: 'step',
              stages: [{ id: 'step', body: [{ kind: 'loadScene', scene: 'b' }] }],
            },
          },
        },
      },
    },
  ]
  const h = await bootScenario(host, { first, second: shellScene('b') })
  const layer = () => sprites.mock.lastCall?.[0].player.layer
  await advance(host, () => !state().script.running && layer() === 6)
  await key(host, 'F5')
  const store = new IndexedDbSaveStore({ kind: 'project', projectId: 'shell-project' })
  await vi.waitFor(async () =>
    expect((await store.getPayload('quick'))?.world.script?.vars['sys:partyLayer']).toBe(6),
  )

  await key(host, 'Enter')
  await advance(host, () => state().sceneId === 'b' && !state().script.running)
  expect(layer()).toBe(0)

  await key(host, 'F9')
  await advance(host, () => state().sceneId === 'a' && !state().script.running)
  expect(state().world.script?.vars['sys:partyLayer']).toBe(6)
  await host.frame()
  expect(layer()).toBe(6)
  h.assertInputUnchanged()
})

test('an authored turn and two-step walk retain the follower formation through the next cue', async () => {
  const h = await bootNudge([
    { kind: 'teleportParty', pos: { col: 6, row: 3, height: 0 } },
    { kind: 'setParty', members: ['hero', 'friend'] },
    { kind: 'moveParty', speed: 'run', to: { col: 4, row: 3, height: 0 } },
    { kind: 'setPartyFacing', facing: 'right' },
    { kind: 'wait', ms: 500 },
  ])
  const firstStep = { col: 5, row: 3, height: 0 }
  await advance(h.h, () => state().player.pos.col === 5)
  const layout = () => h.sprites.mock.lastCall?.[0]
  expect(layout()?.player).toMatchObject({ pos: firstStep, facing: 'left', walking: true })
  expect(layout()?.followers[1]).toEqual({ pos: firstStep, facing: 'right' })

  await advance(h.h, () => state().player.pos.col === 4)
  await h.h.frame(100)
  expect(layout()?.player).toMatchObject({ facing: 'right', walking: false })
  expect(layout()?.followers[1]).toEqual({ pos: firstStep, facing: 'right' })
  h.assertInputUnchanged()
})

test('three backward nudges carry the authored heading to the rendered follower', async () => {
  const h = await bootNudge([
    { kind: 'teleportParty', pos: { col: 3, row: 3, height: 0 } },
    { kind: 'setParty', members: ['hero', 'friend'] },
    { kind: 'setPartyFacing', facing: 'left' },
    {
      kind: 'repeat',
      count: 3,
      body: [
        { kind: 'nudgeParty', dx: 16, dy: 8 },
        { kind: 'wait', ms: 100 },
      ],
    },
  ])
  const layout = () => h.sprites.mock.lastCall?.[0]
  await advance(h.h, () => layout()?.player.pos.col === 6 && !!layout()?.player.walking)
  expect(layout()?.player).toMatchObject({ pos: { col: 6, row: 3, height: 0 }, facing: 'left' })
  expect(layout()?.followers[1]).toEqual({ pos: { col: 5, row: 3, height: 0 }, facing: 'left' })
  h.assertInputUnchanged()
})

test('an already pending real load cancels a nudge wait without late movement or rewards', async () => {
  host = await installShellHost()
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const sprites = vi.spyOn(WorldScenePresentation.prototype, 'sprites')
  const gesture = vi.spyOn(WorldScenePresentation.prototype, 'setPartyGesture')
  const first = shellScene('a')
  first.entities = [
    {
      id: 'npc',
      sprite: 'walker',
      pos: { col: 2, row: 3, height: 0 },
      pages: [
        {
          id: 'normal',
          label: 'Normal',
          trigger: 'stair',
          triggerActivation: { on: 'interact', range: 2 },
        },
      ],
      initialPage: 'normal',
      behaviors: {
        trigger: {
          stair: {
            label: 'Stair',
            order: 0,
            flow: {
              kind: 'stages',
              initial: 'one',
              stages: [
                {
                  id: 'one',
                  body: [
                    { kind: 'nudgeParty', dx: 10, dy: 10 },
                    { kind: 'wait', ms: 800 },
                    { kind: 'nudgeParty', dx: 6, dy: 6 },
                    { kind: 'giveMoney', delta: 9 },
                  ],
                },
              ],
            },
          },
        },
      },
    },
  ]
  const h = await bootScenario(host, { first })
  const store = new IndexedDbSaveStore({ kind: 'project', projectId: 'shell-project' })
  await key(host, 'F5')
  await vi.waitFor(async () => expect(await store.getPayload('quick')).not.toBeNull())
  const before = structuredClone(state().player.pos)
  const money = state().world.money
  const held = host.holdNextPayloadRead()
  try {
    // Queue a legitimate load while idle, then start the script before IDB delivers it.
    // Exploration keys correctly cannot cancel an already-running story script.
    await key(host, 'F9')
    await advance(host, () => held.entered)
    await key(host, 'Enter')
    await advance(host, () => state().player.pos.col !== before.col)
    await host.frame(16)
    expect(sprites.mock.lastCall?.[0].player.walking).toBe(true)
    held.release()
    await held.consumed
    await advance(host, () => !state().script.running && state().player.pos.col === before.col)
    for (let i = 0; i < 20; i++) {
      await host.frame(100)
      await host.settleIO()
    }
    expect(state().player.pos).toEqual(before)
    expect(state().world.money).toBe(money)
    expect(sprites.mock.lastCall?.[0].player.walking).toBe(false)
    expect(gesture.mock.lastCall).toEqual([null])
    await key(host, 'Escape')
    expect(state().renderDebug.menuActive).toBe(true)
    h.assertInputUnchanged()
  } finally {
    held.release()
  }
})

test.each([
  'stand',
  'leave',
  'disabled',
] as const)('a foreground landing checks the next field step and the live touch eligibility (%s)', async (choice) => {
  host = await installShellHost()
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const sprites = vi.spyOn(WorldScenePresentation.prototype, 'sprites')
  const first = shellScene('a')
  const zone = (id: string, col: number, body: AuthorCommand[]) => ({
    id,
    pos: { col, row: 2, height: 0 },
    zone: true as const,
    initialPage: 'active',
    pages: [
      {
        id: 'active',
        label: id,
        trigger: 'touch',
        triggerActivation: { on: 'touch' as const, range: 0 },
      },
    ],
    behaviors: {
      trigger: {
        touch: {
          label: id,
          order: 0,
          flow: {
            kind: 'stages' as const,
            initial: 'open',
            stages: [{ id: 'open', body }],
          },
        },
      },
    },
  })
  first.entities = [
    zone('stairs', 3, [
      { kind: 'nudgeParty', dx: 16, dy: 8 },
      { kind: 'wait', ms: 100 },
    ]),
    { ...zone('arrival', 4, [{ kind: 'giveMoney', delta: 9 }]), hidden: choice === 'disabled' },
  ]
  const fixture = await bootScenario(host, { first, party: ['hero'] })
  await key(host, 'ArrowRight')
  await advance(host, () => state().player.pos.col === 4 && !state().script.running)
  expect(state().world.money).toBe(50)
  if (choice === 'leave') {
    await key(host, 'ArrowDown')
    expect(state().player.pos.row).toBe(3)
  } else {
    await host.frame(100)
    expect(sprites.mock.lastCall?.[0].player.walking).toBe(false)
  }
  expect(state().world.money).toBe(50)
  await host.frame(100)
  expect(state().world.money).toBe(50)
  if (choice === 'stand') {
    expect(state().script.running).toBe(true)
    expect(sprites.mock.lastCall?.[0].player).toMatchObject({
      pos: { col: 4, row: 2, height: 0 },
      walking: false,
    })
  }
  await host.frame(100)
  expect(state().world.money).toBe(choice === 'stand' ? 59 : 50)
  fixture.assertInputUnchanged()
})

test('a completed party walk advances its last stride before settling and handing off to a nudge', async () => {
  const h = await bootNudge([
    { kind: 'moveParty', to: { col: 3, row: 2, height: 0 }, speed: 'run' },
    { kind: 'nudgeParty', dx: 16, dy: 8 },
    { kind: 'wait', ms: 200 },
  ])
  await advance(h.h, () => !state().script.running && state().world.money === 59)
  const actual = h.sprites.mock.calls.map(([world]) => world.player)
  const start = actual.filter((party) => party.pos.col === 2).at(-1)
  const landing = actual.find((party) => party.pos.col === 3)
  const next = actual.find((party) => party.pos.col === 4 && party.walking)
  expect(start).toBeDefined()
  const finalStride = (((start!.stepFrame + 1) % 4) & 2) ^ 2
  expect(landing).toMatchObject({ walking: false, stepFrame: finalStride })
  expect(next).toMatchObject({ stepFrame: (finalStride + 1) % 4 })
})
