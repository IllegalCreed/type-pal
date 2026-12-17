import assert from 'node:assert/strict'
import test from 'node:test'
import {
  verifyEnvoyExitLanding,
  verifyEnvoyWaitFrames,
  verifyTimedCast,
} from './temple-return-cast-compare.mjs'
import { collectCuts, compareInnDoorCast } from './temple-return-presentation.mjs'
import { sealInnDoor } from './temple-return-route.mjs'

test('017 pairs native door poses across patrol branches, including the return before the turn', async () => {
  // Minimal observed paints from the 017 interruption and its local 016 replay.
  const pose = (position, facing, frame, rect) => ({
    id: 'e93',
    sprite: 47,
    position,
    facing,
    frame,
    rect,
  })
  const away = pose([1120, 960], 'down', 0, [1112, 954, 16, 13])
  const walking = pose([1108, 954], 'left', 3, [1100, 948, 16, 13])
  const turned = pose([1104, 952], 'left', 2, [1096, 946, 16, 13])
  const home = pose([1104, 952], 'down', 1, [1096, 946, 16, 13])
  const gesture = pose([1104, 952], 'down', 9, [1088, 942, 32, 17])
  const side = (cast) => ({
    terminal: [cast],
    doorPatrol: {
      spriteSha256: '41709d6fd48592465b76da79aac243961468b34f4ba5855790d5e0222aa94106',
      paints: [{ cast: { ...cast, drawOrder: 24 } }],
      findings: [],
    },
  })
  const stop = async (game, sequence) => {
    let index = -1
    let sealed
    const host = {
      async __routeWaitStandingPhase(request) {
        assert.deepEqual(request, { game, stepFrame: 0 })
        assert(++index < sequence.length, 'missed first common stop')
        return { walking: false, stepFrame: 0 }
      },
      __palacePresentation: {
        read: () => ({
          frames: [{ id: index, painted: true, world: 0 }],
          worlds: [{ scene: 's004', cast: [sequence[index]] }],
        }),
        seal() {
          sealed = index
        },
      },
    }
    const { frame } = await sealInnDoor(game, host)
    assert.equal(frame, sequence.length - 1)
    assert.equal(sealed, frame)
    return side(sequence[sealed])
  }
  const left = [[home], [away, walking, turned, gesture]]
  const right = [[gesture], [turned, home], [walking, turned, gesture]]
  for (const a of left)
    for (const b of right) {
      const early = compareInnDoorCast(side(a[0]), side(b[0]))
      if (a.length > 1 || b.length > 1)
        assert(early.findings.some(({ issue }) => issue === 'inn-door-cast'))
      const paired = compareInnDoorCast(await stop(true, a), await stop(false, b))
      assert.deepEqual(paired.findings, [])
    }
  const missing = side(gesture)
  missing.doorPatrol.paints.length = 0
  assert(compareInnDoorCast(side(gesture), missing).findings.length)
  const wrongOrder = side(home)
  wrongOrder.doorPatrol.paints[0].cast.drawOrder++
  assert(compareInnDoorCast(side(home), wrongOrder).findings.length)
})

test('an otherwise complete envoy walk fails if a submitted frame misses its local deadline', () => {
  // Original L_3967 and L_3969. One participant moves on each of four successive updates.
  const poses = [
    [
      [1456, 920, 'left', 3],
      [1492, 938, 'down', 0],
    ],
    [
      [1456, 920, 'left', 3],
      [1496, 940, 'right', 10],
    ],
    [
      [1460, 922, 'right', 10],
      [1496, 940, 'right', 10],
    ],
    [
      [1460, 922, 'right', 10],
      [1500, 942, 'right', 9],
    ],
    [
      [1464, 924, 'right', 9],
      [1500, 942, 'right', 9],
    ],
  ]
  const worlds = poses.map((pair) => ({
    scene: 's007',
    cast: pair.map(([x, y, facing, frame], i) => ({
      id: ['e171', 'e172'][i],
      position: [x, y],
      facing,
      frame,
    })),
  }))
  const clocks = [0, 83.3, 100.1, 133.3, 166.6, 200, 300.1, 400]
  const trace = {
    worldRenders: clocks.map((now) => ({ scene: 's007', atMs: now + 1, causalFrame: { now } })),
  }
  const check = (sequence) =>
    verifyEnvoyWaitFrames(
      {
        worlds,
        frames: sequence.map((world, id) => ({ id, world, painted: true, atMs: clocks[id] + 2 })),
      },
      trace,
      { clock: { now: 0 }, atMs: 0 },
      500,
    )
  const good = check([0, 0, 1, 1, 1, 2, 3, 4])
  assert.equal(good.issue, null)
  assert.deepEqual(
    good.draws.map((d) => d.clock),
    [100.1, 200, 300.1, 400],
  )
  // Both sequences eventually reach the exact same footpoints and sprite frames.
  const late = check([0, 0, 0, 0, 1, 2, 3, 4])
  assert.equal(late.issue.beat, 1)
  assert.equal(late.issue.clock, 133.3)
})

