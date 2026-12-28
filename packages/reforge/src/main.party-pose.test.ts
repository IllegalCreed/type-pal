// @vitest-environment jsdom
import type { AssetCatalogV1, AuthorCommand } from '@type-pal/content'
import { encodeSpriteChunk } from '@type-pal/shared'
import { afterEach, expect, test, vi } from 'vitest'
import type { ShellHost } from './__tests__/runtime-shell/dom-host.js'
import { key } from './__tests__/runtime-shell/driver.js'
import { sceneWithCommands, shellProject } from './__tests__/runtime-shell/project.js'
import { advance, installShellHost, state } from './__tests__/runtime-shell/scenarios.js'
import { interactiveWalker } from './__tests__/runtime-shell/scene-entry.js'
import { compressGzip } from './assets.js'
import { sha256Bytes } from './hash.js'
import { loadCurrentProjectFrom } from './project-loader.js'
import { IndexedDbSaveStore } from './save/store.js'

let host: ShellHost | undefined
afterEach(async () => {
  await host?.close()
  host = undefined
})

async function bootPartyPose(
  commands: AuthorCommand[],
  visitor?: ReturnType<typeof interactiveWalker>,
  entry?: AuthorCommand[],
) {
  const shell = await installShellHost()
  host = shell
  const first = sceneWithCommands('a', commands)
  if (visitor) first.entities = [visitor]
  const fixture = await shellProject({
    first,
    ...(entry ? { second: sceneWithCommands('b', entry) } : {}),
  })
  fixture.files['content/sprites.json'] = [
    {
      id: 'walker',
      label: 'Walker',
      asset: 'sprite',
      layout: { kind: 'directional', framesPerDir: 2 },
    },
  ]
  const catalog = await fixture.source.readJson<AssetCatalogV1>('assets/index.json')
  const sprite = catalog.assets.sprite
  if (!sprite) throw new Error('fixture sprite missing')
  // Stand and gesture frames have distinct actual pixel indices in each direction.
  const bytes = await compressGzip(
    encodeSpriteChunk(
      Array.from({ length: 8 }, (_, frame) => ({
        width: 2,
        height: 2,
        pixels: new Uint8Array(4).fill(40 + frame),
        opaque: new Uint8Array(4).fill(1),
      })),
    ),
  )
  fixture.binaries.set(sprite.path, bytes)
  catalog.assets.sprite = { ...sprite, bytes: bytes.length, sha256: await sha256Bytes(bytes) }
  fixture.files['assets/index.json'] = catalog
  const project = await loadCurrentProjectFrom(fixture.source)
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const assemble = WorldScenePresentation.prototype.sprites
  const projectParty = (draws: ReturnType<typeof assemble>) =>
    draws
      .filter(({ occlusionTrigger }) => occlusionTrigger)
      .map((draw) => ({
        index: draw.frame.pixels[0],
        foot: [draw.worldX, draw.worldY],
      }))
  const destination: ReturnType<typeof projectParty>[] = []
  const sprites = vi
    .spyOn(WorldScenePresentation.prototype, 'sprites')
    .mockImplementation(function (this: InstanceType<typeof WorldScenePresentation>, input) {
      const draws = assemble.call(this, input)
      if (state().sceneId === 'b') destination.push(projectParty(draws))
      return draws
    })
  await (await import('./main.js')).bootGame(project, {
    kind: 'project',
    projectId: 'shell-project',
  })
  const paintAfter = async (money: number) => {
    await advance(shell, () => state().world.money === money)
    await shell.frame(16)
    const paint = sprites.mock.results.at(-1)
    if (paint?.type !== 'return') throw new Error('world sprite pass missing')
    return projectParty(paint.value)
  }
  return { paintAfter, shell, destination }
}

test('a named follower changes only its drawn pose, then a real step ends that pose', async () => {
  const { paintAfter } = await bootPartyPose([
    { kind: 'setPartyFacing', facing: 'down', gesture: 1 },
    { kind: 'giveMoney', delta: 1 },
    { kind: 'wait', ms: 300 },
    { kind: 'setPartyFacing', facing: 'up', gesture: 1, member: 1 },
    { kind: 'giveMoney', delta: 1 },
    { kind: 'wait', ms: 300 },
    { kind: 'setPartyFacing', facing: 'left' },
    { kind: 'giveMoney', delta: 1 },
    { kind: 'wait', ms: 300 },
    { kind: 'nudgeParty', dx: 16, dy: 8 },
    { kind: 'setPartyFacing', facing: 'down' },
    { kind: 'giveMoney', delta: 1 },
    { kind: 'wait', ms: 300 },
  ])
  const initial = await paintAfter(51)
  expect(initial.map(({ index }) => index)).toEqual([41, 40])
  const followerTurn = await paintAfter(52)
  expect(followerTurn.map(({ index }) => index)).toEqual([41, 45])
  expect(followerTurn.map(({ foot }) => foot)).toEqual(initial.map(({ foot }) => foot))
  expect((await paintAfter(53)).map(({ index }) => index)).toEqual([42, 45])
  const afterStep = await paintAfter(54)
  expect(afterStep.map(({ index }) => index)).toEqual([40, 40])
  expect(afterStep[0]?.foot).not.toEqual(initial[0]?.foot)
})

