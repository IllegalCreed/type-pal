import assert from 'node:assert/strict'
import { beat, poses, timedPath, walkPoses } from './capital-motion.mjs'
import { confirm } from './mountain-dialogue.mjs'
import { cameraAt, hasInk } from './story-world-frames.mjs'
import { caveTransfers } from './suzhou-cave-stage.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { verifyStreetReceipts } from './suzhou-street-receipts.mjs'
import {
  blackoutWindows,
  changeRows,
  compact,
  directions,
  leader,
  pixel,
} from './suzhou-world-draws.mjs'
import { partyAt } from './yangzhou-field-cast.mjs'

// L22681–84. The first step is black. At each corner Game executes
// the final step and the first step of the next command on one tick.
const approach = [
  ...Array.from({ length: 5 }, (_, i) => [640 + 16 * i, 1472 - 8 * i]),
  [736, 1440],
  ...Array.from({ length: 19 }, (_, i) => [768 + 16 * i, 1440 - 8 * i]),
  [1056, 1280],
  [1040, 1272],
]

// Reforge submits the second stride under full black. Brightening that
// same pose is a palette change, not another stride or a new time origin.
function hallPath(rows, game, frames, expected) {
  const point = (q) => leader(q).position
  if (game) return timedPath(rows, point, expected)
  const prepared = frames.find((q) => q.painted && q.world?.scene === 's159')
  assert(prepared?.black && prepared.id < rows[0].id && rows[0].lit)
  assert.deepEqual(point(prepared), expected[0])
  const heads = timedPath([prepared, ...rows], point, expected)
  assert.deepEqual(point(rows[0]), expected[0])
  heads[0] = rows[0]
  for (let i = 1; i < heads.length; i++) beat(heads, i - 1, i)
  return heads
}

// L22681–84 hand over at three corners in the same world tick. Check
// the intermediate positions too, even though only the last is painted.
function hallTicks(story, heads) {
  const moves = story.events.filter(
    (e) =>
      e.scene === 's159' &&
      e.kind === 'actor' &&
      e.id === 'party' &&
      e.source === 'commit:nudgeParty',
  )
  const corners = new Map([
    [0, [624, 1480]],
    [5, [720, 1432]],
    [6, [752, 1448]],
    [25, [1072, 1288]],
  ])
  assert.equal(moves.length, approach.length + corners.size)
  const commits = []
  let i = 0
  for (const [tick, end] of approach.entries()) {
    for (const point of corners.has(tick) ? [corners.get(tick), end] : [end]) {
      const move = moves[i++]
      assert.equal(move.tick, moves[0].tick + tick)
      assert.deepEqual(pixel(move.state.position, false), point)
    }
    const last = moves[i - 1]
    commits.push({ id: last.order, atMs: last.atMs })
    const lag = heads[tick].atMs - last.atMs
    assert(lag >= 0 && lag < 90, `late hall pose at frame ${heads[tick].id}`)
  }
  beat(commits, 0, commits.length - 1)
}

export function transfers(cfg, rows, scenes, ports) {
  if (ports[0]?.[0] === 22616) {
    const [cut] = blackoutWindows(rows)
    const reveal = rows.slice(cut.end + 1, cut.to + 2)
    const steps = changeRows(reveal, (q) => leader(q).position)
    assert([6, 7].includes(steps.length), 'L22681 must move during first light')
    hallPath(reveal, cfg.game, rows, approach.slice(0, steps.length))
    const cameras = new Map()
    let i = 0
    for (const q of reveal) {
      if (q === steps[i + 1]) i++
      cameras.set(q.id, cameraAt(approach[i]))
    }
    return caveTransfers({ ...cfg, entryCameras: new Map([[22616, cameras]]) }, rows, scenes, ports)
  }
  const yard = new Map([[23187, 23190]])
  return caveTransfers(
    { ...cfg, entryLanding: yard, heldPages: new Set([23187]) },
    rows,
    scenes,
    ports,
  )
}