test('the source landing must paint both envoys before hiding them', () => {
  const player = { atMs: 100, state: { position: [1456, 952] } }
  const hides = [
    { order: 10, atMs: 110 },
    { order: 11, atMs: 112 },
  ]
  const cast = [
    { id: 'party', position: [1456, 952], facing: 'right', frame: 9, asset: 2 },
    { id: 'e171', position: [1476, 930], facing: 'right', frame: 10, asset: 423 },
    { id: 'e172', position: [1512, 948], facing: 'right', frame: 10, asset: 443 },
  ]
  const presentation = {
    engine: 'game',
    worlds: [
      { scene: 's007', camera: [1296, 840], cast: cast.slice(0, 2) },
      { scene: 's007', camera: [1296, 840], cast },
    ],
    pixels: [Buffer.from([20]).toString('base64'), Buffer.from([0]).toString('base64')],
    dialogues: [[]],
    frames: [
      { id: 1, atMs: 102, world: 1, painted: true, pixels: 0, dialogue: 0, effects: {} },
      { id: 2, atMs: 107, world: 1, painted: true, pixels: 0, dialogue: 0, effects: {} },
      { id: 3, atMs: 120, world: 0, painted: false, pixels: 1, dialogue: 0, effects: {} },
    ],
  }
  assert.deepEqual(verifyEnvoyExitLanding(presentation, player, hides).findings, [])
  presentation.frames[0].world = 0
  const bad = verifyEnvoyExitLanding(presentation, player, hides)
  assert.equal(bad.frame, 1)
  assert.deepEqual(
    bad.findings.map(({ issue, id }) => [issue, id]),
    [['envoy-missing-or-wrong-on-first-source-landing', 'e172']],
  )
  presentation.frames[0].world = 1
  hides[0].atMs = 101
  assert.deepEqual(
    verifyEnvoyExitLanding(presentation, player, hides).findings.map(({ issue }) => issue),
    ['envoy-source-landing-hide-blackout-order'],
  )
})

test('a faint stale scene after black is still the first visible frame', () => {
  const exit = {
    id: 'e169',
    from: 's007',
    to: 's006',
    atMs: 0,
    trigger: [105, 14],
    arrival: [18, 5],
  }
  const frames = [
    { scene: 's007', foot: [1456, 952], peak: 3, fade: true },
    { scene: 's007', foot: [1456, 952], peak: 0, fade: true },
    { scene: 's006', foot: [208, 184], peak: 3, fade: true },
    { scene: 's006', foot: [208, 184], peak: 20, fade: false },
  ].map(({ scene, foot, peak, fade }, id) => ({
    id,
    atMs: id,
    painted: true,
    fade,
    black: peak <= 7,
    solidBlack: peak === 0,
    world: { scene },
    party: { position: foot },
  }))
  const issues = []
  const check = () => collectCuts(frames, [exit], (issue, frame) => issues.push([issue, frame.id]))
  assert.equal(check()[0].firstVisible.frame, 2)
  assert.deepEqual(issues, [])
  frames[2].world.scene = 's007'
  check()
  assert.deepEqual(issues, [['wrong-visible-scene-handoff', 2]])
})

test('a held patrol draw must end within its recorded visit', () => {
  const camera = { x: 944, y: 840 }
  const rect = [1096, 946, 16, 13]
  const pose = { position: [1104, 952], facing: 'down', frame: 1, frameResourceId: 20 }
  const paint = {
    engine: 'game',
    worlds: [{ scene: 's004', camera: [944, 840], cast: [{ id: 'e93', ...pose, rect }] }],
    frames: [0, 1].map((id) => ({
      id,
      world: 0,
      painted: true,
      atMs: 101 + id * 100,
      effects: {},
    })),
  }
  const worldRenders = [1, 2].map((renderId) => ({
    renderId,
    scene: 's004',
    sceneVisit: 7,
    view: { camera },
    atMs: renderId * 100,
  }))
  const draw = {
    kind: 'actor-render',
    id: 'e93',
    scene: 's004',
    sceneVisit: 7,
    renderId: 1,
    throughRenderId: 2,
    state: { ...pose, drawStatus: 'drawn', drawOrder: 24, geometry: { worldRect: rect } },
  }
  const check = (event) => verifyTimedCast(paint, { worldRenders, events: [event] })
  assert.deepEqual(check(draw), { checked: 2, paints: 2, maxSkewMs: 1, findings: [] })
  assert.throws(() => check({ ...draw, throughRenderId: 3 }), /native render span/)
  assert.throws(() => check({ ...draw, sceneVisit: 6 }), /scene visit/)
})
