import assert from 'node:assert/strict'
import test from 'node:test'
import {
  inspectInnDoorReturnClearance,
  inspectInnDoorReturnVillage,
  inspectReturnConfirmation,
} from './inn-door-return-dialogue.mjs'
import { inspectDockedBoatDraws, inspectReturnBoatReveal } from './inn-door-return-ferry.mjs'
import { inspectGameFlightHide, inspectGrassFlight } from './inn-door-return-flight.mjs'
import { inspectInnDoorReturnHandoffs } from './inn-door-return-frames.mjs'

function canvas(id, scene, position, { black = false, fading = false, slots = [] } = {}) {
  const [x, y] = position
  const maps = { s004: 'map-001', s005: 'map-002', s014: 'map-003' }
  return {
    id,
    atMs: id * 20,
    world: { scene, map: maps[scene], camera: [x - 160, y - 112], cover: [] },
    cast: [
      { id: 'party', asset: 2, frame: 6, position, facing: 'up', rect: [x - 11, y - 46, 22, 50] },
    ],
    effects: { battle: false, music: 49 },
    slots,
    marks: [],
    image: { black },
    painted: !black,
    lit: !black,
    fading,
  }
}

function probe(check) {
  const findings = []
  check((issue, row, detail) => findings.push({ issue, frame: row?.id, ...detail }))
  return findings
}

test('the scene gate rejects a wrong first village camera even if the next paint is correct', () => {
  const pier = [1104, 1352],
    village = [1744, 1368]
  const rows = [
    canvas(0, 's005', pier),
    canvas(1, 's005', pier, { black: true, fading: true }),
    canvas(2, 's004', village, { fading: true }),
    canvas(3, 's004', village),
  ]
  const visits = [
    { scene: 's005', position: pier },
    { scene: 's004', position: village },
  ]
  const inspect = () => probe((issue) => inspectInnDoorReturnHandoffs(rows, visits, issue))
  assert.deepEqual(inspect(), [])
  rows[2].world.camera = [1500, 1256]
  const [failure] = inspect()
  assert.deepEqual(
    [failure?.issue, failure?.frame, failure?.id, failure?.actual.camera],
    ['wrong-visible-scene-frame', 2, 's004', [1500, 1256]],
  )
})

test('Xiulan has to face down on her first visible approach frame as well as the warning page', () => {
  const [lead, wang, xiulan] = [
    [1344, 960],
    [1360, 952],
    [1376, 944],
  ]
  const makeParty = (id) => {
    const row = canvas(id, 's004', lead)
    row.cast.push(
      { id: 'e76', asset: 32, frame: 0, position: wang, facing: 'down', rect: [1350, 926, 20, 30] },
      {
        id: 'e84',
        asset: 4,
        frame: 0,
        position: xiulan,
        facing: 'down',
        rect: [1367, 904, 19, 47],
      },
    )
    return row
  }
  const rows = [makeParty(0), makeParty(1)]
  const pages = [{ id: 'wang-warning', ids: ['dlg.1262', 'dlg.1263'], frame: 1 }]
  const source = {
    objects: { 76: { spriteNum: 32 }, 84: { spriteNum: 4 } },
    xiulanRect: [1367, 904, 19, 47],
    commands: { 4896: { operands: [85, 0, 0] } },
  }
  const inspect = () => probe((issue) => inspectInnDoorReturnVillage(rows, pages, source, issue))
  assert.deepEqual(inspect(), [])
  Object.assign(rows[0].cast[2], { facing: 'right', frame: 9 })
  const [failure] = inspect()
  assert.deepEqual(
    [failure?.issue, failure?.frame, failure?.id],
    ['wrong-xiulan-native-facing-or-frame', 0, 'e84'],
  )
  rows[0].cast.pop()
  assert.deepEqual(
    inspect().map(({ issue, frame }) => [issue, frame]),
    [['wrong-xiulan-native-facing-or-frame', 0]],
  )
})

test('a leaked warning frame after native release blocks a clean-looking final stop', () => {
  const target = { scene: 's004', position: [102, 18], facing: 'up' }
  const position = [1344, 960]
  const dialogue = [{ slot: 'bottom', lines: ['末页'], portrait: 6, speaker: '李逍遥' }]
  const rows = [
    canvas(0, target.scene, position, { slots: dialogue }),
    canvas(1, target.scene, position),
    canvas(2, target.scene, position),
  ]
  const page = { frame: 0, confirmedAtMs: 5 }
  const marker = { frameId: 2, atMs: 40, position, facing: 'up' }
  const inspect = () =>
    probe((issue) => inspectInnDoorReturnClearance(rows, page, marker, target, 15, issue))
  assert.deepEqual(inspect(), [])
  rows[1].slots = dialogue
  const [failure] = inspect()
  assert.deepEqual([failure?.issue, failure?.frame], ['dialogue-not-clean-at-inn-door-control', 1])
})

