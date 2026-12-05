import assert from 'node:assert/strict'
import test from 'node:test'
import {
  bindPalaceDoorFish,
  inspectFreePalaceWalk,
  inspectLingerExit,
  inspectPalaceFarewellHandoffs,
} from './palace-farewell-compare.mjs'

function palaceDoorFish(mutate = () => {}) {
  const row = { atMs: 2381, world: { scene: 's019', camera: [896, 496] }, cast: [] }
  const render = {
    scene: 's019',
    sceneVisit: 4,
    renderId: 21,
    atMs: 2374,
    order: 2257,
    view: { camera: { x: 896, y: 496 } },
  }
  const renders = [render]
  const fish = [
    {
      scene: 's019',
      sceneVisit: 4,
      renderId: 21,
      throughRenderId: 24,
      order: 2296,
      state: {
        visible: true,
        position: [65, 9.75, 0],
        geometry: { worldRect: [878, 596, 12, 9] },
        resourceAssetId: 'sprite.pal.160',
        drawStatus: 'drawn',
        drawOrder: 42,
        facing: 'down',
        frame: 0,
        frameResourceId: 964,
      },
    },
  ]
  const resources = new Map([[964, { width: 12, height: 9 }]])
  mutate(row, renders, fish, resources)
  return bindPalaceDoorFish(row, renders, fish, resources, 160, 'reforge')
}

test('a native fish submission wholly outside that draw may leave no canvas actor', () => {
  const clipped = palaceDoorFish()
  assert.equal(clipped.valid, true)
  assert.deepEqual(
    [clipped.pass, clipped.body, clipped.submitted.rect],
    [2257, 2296, [878, 596, 12, 9]],
  )
  assert.equal(
    palaceDoorFish((row, [render]) => {
      row.world.camera[0] = render.view.camera.x = 889
    }).valid,
    false,
  )
  assert.equal(
    palaceDoorFish((row, [render], [fish]) => {
      row.world.camera[0] = render.view.camera.x = 889
      fish.state.drawStatus = 'not-drawn'
    }).valid,
    false,
  )
})

test('a clipped fish still needs the current native draw, pose and frame resource', () => {
  assert(
    !palaceDoorFish((_row, renders) => {
      renders.push({
        ...renders[0],
        renderId: 22,
        atMs: 2379,
        view: { camera: { x: 880, y: 496 } },
      })
    }).valid,
  )
  assert(
    !palaceDoorFish((_row, _renders, [fish]) => {
      fish.sceneVisit--
    }).valid,
  )
  assert(
    !palaceDoorFish((_row, _renders, _fish, resources) => {
      resources.clear()
    }).valid,
  )
  assert(
    !palaceDoorFish((_row, _renders, [fish]) => {
      fish.state.geometry.worldRect[0]--
    }).valid,
  )
})

const gate = ['s019', [1024, 624], 'up', 77]
const palace = ['s020', [512, 1520], 'up', 77]
const grave = ['s019', [1408, 352], 'right', 76]
const returnPose = ['s019', [1424, 376], 'right', 76]
const dialogue = { slot: 'top', lines: ['灵儿．．就此拜别．．'], portrait: 15, speaker: null }

function shot(
  id,
  [scene, position, facing, music],
  { level = 100, fading = false, cue = false } = {},
) {
  const [x, y] = position
  const backdrop = { luma: Buffer.alloc(2560, level), black: level === 0 }
  const image = { luma: Buffer.from(backdrop.luma), black: level === 0 }
  if (cue && level > 0) image.luma.fill(level * 2, 360, 374)
  const cast = [
    { id: 'party', asset: 2, frame: 6, position, facing, rect: [x - 12, y - 38, 24, 42] },
  ]
  if (x === 1424)
    cast.push({
      id: 'party-member-1',
      asset: 3,
      frame: 9,
      position: [1408, 368],
      facing: 'right',
      rect: [1396, 330, 24, 42],
    })
  return {
    id,
    atMs: id * 20,
    world: { scene, map: scene === 's019' ? 'map-008' : 'map-009', camera: [x - 160, y - 112] },
    cast,
    effects: { music },
    slots: cue ? [dialogue] : [],
    marks: cue ? [['text', dialogue.lines[0], 96, 26]] : [],
    image,
    backdrop,
    lit: level > 0,
    fading,
  }
}

function presentation() {
  return [
    shot(0, gate),
    shot(1, gate, { level: 0, fading: true }),
    shot(2, palace, { level: 50, fading: true }),
    shot(3, palace),
    shot(4, palace, { level: 0, fading: true }),
    shot(5, grave, { level: 50, fading: true }),
    shot(6, grave),
    shot(7, grave, { cue: true }),
    shot(8, grave, { level: 50, fading: true, cue: true }),
    shot(9, grave, { level: 0, fading: true, cue: true }),
    shot(10, returnPose, { level: 50, fading: true }),
    shot(11, returnPose),
  ]
}

function inspect(rows) {
  const findings = []
  const proof = inspectPalaceFarewellHandoffs(rows, (issue, row, detail) => {
    findings.push({ issue, frame: row?.id, ...detail })
  })
  return { proof, findings }
}

