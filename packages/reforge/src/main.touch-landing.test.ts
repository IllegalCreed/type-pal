// @vitest-environment jsdom

import type { AuthorCommand } from '@type-pal/content'
import { afterEach, expect, test, vi } from 'vitest'
import { installShellHost, type ShellHost } from './__tests__/runtime-shell/dom-host.js'
import { drain, key } from './__tests__/runtime-shell/driver.js'
import { shellScene } from './__tests__/runtime-shell/project.js'
import { advance, bootScenario, state } from './__tests__/runtime-shell/scenarios.js'
import { landingZone, sceneWithEntry } from './__tests__/runtime-shell/scene-entry.js'
import { expectDefined } from './defined.js'

let host: ShellHost | undefined
afterEach(async () => {
  await host?.close()
  host = undefined
})

const directionalPartySprite = {
  id: 'walker',
  label: 'Walker',
  asset: 'sprite',
  layout: { kind: 'directional' as const, framesPerDir: 3 },
}

interface PartyWorldPaint {
  scene: string
  opacity: number
  position: [number, number]
  facing: string
  walking: boolean
  phase: number
  members: Array<{ frame: number; foot: [number, number] }>
}

async function observePartyWorldPaint(): Promise<PartyWorldPaint[]> {
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const assemble = WorldScenePresentation.prototype.sprites
  const paint = WorldScenePresentation.prototype.renderWorld
  const assembled = new WeakMap<object, PartyWorldPaint>()
  const draws: PartyWorldPaint[] = []
  vi.spyOn(WorldScenePresentation.prototype, 'sprites').mockImplementation(function (
    this: InstanceType<typeof WorldScenePresentation>,
    input,
  ) {
    const result = assemble.call(this, input)
    const { player } = input
    const members = result
      .filter(({ occlusionTrigger }) => occlusionTrigger)
      .map<PartyWorldPaint['members'][number]>(({ frame, worldX, worldY }, index) => {
        const member = input.party[index]
        if (!member) throw new Error('painted party slot is missing')
        const sprite = input.partyVisual(member)
        const frameIndex = sprite?.frames.frames.indexOf(frame)
        if (frameIndex === undefined || frameIndex < 0)
          throw new Error('painted party frame is absent from its sprite')
        return { frame: frameIndex, foot: [worldX, worldY] }
      })
    assembled.set(result, {
      scene: state().sceneId,
      opacity: state().renderDebug.fadeBlack,
      position: [player.pos.col, player.pos.row],
      facing: player.facing,
      walking: player.walking,
      phase: player.stepFrame,
      members,
    })
    return result
  })
  vi.spyOn(WorldScenePresentation.prototype, 'renderWorld').mockImplementation(function (
    this: InstanceType<typeof WorldScenePresentation>,
    input,
  ) {
    const result = paint.call(this, input)
    const snapshot = assembled.get(input.sprites)
    if (snapshot) draws.push(snapshot)
    return result
  })
  return draws
}

function sceneWithTouch(col: number, row: number, body: AuthorCommand[]) {
  const scene = shellScene('a')
  scene.entities = [landingZone('touch', col, row, body)]
  return scene
}
test.each([
  { startPhase: 0, departurePhase: 2, arrivalPhase: 3, firstMemberFrame: 2 },
  { startPhase: 2, departurePhase: 0, arrivalPhase: 1, firstMemberFrame: 1 },
])('024 touch load presents the departure and carries phase $startPhase through the entry nudge', async ({
  startPhase,
  departurePhase,
  arrivalPhase,
  firstMemberFrame,
}) => {
  host = await installShellHost()
  const first = sceneWithTouch(4, 4, [
    {
      kind: 'loadScene',
      scene: 'b',
      transition: {
        kind: 'source',
        outMs: 260,
        inMs: 260,
        color: 'black',
        evidenceId: 'pal-load-scene-1650',
      },
    },
  ])
  first.entry.pos = { col: 4, row: 2, height: 0 }
  const second = sceneWithEntry(
    'b',
    { kind: 'fade', outMs: 260, inMs: 260 },
    [{ kind: 'wait', ms: 300 }],
    [{ kind: 'nudgeParty', dx: -8, dy: 4 }],
  )
  const draws = await observePartyWorldPaint()
  const fixture = await bootScenario(host, {
    first,
    second,
    party: ['hero', 'friend'],
    sprites: [directionalPartySprite],
  })
  await advance(host, () => {
    const last = draws.at(-1)
    return last?.scene === 'a' && last.phase === startPhase && !last.walking
  })
  host.key('ArrowDown')
  await host.frame(100)
  await host.frame(100)
  host.release('ArrowDown')
  await drain()
  expect(state().player.pos).toEqual({ col: 4, row: 4, height: 0 })
  expect(state().script.running).toBe(true)
  await advance(host, () => draws.some(({ scene, opacity }) => scene === 'b' && opacity < 1))
  const departure = draws.find(
    ({ scene, position, opacity }) =>
      scene === 'a' && position[0] === 4 && position[1] === 4 && opacity === 0,
  )
  expect(departure).toMatchObject({ walking: true, phase: departurePhase, facing: 'down' })
  expect(departure?.members.map(({ frame }) => frame)).toEqual([0, 0])
  const arrival = draws.find(({ scene, opacity }) => scene === 'b' && opacity < 1)
  expect(arrival).toMatchObject({ walking: true, phase: arrivalPhase, facing: 'down' })
  expect(arrival?.members.map(({ frame }) => frame)).toEqual([firstMemberFrame, firstMemberFrame])
  expect(arrival?.members[0]?.foot).toEqual([8, 60])
  fixture.assertInputUnchanged()
})

