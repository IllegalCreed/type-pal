import assert from 'node:assert/strict'
import { formation } from './jade-gate-party.mjs'
import { cameraAt } from './story-world-frames.mjs'
import { caveBeats, clocks } from './suzhou-cave-party.mjs'
import { caveTransfers } from './suzhou-cave-stage.mjs'
import { destination } from './suzhou-city-paths.mjs'
import { cycle, settle } from './suzhou-party-clock.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import {
  blackoutWindows,
  changeRows,
  compact,
  directions,
  leader,
  pixel,
} from './suzhou-world-draws.mjs'
import { partyAt } from './yangzhou-field-cast.mjs'

// The onEnter walk starts under black. Six leader positions are visible
// during the reveal. The final step at each bend is already in the next
// command's trail on the same update; neither corner gets a parked draw.
function route(commands) {
  const [entry, corner, bend, rest] = [15658, 17194, 17195, 17198].map((ip) =>
    destination(commands[ip].operands),
  )
  assert.deepEqual(
    [entry, corner, bend, rest],
    [
      [1104, 648],
      [976, 584],
      [1136, 504],
      [1152, 512],
    ],
  )
  const steps = []
  const line = (n, x, y, dx, dy, dir) => {
    for (let i = 0; i < n; i++) steps.push([x + i * dx, y + i * dy, dir])
  }
  line(6, entry[0] - 32, entry[1] - 16, -16, -8, 'left')
  line(9, corner[0] + 16, corner[1] - 8, 16, -8, 'up')
  line(3, bend[0] + 4, bend[1] + 2, 4, 2, 'right')
  line(1, ...rest, 0, 0, 'up')
  return steps
}

export function hallTransfers(config, rows, scenes, ports) {
  const expected = route(config.commands)
  const cuts = blackoutWindows(rows)
  const { end, to } = cuts[1]
  const lit = rows.slice(end + 1, to + 2)
  const moves = changeRows(lit, (row) => leader(row).position)
  assert.deepEqual(
    moves.map((q) => leader(q).position),
    expected.slice(0, 7).map((p) => p.slice(0, 2)),
    'walk during hall reveal',
  )
  const cameras = new Map()
  let n = 0
  for (const q of lit) {
    if (q === moves[n + 1]) n++
    cameras.set(q.id, cameraAt(expected[n]))
  }
  return caveTransfers(
    { ...config, entryCameras: new Map([[15658, cameras]]) },
    rows,
    scenes,
    ports,
  )
}

function team(q) {
  const pair = q.cast
    .filter((a) => a.id === 'party' || a.id === 'party-member-1')
    .sort((a, b) => a.id.localeCompare(b.id))
  assert.deepEqual(
    pair.map((a) => [a.id, a.asset]),
    [
      ['party', 7],
      ['party-member-1', 2],
    ],
  )
  return pair
}

// The first visible stride is the second step after a transfer. It can
// be either planted phase. Recover it from native movement and free idle
// ticks, never from a sampled sprite, including during a continuous run.
function hallFeet(story, game) {
  const clock = clocks(story, game, caveBeats(story, game, []))
  let phase = clock.phase
  for (const [scene, count] of [
    ['s100', 9],
    ['s114', 20],
  ]) {
    const visits = new Set(
      story.events.filter((e) => e.id === 'party' && e.scene === scene).map((e) => e.sceneVisit),
    )
    const actions = [...visits].flatMap((sceneVisit) => clock.actions({ sceneVisit }))
    assert.equal(actions.filter((a) => a.move).length, count)
    for (const a of actions) phase = a.move ? (phase + 1) % 4 : settle(phase)
  }
  const feet = []
  for (const [i, n] of [8, 10, 4].entries()) {
    for (let step = 1; step <= n; step++) {
      phase = (phase + 1) % 4
      if (step < n && (i || step > 1)) feet.push(cycle[phase])
    }
    phase = settle(phase)
  }
  return feet
}
// A Game page can be redrawn between key-down and execution of the
// next 0x15. The last dispatch of the command owns the change, not the
// sampled text frame. Validate both sprites on every presentation.
function hallTurns(story, game, commands) {
  const expected = [17199, 17200, 17252, 17258, 17274]
  const calls = story.causes.filter(
    (c) =>
      c.scene === 's118' &&
      c.phase === 'command' &&
      (game ? c.command?.opcode === 21 : c.occurrence?.command?.command?.kind === 'setPartyFacing'),
  )
  if (game)
    assert.deepEqual(
      compact(calls, (c) => c.ip),
      expected,
    )
  const turns = game ? expected.map((ip) => calls.findLast((c) => c.ip === ip)) : calls
  assert.deepEqual(
    turns.map((c) => {
      if (game) return c.command.operands
      const { member, facing } = c.occurrence.command.command
      return [directions.indexOf(facing), 0, member ?? 0]
    }),
    expected.map((ip) => commands[ip].operands),
  )
  return turns.slice(2).map((c) => c.order)
}

