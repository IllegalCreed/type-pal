import assert from 'node:assert/strict'
import test from 'node:test'
import { tombSidestep } from './baihe-tomb-chase.mjs'
import { motorPhases } from './baihe-tomb-doors.mjs'
import { verifyCaveLanding } from './suzhou-cave-walk.mjs'

test('L36518 starts one beat after a pressure plate, followed by four separate frame writes', () => {
  const [sw, sound, ...frames] = Array.from({ length: 6 }, (_, i) => ({
    tick: 48274 + i,
    order: 1600 + 154 * i,
    sceneVisit: 2,
  }))
  motorPhases(sw, sound, frames)
  assert.throws(() => motorPhases(sw, { ...sound, tick: sw.tick }, frames))
  const skipped = frames.with(2, { ...frames[2], tick: frames[3].tick })
  assert.throws(() => motorPhases(sw, sound, skipped))
  assert.throws(() => motorPhases(sw, sound, frames.with(3, { ...frames[3], sceneVisit: 4 })))
})

test('e1305 turns at the e1329 chest only when a solid body blocks its sweep', () => {
  const chase = { speed: 4 }
  const from = [1272, 1756]
  const chest = (x, y, bodies) => bodies && Math.abs(1280 - x) + 2 * Math.abs(1744 - y) < 32
  const step = (wall) => tombSidestep('e1305').move(wall, from, 2, chase)
  assert.deepEqual(step(chest), [[1264, 1752], 1])
  assert.deepEqual(
    step(() => false),
    [[1280, 1752], 2],
  )
  assert.deepEqual(
    step((x, y) => x === 1276 && y === 1754),
    [from, 2],
  )
})

test('a switch can reclaim its landing for a beat, but a different tile or dialogue never counts as ready', async () => {
  const { arrivalSnapshot } = await import('./suzhou-story.mjs')
  const point = { scene: 's065', position: [128, 38], mode: 'ready' }
  const leg = { id: 'to-e1300', scene: point.scene, completion: point }
  const taken = { scene: point.scene, position: point.position, control: false }
  const returned = { ...taken, control: true }
  const at = (s, q) => s.scene === q.scene && s.position.join() === q.position.join()
  const ready = (s) => s.control
  async function read(...states) {
    const snapshot = async () => states.shift()
    const until = async (fn, ok) => {
      while (states.length) {
        const next = await fn()
        if (ok(next)) return next
      }
      throw new Error('no release')
    }
    return arrivalSnapshot({ snapshot, until, at, ready }, leg)
  }
  assert.equal(await read(taken, taken, returned), returned)
  await assert.rejects(read(taken, taken), /no release/)
  for (const other of [
    { ...taken, position: [128, 39] },
    { ...taken, dialog: { text: 'stop' } },
    { ...taken, runtime: { dialogueSlots: [{ text: 'stop' }] } },
  ]) {
    assert.equal(await read(taken, other, returned), other)
  }
})

test('the native ready guard arms after both pressure plate edges on the landing tile', async () => {
  const { plateReleased } = await import('./suzhou-story.mjs')
  const { runInNewContext } = await import('node:vm')
  const scene = 's065',
    position = [1280, 1184],
    afterOrder = 34301
  const last = {
    kind: 'actor',
    id: 'party',
    scene,
    sceneVisit: 4,
    tick: 48564,
    order: 34388,
    state: { position },
    source: 'commit:tickSceneInput',
  }
  const edge = { kind: 'control', scene, sceneVisit: 4, tick: 48565, order: 34399, state: false }
  const done = { ...edge, tick: 48566, order: 34418, state: true }
  const read = (...events) =>
    runInNewContext(`(${plateReleased})(target)`, {
      target: { scene, position, afterOrder },
      __readErrandRouteInterval: (from, withControl) => {
        assert.equal(from, afterOrder)
        assert.equal(withControl, true)
        return { events: [last, ...events] }
      },
    })
  assert.equal(read(), false)
  assert.equal(read(edge), false)
  assert.equal(read(edge, done), true)
  assert.throws(() => read(done), /control interval/)
  assert.throws(() => read(edge, { ...done, sceneVisit: 5 }), /control interval/)
  assert.throws(() => read(edge, { ...done, tick: 48567 }), /control interval/)
  assert.throws(
    () => read(edge, done, { ...last, state: { position: [1296, 1192] } }),
    /landing moved/,
  )
})