test('a single wrong grave camera is rejected at the first lit frame', () => {
  const rows = presentation()
  const positive = inspect(rows)
  assert.deepEqual(positive.findings, [])
  assert.deepEqual(
    positive.proof.map(({ firstVisible }) => firstVisible.frame),
    [2, 5, 10],
  )
  rows[10].world.camera = [1664, 400]
  const wrong = inspect(rows).findings.find(
    ({ issue }) => issue === 'wrong-first-visible-composition',
  )
  assert.deepEqual(
    [wrong?.id, wrong?.frame, wrong?.actual.camera],
    ['reframe-at-grave', 10, [1664, 400]],
  )
})

test('grave dialogue pixels have to darken along with the background', () => {
  const rows = presentation()
  assert.deepEqual(inspect(rows).findings, [])
  rows[8].image.luma.fill(200, 360, 374)
  const wrong = inspect(rows).findings.find(
    ({ issue }) => issue === 'dialogue-and-world-faded-differently',
  )
  assert.deepEqual(
    [wrong?.id, wrong?.frame, wrong?.inkFactor, wrong?.worldFactor],
    ['reframe-at-grave', 8, 1, 0.5],
  )
})

test('the leader turns on the same actual draw as e342 takes the eighth stride', () => {
  const pages = [
    { ids: ['dlg.1847'], atMs: 100 },
    { ids: ['dlg.1787'], atMs: 1400 },
  ]
  const report = { engine: 'reforge', markers: { aftermathControl: { atMs: 1300 } } }
  const source = {
    4949: { opcode: 0x6c, operands: [65535, 12, 65530] },
    5015: { opcode: 0x13, operands: [343, 842, 1352] },
    5017: { opcode: 0x09, operands: [8, 0, 0] },
    5018: { opcode: 0x15, operands: [2, 0, 0] },
  }
  const rows = Array.from({ length: 12 }, (_, index) => {
    const turning = index >= 8
    const row = shot(index * 2, ['s020', [800, 1328], turning ? 'up' : 'left', 33])
    row.atMs = 200 + index * 100
    row.cast[0].frame = turning ? 6 : 3
    if (index < 11) {
      const [x, y] = [842 + index * 12, 1352 - index * 6]
      row.cast.push({
        id: 'e342',
        asset: 365,
        frame: [6, 7, 6, 8][index % 4],
        position: [x, y],
        facing: 'up',
        rect: [x - 12, y - 38, 24, 42],
      })
    }
    return row
  })
  const examine = () => {
    const findings = []
    const proof = inspectLingerExit(rows, pages, report, source, {}, new Map(), (issue, row) => {
      findings.push([issue, row?.id])
    })
    return { proof, findings }
  }
  const before = examine()
  assert.deepEqual(before.findings, [])
  assert.deepEqual(
    before.proof.slice(7, 9).map(({ pose, leader }) => [pose.position, leader.frame]),
    [
      [[926, 1310], 3],
      [[938, 1304], 6],
    ],
  )
  const early = {
    ...rows[7],
    id: 15,
    atMs: 950,
    cast: [rows[8].cast[0], rows[7].cast[1]],
  }
  rows.splice(8, 0, early)
  const after = examine()
  assert.deepEqual(after.proof, before.proof)
  assert.deepEqual(after.findings, [['leader-turn-and-linger-exit-drawn-on-different-steps', 15]])
})

test('an invisible touch trigger preserves the painted walking cycle on the contact step', () => {
  const report = {
    engine: 'reforge',
    markers: { palaceEntry: { frameId: 0 }, aftermathControl: { frameId: 16 } },
    route: { legs: [{ phase: 'approach-aftermath', startOrder: 0, endOrder: 18 }] },
  }
  const trace = {
    inputs: [
      { key: 'ArrowUp', type: 'keydown', atMs: 15, order: 1 },
      { key: 'ArrowUp', type: 'keyup', atMs: 1515, order: 17 },
    ],
  }
  const rows = Array.from({ length: 16 }, (_, index) => {
    const x = 512 + index * 16,
      y = 1520 - index * 8
    const [fx, fy] = index <= 2 ? [496, 1528] : [x - 48, y + 24]
    const frame = [6, 8, 6, 7][index % 4]
    const row = shot(index, ['s020', [x, y], 'up', 77])
    row.atMs = index * 100
    row.cast = [
      {
        id: 'party',
        asset: 3,
        frame,
        position: [x, y],
        facing: 'up',
        rect: [x - 13, y - 42, 26, 46],
      },
      {
        id: 'party-member-1',
        asset: 2,
        frame,
        position: [fx, fy],
        facing: 'up',
        rect: [fx - 11, fy - 46, 22, 50],
      },
    ]
    return row
  })
  function examine(engine = 'reforge') {
    const findings = []
    const result = inspectFreePalaceWalk(
      rows,
      { ...report, engine },
      trace,
      { boundary: { moved: { frame: 16 } } },
      [],
      new Map(),
      (issue, row) => {
        findings.push([issue, row?.id])
      },
    )
    return { result, findings }
  }
  const before = examine()
  assert.deepEqual(before.findings, [])
  assert.deepEqual(examine('game').findings, [])
  assert.deepEqual(before.result[0].motion.at(-1).pose.position, [752, 1400])
  for (const actor of rows.at(-1).cast) actor.frame = 6
  assert.deepEqual(examine().findings, [['wrong-palace-walk-painted-gait', 15]])
})