function retirement(story, id) {
  const edge = story.events.find(
    (e) => e.kind === 'actor' && e.id === id && e.before?.visible && !e.state.visible,
  )
  assert(edge, `missing retirement of ${id}`)
  return edge.order
}

export function activeActors(ctx, { name }) {
  const until = new Map()
  if (name === 'front') until.set('e2518', retirement(ctx.story, 'e2518'))
  if (name === 'pearl') until.set('e2676', retirement(ctx.story, 'e2676'))
  if (name === 'farewell') {
    until.set('e2650', retirement(ctx.story, 'e2650'))
    until.set('e2649', retirement(ctx.story, 'e2649'))
  }
  return (id, _row, pass, fresh) => {
    if (id === 'e2517' || id === 'e2519') return false
    if (until.has(id)) return !fresh && pass.order < until.get(id)
    if (name === 'revisit') {
      if (id === 'e2650' || id === 'e2651') return false
      if (id === 'e2678') return true
    }
    if (id === 'e2676' && name !== 'early') return false
    if (id === 'e2648' && (name === 'farewell' || name === 'revisit')) return true
    return undefined
  }
}

function summit(room, game, original) {
  const w = JSON.parse(original)
  const loc = game ? w.gs.allEventObjects[2518] : w.world.script.entityPos.s155.e2518
  const index = game ? (loc.x - 1552) / 8 : (35 - loc.row) * 2
  assert(index === 3 || index === 4)
  const steps = poses(room, game, 'e2518', [
    ...(index === 3 ? [[1576, 1324, 2, 8]] : []),
    [1584, 1320, 2, 6],
    [1592, 1316, 2, 7],
    [1600, 1312, 2, 6],
  ])
  beat(steps, 1, steps.length - 1, 200)
  const hidden = room.find((v) => !v.pass.actors.get('e2518').visible)
  assert(hidden && Math.abs(hidden.row.atMs - steps.at(-1).atMs - 100) < 80)
  assert(room.every((v) => !hasInk(v.row)))
  return [...steps, hidden.row].map((q) => q.id)
}

function silence(rows, first, last) {
  const span = rows.filter((q) => q.id >= first.id && q.id <= last.id)
  assert(span.length && span[0] === first && span.at(-1) === last)
  for (const q of span) assert(!hasInk(q), `dialogue during movement at ${q.id}`)
}
function pause(a, b, n) {
  assert(Math.abs(b.atMs - a.atMs - 100 * n) < 90, `expected ${n} beats from ${a.id} to ${b.id}`)
}

function audience(room, ctx) {
  const game = ctx.r.engine === 'game'
  const rows = room.map((v) => v.row)
  const arrival = hallPath(rows, game, ctx.rows, approach)
  if (!game) hallTicks(ctx.story, arrival)
  const turn = (q) =>
    ['e2650', 'party', 'party-member-1'].map((id) =>
      directions.indexOf(q.cast.find((a) => a.id === id)?.facing),
    )
  const heads = changeRows(rows.slice(rows.indexOf(arrival.at(-1))), turn)
  assert.deepEqual(heads.map(turn), [
    [2, 1, 2],
    [2, 2, 2],
    [1, 2, 2],
    [0, 2, 2],
    [1, 2, 2],
    [0, 2, 2],
    [0, 1, 2],
    [0, 2, 2],
    [0, 1, 2],
    [0, 0, 2],
    [0, 3, 2],
    [0, 3, 3],
    [0, 2, 3],
    [3, 2, 3],
    [2, 1, 1],
  ])
  for (const [i, n] of [
    [1, 1],
    [3, 2],
    [10, 1],
    [11, 6],
    [12, 10],
  ]) {
    assert(Math.abs(heads[i].atMs - heads[i - 1].atMs - 100 * n) < 85, `audience turn ${i}`)
  }
  for (const [i, n] of [
    [2, 1],
    [3, 1],
    [4, 3],
    [5, 6],
    [6, 10],
    [7, 11],
    [8, 13],
    [9, 14],
    [10, 14],
    [11, 14],
    [12, 14],
    [13, 17],
    [14, 18],
  ]) {
    const q = heads[i]
    assert(q.id > ctx.r.pages[n - 1].readyFrame && q.id < ctx.r.pages[n].readyFrame)
    assert(!hasInk(q), `old dialogue during turn ${i} at ${q.id}`)
  }
  silence(rows, arrival[0], heads[1])
  silence(rows, heads[2], heads[3])
  silence(rows, heads[9], heads[12])
  poses(
    room,
    game,
    'e2650',
    [2, 1, 0, 1, 0, 3, 2].map((d) => [1088, 1248, d, d * 3]),
  )
  return { approach: arrival.map((q) => q.id), turns: heads.map((q) => q.id) }
}