test('both painted grass fighters have to complete the source retreat together', () => {
  const frames = [0, 5, 10, 15].map((step) => ({
    atMs: step * 2,
    fighters: [5, 10].map((x, slot) => ({
      slot,
      id: 499,
      x: x - step,
      y: 50 + slot * 10,
      frame: 0,
      firstWidth: 5,
    })),
  }))
  const inspect = () =>
    probe((issue) =>
      inspectGrassFlight(frames, { atMs: 10 }, 'game', { start: 0, count: 2 }, issue),
    )
  assert.deepEqual(inspect(), [])
  frames[2].fighters.pop()
  assert.deepEqual(
    inspect().map(({ issue }) => issue),
    ['wrong-number-or-pose-of-grass-fighters'],
  )
  frames[2].fighters.push({ ...frames[3].fighters[1], x: 5 })
  assert.deepEqual(
    inspect().map(({ issue }) => issue),
    ['wrong-synchronized-two-fighter-flight'],
  )
})

test('ferry confirmation pairs its input release after the native transition starts', () => {
  const down = { key: 'Enter', type: 'keydown', atMs: 24, order: 10, repeat: false }
  const up = { key: 'Enter', type: 'keyup', atMs: 38, order: 30, repeat: false }
  const next = { key: 'ArrowUp', type: 'keydown', atMs: 70, order: 40, repeat: false }
  const inspect = (inputs, commandAtMs = 30, nextPageAtMs = 72) =>
    inspectReturnConfirmation(inputs, 20, commandAtMs, nextPageAtMs)
  assert.deepEqual(inspect([down, up, next]), { verified: true, down, up, within: [down] })
  assert.equal(inspect([down, next]).verified, false)
  assert.equal(inspect([down, { ...down, order: 11, repeat: true }, up]).verified, false)
  assert.equal(inspect([down, up, next], down.atMs).verified, false)
  assert.equal(inspect([down, up, next], undefined, up.atMs).verified, false)
})

test('the docked boat must follow its causal animation at every visible frame', () => {
  const source = { asset: 196, position: [688, 936], facing: 'down', rect: [618, 860, 141, 83] }
  const draws = [0, 1].map((frame) => {
    const row = canvas(frame, 's014', [720, 824])
    row.cast.push({ id: 'e203', frame, ...source })
    return row
  })
  const cycle = [
    { atMs: 0, state: { frame: 0 } },
    { atMs: 19, state: { frame: 1 } },
  ]
  const check = () => probe((issue) => inspectDockedBoatDraws(draws, cycle, source, 'game', issue))
  assert.deepEqual(check(), [])
  for (const change of [{ frame: 1 }, { position: [704, 936] }, { rect: [617, 860, 141, 83] }]) {
    draws[0].cast[1] = { id: 'e203', frame: 0, ...source, ...change }
    assert.deepEqual(
      check().map(({ issue, frame }) => [issue, frame]),
      [['unbound-visible-docked-boat-pose', 0]],
    )
  }
  draws[0].cast.pop()
  assert.deepEqual(
    check().map(({ issue, frame }) => [issue, frame]),
    [['unbound-visible-docked-boat-pose', 0]],
  )
  draws[0].world.camera = [656, 664]
  assert.deepEqual(check(), [])
})

