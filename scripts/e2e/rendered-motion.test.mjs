import assert from 'node:assert/strict'
import test from 'node:test'
import { cameraProfile, checkFollowCamera } from './camera-trace-model.mjs'
import { gameNpcRequestedFrame } from './game-pose-semantics.mjs'
import { checkTerminalSubdivision } from './motion-refinement.mjs'
import { storyRuntime } from './story-runtime-test-fixture.mjs'

test('Game frame abstraction agrees with actual renderer pixels for directional and nondirectional layouts', async (t) => {
  const server = await storyRuntime(t, 'game')
  const { presentFrame } = await server.ssrLoadModule('/src/present/present.ts')
  const { createFramebuffer } = await server.ssrLoadModule('/src/present/framebuffer.ts')
  const { createInitialGameState } = await server.ssrLoadModule('/src/core/game-state.ts')
  const sprite = (index) => ({
    width: 16,
    height: 24,
    indices: new Uint8Array(384).fill(index),
    opaque: new Uint8Array(384).fill(1),
    anchorX: 8,
    anchorY: 24,
  })
  const frames = Array.from({ length: 14 }, (_, index) => sprite(index + 10))
  for (const [layout, local, facing] of [
    [3, 2, 'left'],
    [3, 3, 'up'],
    [0, 2, 'right'],
    [0, 13, 'left'],
    [1, 0, 'up'],
  ]) {
    const gs = createInitialGameState({ x: 160, y: 112, facing: 'down' })
    gs.npcs = [
      {
        id: 42,
        x: 100,
        y: 100,
        spriteNum: 193,
        sState: 1,
        nSpriteFrames: layout,
        scriptedFrame: local,
        facing,
      },
    ]
    const fb = createFramebuffer()
    presentFrame(fb, gs, {
      tilemap: {
        width: 20,
        height: 20,
        cells: Array.from({ length: 20 }, () =>
          Array.from({ length: 20 }, () => ({ lower: 0, upper: 0 })),
        ),
        tileset: 'fixture',
      },
      tileImages: { get: () => undefined },
      partyFrames: [sprite(250)],
      partyWalkFrames: 3,
      npcSprites: new Map([[193, frames[0]]]),
      npcSpriteFrames: new Map([[193, frames]]),
    })
    const colors = [...new Set(fb.indices)].filter((n) => n !== 0 && n !== 250)
    assert.deepEqual(colors, [gameNpcRequestedFrame(layout, local, facing) + 10])
  }
})

test('a downward half-step requires the exact intermediate step, tick, state and actual draw', async (t) => {
  const server = await storyRuntime(t)
  const { walkTick } = await server.ssrLoadModule('/src/entity-walk.ts')
  const spec = {
    rule: 'normal-half-step',
    target: [0, 1],
    facing: 'down',
    sprite: 21,
    framesPerDirection: 3,
  }
  const middle = walkTick({ col: 0, row: 0.5, height: 0 }, { col: 0, row: 1, height: 0 }, 'normal')
  assert.deepEqual(middle, { pos: { col: 0, row: 0.875, height: 0 }, facing: 'down', done: false })
  assert.equal(walkTick(middle.pos, { col: 0, row: 1, height: 0 }, 'normal').done, true)
  const fixture = (split) => {
    const values = split ? [0.5, middle.pos.row, 1] : [0.5, 1]
    const moves = values.map((row, i) => ({
      scene: 'any',
      sceneVisit: 7,
      order: i * 10 + 1,
      tick: i + 1,
      from: [0, values[i - 1] ?? 0.125],
      to: [0, row],
    }))
    const renders = moves.map((m, i) => ({
      scene: m.scene,
      sceneVisit: m.sceneVisit,
      order: m.order + 1,
      renderId: i + 1,
      tick: m.tick,
      atMs: i * 100,
      position: [...m.to],
      facing: 'down',
      frame: split && i === 1 ? 1 : 0,
      visible: true,
      frameSource: 'drawn',
      drawStatus: 'drawn',
      geometry: { worldRect: [-16 * m.to[1] - 10, 8 * m.to[1] + 7 - 47, 20, 47] },
    }))
    return {
      moves,
      renders,
      states: moves.map((m) => ({
        ...structuredClone(m),
        state: { position: [...m.to, 0], sprite: 21, visible: true, facing: 'down' },
      })),
      worldRenders: renders.map((r) => ({
        ...structuredClone(r),
        view: { transform: [1, 0, 0, 1, 0, 0], camera: [-100, -100], canvasSize: [320, 200] },
      })),
    }
  }
  const game = fixture(false),
    reforge = fixture(true)
  const verify = (b) =>
    checkTerminalSubdivision({ ...game, sprite: (x) => x }, { ...b, sprite: (x) => x }, spec)
  assert.equal(verify(reforge).status, 'proved')
  const corrupt = (change, rule, status = 'rejected') => {
    const copy = structuredClone(reforge)
    change(copy)
    const proof = verify(copy)
    assert.equal(proof.status, status, rule)
    assert.equal(proof.witness.rule, rule)
  }
  corrupt((x) => {
    x.moves[1].to[1] += 0.125
  }, 'bounded-uniform-substeps')
  corrupt((x) => {
    x.moves[1].tick++
  }, 'one-step-per-logical-tick')
  corrupt((x) => {
    x.renders[1].frame = 0
  }, 'substep-rendered-pose')
  corrupt((x) => {
    x.renders[1].position[0] = 1
  }, 'substep-rendered-pose')
  corrupt(
    (x) => {
      x.renders.splice(1, 1)
    },
    'substep-first-draw',
    'unknown',
  )
  corrupt((x) => {
    x.states[1].state.visible = false
  }, 'subdivision-state-invariants')
})