// Every e2656..73 uses the same 1→2→3 cycle. Its first frame and the
// fractional carry on reload depend on the individual actor's own clock.
function lamps(ctx, views, game) {
  let checked = 0
  for (const [i, view] of views.entries()) {
    const trace = i ? ctx.fresh : ctx.story
    const rooms = view.rooms.filter((room) => room[0].pass.scene === 's159')
    if (!rooms.length) continue
    const tracks = game ? new Map() : verifyStreetReceipts(trace)
    const before = game ? (i ? ctx.save : JSON.parse(ctx.original)).gs.allEventObjects : null
    if (game) {
      for (const a of trace.causes) {
        if (a.phase !== 'auto-step' || a.actor < 2656 || a.actor > 2673 || a.scene !== 's159')
          continue
        const frame = ((a.before.ip - 35650) % 3) + 1
        assert.deepEqual([a.after.ip, a.after.frame], [35650 + frame, frame])
        const id = `e${a.actor}`
        if (!tracks.has(id)) tracks.set(id, [])
        tracks.get(id).push({ order: a.order, frame })
      }
    }
    assert.equal(tracks.size, 18)
    for (const [id, ticks] of tracks) {
      const states = game
        ? ticks
        : ticks.map(({ begin, end }) => {
            const s = begin.state
            const ms = s.elapsedInStepMs + begin.dtMs
            const frame =
              ms < 100
                ? s.stepIndex
                : s.stepIndex
                  ? (s.stepIndex % 3) + 1
                  : 1 + s.pendingLoopStartAtMs / 100
            assert.equal(end.state.stepIndex, frame)
            assert(Math.abs(end.state.elapsedInStepMs - (ms % 100)) < 1e-6)
            return { order: end.order, frame }
          })
      let cursor = 0
      const entry = game
        ? before[Number(id.slice(1))].scriptedFrame
        : ticks[0].begin.state.stepIndex
      for (const room of rooms) {
        for (const { row, pass } of room) {
          while (cursor < states.length && states[cursor].order < pass.order) cursor++
          const a = row.cast.find((v) => v.id === id)
          if (!a) continue
          const wanted = cursor > 0 ? states[cursor - 1].frame : entry
          assert.deepEqual(
            [a.asset, a.facing, a.frame],
            [8, 'down', wanted],
            `${id} frame ${row.id}`,
          )
          checked++
        }
      }
    }
  }
  return checked
}