test('the doorway replays both real collision inputs and rejects a forged dodge, drift or missing pursuit', async () => {
  const { doorSample, pairedDoorFormation } = await import('./baihe-tomb-occupancy.mjs')
  const id = 'e1147',
    scene = 's060'
  const history = [
    { pos: [1552, 1576], dir: 3 },
    { pos: [1568, 1568], dir: 2 },
    { pos: [1584, 1576], dir: 3 },
  ]
  const terrain = { cells: { 99: { 48: { lower: 0 }, 49: { lower: 0 } } } }
  function side(game) {
    const position = game ? [1536, 1584] : [146.5, 51, 0]
    const pass = { order: 502, actors: new Map([[id, { visible: true, position }]]) }
    const events = new Map([[id, [{ order: 501, state: { state: 2 } }]]])
    const sample = doorSample({ scene, history, terrain, events, pass, frame: 301, game })
    const positions = [[1584, 1576], game ? [1552, 1576] : [1536, 1584], [1568, 1584]]
    const frame = [scene, positions, 3, 3, [9, 9, 9]]
    const tracks = { [id]: [[14, ...sample.pos, 2, 3]] }
    return {
      doorSamples: new Map([[1, sample]]),
      side: { cast: { pursuit: { chase: { s060: { tracks } } } } },
      shared: { formation: [history[1], frame, { pos: [1600, 1584], dir: 3 }] },
    }
  }
  const verify = (mutate = () => {}) => {
    const g = side(true),
      r = side(false)
    mutate(g, r)
    assert.deepEqual(...pairedDoorFormation(g, r))
  }
  verify()
  assert.throws(
    () =>
      verify((g) => {
        g.shared.formation[1][1][1][0]++
      }),
    /identical occupancy/,
  )
  assert.throws(
    () =>
      verify((g) => {
        g.side.cast.pursuit.chase.s060.tracks[id] = []
      }),
    /missing native/,
  )
  assert.throws(() => verify((g) => g.doorSamples.clear()))
  assert.throws(() =>
    verify((g) => {
      g.shared.formation[1][4][1] = 10
    }),
  )
  assert.throws(() =>
    verify((g) => {
      g.shared.formation[2].pos[0]++
    }),
  )
})

test('one lost follower tile needs the same pursuer, both contacts and a verified return to formation', async () => {
  const { contactSample, pairedDoorFormation } = await import('./baihe-tomb-occupancy.mjs')
  const id = 'e1307'
  const scene = 's065'
  const history = [
    { pos: [1184, 1632], dir: 0 },
    { pos: [1168, 1640], dir: 0 },
    { pos: [1184, 1648], dir: 3 },
  ]
  function atCorner(game) {
    const position = game ? [1200, 1640] : [140, 65, 0]
    const actor = { visible: true, position, state: 2 }
    const after = { ...actor, visible: false, state: -2 }
    const order = game ? 101357 : 37342
    const pass = { order, sceneVisit: 3, actors: new Map([[id, game ? after : actor]]) }
    const states = game
      ? [
          { order: 100490, state: actor },
          { order: 100773, state: after },
        ]
      : [{ order: 37321, state: actor }]
    const events = new Map([[id, states]])
    const terrain = { cells: { 101: { 37: { upper: 0 } }, 102: { 37: { upper: 0 } } } }
    const fight = game
      ? { before: 758, firstLight: 900, turn: 100494 }
      : { before: 3230, firstLight: 3434, turn: 37391 }
    const sample = contactSample(
      { scene, history, pass, game, events, terrain, frame: game ? 937 : 3229 },
      [{ ...fight, id, visit: 3 }],
    )
    const actual = [history[2].pos, [1200, 1624], game ? [1200, 1640] : history[0].pos]
    const corner = [scene, actual, 3, 0, { source: 'input', frames: [11, 2, 2] }]
    const tracks = { [id]: [[game ? 298 : 299, 1200, 1640]] }
    const encounter = { id, scene, leg: 'to-e1287', position: game ? [139, 65] : [140, 66] }
    return {
      shared: { formation: [history[1], corner, { pos: [1200, 1656], dir: 3 }] },
      doorSamples: new Map([[1, sample]]),
      side: {
        cast: { pursuit: { chase: { s065: { tracks } } } },
        battle: { encounters: [encounter] },
      },
    }
  }
  const pair = (change = () => {}) => {
    const game = atCorner(true),
      reforge = atCorner(false)
    change(game, reforge)
    assert.deepEqual(...pairedDoorFormation(game, reforge))
  }
  pair()
  assert.throws(() => pair((g) => g.side.cast.pursuit.chase.s065.tracks[id][0][1]++))
  assert.throws(() => pair((g) => g.side.battle.encounters[0].position[1]++))
  assert.throws(() => pair((g) => (g.doorSamples.get(1).contact.firstLight = 938)))
  assert.throws(() => pair((_, r) => (r.doorSamples.get(1).contact.active = false)))
  assert.throws(() => pair((_, r) => r.shared.formation[1][1][2][0]++))
  assert.throws(() => pair((g) => g.shared.formation[2].pos[1]++))
})

