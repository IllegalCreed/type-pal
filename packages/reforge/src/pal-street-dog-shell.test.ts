// @vitest-environment jsdom
import { validateAuthorScenes, validateProjectMap } from '@type-pal/content'
import { afterEach, expect, test, vi } from 'vitest'
import assets from '../../../projects/pal/assets/index.json' with { type: 'json' }
import streets from '../../../projects/pal/content/maps/map-023.json' with { type: 'json' }
import suzhou from '../../../projects/pal/content/scenes/s023.json' with { type: 'json' }
import sprites from '../../../projects/pal/content/sprites.json' with { type: 'json' }
import { installShellHost, type ShellHost } from './__tests__/runtime-shell/dom-host.js'
import { drain, key, observation } from './__tests__/runtime-shell/driver.js'
import { shellProject, shellScene } from './__tests__/runtime-shell/project.js'
import { loadCurrentProjectFrom } from './project-loader.js'
import { IndexedDbSaveStore } from './save/store.js'

const { readFile } = await vi.importActual<{ readFile(path: URL): Promise<Uint8Array> }>(
  'node:fs/promises',
)
let host: ShellHost | undefined
afterEach(async () => {
  try {
    await host?.close()
  } finally {
    host = undefined
    vi.restoreAllMocks()
  }
})

async function street() {
  const first = shellScene('a')
  first.id = 's023'
  const fixture = await shellProject({ first })
  const dog = validateAuthorScenes([suzhou])[0]?.entities.find((e) => e.id === 'e460')
  if (!dog || !('sprite' in dog)) throw new Error('street dog missing')
  first.entities = [dog]
  first.entry = { pos: { col: 66, row: 38, height: 0 }, facing: 'left' }
  const map = validateProjectMap(streets)
  const tiles = map.collision.map((row) => row.map(() => 0))
  fixture.files['content/maps/a.json'] = {
    ...map,
    tilesetRefs: ['tiles'],
    layers: [{ id: 'floor', name: 'Floor', tiles, sources: tiles }],
  }
  fixture.files['content/sprites.json'] = [
    { id: 'walker', label: 'Walker', asset: 'sprite', layout: { kind: 'static' } },
    sprites.find((s) => s.id === dog.sprite),
  ]
  const catalog = structuredClone(fixture.project.assetResolver.catalog)
  for (const id of ['sprite.pal.374', 'sound.pal.054'] as const) {
    const asset = assets.assets[id]
    Object.assign(catalog.assets, { [id]: asset })
    const relativePath = `../../../projects/pal/${asset.path}`
    fixture.binaries.set(asset.path, await readFile(new URL(relativePath, import.meta.url)))
  }
  fixture.files['assets/index.json'] = catalog
  return loadCurrentProjectFrom(fixture.source)
}

async function restoreDuringBark(h: ShellHost, projectId: string) {
  const store = new IndexedDbSaveStore({ kind: 'project', projectId })
  expect(await store.getPayload('quick')).toBeNull()
  await key(h, 'F5', 1)
  await h.settleIO()
  const payload = await store.getPayload('quick')
  expect(payload?.world.script?.behaviors.entities?.s023?.e460?.triggerActivation).toEqual({
    kind: 'use',
    value: { on: 'interact', range: 3 },
  })
  expect(payload?.sceneRuntime.s023?.automatic.e460?.wait).toMatchObject({
    durationMs: 200,
    remainingMs: 99,
  })
  // Advance past this hold before reloading. The remaining animation and the
  // subsequent contact must come from the save even without a fresh landing.
  for (let i = 0; i < 4; i++) {
    await h.frame(100)
    await drain()
  }
  await key(h, 'F9', 1)
  await h.settleIO()
}

function contactKeys(route: string) {
  const commands = new Map<number, string>([[0, 'ArrowDown']])
  if (route === 'confirm') commands.set(4, 'Enter')
  if (route === 'leave and return') {
    commands.set(4, 'ArrowUp')
    commands.set(20, 'ArrowDown')
  }
  return commands
}

async function streetTick(h: ShellHost, press: string | undefined) {
  if (press) await key(h, press)
  else {
    await h.frame(100)
    await drain()
  }
}

// Frame digits start at contact. Right idle = 9, up idle = 6 and up animation = 7/8.
// Native L_7343/4 changes touch to manual and barks. L_36488 restores touch once
// per loop. Miss both chance branches to isolate input and quick restore on the same cycle.
const stationary = { barks: [2, 14, 28], frames: '9667776768888666677767688886666777' }
test.each([
  { route: 'stay', ...stationary },
  { route: 'restore', ...stationary },
  { route: 'confirm', barks: [2, 5, 15, 29], frames: '9667666676888866667776768888666677' },
  { route: 'leave and return', barks: [2, 22, 28], frames: '9667776768888667776766677776666777' },
])('street dog re-arms once per cycle when players $route', async ({ route, barks, frames }) => {
  const h = await installShellHost()
  host = h
  const canvas = document.querySelector('canvas')
  if (!canvas) throw new Error('canvas missing')
  canvas.width = 1280
  canvas.height = 800
  const project = await street()
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const { SfxPlayer } = await import('./audio/sfx.js')
  const paint = vi.spyOn(WorldScenePresentation.prototype, 'sprites')
  const sounds = vi.spyOn(SfxPlayer.prototype, 'play')
  vi.spyOn(Math, 'random').mockReturnValue(0.99)
  await (await import('./main.js')).bootGame(project, {
    kind: 'project',
    projectId: project.manifest.id,
  })
  await h.frame(100)
  await drain()
  for (let i = 0; i < 12; i++) await key(h, i < 6 ? 'ArrowUp' : 'ArrowLeft')
  expect(sounds.mock.calls).not.toContainEqual(['sound.pal.054'])
  const commands = contactKeys(route)
  const barkTicks: number[] = []
  const poses: number[] = []
  for (let tick = 0; tick < frames.length; tick++) {
    paint.mockClear()
    await streetTick(h, commands.get(tick))
    if (tick === 0) expect(observation().player.pos).toMatchObject({ col: 60, row: 33 })
    const renderer = paint.mock.contexts.at(-1)
    if (!(renderer instanceof WorldScenePresentation)) throw new Error('missing world paint')
    const frame = renderer.renderedEntityFrame('e460')
    if (frame === undefined) throw new Error('dog missing')
    poses.push(frame)
    if (route === 'restore' && tick === 4) await restoreDuringBark(h, project.manifest.id)
    for (const [id] of sounds.mock.calls) if (id === 'sound.pal.054') barkTicks.push(tick)
    sounds.mockClear()
  }
  expect(barkTicks).toEqual(barks)
  expect(poses).toEqual([...frames].map(Number))
})