test('return boat reveal checks the native saved pose and requires the entry gate through full light', () => {
  const scene = 's005'
  const id = 'e116'
  const position = [1184, 1424]
  const rect = [1114, 1348, 141, 83]
  const binding = { sprite: 'sprite-196', action: 'bob', loop: true }
  const steps = [
    { frame: 0, durationMs: 1300 },
    { frame: 1, durationMs: 1000 },
  ]
  const source = { position, asset: 196, facing: 'down', rect, binding, steps }
  const saved = { binding, source: 'automatic', stepIndex: 1, elapsedInStepMs: 41 }
  const prior = { sceneRuntime: { [scene]: { actions: [{ entity: id, base: saved }] } } }
  const handoff = { firstVisible: { frame: 1 }, settled: { frame: 2 } }
  const rows = [0, 1, 2].map((index) => {
    const row = canvas(index, scene, [1104, 1352], { black: index === 0, fading: index < 2 })
    row.painted = true
    row.cast.push({ id, ...source, frame: 1, frameResourceId: 3 })
    return row
  })
  const worldRenders = rows.map(({ atMs, id: renderId, world }, index) => ({
    scene,
    sceneVisit: 1,
    renderId,
    atMs: atMs + 8,
    causalFrame: { engine: 'reforge', frameId: renderId, realNow: atMs - 1 },
    order: 20 + index * 10,
    view: { camera: { x: world.camera[0], y: world.camera[1] } },
  }))
  // At full light the next rAF timestamp already precedes this canvas
  // sample. Its callback and resumed world draw both happen afterwards.
  worldRenders.push({
    ...worldRenders[2],
    order: 52,
    renderId: 3,
    atMs: 55,
    causalFrame: { engine: 'reforge', frameId: 3, realNow: 35 },
  })
  const clocks = worldRenders.map((pass) => ({
    scene,
    sceneVisit: 1,
    phase: 'clock',
    clock: pass.causalFrame,
    atMs: pass.renderId === 3 ? 49 : pass.atMs - 9,
    order: pass.renderId === 3 ? 49 : pass.order - 2,
  }))
  const resume = {
    phase: 'action-gate',
    scene,
    sceneVisit: 1,
    trackId: 7,
    order: 50,
    paused: false,
    inputs: { source: 'automatic', owner: null, entryHeld: false },
  }
  const trace = {
    worldRenders,
    events: [
      {
        kind: 'actor',
        scene,
        sceneVisit: 1,
        id,
        order: 5,
        source: 'commit:scene-materialization',
        state: { frame: 1 },
      },
      {
        kind: 'actor-render',
        scene,
        sceneVisit: 1,
        id,
        renderId: 0,
        throughRenderId: 2,
        state: {
          drawStatus: 'drawn',
          facing: 'down',
          frame: 1,
          frameResourceId: 3,
          geometry: { worldRect: rect },
        },
      },
    ],
    causes: [
      ...clocks,
      {
        phase: 'action-track',
        trackId: 7,
        order: 4,
        state: saved,
        definition: { steps },
        origin: {
          kind: 'restored',
          entity: id,
          slot: 'base',
          preparation: { scene },
          input: saved,
        },
      },
      {
        phase: 'action-gate',
        scene,
        sceneVisit: 1,
        trackId: 7,
        order: 10,
        paused: true,
        inputs: { source: 'automatic', owner: null, entryHeld: true },
      },
      resume,
      {
        phase: 'action-advance-end',
        scene,
        sceneVisit: 1,
        trackId: 7,
        order: 51,
        failed: false,
      },
    ],
  }
  trace.causes.sort((a, b) => a.order - b.order)
  const inspect = () =>
    probe((issue) => inspectReturnBoatReveal(rows, trace, prior, handoff, source, 'reforge', issue))
  assert.deepEqual(inspect(), [])

  rows[1].cast[1].frame = 0
  assert.deepEqual(
    inspect().map(({ issue, frame, savedFrame }) => [issue, frame, savedFrame]),
    [['unproved-return-boat-phase-through-reveal', 1, 1]],
  )
  rows[1].cast[1].frame = 1
  clocks[2].atMs = 41
  assert.equal(inspect()[0]?.issue, 'unproved-return-boat-phase-through-reveal')
  clocks[2].atMs = 39
  resume.order = 39
  assert.deepEqual(
    inspect().map(({ issue }) => issue),
    ['unproved-return-boat-phase-through-reveal'],
  )
})

test('Game grass cooldown ages only on recorded trigger scans before the state sample', () => {
  const context = { scene: 's015', sceneVisit: 2 }
  const command = { op: 'raw', opcode: 82, operands: [100, 0, 0] }
  const hide = {
    ...context,
    phase: 'command',
    tick: 3,
    atMs: 200,
    order: 3,
    actor: 206,
    ip: 41180,
    command,
  }
  const commit = {
    ...context,
    kind: 'actor',
    id: 'e206',
    source: 'commit:applyRawOpcode',
    tick: 3,
    atMs: 201,
    order: 4,
    before: { state: 1 },
    state: { state: -1 },
  }
  const scan = { ...context, phase: 'auto-explore-triggered', tick: 11, atMs: 1100, order: 11 }
  const trace = {
    causes: [
      hide,
      { ...scan, phase: 'auto-explore-start', tick: 10, order: 10, atMs: 1000 },
      scan,
      { ...scan, tick: 12, atMs: 1200, order: 12 },
      { ...scan, tick: 13, atMs: 1300, order: 13 },
    ],
    events: [commit],
  }
  const encounter = { readyAtMs: 1350, after: { sampledAtMs: 1250 } }
  const inspect = () => inspectGameFlightHide(trace, encounter, 199, command)
  assert.deepEqual(inspect(), { hide: 3, commit: 4, ticks: [11, 12], expected: 98 })
  trace.causes[3].tick = 11
  assert.equal(inspect(), null)
  trace.causes[3].tick = 12
  commit.state.state = 1
  assert.equal(inspect(), null)
})