function visitFacing(ctx, src) {
  const facing = {
    2642: 'down',
    2643: 'left',
    2646: 'down',
    2647: 'left',
    2648: 'right',
    2650: 'down',
    2677: 'down',
    2678: 'right',
  }
  for (const v of src.spec.visits) {
    const face = v.owner === 2651 ? (v.first === 23013 ? 'left' : 'right') : facing[v.owner]
    if (!face) continue
    const pages = ctx.r.pages.filter((p) => p.id === v.id)
    assert.equal(pages.length, v.pages)
    for (const page of pages) {
      const row = ctx.rows.find((q) => q.id === page.readyFrame)
      const a = row.cast.find((q) => q.id === `e${v.owner}`)
      assert.equal(a?.facing, face, `e${v.owner} not facing player at ${row.id}`)
    }
    if (v.returnFrame === undefined) continue
    const last = ctx.rows.find((q) => q.id === pages.at(-1).readyFrame)
    const [, confirmation] = [...ctx.steps.delivered].findLast(
      ([a]) => a.phase === v.id && a.reason === confirm,
    )
    const next = ctx.story.inputs.find(
      (edge) => edge.order > confirmation.order && edge.type === 'keydown' && !edge.repeat,
    )
    const idle = ctx.rows.find(
      (row) =>
        row.id > last.id &&
        row.atMs >= confirmation.atMs &&
        row.atMs <= (next?.atMs ?? Infinity) &&
        row.world.scene === v.scene &&
        row.painted &&
        !hasInk(row) &&
        row.cast.some((actor) => actor.id === `e${v.owner}` && actor.frame === v.returnFrame),
    )
    assert(idle, `e${v.owner} did not return to idle after ${v.id}`)
    assert.deepEqual(partyAt(idle), partyAt(last))
  }
}

// L23025 regroups the party after Lin has already turned on the
// previous tile. L23029 holds this new formation before the first word.
function confront(room, pages) {
  const span = room.filter(
    ({ row }) => row.id > pages[0].readyFrame && row.id <= pages[1].readyFrame,
  )
  const heads = changeRows(span, ({ row }) => partyAt(row)).slice(-3)
  assert.deepEqual(
    heads.map(({ row }) => partyAt(row)),
    [
      [
        [1072, 1256, 'up'],
        [1024, 1248, 'right'],
      ],
      [
        [1072, 1256, 'up'],
        [1024, 1248, 'up'],
      ],
      [
        [1072, 1256, 'up'],
        [1056, 1264, 'up'],
      ],
    ],
  )
  const [approach, turn, close] = heads
  const prompt = span.find(({ row }) => row.id >= approach.row.id && hasInk(row))
  assert(close.row.id < prompt.row.id)
  assert(
    span
      .filter(({ row }) => row.id >= turn.row.id && row.id < prompt.row.id)
      .every(({ row }) => !hasInk(row)),
  )
  pause(turn.row, close.row, 1)
  pause(close.row, prompt.row, 1)
}