test('follow-camera evidence is tied to party commits, not to its own projected rectangles', async (t) => {
  const server = await storyRuntime(t)
  const { WorldCamera } = await server.ssrLoadModule('/src/world-camera.ts')
  let position = { col: 40, row: 10, height: 0 }
  const camera = new WorldCamera(
    () => position,
    () => ({ minX: 0, minY: 0, maxX: 4096, maxY: 4096 }),
  )
  const trace = { events: [], worldRenders: [], renderScope: { afterOrder: -1, throughOrder: 8 } }
  const positions = [
    [40, 10],
    [41, 10],
    [0, 0],
    [600, 10],
  ]
  const profile = () => ({
    limits: [
      [0, 3776],
      [0, 3896],
    ],
    sources: {},
  })
  for (const [i, [col, row]] of positions.entries()) {
    position = { ...position, col, row }
    camera.update()
    trace.events.push({
      kind: 'actor',
      id: 'party',
      scene: 'room',
      sceneVisit: 1,
      order: i * 2 + 1,
      state: { position: [position.col, position.row, 0] },
    })
    trace.worldRenders.push({
      scene: 'room',
      sceneVisit: 1,
      order: i * 2 + 2,
      renderId: i + 1,
      view: {
        camera: { ...camera.position },
        transform: [4, 0, 0, 4, 0, 0],
        canvasSize: [1280, 800],
      },
    })
  }
  assert.equal(checkFollowCamera(trace, 'reforge', profile).status, 'proved')
  for (const change of [
    (x) => {
      x.worldRenders[1].view.camera.x += 16
    },
    (x) => {
      x.worldRenders[1].view.canvasSize[0]++
    },
    (x) => {
      x.events.pop()
    },
  ]) {
    const copy = structuredClone(trace)
    change(copy)
    assert.equal(checkFollowCamera(copy, 'reforge', profile).status, 'rejected')
  }
  // Missing visit identity on both sides is not evidence of a shared visit.
  const anonymous = structuredClone(trace)
  for (const row of [...anonymous.events, ...anonymous.worldRenders]) delete row.sceneVisit
  const gap = checkFollowCamera(anonymous, 'reforge', profile)
  assert.equal(gap.status, 'unknown')
  assert.equal(gap.witness.rule, 'camera-scene-visit')
  assert.deepEqual(cameraProfile('s005', 'reforge').limits, [
    [-32, 1760],
    [-40, 1864],
  ])
  assert.deepEqual(cameraProfile('s005', 'game').limits, [
    [0, 2016],
    [0, 2032],
  ])
})