test('clearing dialogue keeps the stride until an explicit stop at the same landing', async () => {
  const { paintAfter } = await bootPartyPose([
    { kind: 'nudgeParty', dx: 16, dy: 8, facing: 'down' },
    { kind: 'clearDialog' },
    { kind: 'giveMoney', delta: 1 },
    { kind: 'wait', ms: 300 },
    { kind: 'clearDialog', settleParty: true },
    { kind: 'giveMoney', delta: 1 },
    { kind: 'wait', ms: 300 },
  ])
  const stride = await paintAfter(51)
  const stopped = await paintAfter(52)
  expect(stride.map((draw) => draw.index)).toEqual([41, 41])
  expect(stopped.map((draw) => draw.index)).toEqual([40, 40])
  expect(stopped.map((draw) => draw.foot)).toEqual(stride.map((draw) => draw.foot))
})

test('turning a follower mid-stride holds the leader frame and only turns the named slot', async () => {
  const { paintAfter } = await bootPartyPose([
    { kind: 'nudgeParty', dx: 16, dy: 8, facing: 'down' },
    { kind: 'giveMoney', delta: 1 },
    { kind: 'wait', ms: 300 },
    { kind: 'setPartyFacing', facing: 'up', member: 1, gesture: 0 },
    { kind: 'giveMoney', delta: 1 },
    { kind: 'wait', ms: 300 },
  ])
  const stride = await paintAfter(51)
  const turn = await paintAfter(52)
  expect(stride.map((draw) => draw.index)).toEqual([41, 41])
  expect(turn.map((draw) => draw.index)).toEqual([41, 44])
  expect(turn.map((draw) => draw.foot)).toEqual(stride.map((draw) => draw.foot))
})

test('re-seating the same roster does not revive a follower pose or lend it to a new leader', async () => {
  const { paintAfter } = await bootPartyPose([
    { kind: 'setPartyFacing', facing: 'down', gesture: 1 },
    { kind: 'setPartyFacing', facing: 'up', gesture: 1, member: 1 },
    { kind: 'giveMoney', delta: 1 },
    { kind: 'wait', ms: 300 },
    { kind: 'setParty', members: ['friend', 'hero'] },
    { kind: 'giveMoney', delta: 1 },
    { kind: 'wait', ms: 300 },
    { kind: 'setParty', members: ['hero', 'friend'] },
    { kind: 'giveMoney', delta: 1 },
    { kind: 'wait', ms: 300 },
  ])
  expect((await paintAfter(51)).map(({ index }) => index)).toEqual([41, 45])
  const followerId = state().world.party[1]?.id
  expect(followerId).toBeTruthy()
  expect((await paintAfter(52)).map(({ index }) => index)).toEqual([40, 40])
  expect(state().world.party[0]?.id).toBe(followerId)
  expect((await paintAfter(53)).map(({ index }) => index)).toEqual([40, 40])
  expect(state().world.party[1]?.id).toBe(followerId)
})

function stairCrossing(): AuthorCommand[] {
  return [
    { kind: 'setPartyFacing', facing: 'left', gesture: 1 },
    { kind: 'nudgeParty', dx: -10, dy: -10 },
    { kind: 'giveMoney', delta: 1 },
    { kind: 'wait', ms: 200 },
    {
      kind: 'loadScene',
      scene: 'b',
      pos: 'current',
      transition: {
        kind: 'source',
        outMs: 0,
        inMs: 0,
        color: 'black',
        evidenceId: 'pal-load-scene-15675',
      },
    },
  ]
}