test('024 a physical direction handoff keeps the last drawn step until the next native beat', async () => {
  host = await installShellHost()
  const draws = await observePartyWorldPaint()
  const fixture = await bootScenario(host, {
    party: ['hero', 'friend'],
    sprites: [directionalPartySprite],
  })
  await advance(host, () => draws.at(-1)?.phase === 0)
  await key(host, 'ArrowRight')
  const last = expectDefined(draws.at(-1))
  expect(last).toMatchObject({ walking: true, facing: 'right', phase: 1 })
  expect(last.members).toHaveLength(2)
  expect(last.members[0]?.frame).toBe(10)
  await host.frame(16)
  expect(draws.at(-1)).toEqual(last)
  host.key('ArrowUp')
  await host.frame(16)
  expect(draws.at(-1)).toEqual(last)
  await host.frame(100)
  host.release('ArrowUp')
  expect(draws.at(-1)).toMatchObject({ walking: true, facing: 'up', phase: 2 })
  const moved = expectDefined(draws.at(-1))
  expect(moved.position).not.toEqual(last.position)
  await host.frame(100)
  expect(draws.at(-1)).toMatchObject({
    walking: false,
    facing: 'up',
    position: moved.position,
    phase: 0,
  })
  fixture.assertInputUnchanged()
})

test.each([
  'pose',
  'stair',
] as const)('a static touch retains its actual landing until native dispatch (%s)', async (action) => {
  host = await installShellHost()
  const scene = sceneWithTouch(3, 2, [
    { kind: 'setPartyFacing', facing: 'right' },
    ...(action === 'stair' ? [{ kind: 'nudgeParty' as const, dx: 16, dy: 8 }] : []),
    { kind: 'wait', ms: 100 },
  ])
  const draws = await observePartyWorldPaint()
  const fixture = await bootScenario(host, { first: scene, sprites: [directionalPartySprite] })
  await advance(host, () => {
    const draw = draws.at(-1)
    return draw?.phase === 0 && !draw.walking
  })
  host.key('ArrowRight')
  await host.frame(100)
  host.release('ArrowRight')
  const contact = draws.at(-1)
  expect(contact).toMatchObject({ position: [3, 2], facing: 'right', walking: true, phase: 1 })
  expect(contact?.members[0]?.frame).toBe(10)
  expect(state().script.running).toBe(true)

  // Presentation frames in the first beat cannot age the claimed contact.
  await host.frame(16)
  expect(draws.at(-1)).toEqual(contact)
  await host.frame(84)
  expect(draws.at(-1)).toEqual(contact)

  const beforeNativeDispatch = draws.length
  await host.frame(100)
  const [first] = draws.slice(beforeNativeDispatch)
  if (action === 'pose') {
    expect(first).toMatchObject({ position: [3, 2], facing: 'right', walking: false })
    expect(first?.members[0]?.frame).toBe(9)
  } else {
    expect(first).toMatchObject({ position: [4, 2], facing: 'right', walking: true, phase: 2 })
    expect(first?.members[0]?.frame).toBe(9)
  }
  fixture.assertInputUnchanged()
})

