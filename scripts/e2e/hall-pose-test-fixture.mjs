import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import hall from '../../projects/pal/content/scenes/s003.json' with { type: 'json' }
import sprites from '../../projects/pal/content/sprites.json' with { type: 'json' }

// Only pixel storage is synthetic. The real renderer picks the frame and motion owns authority.
export async function hallPoseFixture(t, actor) {
  const require = createRequire(new URL('../../packages/reforge/package.json', import.meta.url))
  const { createServer } = await import(require.resolve('vite'))
  const cacheDir = await mkdtemp(join(tmpdir(), 'pal-world-pose-'))
  let server
  t.after(async () => {
    try {
      await server?.close()
    } finally {
      await rm(cacheDir, { recursive: true, force: true })
    }
  })
  server = await createServer({
    configFile: false,
    cacheDir,
    root: fileURLToPath(new URL('../../', import.meta.url)),
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    appType: 'custom',
  })
  const { WorldScenePresentation } = await server.ssrLoadModule(
    '/packages/reforge/src/world-scene-presentation.ts',
  )
  const { WorldMotionRuntime } = await server.ssrLoadModule(
    '/packages/reforge/src/world-motion-runtime.ts',
  )
  const motion = new WorldMotionRuntime(100)
  const presentation = new WorldScenePresentation({
    canvas: { width: 1280, height: 800 },
    context: {},
    worldScale: 4,
    createCanvas: () => ({}),
    contextFor: () => ({}),
    createRenderer: () => ({}),
  })
  const entity = hall.entities.find((value) => value.id === actor)
  const definition = sprites.find((value) => value.id === entity.sprite)
  assert(definition, 'expected a registered sprite for the selected hall entity')
  const frames = Array.from({ length: 12 }, () => ({
    width: 20,
    height: 40,
    pixels: new Uint8Array(800),
    opaque: new Uint8Array(800),
  }))
  const input = {
    entities: [{ ...entity, facing: 'down' }],
    visible: () => true,
    entitySprite: () => definition,
    loadedSprite: () => ({ frames, anchorX: 0, anchorY: 0 }),
    entityGait: (id) =>
      motion.gaitOwner(id)?.source === 'auto' && motion.coordinator.authority.has(id)
        ? undefined
        : motion.gaitPhase(id),
    entityExplicitAnimation: (id) => motion.explicitAnimation(id),
    entityActionFrame: () => undefined,
    entityLayer: () => 0,
    party: [],
    partyVisual: () => undefined,
    player: {
      pos: { col: 0, row: 0, height: 0 },
      facing: 'down',
      walking: false,
      stepFrame: 0,
      layer: 0,
    },
    followers: [],
    extraFollowerSpriteIds: [],
    extraFollowerPosition: () => ({ pos: { col: 0, row: 0, height: 0 }, facing: 'down' }),
    spriteById: () => undefined,
    now: () => 0,
  }
  return {
    motion,
    presentation,
    selectedFrame: () => frames.indexOf(presentation.sprites(input)[0].frame),
  }
}
