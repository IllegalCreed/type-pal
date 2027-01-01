import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { detours } from './miao-dali-detours.mjs'
import { hiddenPatrols } from './miao-dali-revive.mjs'
import { road } from './miao-dali-road.mjs'
import { foot } from './story-world-frames.mjs'

const offset = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] }

function* destinations(node, id) {
  if (!node || typeof node !== 'object') return
  if (node.kind === 'moveEntity') {
    assert.deepEqual(node.target, { scene: 's206', entity: id })
    yield [node.to.col, node.to.row]
    return
  }
  for (const child of Object.values(node)) yield* destinations(child, id)
}

// 0x11 takes four strides per cell on alternating 100 ms ticks. Even
// omitting the initial rest, a full cell needs at least seven ticks.
// Reject waypoints already beyond the 60 s wait on compulsory movement
// alone. A reachable point still needs a real run on each native clock.
function checkFirstPass(actor, target, route) {
  const [first, ...rest] = actor.behaviors.auto.default.flow.stages[0].body
  assert.deepEqual([first.kind, first.mode, rest], ['loop', 'forever', []])
  let { col, row } = actor.pos
  let ticks = 0
  for (const command of first.body) {
    if (command.kind !== 'moveEntity') continue
    const { col: x, row: y } = command.to
    assert.equal(command.speed, 'slow')
    ticks += 7 * (Math.abs(x - col) + Math.abs(y - row))
    if (x === target[0] && y === target[1]) {
      assert(ticks <= 600, `${route} needs at least ${ticks} ticks to reach [${target}]`)
      return
    }
    col = x
    row = y
  }
  assert.fail(`${route} missing waypoint [${target}] on the first patrol`)
}

// Each leg is axis-aligned in map cells. Clamping the party cell to
// the segment gives the closest point even between two movement ticks.
function checkClearance(tile, patrols, route) {
  const [x, y] = foot(tile)
  for (const [id, path] of patrols) {
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i]
      assert(a[0] === b[0] || a[1] === b[1], id)
      const [u, v] = foot(
        tile.map((n, j) => Math.max(Math.min(a[j], b[j]), Math.min(n, Math.max(a[j], b[j])))),
      )
      // Game scene-system.ts, pushPartyAwayFromBlockingNpcs
      assert(Math.abs(x - u) + 2 * Math.abs(y - v) > 12, `${route} [${tile}] intersects ${id}`)
    }
  }
}

test('大理街头等人交谈和读回第一步均在巡逻路线之外', () => {
  const url = new URL('../../projects/pal/content/scenes/s206.json', import.meta.url)
  const { entities } = JSON.parse(readFileSync(url, 'utf8'))
  const branches = detours.filter(([, id]) => id.startsWith('224-patrol-'))
  const patrols = new Map()
  for (const [, , , , legs] of branches) {
    const id = `e${legs[0][2]}`
    const actor = entities.find((q) => q.id === id)
    const points = [...destinations(actor.behaviors.auto, id)]
    assert(points.length > 0, id)
    patrols.set(id, [[actor.pos.col, actor.pos.row], ...points, points[0]])
  }
  assert.equal(patrols.size, 5)
  for (const [, route, , step, legs] of branches) {
    for (const [, tile, owner, , , target] of legs) {
      assert(
        patrols.get(`e${owner}`).some(([x, y]) => x === target[0] && y === target[1]),
        route,
      )
      const actor = entities.find((q) => q.id === `e${owner}`)
      // The other two children switch each other's behaviors mid-route.
      if ([3479, 3480, 3481].includes(owner)) checkFirstPass(actor, target, route)
      checkClearance(tile, patrols, route)
    }
    const restored = legs.at(-1)[1].map((v, i) => v + offset[step][i])
    checkClearance(restored, patrols, route)
  }
})

// Derive the actual crossing cells from the authored paths, independently
// of the movement durations and of which phase a particular save restores.
function patrolCells(actor) {
  let { col, row } = actor.pos
  const cells = new Set()
  const points = [...destinations(actor.behaviors.auto, actor.id)]
  for (const [x, y] of [...points, points[0]]) {
    assert(x === col || y === row)
    cells.add(String([col, row]))
    while (col !== x || row !== y) {
      col += Math.sign(x - col)
      row += Math.sign(y - row)
      cells.add(String([col, row]))
    }
  }
  return cells
}

