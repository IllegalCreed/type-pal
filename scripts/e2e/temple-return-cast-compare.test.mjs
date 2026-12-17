import assert from 'node:assert/strict'
import test from 'node:test'
import { verifyTimedCast } from './temple-return-cast-compare.mjs'
import { collectCuts, compareInnDoorCast } from './temple-return-presentation.mjs'
import { sealInnDoor } from './temple-return-route.mjs'

test('the inn checkpoint pairs native door poses across patrol branches, including the return before the turn', async () => {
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
      const game = await stop(true, a)
      const reforge = await stop(false, b)
      const paired = compareInnDoorCast(game, reforge)
      assert.deepEqual(paired.findings, [])
      assert.deepEqual(
        paired.reviewedDifferences,
        a.at(-1).frame === b.at(-1).frame
          ? []
          : [
              {
                id: 's004/e93',
                aspect: 'original-patrol-branch-at-inn-door',
                game: game.doorPatrol.paints[0],
                reforge: reforge.doorPatrol.paints[0],
              },
            ],
      )
    }
  const missing = side(gesture)
  missing.doorPatrol.paints.length = 0
  assert.deepEqual(compareInnDoorCast(side(gesture), missing).findings, [
    { issue: 'inn-door-patrol-missing-paired-draw', id: 's004/e93' },
  ])
  const wrongOrder = side(home)
  wrongOrder.doorPatrol.paints[0].cast.drawOrder++
  assert.deepEqual(compareInnDoorCast(side(home), wrongOrder).findings, [
    { issue: 'inn-door-native-patrol-draw-order', id: 's004/e93', game: 24, reforge: 25 },
  ])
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
