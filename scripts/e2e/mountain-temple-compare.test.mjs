import assert from 'node:assert/strict'
import test from 'node:test'
import { canReviewHillsideCull, verifyStationaryChase } from './mountain-temple-compare.mjs'

function hillside(engine) {
  const game = engine === 'game'
  const id = 'e151'
  const scene = 's006'
  const sceneVisit = 4
  const position = [1632, 1424]
  const rect = [1629, 1383, 6, 48]
  const sprite = {
    width: 6,
    height: 48,
    pixels: Array(288).fill(29),
    opaque: [0, 0, 0, ...Array(285).fill(1)],
  }
  const actor = (phase) => ({
    visible: true,
    facing: 'down',
    position: game ? position : [140, 38, 0],
    frame: phase,
    frameDebug: {
      gait: phase,
      gaitOwner: { source: 'hostile' },
      lastMovedWorldTick: phase,
    },
  })
  const expected = {
    start: position,
    sprite: 11,
    chase: { group: 0, ip: 41090, command: { opcode: 76 } },
  }
  const render = {
    scene,
    sceneVisit,
    renderId: 1,
    order: 15,
    view: { camera: { x: 1312, y: 1184 } },
  }
  const evidence = { id, scene, sceneVisit }
  const trace = {
    worldRenders: [render],
    causes: [
      {
        ...evidence,
        actor: 151,
        channel: 'auto',
        phase: 'command',
        order: 11,
        tick: 1,
        ...expected.chase,
      },
    ],
    events: [
      {
        ...evidence,
        kind: 'actor',
        source: game ? 'commit:scene-materialized' : 'commit:scene-ready',
        order: 10,
        tick: 0,
        state: actor(0),
      },
      {
        ...evidence,
        kind: 'actor',
        source: game ? 'commit:monsterChasePlayer' : 'before:render',
        order: 12,
        tick: 1,
        before: actor(0),
        state: actor(1),
      },
      {
        ...evidence,
        kind: 'actor-render',
        order: 16,
        renderId: 1,
        throughRenderId: 1,
        state: {
          ...actor(1),
          drawStatus: game ? 'not-drawn' : 'drawn',
          resourceAssetId: 'sprite.pal.011',
          frameResourceId: 13,
          geometry: { worldRect: rect },
          drawOrder: 26,
        },
      },
    ],
    resources: [{ order: 13, ...sprite, pixels: [...sprite.pixels], opaque: [...sprite.opaque] }],
  }
  const pose = {
    id,
    position,
    frame: 1,
    rect,
    asset: 'sprite.pal.011',
    facing: 'down',
    frameResourceId: 13,
    drawOrder: 26,
  }
  return {
    engine,
    id,
    trace,
    expected,
    atlas: [sprite, sprite, sprite],
    paints: [
      { frame: 454, world: { scene, camera: [1312, 1184], cast: game ? [] : [pose] }, render },
    ],
    endTick: 1,
    savedPhase: 0,
  }
}

test('a stationary hostile can advance its gait and submit a wholly transparent screen edge', () => {
  const game = verifyStationaryChase(hillside('game'))
  const reforge = verifyStationaryChase(hillside('reforge'))
  assert.deepEqual([game.advances, reforge.advances, reforge.phase], [1, 1, [0, 1]])
  assert.deepEqual([reforge.painted, reforge.opaque, reforge.clipped], [1, 0, ['[1312,1184]']])
  const evidence = { moves: 0, gameCullMin: 203, frames: 1 }
  assert.equal(canReviewHillsideCull(evidence, { game, reforge }), true)

  const visibleFrame = hillside('reforge')
  visibleFrame.atlas[1].opaque[2] = 1
  visibleFrame.trace.resources[0].opaque[2] = 1
  assert.equal(
    canReviewHillsideCull(evidence, { game, reforge: verifyStationaryChase(visibleFrame) }),
    false,
  )
  const noNativeCull = hillside('game')
  noNativeCull.trace.events[2].state.drawStatus = 'drawn'
  assert.equal(
    canReviewHillsideCull(evidence, { game: verifyStationaryChase(noNativeCull), reforge }),
    false,
  )
})

test('wrong gait, stale draw or substituted original frame bytes cannot establish hillside parity', () => {
  const heldPose = hillside('reforge')
  heldPose.paints[0].world.cast[0].frame = 0
  assert.throws(() => verifyStationaryChase(heldPose), /drawn sprite detached/)
  const scriptedGait = hillside('reforge')
  scriptedGait.trace.events[1].state.frameDebug.gaitOwner.source = 'auto'
  assert.throws(() => verifyStationaryChase(scriptedGait), /detached stationary hostile step/)
  const staleDraw = hillside('reforge')
  staleDraw.trace.events[2].throughRenderId = 0
  assert.throws(() => verifyStationaryChase(staleDraw), /drawn sprite detached/)
  const badPixels = hillside('reforge')
  badPixels.trace.resources[0].opaque[0] = 1
  assert.throws(() => verifyStationaryChase(badPixels), /drawn sprite detached/)
  const wrongCaller = hillside('game')
  wrongCaller.trace.causes[0].ip++
  assert.throws(() => verifyStationaryChase(wrongCaller), /original chase caller count/)
})