test('麒麟洞返回大理，三条路线的每个交叉口都在进入前让行', () => {
  const url = new URL('../../projects/pal/content/scenes/s206.json', import.meta.url)
  const { entities } = JSON.parse(readFileSync(url, 'utf8'))
  const lanes = [3475, 3476, 3479, 3481].map((id) => [
    id,
    patrolCells(entities.find((a) => a.id === `e${id}`)),
  ])
  const paths = [
    ...road.filter(([id]) => id === '242'),
    ...detours.filter(([, id]) => ['241-sealed-gate', '241-after-horn'].includes(id)),
  ]
  assert.equal(paths.length, 3)
  for (const path of paths) {
    let x = 106,
      y = 2,
      guard
    const trail = [[x, y]]
    for (const [moves, foot, action] of path.at(-1)) {
      const crossings = []
      let steps = 0
      for (const token of moves.split(' ')) {
        const [dx, dy] = offset[token[0]]
        for (let i = 0; i < Number(token.slice(1)); i++) {
          x += dx
          y += dy
          steps++
          trail.push([x, y])
          const points = [[x, y]]
          if (trail.length >= 3) {
            const [u, v] = trail.at(-3)
            const [c, r] = trail.at(-2)
            points.push([2 * u - c, 2 * v - r])
          }
          for (const pt of points)
            for (const [id, cells] of lanes) {
              if (!cells.has(String(pt))) continue
              assert.equal(guard?.yieldTo, id, `unguarded contact with e${id} at ${pt}`)
              // 0x10 can close 3/8 cell per tick, 0x11 only 1/4 every other tick.
              const budget = id === 3475 ? 2 : id === 3481 ? 4 : 10
              assert(steps <= budget, 'too far from the waiting point')
              if (!crossings.some((cell) => String(cell) === String(pt))) crossings.push(pt)
            }
        }
      }
      assert.deepEqual([x, y], foot)
      if (guard?.yieldTo === 3481) {
        assert.deepEqual(crossings, [[132, 28]])
        assert.deepEqual(guard.until, [133, 28])
      } else assert.deepEqual(crossings, guard?.clear ?? [])
      if (!action?.yieldTo) break
      guard = action
    }
  }
})

test('麒麟洞敌人消失计时到零后离开复活区，首个追击动作从站姿起算', () => {
  const url = new URL('../../projects/pal/content/scenes/s201.json', import.meta.url)
  const { entities } = JSON.parse(readFileSync(url, 'utf8'))
  const key = { scene: 's201', sceneVisit: 2 }
  const id = 'e3378'
  const source = {
    spec: { start: key },
    definitions: { s201: { entities: entities.filter((a) => a.id === id) } },
  }
  const point = [840, 1060]
  const before = { position: point, facing: 'left', frame: 1, visible: false, state: -2 }
  const state = { ...before, visible: true, state: 2, frame: 0 }
  const prior = {
    gs: {
      allEventObjects: { 3378: { sState: -2, sVanishTime: 1, scriptedFrame: 1, facing: 'left' } },
    },
  }
  const save = { gs: { allEventObjects: { 3378: { sState: 2, sVanishTime: 0 } } } }
  const party = [
    [976, 1144],
    [992, 1136],
    [1008, 1128],
  ]
  const story = {
    worldRenders: [{ ...key, order: 3 }],
    events: [
      { ...key, order: 1, kind: 'actor', id, state: before },
      ...party.map((position, i) => ({
        ...key,
        order: 2 + 3 * i,
        kind: 'actor',
        id: 'party',
        state: { position },
      })),
      { ...key, order: 11, tick: 3, kind: 'actor', id, before, state },
    ],
    causes: party.map((_, i) => ({
      ...key,
      order: 4 + 3 * i,
      tick: i + 1,
      phase: 'auto-explore-triggered',
    })),
  }
  const inspect = () =>
    hiddenPatrols({ r: { engine: 'game' }, story, save }, source, story, prior, new Map())
  assert.deepEqual(inspect(), [{ id, left: 1, beats: 3, woke: 3 }])
  state.frame = before.frame
  assert.throws(inspect, /e3378 reset on reappearance/)
})

test('Reforge 重现区域按本拍位移后的镜头计算，不能提前读取下一拍', () => {
  const url = new URL('../../projects/pal/content/scenes/s201.json', import.meta.url)
  const { entities } = JSON.parse(readFileSync(url, 'utf8'))
  const id = 'e3378'
  const key = { scene: 's201', sceneVisit: 5 }
  const source = {
    spec: { start: key },
    definitions: { s201: { entities: entities.filter((a) => a.id === id) } },
  }
  const hidden = { visible: false, position: [92.5, 40, 0] }
  const prior = { world: { entityLifecycles: { s201: { [id]: { phase: 'awaitingExit' } } } } }
  const move = (tick, row, order) => ({
    ...key,
    kind: 'actor',
    id: 'party',
    tick,
    order,
    source: 'commit:player.input',
    state: { position: [91, row, 0] },
  })
  const wake = {
    ...key,
    kind: 'actor',
    id,
    order: 10,
    tick: 29,
    before: hidden,
    state: { ...hidden, visible: true },
  }
  const story = {
    worldRenders: [{ ...key, order: 4 }],
    events: [
      { ...key, order: 1, kind: 'control', state: true },
      { ...key, order: 2, kind: 'actor', id, state: hidden },
      move(27, 30, 3),
      move(28, 29, 6),
      move(29, 28, 9),
      wake,
    ],
    causes: [28, 29].map((tick, i) => ({
      ...key,
      order: 5 + i * 3,
      phase: 'cadence',
      frozen: false,
      before: { tick: tick - 1 },
      after: { tick },
    })),
  }
  const inspect = () =>
    hiddenPatrols(
      { r: { engine: 'reforge' }, story, save: { world: {} } },
      source,
      story,
      prior,
      new Map(),
    )
  assert.deepEqual(inspect(), [{ id, left: 0, beats: 2, woke: 29 }])
  wake.tick = 28
  wake.order = 7
  assert.throws(inspect, /e3378 reappearance/)
})