test.each([
  false,
  true,
])('a turn at a corner survives F5/F9 without saving a cutscene gesture (%s)', async (scripted) => {
  const body: AuthorCommand[] = []
  if (scripted) body.push({ kind: 'setPartyFacing', member: 1, facing: 'up', gesture: 1 })
  body.push({ kind: 'giveMoney', delta: 1 })
  const vendor = interactiveWalker('vendor', 1, body)
  vendor.pos = { col: 4, row: 2, height: 0 }
  const { paintAfter, shell } = await bootPartyPose([{ kind: 'giveMoney', delta: 1 }], vendor)
  await paintAfter(51)
  await advance(shell, () => !state().script.running)
  await key(shell, 'ArrowRight')
  await shell.frame(120)
  expect(state().player.pos).toEqual({ col: 3, row: 2, height: 0 })
  const before = (await paintAfter(51))[1]
  expect(before?.index).toBe(40)
  await key(shell, 'Enter')
  const turned = (await paintAfter(52))[1]
  expect(turned).toEqual({ index: scripted ? 45 : 46, foot: before?.foot })
  await key(shell, 'F5')
  const store = new IndexedDbSaveStore({ kind: 'project', projectId: 'shell-project' })
  await vi.waitFor(async () => expect((await store.getPayload('quick'))?.world.money).toBe(52))
  await key(shell, 'ArrowLeft')
  await shell.frame(120)
  expect(state().player.pos.col).toBe(2)
  await key(shell, 'F9')
  await advance(shell, () => state().player.pos.col === 3)
  expect((await paintAfter(52))[1]).toEqual({ index: 46, foot: before?.foot })
  await key(shell, 'ArrowLeft')
  await shell.frame(120)
  expect((await paintAfter(52))[1]?.index).toBe(40)
})

test('a source stair keeps the leader step through a quick restore, until actual movement', async () => {
  const { paintAfter, shell } = await bootPartyPose([
    { kind: 'setPartyFacing', facing: 'left', gesture: 1 },
    { kind: 'nudgeParty', dx: -16, dy: -8 },
    { kind: 'wait', ms: 100 },
    {
      kind: 'loadScene',
      scene: 'b',
      transition: {
        kind: 'source',
        outMs: 260,
        inMs: 260,
        color: 'black',
        evidenceId: 'pal-load-scene-11865',
      },
    },
    { kind: 'giveMoney', delta: 1 },
  ])
  const before = await paintAfter(51)
  expect(before.map(({ index }) => index)).toEqual([43, 42])
  await advance(shell, () => !state().script.running)
  await key(shell, 'F5')
  const store = new IndexedDbSaveStore({ kind: 'project', projectId: 'shell-project' })
  await vi.waitFor(async () => expect((await store.getPayload('quick'))?.world.money).toBe(51))
  await key(shell, 'ArrowRight')
  await shell.frame(120)
  expect(state().player.pos.col).toBe(5)
  await key(shell, 'F9')
  await advance(shell, () => state().player.pos.col === 4)
  expect(await paintAfter(51)).toEqual(before)
  await key(shell, 'ArrowLeft')
  await shell.frame(120)
  expect(state().player.pos.col).toBe(3)
  expect((await paintAfter(51))[0]?.index).toBe(42)
})

test('a leader swap after turning in place keeps the two formation slots', async () => {
  const { paintAfter } = await bootPartyPose([
    { kind: 'teleportParty', pos: { col: 3, row: 3, height: 0 }, facing: 'down' },
    { kind: 'setPartyFacing', facing: 'up' },
    { kind: 'giveMoney', delta: 1 },
    { kind: 'wait', ms: 300 },
    { kind: 'setParty', members: ['friend', 'hero'] },
    { kind: 'giveMoney', delta: 1 },
    { kind: 'wait', ms: 300 },
  ])
  const before = await paintAfter(51)
  expect(before.map((x) => x.index)).toEqual([44, 40])
  expect(await paintAfter(52)).toEqual(before)
  expect(state().world.party.map((p) => p.id)).toEqual(['friend', 'hero'])
})

test.each([
  false,
  true,
])('a continuous stair carries both poses across the map seam (entry hook %s)', async (entry) => {
  const after: AuthorCommand[] = [
    { kind: 'giveMoney', delta: 1 },
    { kind: 'wait', ms: 200 },
  ]
  const { paintAfter } = await bootPartyPose(
    [...stairCrossing(), ...(entry ? [] : after)],
    undefined,
    entry ? after : undefined,
  )
  const step = await paintAfter(51)
  expect(step).toHaveLength(2)
  expect(await paintAfter(52)).toEqual(step)
})

test.each([
  16, 100,
])('a stair ending at the seam shows the last step before settling at %i ms', async (dt) => {
  const { shell, paintAfter, destination } = await bootPartyPose(stairCrossing())
  const step = await paintAfter(51)
  expect(step.map((s) => s.index)).toEqual([43, 41])
  for (let i = 0; i < 120 && destination.length < 2; i++) {
    await shell.frame(dt)
    await shell.settleIO()
  }
  expect(destination[0]).toEqual(step)
  expect(destination[1]).toEqual(step.map((d, i) => ({ ...d, index: i === 0 ? 42 : 40 })))
  expect(state().script.running).toBe(false)
})
