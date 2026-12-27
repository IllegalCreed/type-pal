import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { changeRows, compact } from './suzhou-world-draws.mjs'
import { actorDraws, fieldCast, partyAt } from './yangzhou-field-cast.mjs'
import { lodging } from './yangzhou-lodging.mjs'

const figures = new Set([
  'e1732',
  'e1733',
  'e1734',
  'e1735',
  'e1736',
  'e1737',
  'e1738',
  'e1739',
  'e1753',
  'e1754',
])

function lodgingScene({ story }) {
  const changes = new Map()
  for (const [id, sequence] of Object.entries({
    e1738: [true, false],
    e1739: [false, true, false],
    e1732: [true, false],
    e1733: [true, false],
    e1734: [true, false],
    e1735: [false, true],
    e1736: [false, true],
    e1737: [false, true],
  })) {
    const events = changeRows(
      story.events.filter(
        (e) => e.kind === 'actor' && e.id === id && e.state && e.source.startsWith('commit:'),
      ),
      (e) => e.state.visible,
    )
    if (events[0]?.state.visible === sequence[0]) events.shift()
    assert.deepEqual(
      events.map((e) => e.state.visible),
      sequence.slice(1),
      id,
    )
    changes.set(id, [sequence, events])
  }
  return (id, _row, pass, reloaded) => {
    const change = changes.get(id)
    if (!change) return
    const [sequence, events] = change
    return reloaded ? sequence.at(-1) : sequence[events.filter((e) => e.order < pass.order).length]
  }
}

