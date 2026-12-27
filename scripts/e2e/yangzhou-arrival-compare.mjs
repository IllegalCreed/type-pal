import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { caveTransfers } from './suzhou-cave-stage.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { compact } from './suzhou-world-draws.mjs'
import { arrival } from './yangzhou-arrival.mjs'
import { actorDraws, fieldCast, partyAt } from './yangzhou-field-cast.mjs'

function transitions(config, rows, scenes, ports) {
  const change = rows.findIndex((q) => q.world?.scene === 's082')
  assert(change > 0)
  const gate = caveTransfers(config, rows.slice(0, change), scenes.slice(0, 2), ports.slice(0, 1))
  const last = rows[change - 1]
  if (config.game && last.effects.held) {
    const before = rows[change - 2]
    assert(
      before.lit &&
        !last.black &&
        last.effects.paletteFade == null &&
        last.atMs - before.atMs < 120,
    )
    assert.deepEqual(
      [last.pixels, last.world, last.slots, last.marks],
      [before.pixels, before.world, [], []],
    )
    gate.masked.add(last)
  }
  const inn = caveTransfers(config, rows.slice(change), scenes.slice(2), ports.slice(1))
  return { fades: [...gate.fades, ...inn.fades], masked: new Set([...gate.masked, ...inn.masked]) }
}

function special(ctx, source, views, actors) {
  const { r, story } = ctx
  const game = r.engine === 'game'
  const runs = interactiveRuns(story, game)
  assert.deepEqual(
    runs.map((q) => (game ? [q.actor, q.ip] : [q.author?.entity, q.stage])),
    game
      ? [
          [1571, 12958],
          [null, 12937],
          [1500, 13230],
          [1547, 12982],
        ]
      : [
          ['e1571', 'initial'],
          [undefined, 'initial'],
          ['e1500', 'initial'],
          ['e1547', 'initial'],
        ],
  )

  const rooms = views[0].rooms
  const guards = ['e1500', 'e1501', 'e1502'].map((id) => actorDraws(rooms[1], id))
  assert.deepEqual(guards, [
    [
      [432, 1192, 'down', 0],
      [424, 1192, 'down', 1],
      [416, 1192, 'down', 0],
      [408, 1192, 'down', 2],
      [400, 1192, 'right', 9],
      [408, 1196, 'right', 10],
      [416, 1200, 'right', 9],
    ],
    [
      [384, 1184, 'right', 9],
      [392, 1188, 'right', 10],
      [400, 1192, 'right', 9],
    ],
    [
      [448, 1216, 'left', 3],
      [440, 1212, 'left', 4],
      [432, 1208, 'left', 3],
    ],
  ])
  const moving = fieldCast(views, actors, source, game, new Set(['e1500', 'e1501', 'e1502']))
  const party = views.flatMap((view) =>
    view.rooms.map((room) => compact(room, ({ row }) => partyAt(row))),
  )
  const street = party[2]
  const single = party[1]
  assert.deepEqual(single.at(-1), [
    [480, 1168, 'up'],
    [448, 1184, 'up'],
  ])
  assert.deepEqual(single[34], [
    [420, 1202, 'left'],
    [428, 1206, 'up'],
  ])
  // L13244 completes on the same Game tick as L13246. A separate
  // submission is allowed only on the exact moveParty endpoint.
  if (single[35][0][0] === 416) {
    assert.deepEqual(single[35], [
      [416, 1200, 'up'],
      [440, 1212, 'left'],
    ])
    single.splice(35, 1)
  }
  if (street[0][0][0] === 480) assert.deepEqual(street.shift(), single.at(-1))
  assert.deepEqual(street[0], [
    [496, 1160, 'up'],
    [456, 1180, 'up'],
  ])
  assert.deepEqual(
    party.map((room) => room.length),
    [3, 43, 80, 1, ...(ctx.fresh ? [2] : [])],
  )
  const drunk = actorDraws(rooms[2], 'e1568')
  assert(drunk.length >= 4)
  const visibleChild = actorDraws(rooms[2], 'e1554')
  assert(visibleChild.length > 0)
  const movement = movementAtGate(rooms[1])
  return { shared: { guards, party }, moving, movement, visibleChild }
}

function movementAtGate(room) {
  const frames = room.filter(({ row }) =>
    row.cast.find((a) => a.id === 'e1500' && a.position[0] !== 432),
  )
  for (const { row } of frames) assert.deepEqual([row.slots, row.marks], [[], []])
  const [first, last] = [frames[0].row, frames.at(-1).row]
  const ms = last.atMs - first.atMs
  assert(ms > 1550 && ms < 2300, `gate duration ${ms}`)
  return { first: first.id, last: last.id, ms }
}

export async function compareArrival(game, reforge) {
  const source = await sideSource(arrival, [[13230, 13271, 's079']])
  return compareSide(game, reforge, source, (ctx, src) =>
    inspectScene(ctx, src, {
      chapterEntry: true,
      inputs: [['warn-travellers', 'confirm the fully drawn story page']],
      lengths: [2, 31, 80, ...(ctx.fresh ? [1] : [])],
      contacts: [
        ['s083', 'e1571', [101, -9, 0]],
        ['s079', 'e1500', [89, 62, 0]],
        ['s082', 'e1547', [57, 9, 0]],
      ],
      track: 33,
      trackAt: (q) => (q.world.scene === 's083' ? 33 : 54),
      musicChanges: [['music-start', 54]],
      ports: [12958, 12982],
      transferLegs: [0, 2],
      transitions,
      active: () => undefined,
      special,
    }),
  )
}
