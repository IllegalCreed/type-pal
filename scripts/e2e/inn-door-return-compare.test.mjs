import assert from 'node:assert/strict'
import test from 'node:test'
import {
  inspectDockedBoatDraws,
  inspectGrassFlight,
  inspectInnDoorReturnClearance,
  inspectInnDoorReturnHandoffs,
  inspectInnDoorReturnVillage,
} from './inn-door-return-compare.mjs'

function canvas(id, scene, position, { black = false, fading = false, slots = [] } = {}) {
  const [x, y] = position
  const maps = { s004: 'map-001', s005: 'map-002' }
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
