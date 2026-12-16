import assert from 'node:assert/strict'
import test from 'node:test'
import original from '../../data/extracted/events/all.json' with { type: 'json' }
import { invisibleInitialFacingProjection } from './npc-transition-contract.mjs'

test('initial facing requires its native writer, continuous clipping and matching first paint', () => {
  const scene = 's005'
  const geometry = { worldRect: [740, 1408, 25, 47] }
  const pixel = [752, 1448]
  const position = [114, 67]
  const asset = 'sprite.pal.051'
  const spriteSource = 'sprite-51'
  const seed = (sceneVisit, facing, feet) => ({
    order: 1,
    tick: 1,
    scene,
    sceneVisit,
    source: 'commit:scene-ready',
    before: null,
    state: {
      position: feet,
      frame: 0,
      facing,
      visible: true,
      state: 2,
      sprite: 51,
      auto: 'L_35636',
    },
  })
  const ready = seed(1, 'down', pixel)
  const settled = {
    ...ready,
    order: 5,
    tick: 4,
    source: 'commit:applyRawOpcode',
    state: { ...ready.state, facing: 'left' },
  }
  const automatic = { scene, sceneVisit: 1, actor: 127, tick: 4, runId: 9, autoCallId: 2 }
  const world = (sceneVisit, scale) =>
    [
      [3, 1, 2, [96, 1536]],
      [7, 2, 5, [432, 1368]],
    ].map(([order, renderId, tick, camera]) => ({
      order,
      renderId,
      tick,
      atMs: 100 * tick,
      scene,
      sceneVisit,
      view: {
        camera,
        canvasSize: [320 * scale, 200 * scale],
        transform: [scale, 0, 0, scale, 0, 0],
        pixelRounding: scale === 1 ? 'unrounded' : 'round-after-camera',
      },
    }))
  const draw = (worldRenders, clipped) => [
    {
      ...worldRenders[0],
      ...clipped,
      position,
      geometry,
      visible: true,
      screenVisible: false,
      frame: null,
      frameSource: 'none',
      drawStatus: 'not-drawn',
    },
    {
      ...worldRenders[1],
      position,
      geometry,
      visible: true,
      facing: 'left',
      screenVisible: true,
      frame: 1,
      frameSource: 'drawn',
      drawStatus: 'drawn',
      frameResourceId: 2,
      resourceAssetId: asset,
    },
  ]
  const frame = {
    kind: 'sprite-frame',
    order: 2,
    width: 25,
    height: 47,
    pixels: Array(25 * 47).fill(43),
    opaque: Array(25 * 47).fill(1),
  }
  const game = {
    worldRenders: world(1, 1),
    resources: [frame],
    causes: [
      {
        ...automatic,
        order: 4,
        phase: 'command',
        channel: 'auto',
        ip: 35636,
        command: original.segments[0].commands[35636],
      },
      {
        ...automatic,
        order: 6,
        phase: 'auto-step',
        before: ready.state,
        after: settled.state,
      },
    ],
  }
  const reforge = { worldRenders: world(2, 4), resources: [frame] }
  const sources = {
    id: 'e127',
    game,
    reforge,
    gameTransitions: [ready, settled],
    reforgeTransitions: [seed(2, 'left', [...position, 0])],
    gameRenders: draw(game.worldRenders, { facing: 'down' }),
    reforgeRenders: draw(reforge.worldRenders, {
      facing: 'left',
      viewportCull: {
        reason: 'event-viewport',
        position: [...position, 0],
        facing: 'left',
        frame: 1,
        geometry,
        assetId: spriteSource,
        spriteSource,
        resourceAssetId: asset,
        eventViewport: [320, 200],
        selectedFrameResourceId: 2,
      },
    }),
  }
  const proof = invisibleInitialFacingProjection(sources)
  assert.deepEqual(proof?.firstVisible, {
    game: 2,
    reforge: 2,
    camera: [432, 1368],
    frame: 1,
    asset,
  })
  for (const [boundary, mutate] of Object.entries({
    'native writer': (value) => value.game.causes.shift(),
    'continuous prefix': (value) => value.reforgeRenders.shift(),
    'world-space geometry': (value) => {
      delete value.gameRenders[0].geometry
    },
    'real viewport': (value) => {
      value.reforgeRenders[0].viewportCull.eventViewport = [1, 1]
    },
    'unchanged suffix': (value) => {
      value.reforgeTransitions[0].state.facing = 'right'
    },
    'really rendered pose': (value) => {
      value.reforgeRenders[1].facing = 'down'
    },
    'first visible asset': (value) => {
      value.reforgeRenders[1].resourceAssetId = 'sprite.pal.127'
    },
    'first visible camera': (value) => {
      value.reforge.worldRenders[1].view.camera = [431, 1368]
    },
    'absent decoded pixels': (value) => {
      value.reforge.resources = [{ ...frame, pixels: [] }]
    },
    'different decoded pixel at equal dimensions': (value) => {
      const replacement = structuredClone(frame)
      replacement.pixels[0] = 44
      value.reforge.resources = [replacement]
    },
    'different opacity at equal dimensions': (value) => {
      const replacement = structuredClone(frame)
      replacement.opaque[1] = 0
      value.reforge.resources = [replacement]
    },
  })) {
    const candidate = structuredClone(sources)
    mutate(candidate)
    assert.equal(invisibleInitialFacingProjection(candidate), null, boundary)
  }
})