test('an earlier contact on the middle step needs its own movement and pre-battle observation', async () => {
  const { contactSample } = await import('./baihe-tomb-occupancy.mjs')
  const history = [
    { pos: [1184, 1632], dir: 0, order: 100485 },
    { pos: [1168, 1640], dir: 0, order: 100730 },
    { pos: [1184, 1648], dir: 3, order: 101371 },
  ]
  const id = 'e1307'
  const active = { visible: true, position: [1200, 1640], state: 2 }
  const gone = { ...active, visible: false, state: -2 }
  const move = {
    order: 100730,
    sceneVisit: 3,
    source: 'commit:tickSceneInput',
    state: { position: [1168, 1640] },
  }
  const stop = {
    order: 100748,
    sceneVisit: 3,
    source: 'observe:causal',
    state: { position: [1168, 1640] },
  }
  const events = new Map([
    [
      id,
      [
        { order: 100749, state: active },
        { order: 101000, state: gone },
      ],
    ],
    ['party', [move, stop]],
  ])
  const terrain = { cells: { 101: { 37: { upper: 0 } }, 102: { 37: { upper: 0 } } } }
  const pass = { order: 101372, sceneVisit: 3, actors: new Map([[id, gone]]) }
  const fight = { id, visit: 3, before: 759, firstLight: 901, turn: 100753 }
  const sample = () =>
    contactSample({ scene: 's065', history, pass, game: true, events, terrain, frame: 937 }, [
      fight,
    ])
  assert.deepEqual(sample().contact.middle, {
    position: [1168, 1640],
    commit: 100730,
    observed: 100748,
    turn: 100753,
    corner: 101371,
  })
  stop.state.position[0]++
  assert.throws(sample)
  stop.state.position[0]--
  move.source = 'observe:causal'
  assert.throws(sample)
  move.source = 'commit:tickSceneInput'
  history[2].order = fight.turn - 1
  assert.throws(sample)
})

test('a live cave cut following keyup must show a neutral pose on the exact movement tick', () => {
  const scene = 's065',
    key = 'ArrowUp',
    tick = 54614,
    from = [592, 392],
    position = [576, 384]
  const pose = { position, facing: 'up' }
  const party = { ...pose, walking: true, scriptedFrame: null, visible: true }
  const step = { key, scene, from, to: position, order: 5, source: 'commit:tickSceneInput' }
  const shared = { scene, sceneVisit: 1, tick }
  const draw = { ...shared, renderId: 5, source: 'render:world' }
  const native = { ...pose, tick, stepFrame: 0, gameplayNow: 90, accumulator: 12 }
  const gs = { partyMembers: [0, 1, 2], walkingFrame: { walking: true, stepFrame: 0 } }
  const r = {
    mode: 'continuous',
    engine: 'game',
    world: { gs },
    framePark: { native: { native, boundary: { renderId: 8 }, requestedAt: 130 } },
    markers: { end: { frameId: 8, atMs: 110 } },
    keyReleases: [{ turn: false, key, id: 100, notified: 111, up: 115 }],
  }
  const story = {
    final: { scene, tick, actors: { party } },
    order: 10,
    inputs: [
      {
        key,
        order: 10,
        atMs: 115,
        type: 'keyup',
        repeat: false,
        trusted: true,
        frameParkInput: { route: 100, atMs: 115 },
      },
    ],
    worldRenders: [{ ...draw, order: 6, atMs: 102, causalFrame: { engine: 'game', now: 90 } }],
    events: [
      {
        ...shared,
        id: 'party',
        kind: 'actor',
        order: 5,
        atMs: 100,
        source: step.source,
        before: { position: from },
        state: party,
      },
      {
        ...draw,
        id: 'party',
        kind: 'actor-render',
        order: 7,
        atMs: 103,
        state: { ...pose, frame: 6, drawStatus: 'drawn', frameSource: 'drawn', fallback: false },
      },
    ],
  }
  const cast = ['party', 'party-member-1', 'party-member-2'].map((id) => ({
    id,
    ...pose,
    frame: 6,
  }))
  const check = () =>
    verifyCaveLanding(r, story, step)([{ id: 8, atMs: 110, world: { scene }, cast }])
  check()
  cast[2].frame++
  assert.throws(check, /not standing/)
  cast[2].frame--
  native.stepFrame = 1
  gs.walkingFrame.stepFrame = 1
  assert.throws(check, /raised foot/)
  native.stepFrame = 2
  gs.walkingFrame.stepFrame = 2
  check()
  r.framePark.native.requestedAt = 200
  assert.throws(check, /whole movement tick/)
})

