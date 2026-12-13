import assert from 'node:assert/strict'
import test from 'node:test'
import {
  canReviewHillsideCull,
  verifyHillsideInputPause,
  verifyStationaryChase,
  verifyTempleAmbient,
} from './mountain-temple-compare.mjs'

test('an ambient sound across a fragment boundary requires the original active caller', () => {
  const sound = (scene, entity, runId, startAtMs) => {
    const sceneSession = `${scene}:2`
    const source = { scene, runId, activityId: runId + 1, runnerId: runId + 2 }
    return {
      start: {
        ...source,
        phase: 'run-started',
        atMs: startAtMs,
        author: { scene, entity, sceneSession, channel: 'auto' },
        self: { scene, entity },
      },
      played: {
        ...source,
        phase: 'leaf-completed',
        atMs: startAtMs + 200,
        lifecycle: { sceneSession },
        occurrence: { command: { command: { kind: 'playSound', asset: 'sound.pal.066' } } },
      },
    }
  }
  const hillside = sound('s006', 'e168', 10, 100)
  const grounds = sound('s007', 'e173', 20, 400)
  const trace = { causes: [hillside.played, grounds.start, grounds.played] }
  const verify = (prior) =>
    verifyTempleAmbient('reforge', trace, [], { startAtMs: 200, endAtMs: 700 }, prior)
  assert.deepEqual(verify([{ causes: [hillside.start] }]), [
    { scene: 's006', id: 66, atMs: 300 },
    { scene: 's007', id: 66, atMs: 600 },
  ])
  assert.throws(() => verify([]), /missing native ambient caller/)
  const { author } = hillside.start
  assert.throws(() =>
    verify([{ causes: [{ ...hillside.start, author: { ...author, sceneSession: 's006:1' } }] }]),
  )
  assert.throws(() =>
    verify([{ causes: [hillside.start, { phase: 'run-ended', runId: 10, atMs: 250 }] }]),
  )
})

test('a hillside sound before the first key needs an uninterrupted visit through exit', () => {
  const commands = {
    38641: { opcode: 9, operands: [8, 0, 0] },
    38642: { opcode: 71, operands: [66, 0, 0] },
    38643: { opcode: 6, operands: [60, 38648, 0] },
  }
  const cursor = (tick) => ({ ip: 38641 + Math.max(0, tick - 7), idle: tick < 8 ? tick : 0 })
  const step = (tick) => {
    const before = cursor(tick)
    const ip = before.ip
    const row = {
      actor: 168,
      scene: 's006',
      autoCallId: tick + 1,
      atMs: tick * 100,
      tick,
      occurrence: { id: tick + 1, ip },
    }
    return [
      { ...row, phase: 'command', channel: 'auto', ip, command: commands[ip] },
      { ...row, phase: 'auto-step', before, after: cursor(tick + 1) },
    ]
  }
  const previous = { causes: step(0) }
  const bridge = {
    from: '014',
    to: '015',
    causes: Array.from({ length: 8 }, (_, i) => step(i + 1)).flat(),
  }
  const last = step(9)
  const grounds = { ...step(8)[0], atMs: 2200, actor: 173, scene: 's007' }
  const check = (causes) =>
    verifyTempleAmbient(
      'game',
      { causes },
      commands,
      { startAtMs: 850, endAtMs: 2300 },
      [previous, bridge],
      9,
    )
  assert.deepEqual(check([...last, grounds]), [
    { scene: 's006', id: 66, atMs: 800 },
    { scene: 's007', id: 66, atMs: 2200 },
  ])
  assert.throws(() => check([grounds]), /ended before contact/)
  assert.throws(() => check(last), /no native insect audio in s007/)
  bridge.causes.splice(-2, 1)
  assert.throws(() => check([...last, grounds]), /missing original hillside ambient command/)
})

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

test('the next collector must inherit the same visible world tick and hostile gait', () => {
  const side = hillside('reforge')
  const entry = side.trace.events[0]
  Object.assign(entry, { source: 'observe:causal', atMs: 300 })
  const previous = { ...structuredClone(entry), atMs: 280, order: 40, sceneVisit: 3 }
  side.history = {
    predecessor: { events: [previous], worldRenders: [] },
    bridge: { events: [], worldRenders: [{ scene: 's006', sceneVisit: 3, order: 45, tick: 0 }] },
  }
  assert.equal(verifyStationaryChase(side).advances, 1)
  previous.state.frameDebug.gait = 2
  assert.throws(() => verifyStationaryChase(side), /missing initial native gait/)
})

