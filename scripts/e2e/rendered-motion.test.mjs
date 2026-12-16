import assert from 'node:assert/strict'
import test from 'node:test'
import { gameNpcRequestedFrame, originalSpriteNumber } from './game-pose-semantics.mjs'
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

function terminalEvidence(engine, rows) {
  const moves = rows.map(({ row }, i) => ({
    scene: 's001',
    sceneVisit: 4,
    order: i * 10 + 1,
    tick: i + 1,
    from: [60, rows[i - 1]?.row ?? -12.875],
    to: [60, row],
  }))
  const worldRenders = moves.map((m, i) => ({
    scene: m.scene,
    sceneVisit: m.sceneVisit,
    order: m.order + 1,
    renderId: i + 1,
    tick: m.tick,
    atMs: i * 100,
    view: { transform: [1, 0, 0, 1, 0, 0], camera: [1000, 268], canvasSize: [320, 200] },
  }))
  const renders = moves.map((m, i) => {
    const { scene, sceneVisit, order, renderId, tick, atMs } = worldRenders[i]
    const {
      frame,
      pixel: [x, y],
    } = rows[i]
    return {
      scene,
      sceneVisit,
      order: order + 1,
      renderId,
      tick,
      atMs,
      position: [...m.to],
      facing: 'down',
      frame,
      visible: true,
      frameSource: 'drawn',
      drawStatus: 'drawn',
      geometry: { worldRect: [x - 10, y + 7 - 47, 20, 47] },
    }
  })
  const states = moves.map((m, i) => ({
    scene: m.scene,
    sceneVisit: m.sceneVisit,
    order: m.order,
    tick: m.tick,
    state: {
      position: engine === 'game' ? rows[i].pixel : [...m.to, 0],
      sprite: engine === 'game' ? 21 : 'sprite-21',
      visible: true,
      facing: 'down',
    },
  }))
  return { moves, renders, states, worldRenders }
}

test('a downward half-step requires the exact intermediate step, tick, state and actual draw', async (t) => {
  const server = await storyRuntime(t)
  const { walkTick } = await server.ssrLoadModule('/src/entity-walk.ts')
  // The last half-cell of the room exit. Movement is measured in canonical
  // grid coordinates. The Game actor state still stores its original pixels.
  const spec = {
    rule: 'normal-half-step',
    target: [60, -12],
    facing: 'down',
    sprite: 21,
    framesPerDirection: 3,
  }
  const target = { col: 60, row: -12, height: 0 }
  const middle = walkTick({ col: 60, row: -12.5, height: 0 }, target, 'normal')
  assert.deepEqual(middle, {
    pos: { col: 60, row: -12.125, height: 0 },
    facing: 'down',
    done: false,
  })
  assert.deepEqual(walkTick(middle.pos, target, 'normal'), {
    pos: target,
    facing: 'down',
    done: true,
  })
  const start = { row: -12.5, frame: 0, pixel: [1160, 380] }
  const end = { row: -12, frame: 0, pixel: [1152, 384] }
  const game = terminalEvidence('game', [start, end])
  const reforge = terminalEvidence('reforge', [
    start,
    { row: middle.pos.row, frame: 1, pixel: [1154, 383] },
    end,
  ])
  const verify = (candidate) =>
    checkTerminalSubdivision(
      { ...game, sprite: originalSpriteNumber },
      { ...candidate, sprite: originalSpriteNumber },
      spec,
    )
  const proof = verify(reforge)
  assert.equal(proof.status, 'proved')
  assert.deepEqual(
    proof.alignment.reforge.windows.map(([pose]) => pose.frame),
    [0, 1, 0],
  )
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
