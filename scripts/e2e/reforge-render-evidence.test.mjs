import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { parseSpriteChunk } from '../../packages/shared/src/rle.ts'
import { errandCausalObserverScript } from './errand-observer.mjs'
import { createEvidenceRecorder } from './evidence-recorder.mjs'
import { innCausalObserverScript } from './inn-observer.mjs'
import { kitchenCausalObserverScript } from './kitchen-observer.mjs'
import { mealCausalObserverScript } from './meal-observer.mjs'
import { openingCausalObserverScript } from './opening-matrix-observer.mjs'
import { openingTracePlugin } from './opening-trace-plugin.mjs'
import { checkSpriteResources } from './sprite-resource-contract.mjs'

const require = createRequire(new URL('../../packages/reforge/package.json', import.meta.url))
const { createServer } = await import(require.resolve('vite'))

test('real Reforge sprite assembly and draw preserve entity identity and publish only a complete pass', async (t) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'type-pal-draw-test-'))
  const server = await createServer({
    configFile: false,
    cacheDir,
    root: fileURLToPath(new URL('../../packages/reforge', import.meta.url)),
    plugins: [openingTracePlugin()],
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    appType: 'custom',
  })
  t.after(async () => {
    await server.close()
    await rm(cacheDir, { recursive: true, force: true })
  })
  const originalDocument = globalThis.document
  t.after(() => {
    if (originalDocument === undefined) delete globalThis.document
    else globalThis.document = originalDocument
    delete globalThis.__e2eNpcDrawSources
    delete globalThis.__e2eNpcDrawPasses
    delete globalThis.__e2eNpcViewportCulls
    delete globalThis.__e2eNpcDrawViews
    delete globalThis.__e2eRecordSpriteFrame
    delete globalThis.__e2eBakedSpriteFrames
  })
  // Only canvas IO is substituted; selection, geometry, sort, draw callbacks and
  // the world caller execute the production modules through the real plugin.
  const draws = []
  let failAt = null
  const failure = new Error('canvas draw failure')
  const context = (canvas, main) => ({
    canvas,
    save() {},
    restore() {},
    scale() {},
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    fillRect() {},
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData() {},
    drawImage(...args) {
      if (!main) return
      draws.push(args)
      if (draws.length === failAt) throw failure
    },
  })
  globalThis.document = {
    createElement: () => {
      const canvas = { width: 0, height: 0 }
      canvas.getContext = () => context(canvas, false)
      return canvas
    },
  }
  const { WorldScenePresentation } = await server.ssrLoadModule('/src/world-scene-presentation.ts')
  const { Canvas2DRenderer } = await server.ssrLoadModule('/src/render.ts')
  const { buildBlankProjectMap } = await server.ssrLoadModule('/src/project-map.ts')
  const canvas = { width: 320, height: 200 },
    ctx = context(canvas, true),
    renderer = new Canvas2DRenderer(
      ctx,
      {
        colors: [
          [0, 0, 0],
          [255, 255, 255],
        ],
      },
      new Map(),
    ),
    presentation = new WorldScenePresentation({ canvas, context: ctx, worldScale: 1 })
  const sharedFrame = {
    width: 8,
    height: 8,
    pixels: new Uint8Array(64).fill(1),
    opaque: new Uint8Array(64).fill(1),
  }
  const errors = []
  const recorder = createEvidenceRecorder({
    context: () => ({}),
    errors,
    onOverflow: () => assert.fail('resource overflow'),
  })
  const definition = { id: 'shared', asset: 'sprite.shared', layout: { kind: 'static' } }
  const entities = [
    // Reverse depth order: an array-index mapping would attach the draws to the wrong NPC.
    { id: 'e57', pos: { col: 3, row: 3, height: 0 }, facing: 'up' },
    { id: 'e56', pos: { col: 2, row: 2, height: 0 }, facing: 'right' },
    { id: 'hidden', pos: { col: 4, row: 4, height: 0 }, facing: 'left', hidden: true },
  ]
  const npcSprites = (entities) =>
    presentation.sprites({
      entities,
      visible: (entity) => !entity.hidden,
      entitySprite: (id) => ({ ...definition, id: `definition-${id}`, asset: `resource-${id}` }),
      loadedSprite: () => ({ frames: [sharedFrame] }),
      entityGait: () => undefined,
      entityExplicitAnimation: () => undefined,
      entityActionFrame: () => undefined,
      entityLayer: () => undefined,
      party: [],
      extraFollowerSpriteIds: [],
      now: () => 0,
    })
  const sprites = npcSprites(entities)
  assert.equal(sprites.length, 2)
  assert(sprites.every((sprite) => sprite.frame === sharedFrame))
  assert.equal(globalThis.__e2eNpcDrawPasses?.get(sprites), undefined, 'selection is not drawing')
  const input = {
    scene: {
      map: buildBlankProjectMap(4, 4, 'empty'),
      room: { col: 0, row: 0, cols: 4, rows: 4 },
      renderer,
    },
    camera: { x: 0, y: 0 },
    sprites,
    vars: {},
    now: 0,
    advanceWaveFrame: false,
  }
  presentation.renderWorld(input)
  assert.equal(draws.length, 2)
  assert.equal(draws[0][0], draws[1][0], 'shared resource remains shared')
  assert.deepEqual(
    draws.map((args) => args.slice(1)),
    [
      [-4, 31],
      [-4, 47],
    ],
  )
  const pass = globalThis.__e2eNpcDrawPasses?.get(sprites)
  assert.equal(pass?.e56.frame, 0, 'successful real draw must provide entity evidence')
  assert.deepEqual(Object.keys(pass), ['e56', 'e57'])
  assert.deepEqual(globalThis.__e2eNpcViewportCulls.get(pass), {})
  assert.deepEqual([pass.e56.assetId, pass.e56.resourceAssetId], ['definition-e56', 'resource-e56'])
  assert.deepEqual([pass.e57.assetId, pass.e57.resourceAssetId], ['definition-e57', 'resource-e57'])
  assert.deepEqual(pass.e56.position, [2, 2, 0])
  assert.deepEqual(pass.e57.position, [3, 3, 0])
  assert.equal(pass.e56.facing, 'right')
  assert.equal(pass.e57.facing, 'up')
  assert.equal(pass.e56.drawOrder, 0)
  assert.equal(pass.e57.drawOrder, 1)
  assert.equal(pass.e56.frameSource, 'drawn')
  assert.equal(pass.e57.drawStatus, 'drawn')
  assert.deepEqual(errors, [])
  assert.equal(pass.e56.frameResourceId, pass.e57.frameResourceId)
  assert.deepEqual(recorder.resources()[0].pixels, Array.from(sharedFrame.pixels))
  assert.equal(recorder.resources().length, 1)
  assert.deepEqual(pass.e56.geometry, { worldRect: [-4, 31, 8, 8] })
  assert.deepEqual(globalThis.__e2eNpcDrawViews.get(sprites), {
    camera: { x: 0, y: 0 },
    canvasSize: [320, 200],
    transform: [1, 0, 0, 1, 0, 0],
    pixelRounding: 'round-after-camera',
  })
  // Active actors beyond the event viewport still select poses but submit no canvas draw.
  input.camera = { x: 500, y: 500 }
  presentation.renderWorld(input)
  assert.equal(draws.length, 2)
  const offscreenPass = globalThis.__e2eNpcDrawPasses.get(sprites)
  assert.deepEqual(offscreenPass, {})
  assert.strictEqual(
    globalThis.__e2eNpcViewportCulls.get(offscreenPass).e56.decodedFrame,
    sharedFrame,
  )
  assert.equal(presentation.renderedEntityFrame('e56'), 0)
  assert.deepEqual(globalThis.__e2eNpcDrawViews.get(sprites).camera, input.camera)
  input.camera = { x: 0, y: 0 }
  failAt = draws.length + 2
  assert.throws(
    () => presentation.renderWorld(input),
    (error) => error === failure,
  )
  assert.equal(draws.length, 4, 'failed pass stops after its second NPC draw')
  assert.equal(globalThis.__e2eNpcDrawPasses.get(sprites), undefined, 'no stale or partial success')
  assert.equal(globalThis.__e2eNpcDrawViews.get(sprites), undefined, 'no stale viewport on failure')
  assert.equal(globalThis.__e2eNpcViewportCulls.get(offscreenPass), undefined, 'no stale rejection')
  failAt = null
  const replacement = { ...sharedFrame, pixels: new Uint8Array(64), opaque: new Uint8Array(64) }
  sprites[0].frame = replacement
  presentation.renderWorld(input)
  const changed = globalThis.__e2eNpcDrawPasses.get(sprites)
  const renderedResource = recorder.resources().find((r) => r.order === changed.e57.frameResourceId)
  assert.deepEqual(
    renderedResource.pixels,
    Array.from(replacement.pixels),
    'actual baked replacement, not earlier selection',
  )
  assert.notEqual(changed.e57.frameResourceId, changed.e56.frameResourceId)
  replacement.pixels.fill(1)
  presentation.renderWorld(input)
  assert.equal(
    globalThis.__e2eNpcDrawPasses.get(sprites).e57.frameResourceId,
    changed.e57.frameResourceId,
    'cached canvas still draws original baked pixels after source-array mutation',
  )
  assert.deepEqual(renderedResource.pixels, Array(64).fill(0))
  // At y=196, this sprite has four opaque rows in the logical viewport, but the
  // native event cull uses y+4 and rejects it. Moving the camera once admits it.
  input.camera = { x: 0, y: -165 }
  const drawCount = draws.length
  presentation.renderWorld(input)
  assert.equal(draws.length, drawCount)
  const cullPass = globalThis.__e2eNpcDrawPasses.get(sprites)
  const cullView = globalThis.__e2eNpcDrawViews.get(sprites)
  assert.deepEqual(cullPass, {})
  assert.deepEqual(Object.keys(globalThis.__e2eNpcViewportCulls.get(cullPass)), ['e57', 'e56'])
  for (const [script, point, read, lane, scene] of [
    [
      openingCausalObserverScript(),
      '__openingMatrixPoint',
      '__readOpeningMatrix',
      'renders',
      's001',
    ],
    [innCausalObserverScript(), '__innPoint', '__readInnEvidence', 'events', 's003'],
    [kitchenCausalObserverScript(), '__kitchenPoint', '__readKitchenEvidence', 'events', 's003'],
    [mealCausalObserverScript(), '__mealPoint', '__readMealEvidence', 'events', 's001'],
    [
      errandCausalObserverScript({ compactReforgeScenes: ['s005'] }),
      '__errandPoint',
      '__readErrandEvidence',
      'events',
      's005',
    ],
  ]) {
    const host = Object.assign(new EventTarget(), {
      __e2eNpcViewportCulls: globalThis.__e2eNpcViewportCulls,
    })
    new Function('globalThis', script)(host)
    host[point]('render:world', {
      scene,
      tick: 17,
      actors: {
        e56: { position: [2, 2, 0], facing: 'right', visible: true },
        e57: { position: [3, 3, 0], facing: 'up', visible: true },
      },
      renderEvidence: { engine: 'reforge', actors: cullPass, view: cullView, atMs: 120 },
      control: false,
      roomActors: [],
    })
    const raw = host[read]()
    assert.deepEqual(raw.errors, [])
    assert(!raw.overflow)
    const row = raw[lane].find((item) => item.kind === 'actor-render' && item.id === 'e56')
    const { frame, frameSource, drawStatus, drawOrder, geometry, viewportCull } = row.state
    assert.deepEqual([frame, frameSource, drawStatus, drawOrder], [null, 'none', 'not-drawn', null])
    assert.ok(viewportCull, `${point} did not retain the native viewport rejection`)
    assert.deepEqual(geometry, { worldRect: [-4, 31, 8, 8] })
    const { selectedFrameResourceId, ...selection } = viewportCull
    assert.deepEqual(selection, {
      reason: 'event-viewport',
      position: [2, 2, 0],
      facing: 'right',
      frame: 0,
      assetId: 'definition-e56',
      resourceAssetId: 'resource-e56',
      spriteSource: 'definition-e56',
      geometry,
      eventViewport: [320, 200],
    })
    const world = raw.worldRenders.find((item) => item.renderId === row.renderId)
    assert.deepEqual(
      [row.sceneVisit, row.tick, row.atMs],
      [world.sceneVisit, world.tick, world.atMs],
    )
    assert.deepEqual(world.view, cullView)
    const resource = raw.resources.find((item) => item.order === selectedFrameResourceId)
    assert.equal(resource.atMs, world.atMs, `${point} stamped lazy pixels after the native draw`)
    assert(world.order < resource.order && resource.order < row.order)
    assert.deepEqual(resource.pixels, Array.from(sharedFrame.pixels))
    assert.deepEqual(resource.opaque, Array.from(sharedFrame.opaque))
    const other = raw[lane].find((item) => item.kind === 'actor-render' && item.id === 'e57')
    const otherResource = raw.resources.find(
      (item) => item.order === other.state.viewportCull.selectedFrameResourceId,
    )
    assert.deepEqual(otherResource.pixels, Array.from(replacement.pixels))
    assert.notDeepEqual(otherResource.pixels, renderedResource.pixels)
    assert.deepEqual(otherResource.opaque, Array.from(replacement.opaque))
    const packed = host.__readErrandArchive?.()
    if (packed) {
      assert.equal(packed.evidenceFormat, 'snapshot-graph/1')
      assert.deepEqual(
        packed.events.find((item) => item.order === row.order),
        row,
      )
      assert.deepEqual(
        packed.resources.find((item) => item.order === resource.order),
        resource,
      )
    }
  }
  input.camera.y++
  presentation.renderWorld(input)
  const admittedPass = globalThis.__e2eNpcDrawPasses.get(sprites)
  assert.deepEqual(Object.keys(admittedPass), ['e56'])
  assert.equal(draws.length, drawCount + 1)
  assert.deepEqual(Object.keys(globalThis.__e2eNpcViewportCulls.get(admittedPass)), ['e57'])
  assert.equal(globalThis.__e2eNpcViewportCulls.get(cullPass), undefined)
  await t.test('draw and cull retain a named entity even when the name is __proto__', () => {
    const named = npcSprites([{ ...entities[1], id: '__proto__' }])
    presentation.renderWorld({ ...input, sprites: named, camera: { x: 0, y: 0 } })
    const visible = globalThis.__e2eNpcDrawPasses.get(named)
    const onCanvas = Object.keys(visible)
    presentation.renderWorld({ ...input, sprites: named, camera: { x: 500, y: 500 } })
    const rejected = globalThis.__e2eNpcViewportCulls.get(globalThis.__e2eNpcDrawPasses.get(named))
    assert.deepEqual([onCanvas, Object.keys(rejected)], [['__proto__'], ['__proto__']])
    assert.equal(visible.__proto__.resourceAssetId, 'resource-__proto__')
    assert.equal(rejected.__proto__.reason, 'event-viewport')
  })
  const partyFrames = parseSpriteChunk(
    gunzipSync(readFileSync(new URL('../../data/extracted/data/sprite/2.rle', import.meta.url))),
  )
  const player = {
    pos: { col: 124, row: 48, height: 0 },
    facing: 'down',
    walking: false,
    stepFrame: 0,
    layer: 0,
  }
  const partyInput = {
    entities: [],
    party: [{ id: 'li-xiaoyao' }],
    partyVisual: () => ({
      def: {
        id: 'li-xiaoyao',
        asset: 'sprite.pal.002',
        layout: { kind: 'directional', framesPerDir: 3 },
      },
      frames: { frames: partyFrames },
    }),
    player,
    followers: [],
    extraFollowerSpriteIds: [],
    now: () => 0,
  }
  for (const [facing, frame] of [
    ['down', 0],
    ['up', 6],
  ]) {
    player.facing = facing
    const partySprites = presentation.sprites(partyInput)
    assert.equal(globalThis.__e2eNpcDrawPasses.get(partySprites), undefined)
    presentation.renderWorld({ ...input, camera: { x: 1056, y: 1264 }, sprites: partySprites })
    const selected = globalThis.__e2eNpcDrawPasses.get(partySprites).party
    assert.equal(selected.frame, frame)
    assert.equal(selected.assetId, 'li-xiaoyao')
    const resource = recorder.resources().find((entry) => entry.order === selected.frameResourceId)
    assert.deepEqual(resource.pixels, Array.from(partyFrames[frame].pixels))
    assert.equal(selected.drawStatus, 'drawn')
    const expected = [
      1216 - Math.floor(resource.width / 2),
      1376 + 7 - resource.height,
      resource.width,
      resource.height,
    ]
    assert.deepEqual(selected.geometry.worldRect, expected, 'Reforge uses its declared +7 anchor')
    assert.deepEqual(draws.at(-1).slice(1), [expected[0] - 1056, expected[1] - 1264])
    const order = Math.max(...recorder.resources().map((entry) => entry.order)) + 1
    const trace = {
      resources: structuredClone(recorder.resources()),
      events: [
        {
          kind: 'actor',
          id: 'party',
          scene: 's004',
          sceneVisit: 1,
          order,
          state: { sprite: 'li-xiaoyao', position: [124, 48, 0] },
        },
        {
          kind: 'actor-render',
          id: 'party',
          source: 'render:world',
          scene: 's004',
          sceneVisit: 1,
          order: order + 1,
          state: selected,
        },
      ],
    }
    const root = fileURLToPath(new URL('../../', import.meta.url))
    assert.equal((await checkSpriteResources(trace, 'reforge', root)).status, 'proved')
    const shifted = structuredClone(trace)
    shifted.events[1].state.geometry.worldRect[1] += 3
    assert.equal(
      (await checkSpriteResources(shifted, 'reforge', root)).witness.rule,
      'party-draw-geometry',
    )
  }
  assert.deepEqual(errors, [])
})