test('Game samples the inherited pose after frameNum increments but before the first chase batch', () => {
  const side = hillside('game')
  const { trace } = side
  const entry = trace.events[0]
  const previous = { ...structuredClone(entry), atMs: 280, order: 40, sceneVisit: 3 }
  side.history = {
    predecessor: { events: [], worldRenders: [] },
    bridge: {
      events: [previous],
      worldRenders: [{ scene: 's006', sceneVisit: 3, order: 45, tick: 0 }],
    },
  }
  Object.assign(entry, { source: 'observe:causal', before: null, order: 1, tick: 1, atMs: 300 })
  const [caller] = trace.causes
  caller.batchId = 78
  const phases = [
    'auto-mode-dispatch',
    'auto-event-decision',
    'clock',
    'auto-explore-start',
    'auto-explore-triggered',
    'auto-owed',
    'auto-batch-start',
  ]
  trace.causes.unshift(
    ...phases.map((phase, i) => ({
      engine: 'game',
      scene: entry.scene,
      sceneVisit: entry.sceneVisit,
      phase,
      order: i + 2,
      tick: 1,
      clock: { frameId: i < 2 ? 0 : 1 },
    })),
  )
  trace.causes[0].mode = 'explore'
  Object.assign(trace.causes[6], { batchId: 78, commandsReady: true, npcIds: [151] })
  assert.equal(verifyStationaryChase(side).advances, 1)
  for (const mutate of [
    (t) => t.causes.shift(),
    (t) => t.causes[0].clock.frameId++,
    (t) => t.causes[2].clock.frameId--,
    (t) => t.causes[5].sceneVisit++,
    (t) => t.causes[6].npcIds.pop(),
    (t) => t.causes.at(-1).batchId++,
    (t) => t.events[0].tick++,
    (t) => t.events[0].state.frame++,
    (t) => (t.events[0].order = t.causes[0].order),
    (t) => (t.worldRenders[0].order = t.events[1].order - 1),
  ]) {
    const changed = structuredClone(side)
    mutate(changed.trace)
    assert.throws(() => verifyStationaryChase(changed), /missing initial native gait/)
  }
})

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

function turn(engine) {
  const source = engine === 'game'
  const scene = 's006'
  const sceneVisit = 4
  const position = [1472, 1296]
  const camera = [1312, 1184]
  const routeSteps = [
    { key: 'ArrowUp', position, order: 10 },
    { key: 'ArrowLeft', position: [1456, 1288], order: 30 },
  ]
  const first = {
    scene,
    sceneVisit,
    tick: 12,
    renderId: 1,
    order: 11,
    view: { camera: { x: camera[0], y: camera[1] } },
  }
  const second = { ...first, tick: source ? 13 : 12, renderId: 2, order: 22 }
  return {
    routeSteps,
    trace: {
      inputs: [
        { key: 'ArrowUp', type: 'keydown', seq: 0, order: 1, repeat: false },
        { key: 'ArrowUp', type: 'keyup', seq: 1, order: 13, repeat: false },
        { key: 'ArrowLeft', type: 'keydown', seq: 2, order: 23, repeat: false },
      ],
      events: [
        { id: 'party', kind: 'actor', scene, sceneVisit, tick: 12, order: 10 },
        { id: 'party', kind: 'actor', scene, sceneVisit, tick: source ? 14 : 13, order: 30 },
      ],
      causes: source
        ? [{ phase: 'clock', scene, sceneVisit, tick: 13, order: 14, clock: { frameId: 13 } }]
        : [],
      worldRenders: [first, second],
    },
    paints: [first, second].map((render) => ({
      frame: render.renderId,
      render,
      sample: 'same sample',
      world: { camera, cast: [{ id: 'party', position }] },
    })),
  }
}

test('a single native idle beat needs the same verified turn and complete unchanged source paint', () => {
  const game = turn('game')
  const reforge = turn('reforge')
  const witness = verifyHillsideInputPause(game, reforge)
  assert.deepEqual([witness?.routeStep, witness?.game.tick, witness?.reforge.tick], [1, 13, 12])
  assert.equal(witness.game.paints[0].frame, 2)
  for (const change of [
    (side) => {
      side.trace.inputs[2].order = 14
    },
    (side) => {
      side.trace.inputs[1].key = 'ArrowDown'
    },
    (side) => {
      side.trace.causes[0].clock.frameId = 12
    },
    (side) => {
      side.paints.pop()
    },
    (side) => {
      side.paints[1].sample = 'changed pixels'
    },
    (side) => {
      side.paints[1].world.camera = [1313, 1184]
    },
    (side) => {
      side.trace.events[1].tick = 15
    },
  ]) {
    const counter = turn('game')
    change(counter)
    assert.equal(verifyHillsideInputPause(counter, reforge), undefined)
  }
  const differentTurn = turn('reforge')
  differentTurn.routeSteps[1].key = 'ArrowRight'
  assert.equal(verifyHillsideInputPause(game, differentTurn), undefined)
})

test('crediting an idle beat requires each same-render actor to be outside even its sprite rectangle', () => {
  for (const engine of ['game', 'reforge']) {
    const side = hillside(engine)
    const proof = side.paints[0]
    const draw = side.trace.events[2].state
    side.pause = { tick: 1, paints: [proof] }
    proof.world.cast = []
    proof.world.camera = [1308, 1184]
    proof.render.view.camera.x = 1308
    draw.drawStatus = 'not-drawn'
    assert.deepEqual(verifyStationaryChase(side).inputPause, {
      tick: 1,
      step: 12,
      spriteFrame: 1,
      rect: [1629, 1383, 6, 48],
      draws: [{ frame: 454, renderId: 1, actorDrawOrder: 16 }],
    })
    proof.world.camera[0] = 1312
    proof.render.view.camera.x = 1312
    assert.equal(verifyStationaryChase(side).inputPause, undefined)
    proof.world.camera[0] = 1308
    proof.render.view.camera.x = 1308
    draw.drawStatus = 'drawn'
    assert.equal(verifyStationaryChase(side).inputPause, undefined)
    draw.drawStatus = 'not-drawn'
    side.trace.events[2].throughRenderId = 0
    assert.equal(verifyStationaryChase(side).inputPause, undefined)
  }
})