function farewell(ctx, views, game) {
  const [, hall, yard] = views[0].rooms
  confront(hall, ctx.r.pages)
  const saint = poses(hall, game, 'e2650', [
    [1088, 1248, 0, 0],
    [1088, 1248, 2, 6],
    ...walkPoses(28, 1088, 1248, -8, -4, 1),
  ])
  const turns = poses(
    hall,
    game,
    'e2651',
    [3, 1, 3, 2, 1, 3, 0].map((d) => [1024, 1232, d, d * 3]),
  )
  const master = poses(yard, game, 'e2648', [
    [896, 1408, 2, 6],
    [896, 1408, 3, 9],
    [896, 1408, 0, 0],
    ...walkPoses(12, 896, 1408, -4, 2, 0),
    ...walkPoses(12, 848, 1432, -4, -2, 1),
  ])
  const lin = poses(
    yard,
    game,
    'e2649',
    [0, 6, 12, 18, 24, 32].map((dx) => [784 + dx, 1416 + dx / 2, 3, 3]),
  )
  beat(saint, 2, 23, 200)
  beat(saint, 24, 27, 200)
  beat(saint, 28, 29, 200)
  beat(master, 3, 14, 200)
  beat(master, 15, 22, 200)
  beat(master, 23, 26, 200)
  beat(lin, 1, 5)
  pause(turns[3], turns[4], 4)
  pause(turns[4], turns[5], 12)
  pause(master[1], master[2], 4)
  const departure = hall.find((v) => !v.pass.actors.get('e2650').visible)
  pause(saint[29], departure.row, 2)
  const pages = ctx.r.pages
  const quiet = []
  // Game only advances opcodes 0x11/0x7c on even world ticks for both
  // masters. Measure the entire pause from the first cleared submission.
  // Only L23120 and L23249 can open a new title on the last footstep.
  for (const [i, length, steps, title] of [
    [18, 44, saint.slice(2, 24), ['酒剑仙苦笑曰∶', 'spk.酒剑仙苦笑曰', 37]],
    [29, 9, saint.slice(24, 28)],
    [30, 11, saint.slice(28)],
    [34, 14, []],
    [35, 25, master.slice(3, 15)],
    [41, 16, master.slice(15, 23), ['酒剑仙∶', 'name.jiu-jianxian', 37]],
    [43, 10, master.slice(23)],
  ]) {
    const room = i < 31 ? hall : yard
    const tick = (row) => room.find((v) => v.row === row).pass.tick
    const part = room.filter(
      ({ row }) => row.id > pages[i].readyFrame && row.id <= pages[i + 1].readyFrame,
    )
    const first = part.find(({ row }) => !hasInk(row))
    const next = part.find(({ row }) => row.id > first.row.id && hasInk(row))
    assert(first && next)
    pause(first.row, next.row, length)
    const start = first.pass.tick
    if (game) {
      assert.equal(next.pass.tick, start + length)
      assert.deepEqual(
        steps.map(tick),
        steps.map((_, j) => start + 2 - (start % 2) + 2 * j),
      )
    }
    if (steps.length) {
      assert(steps[0].id >= first.row.id)
      const end = steps.at(-1)
      if (title && end === next.row) {
        assert.equal(end.slots.length, 1)
        const [slot] = end.slots
        assert.deepEqual(
          [slot.slot, slot.speaker, slot.portrait, slot.lines.join('')],
          ['bottom', title[game ? 0 : 1], title[2], ''],
        )
        silence(ctx.rows, steps[0], ctx.rows[ctx.rows.indexOf(end) - 1])
      } else {
        assert(end.id < next.row.id)
        silence(ctx.rows, steps[0], end)
      }
    }
    if (i === 30) {
      const delay = game ? 2 - (start % 2) : 2
      pause(first.row, saint[28], delay)
      pause(first.row, turns[6], 10)
      pause(departure.row, turns[6], 6 - delay)
      silence(ctx.rows, saint[28], turns[6])
      if (game) {
        const turn = ctx.story.causes.find((e) => e.phase === 'command' && e.ip === 23177)
        assert.equal(turn.tick, start + 10)
        assert.equal(departure.pass.tick, start + delay + 4)
      }
    }
    if (i === 34) silence(ctx.rows, master[1], master[2])
    if (i === 43) {
      // L23256 waits two ticks and L23257 starts Lin on the next.
      if (game) {
        const trigger = ctx.story.causes.find((e) => e.phase === 'command' && e.ip === 23257)
        assert.equal(trigger.tick, start + 2)
        assert.deepEqual(
          lin.slice(1).map(tick),
          Array.from({ length: 5 }, (_, j) => start + 3 + j),
        )
      }
      if (game && start % 2) {
        pause(master[23], lin[1], 2)
        assert.equal(lin[5], master[26])
      } else {
        pause(master[23], lin[1], 1)
        pause(lin[5], master[26], 1)
      }
    }
    quiet.push([first.row.id, next.row.id])
  }
  const reunited = yard.find((v) => !v.pass.actors.get('e2649').visible).row
  assert(reunited.id > pages.at(-1).readyFrame && !hasInk(reunited))
  const party = compact(yard, ({ row, pass }) =>
    partyAt(row, pass.actors.get('e2649').visible ? [2] : [2, 7]),
  )
  assert.deepEqual(party, [
    [[832, 1440, 'up']],
    [[832, 1440, 'left']],
    [
      [832, 1440, 'left'],
      [848, 1448, 'up'],
    ],
  ])
  return {
    quiet,
    saint: saint.map((q) => q.id),
    master: master.map((q) => q.id),
    lin: lin.map((q) => q.id),
  }
}