test.each([
  true,
  false,
])('touch-turn timing after a late landing with explicit first beat = %s', async (lead) => {
  host = await installShellHost()
  const scene = sceneWithTouch(3, 2, [
    ...(lead ? [{ kind: 'wait' as const, ms: 100 }] : []),
    { kind: 'setEntityFacing', target: { scene: 'a', entity: 'touch' }, facing: 'down' },
    { kind: 'setEntityFrame', target: { scene: 'a', entity: 'touch' }, frame: 0 },
    { kind: 'wait', ms: 100 },
    { kind: 'giveMoney', delta: 7 },
  ])
  const contact = scene.entities[0]
  if (!contact) throw new Error('missing touch fixture')
  const { id, pos, initialPage, pages, behaviors } = contact
  scene.entities = [
    { id, pos, initialPage, pages, behaviors, sprite: 'walker', facing: 'right', collide: false },
  ]
  const canvas = document.querySelector('canvas')
  if (!canvas) throw new Error('missing game canvas')
  canvas.width = 1280
  canvas.height = 800
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const paints = vi.spyOn(WorldScenePresentation.prototype, 'renderWorld')
  const fixture = await bootScenario(host, { first: scene, sprites: [directionalPartySprite] })
  const pose = () => {
    const presentation = paints.mock.contexts.at(-1)
    if (presentation instanceof WorldScenePresentation)
      return presentation.renderedEntityFrame('touch')
  }
  await advance(host, () => pose() === 9)
  await host.frame(16.7)
  host.key('ArrowRight')
  await host.frame(100)
  host.release('ArrowRight')
  expect(state().player.pos.col).toBe(3)
  expect(pose()).toBe(9)
  await host.frame(83.2)
  expect(pose()).toBe(9)
  await host.frame(16.7)
  if (!lead) {
    // The automatic presentation hold starts at the first paint, not the field beat.
    expect(pose()).toBe(9)
    await host.frame(16.7)
  }
  expect(pose()).toBe(0)
  await host.frame(99)
  expect(state().world.money).toBe(50)
  await host.frame(1)
  expect(state().world.money).toBe(57)
  fixture.assertInputUnchanged()
})

test('a delayed touch party reorder starts its scripted walk from the landed trail', async () => {
  host = await installShellHost()
  const scene = sceneWithTouch(7, 3, [
    { kind: 'setParty', members: ['friend', 'hero'] },
    { kind: 'nudgeParty', dx: 8, dy: -4 },
    { kind: 'wait', ms: 100 },
  ])
  scene.entry.pos = { col: 7, row: 6, height: 0 }
  scene.entry.facing = 'up'
  const draws = await observePartyWorldPaint()
  const fixture = await bootScenario(host, {
    first: scene,
    party: ['hero', 'friend'],
    sprites: [directionalPartySprite],
  })
  await advance(host, () => draws.at(-1)?.position[1] === 6)
  host.key('ArrowUp')
  for (let i = 0; i < 3; i++) await host.frame(100)
  host.release('ArrowUp')
  const landing = draws.at(-1)
  expect(landing).toMatchObject({ position: [7, 3], facing: 'up', walking: true })
  expect(landing?.members[1]?.foot).toEqual([16, 104])
  await host.frame(100)
  expect(draws.at(-1)).toEqual(landing)

  await advance(host, () => draws.some(({ position }) => position[1] === 2.5))
  expect(state().world.party.map(({ id }) => id)).toEqual(['friend', 'hero'])
  const firstScriptStep = draws.find(({ position }) => position[1] === 2.5)
  expect(firstScriptStep).toMatchObject({ position: [7, 2.5], facing: 'up', walking: true })
  expect(firstScriptStep?.members[1]?.foot).toEqual([32, 96])
  fixture.assertInputUnchanged()
})

test.each([
  { source: true, frame: 0, foot: [32, 80] },
  { source: false, frame: 3, foot: [32, 96] },
])('a transfer with an explicit turn places the follower before the turn only for source cuts ($source)', async ({
  source,
  frame,
  foot,
}) => {
  host = await installShellHost()
  const load: AuthorCommand = {
    kind: 'loadScene',
    scene: 'b',
    pos: { col: 6, row: 5, height: 0 },
    facing: 'left',
  }
  if (source) {
    load.transition = {
      kind: 'source',
      color: 'black',
      outMs: 600,
      inMs: 600,
      evidenceId: 'source-landing',
    }
  }
  const first = sceneWithTouch(4, 4, [load])
  first.entry.pos = { col: 4, row: 3, height: 0 }
  const draws = await observePartyWorldPaint()
  const fixture = await bootScenario(host, {
    first,
    second: shellScene('b'),
    party: ['hero', 'friend'],
    sprites: [directionalPartySprite],
  })
  await advance(host, () => draws.at(-1)?.scene === 'a')
  host.key('ArrowDown')
  await host.frame(100)
  host.release('ArrowDown')
  await advance(host, () => draws.at(-1)?.scene === 'b' && draws.at(-1)?.opacity === 0)
  const arrival = draws.filter((q) => q.scene === 'b')
  expect(arrival.length).toBeGreaterThan(0)
  for (const q of arrival) {
    expect(q.facing).toBe('left')
    expect(q.members).toEqual([
      { frame: 3, foot: [16, 88] },
      { frame, foot },
    ])
  }
  fixture.assertInputUnchanged()
})