export function hallParty(room, commands, pages, game, story) {
  const planned = route(commands)
  const changes = changeRows(room, (q) => leader(q.row).position)
  assert.deepEqual(
    changes.slice(0, 19).map((v) => leader(v.row).position),
    planned.map((p) => p.slice(0, 2)),
  )
  const feet = hallFeet(story, game)
  const turns = hallTurns(story, game, commands)
  const follower = [
    [1120, 656, 'left'],
    [1104, 648, 'left'],
    [1088, 640, 'left'],
    ...planned.slice(0, 3),
    ...planned.slice(4, 6),
    [976, 584, 'left'],
    ...planned.slice(6, 12),
    ...planned.slice(13, 15),
    [1124, 498, 'up'],
    [1128, 500, 'up'],
  ]
  const entry = changes[0].row.atMs
  const phases = []
  let step = 0
  for (const v of room) {
    const { row } = v
    if (changes[step + 1] === v) step++
    const talking = step === 18
    checkPose(v, game, 'e2167', [1184, 496], step < 15 ? 1 : 0, step < 15 ? 3 : 0)
    if (step > 18) {
      phases.push(partyAt(row, [7, 2]))
      continue
    }
    const [lin, li] = team(row)
    const show = (a) => [...a.position, directions[Math.floor(a.frame / 3)]]
    phases.push([show(lin), show(li)])
    if (!talking) {
      const foot = feet[step]
      assert.deepEqual(
        [show(lin), show(li), lin.frame % 3, li.frame % 3],
        [planned[step], follower[step], foot, foot],
        `hall walking pose ${row.id}`,
      )
      assert.deepEqual([lin.facing, li.facing], [planned[step][2], follower[step][2]])
      if (changes[step] === v)
        assert(Math.abs(row.atMs - entry - step * 100) < 92, 'hall walk cadence')
    } else {
      assert.deepEqual(
        [lin.position, li.position],
        [
          [1152, 512],
          [1128, 500],
        ],
      )
      const turn = turns.filter((order) => order < v.pass.order).length
      assert.deepEqual(
        [lin.frame, li.frame],
        [
          [6, 6],
          [6, 9],
          [3, 9],
          [6, 9],
        ][turn],
        `hall turn ${row.id}`,
      )
      if (game && turn === 1) assert.equal(lin.facing, 'right')
      else assert.equal(lin.facing, show(lin)[2])
      assert.equal(li.facing, show(li)[2])
    }
  }
  const frames = ({ row }) => team(row).map((a) => a.frame)
  for (let i = 0; i < 26; i++) {
    const found = room.find((v) => v.row.id === pages[i].frame)
    assert.deepEqual(
      frames(found),
      i < 11 ? [6, 6] : i === 11 ? [6, 9] : i < 15 ? [3, 9] : [6, 9],
      `aunt page ${i}`,
    )
  }
  return compact(phases, (v) => v)
}

// Use only the leader's validated footsteps. A mobile blocking sprite may
// occupy the offset tile on one native clock but not on the other. Audit
// the actual position first, then compare the path without that patrol.
export function estateWalk(ctx, source, room) {
  if (room[0].pass.scene !== 's118') return compact(room, ({ row }) => partyAt(row, [7, 2]))
  const game = ctx.r.engine === 'game'
  const events = Map.groupBy(
    ctx.story.events.filter((e) => e.kind === 'actor'),
    (e) => e.id,
  )
  const fixed = new Map(events)
  fixed.delete('e2164')
  const terrain = source.terrain[source.scenes.s118.mapNum]
  const trail = []
  let expected, free
  return compact(room, ({ row, pass }) => {
    const pair = partyAt(row, [7, 2])
    const [[x, y, dir], follower] = pair
    const last = trail.at(-1)
    if (!last || last.pos[0] !== x || last.pos[1] !== y) {
      if (last) assert.deepEqual([Math.abs(last.pos[0] - x), Math.abs(last.pos[1] - y)], [16, 8])
      trail.push({ pos: [x, y], dir: directions.indexOf(dir) })
      // Before three steps the trailing direction still depends on the
      // entrance. Keep the exact paired comparison of that prefix.
      if (trail.length < 4) return pair
      const [[, actual], facing] = formation(trail, terrain, pass, game, events)
      const [[, unoccupied]] = formation(trail, terrain, pass, game, fixed)
      expected = [...actual, directions[facing]]
      free = [...unoccupied, directions[facing]]
      if (actual[0] !== unoccupied[0] || actual[1] !== unoccupied[1]) {
        const maid = row.cast.find((a) => a.id === 'e2164')
        assert(maid && maid.asset === 306)
        assert.deepEqual(maid.position, pixel(pass.actors.get(maid.id).position, game))
        assert(
          Math.abs(maid.position[0] - unoccupied[0]) +
            2 * Math.abs(maid.position[1] - unoccupied[1]) <
            16,
        )
        ctx.side.obstructedTrail ??= []
        ctx.side.obstructedTrail.push({
          frame: row.id,
          blocker: maid.id,
          foot: maid.position,
          expected,
          free,
        })
      }
    }
    if (!expected) return pair
    assert.deepEqual(follower, expected, `hall follower at frame ${row.id}`)
    return [pair[0], free]
  })
}