function corridor(room, pages, events) {
  const states = {}
  for (const id of figures) states[id] = actorDraws(room, id)
  assert.deepEqual(states.e1738, [[656, 552, 'down', 0]])
  assert.deepEqual(states.e1732, [
    [624, 536, 'right', 3],
    [624, 536, 'up', 2],
  ])
  assert.deepEqual(states.e1733, [
    [688, 584, 'left', 1],
    [688, 584, 'up', 2],
  ])
  assert.deepEqual(states.e1734, [[640, 560, 'up', 2]])
  const poses = (id) =>
    changeRows(
      room.flatMap(({ row }) =>
        row.cast.filter((a) => a.id === id).map((a) => ({ atMs: row.atMs, a })),
      ),
      ({ a }) => [a.position, a.facing, a.frame],
    )
  const [keeper, lady] = [pages[10], pages[11]]
  const falls = []
  for (const [id, x, y, first, second] of [
    ['e1735', 624, 536, 500, 800],
    ['e1736', 688, 584, 800, 1200],
    ['e1737', 640, 560, 300, 500],
  ]) {
    assert.deepEqual(
      states[id],
      [0, 1, 2].map((f) => [x, y, 'down', f]),
    )
    const [start, hit, end] = poses(id)
    const a = hit.atMs - start.atMs,
      b = end.atMs - start.atMs
    assert(Math.abs(a - first) < 110 && Math.abs(b - second) < 110, id)
    assert(Math.abs(start.atMs - lady.confirmedAtMs - 1400) < 160)
    falls.push([start.atMs, a, b])
  }
  const sounds = events.filter((e) => e.kind === 'sfx-request')
  assert.deepEqual(
    sounds.map((e) => e.asset),
    [93, 93, 93],
  )
  for (const [i, delay] of [600, 900, 1300].entries())
    assert(Math.abs(sounds[i].atMs - falls[0][0] - delay) < 125)
  const steps = poses('e1739')
  const final = pages[12]
  assert(
    !steps.some((p) => p.atMs > final.atMs && p.atMs < final.confirmedAtMs),
    'guest moved while reading the final page',
  )
  const expected = [[672, 528, 'up', 6]]
  for (const [n, d, dx, dy, base] of [
    [16, 'up', 4, -2, 6],
    [28, 'right', 4, 2, 9],
    [8, 'up', 4, -2, 6],
  ]) {
    if (expected.length === 45) expected.push([848, 552, 'up', 6])
    for (let i = 0; i < n; i++) {
      const [x, y] = expected.at(-1)
      expected.push([x + dx, y + dy, d, base + [1, 0, 2, 0][i % 4]])
    }
  }
  assert.deepEqual(states.e1739, expected)
  assert(steps[0].atMs >= keeper.confirmedAtMs && steps[0].atMs <= lady.confirmedAtMs)
  assert(Math.abs(steps[1].atMs - lady.confirmedAtMs - 700) < 160)
  for (const [i, point] of steps.entries()) {
    if (i < 2) continue
    const delay = point.atMs - steps[i - 1].atMs
    if (steps[i - 1].atMs < pages[12].confirmedAtMs && point.atMs >= pages[12].confirmedAtMs)
      continue
    assert(
      Math.abs(delay - (i === 45 ? 100 : i === 46 ? 300 : 200)) < 115,
      `guest step ${i} ${delay}`,
    )
  }
  for (const [i, id] of ['e1753', 'e1754'].entries()) {
    assert.deepEqual(states[id], [
      [864 + 16 * i, 544 + 8 * i, 'down', 0],
      [864 + 16 * i, 544 + 8 * i, 'down', 1],
    ])
    const opened = poses(id)[1].atMs
    assert(opened >= steps[45].atMs && opened < steps[46].atMs)
  }
  return { states, falls, sounds }
}
function lodgingChecks({ r, story, recording }, source, views, actors, pages) {
  const game = r.engine === 'game'
  const runs = interactiveRuns(story, game)
  assert.deepEqual(
    runs.map((x) => (game ? [x.actor, x.ip] : [x.author?.entity, x.stage])),
    game
      ? [
          [1740, 13733],
          [1730, 35655],
          [1738, 13547],
        ]
      : [
          ['e1740', 'initial'],
          ['e1730', 'initial'],
          ['e1738', 'initial'],
        ],
  )
  const room = views[0].rooms[0]
  const party = views.flatMap((view) =>
    view.rooms.map((part) => compact(part, ({ row }) => partyAt(row))),
  )
  const stairs = changeRows(room, ({ row }) => partyAt(row)[0])
  const first = stairs.findIndex(
    ({ row }) => partyAt(row)[0][0] === 486 && partyAt(row)[0][1] === 718,
  )
  assert(first > 0)
  for (let i = 0; i < 12; i++) {
    const z = stairs[first + i].row
    const gap = 16 * Math.floor(i / 2) + (i % 2 ? 16 : 10)
    assert.deepEqual(partyAt(z)[0], [496 - gap, 728 - gap, 'left'])
    assert(Math.abs(z.atMs - stairs[first].row.atMs - 100 * i) < 85, `stair ${i} at frame ${z.id}`)
  }
  const { states, falls, sounds } = corridor(room, pages, recording.events)
  const moving = fieldCast(views, actors, source, game, figures)
  return { shared: { party, states }, moving, falls, sounds }
}
export async function compareLodging(game, reforge) {
  const src = await sideSource(lodging, [
    [13733, 13766],
    [13547, 13578],
  ])
  const confirm = 'confirm the fully drawn story page'
  return compareSide(game, reforge, src, (ctx, source) =>
    inspectScene(ctx, source, {
      inputs: [
        ['innkeeper', 'ask e1740'],
        ...Array(8).fill(['rent-room', confirm]),
        ...Array(5).fill(['ruffians', confirm]),
      ],
      lengths: [3, 29, 13, 13, ...(ctx.fresh ? [1] : [])],
      contacts: [
        ['s093', 'e1730', [61, 30, 0]],
        ['s093', 'e1738', [53, 17, 0]],
      ],
      track: 54,
      ports: [],
      active: lodgingScene(ctx),
      special: lodgingChecks,
    }),
  )
}