function parade(ctx, views) {
  if (!['early', 'locked'].includes(ctx.r.fragment.split('-')[1])) return
  const room = views[0].rooms.find((r) => r[0].row.world.scene === 's158')
  const points = compact(room, ({ row }) => leader(row).position).map(([x, y]) => [
    (x + 2 * y) / 32,
    (2 * y - x) / 32,
  ])
  const early = ctx.r.fragment === '122-early'
  const x = early ? 118 : 117
  const turn = points.findIndex(([u, v]) => u === x && v === 55)
  assert(turn >= 0)
  const rows = early
    ? [55, 56, 57, 56, 55, 56, 57, ...Array.from({ length: 20 }, (_, j) => 58 + j)]
    : [55, 56, 57]
  assert.deepEqual(
    points.slice(turn),
    rows.map((y) => [x, y]),
  )
  const poses = changeRows(room, ({ row }) => leader(row).position)
  for (const n of early ? [turn, turn + 4] : [turn]) {
    const a = poses[n + 1].row,
      b = poses[n + 2].row
    pause(a, b, 1)
    silence(ctx.rows, a, b)
    assert.deepEqual([leader(a).facing, leader(b).facing], ['down', 'down'])
  }
}

export function inspectActors(ctx, src, views, actors) {
  const game = ctx.r.engine === 'game'
  const details = {}
  const turns = []
  for (const [i, view] of views.entries()) {
    for (const room of view.rooms) {
      const scene = room[0].pass.scene
      // The independent pose checks bind each draw to the local engine.
      // Compare every change in direction or presence, including turns
      // between dialogue pages and off-camera states before an entrance.
      for (const id of actors.get(scene).keys()) {
        const direction = ({ pass }) => {
          const actor = pass.actors.get(id)
          return actor?.visible ? actor.facing : null
        }
        turns.push([
          scene,
          id,
          changeRows(room, direction).map((v) => [
            direction(v),
            i ? null : ctx.r.pages.filter((page) => page.readyFrame < v.row.id).length,
          ]),
        ])
      }
      for (const [id, def] of actors.get(scene)) {
        if (
          id === 'e2518' ||
          (i === 0 && src.name === 'farewell' && ['e2648', 'e2649', 'e2650'].includes(id))
        )
          continue
        for (const item of room) {
          const state = item.pass.actors.get(id)
          if (!state?.visible) continue
          const d = directions.indexOf(state.facing)
          const p = pixel(state.position, game)
          assert.deepEqual(
            p,
            id === 'e2648' ? [800, 1408] : [def.x, def.y],
            `fixed ${id} frame ${item.row.id}`,
          )
          if (def.id < 2656 || def.id > 2673)
            checkPose(item, game, id, p, d, d * def.nSpriteFrames + def.currentFrameNum)
        }
      }
      if (i === 0 && scene === 's155') details.summit = summit(room, game, ctx.original)
      if (i === 0 && scene === 's159' && src.name === 'hall')
        Object.assign(details, audience(room, ctx))
    }
  }
  visitFacing(ctx, src)
  if (src.name === 'farewell') Object.assign(details, farewell(ctx, views, game))
  parade(ctx, views)
  details.lampDraws = lamps(ctx, views, game)
  const path = views.flatMap((view, i) =>
    view.rooms.map((room) =>
      compact(room, ({ row, pass }) => {
        const solo =
          i === 0 &&
          src.name === 'farewell' &&
          pass.scene === 's158' &&
          pass.actors.get('e2649').visible
        return partyAt(row, solo ? [2] : [2, 7])
      }),
    ),
  )
  return { path, facingChanges: turns, ...details }
}