// 061 ends on the step right before the ambush. The key is released
// between the first and the last submission of the same neutral pose.
test('a Reforge cave landing binds the held pose to the last submitted render', () => {
  const scene = 's067',
    tick = 2190,
    key = 'ArrowRight'
  const position = [103, 24, 0],
    facing = 'right'
  const roles = ['li-xiaoyao', 'zhao-linger', 'lin-yueru']
  const members = roles.map((id) => ({ id }))
  const party = { position, facing, walking: true, visible: true }
  const step = {
    scene,
    key,
    from: [102, 24, 0],
    to: position,
    order: 20335,
    source: 'commit:player.input',
  }
  const lastFrame = 15950
  const actors = {}
  const cast = [
    [103, 24, 0],
    [102, 26, 0],
    [103, 25, 0],
  ].map((pos, i) => {
    const id = i ? `party-member-${i}` : 'party'
    const pose = { facing: i ? 'up' : facing, frame: i ? 6 : 9 }
    actors[id] = {
      ...pose,
      position: pos,
      drawStatus: 'drawn',
      frameSource: 'drawn',
      assetId: roles[i],
    }
    return {
      id,
      ...pose,
      position: [
        [1264, 1016],
        [1216, 1024],
        [1248, 1024],
      ][i],
    }
  })
  const release = { key, turn: false, id: 152, notified: 640636.8, up: 640643.3 }
  const r = {
    mode: 'continuous',
    engine: 'reforge',
    keyReleases: [release],
    world: {
      position: { sceneId: scene, col: 103, row: 24, height: 0, facing },
      world: { party: members },
    },
    framePark: {
      native: {
        native: { tick, position, facing, stepFrame: 2, gameplayNow: 268449.4, accumulator: 49.6 },
        boundary: { renderId: 534 },
        lastFrame: { frameId: lastFrame },
        requestedAt: 640678.8,
      },
    },
    markers: { end: { frameId: 534, atMs: 640674.8 } },
  }
  const shared = { scene, sceneVisit: 1, tick }
  const render = { ...shared, source: 'render:world' }
  const paint = {
    ...render,
    id: 'party',
    kind: 'actor-render',
    renderId: 536,
    throughRenderId: 538,
    order: 20376,
    atMs: 640639.7,
    throughAtMs: 640672.1,
    state: actors.party,
  }
  const story = {
    final: { actors: { party }, tick, scene, renderEvidence: { atMs: 640672.1, actors } },
    inputs: [
      {
        order: 20396,
        key,
        type: 'keyup',
        trusted: true,
        repeat: false,
        atMs: release.up,
        frameParkInput: { route: release.id, atMs: release.up },
      },
    ],
    events: [
      {
        ...shared,
        id: 'party',
        kind: 'actor',
        state: party,
        before: { position: step.from },
        source: step.source,
        order: step.order,
        atMs: 640636.2,
      },
      paint,
    ],
    worldRenders: [
      { ...render, renderId: 536, order: 20375, atMs: 640639.7 },
      { ...render, renderId: 537, order: 20428, atMs: 640655.5 },
      {
        ...render,
        renderId: 538,
        order: 20461,
        atMs: 640672.1,
        causalFrame: { engine: 'reforge', frameId: lastFrame, now: 268449.4 },
      },
    ],
  }
  const check = () =>
    verifyCaveLanding(r, story, step)([{ id: 534, atMs: 640674.8, world: { scene }, cast }])
  check()
  paint.throughRenderId--
  assert.throws(check, assert.AssertionError)
  paint.throughRenderId++
  actors['party-member-2'].frame++
  assert.throws(check, assert.AssertionError)
  actors['party-member-2'].frame--
  check()
})
