import assert from 'node:assert/strict'
import { caveBeats, clocks } from './suzhou-cave-party.mjs'
import { destination } from './suzhou-city-paths.mjs'
import { cycle, settle } from './suzhou-party-clock.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { blackoutWindows, changeRows, leader } from './suzhou-world-draws.mjs'
import { partyAt } from './yangzhou-field-cast.mjs'

const drawing = (q, id) => q.row.cast.find((a) => a.id === id)
const elapsed = (a, b, ms, label) => {
  const actual = b.atMs - a.atMs
  assert(Math.abs(actual - ms) < 85, `${label} ${Math.round(actual)}ms, expected ${ms}`)
}
function physical(room, id) {
  return room.filter((q) => q.pass.actors.get(id)?.visible)
}
function fixed(room, id, game, position, dir, frame) {
  const on = physical(room, id)
  let count = 0
  for (const q of on) if (checkPose(q, game, id, position, dir, frame)) count++
  assert(count, `never shown ${id}`)
}
function child(source, after, start, game) {
  const id = 'e1834'
  const command = source.commands[20520]
  assert.deepEqual([command.opcode, destination(command.operands)], [16, [512, 480]])
  const shown = physical(after, id)
  assert.equal(shown[0], after[0])
  const steps = changeRows(shown, (q) => drawing(q, id).position)
  assert.equal(steps.length, 22, 'river child flee steps')
  const expected = []
  const open = after.indexOf(shown.at(-1))
  elapsed(start, after[open + 1].row, 2200, 'child exit')
  let k = 0
  for (const q of shown) {
    if (q === steps[k + 1]) k++
    const position = k === 21 ? [512, 480] : [384 + 6 * k, 416 + 3 * k]
    const dir = k ? 3 : 1,
      frame = dir * 3 + (k === 21 ? 0 : cycle[k % 4])
    assert(checkPose(q, game, id, position, dir, frame))
    if (q === steps[k]) {
      if (k) elapsed(start, q.row, k * 100, `child step ${k}`)
      expected.push([...position, dir, frame])
    }
  }
  return expected
}
function turning(sources, after, game, firstLine, recognition, line, next) {
  const id = 'e1838'
  const shown = physical(after, id),
    turns = changeRows(shown, (q) => drawing(q, id).facing)
  const commands = [20392, 20394, 20396, 20398, 20409, 20473, 20484]
  const dirs = [
    3,
    ...commands.map((ip) => {
      const op = sources.commands[ip]
      assert.deepEqual([op.opcode, op.operands[0]], [22, 1839])
      return op.operands[1]
    }),
  ]
  assert.equal(turns.length, dirs.length)
  let k = 0
  for (const q of shown) {
    if (q === turns[k + 1]) k++
    assert(checkPose(q, game, id, [336, 392], dirs[k], dirs[k]))
  }
  for (const [j, delay] of [800, 1300, 1900, 2300].entries())
    elapsed(recognition, turns[j + 1].row, delay, `looking around ${j}`)
  elapsed(turns[0].row, firstLine, 100, 'speaks on the bank')
  elapsed(recognition, line(3), 2500, 'the master speaks')
  elapsed(turns[5].row, line(5), 500, 'recognition')
  assert(turns[6].row.atMs <= line(17).atMs && turns[6].row.atMs > line(16).atMs)
  assert(turns[7].row.atMs <= line(19).atMs && turns[7].row.atMs > line(18).atMs)
  assert.equal(turns[6].row.id, next(16).id)
  assert.equal(turns[7].row.id, next(18).id)
  return dirs
}
// L20376..78 swap the leader and seed the trail without resetting its foot.
// The free movement ledger fixes that foot separately for both engines,
// including any stationary beats before asking to pull the man ashore.
function startingFoot(ctx, game) {
  const { story } = ctx
  const trigger = story.causes.find(
    (c) =>
      c.phase === 'command' && (game ? c.ip === 20360 : c.occurrence?.self?.entity === 'e1837'),
  )
  assert(trigger)
  const beats = caveBeats(story, game, [])
  const clock = clocks(story, game, beats)
  let phase = clock.phase,
    moves = 0
  for (const sceneVisit of beats.keys()) {
    for (const action of clock.actions({ sceneVisit })) {
      if (action.order >= trigger.order) break
      if (action.move) moves++
      phase = action.move ? (phase + 1) % 4 : settle(phase)
    }
  }
  assert.equal(moves, 280)
  // Reforge starts an interaction with its own idle gesture. The original
  // consumes the last stationary input beat in the movement clock above.
  return game ? phase : settle(phase)
}
function moveParty(ctx, game, after, start) {
  const move = after.filter((q) => q.row.atMs >= start.atMs)
  const stop = move.findIndex((q) => leader(q.row).facing === 'up')
  assert(stop > 0)
  const path = move.slice(0, stop)
  const poses = changeRows(path, (q) => leader(q.row).position)
  assert.equal(poses.length, 5, 'step toward the master')
  const phase = startingFoot(ctx, game)
  let n = 0
  for (const q of path) {
    if (q === poses[n + 1]) n++
    const d = Math.max(0, n - 2)
    assert.deepEqual(partyAt(q.row, [2, 7]), [
      [384 - 4 * n, 368 + 2 * n, 'down'],
      [400 - 4 * d, 360 + 2 * d, 'down'],
    ])
    const foot = n === 0 || n === 4 ? 0 : cycle[(phase + n) % 4]
    for (const actor of q.row.cast.filter((a) => a.id.startsWith('party')))
      assert.equal(actor.frame, foot, `${actor.id} step ${n} frame ${q.row.id}`)
    if (n && q === poses[n]) elapsed(start, q.row, 100 * n, `party step ${n}`)
  }
}
export function inspectBank(c, src, views, pages) {
  const game = c.r.engine === 'game'
  const room = views[0].rooms.at(-1)
  const cut = blackoutWindows(c.rows).at(-1)
  const before = room.filter((q) => q.row.id < c.rows[cut.from].id)
  const after = room.filter((q) => q.row.id > c.rows[cut.end].id)
  fixed(before, 'e1834', game, [384, 464], 1, 3)
  fixed(before, 'e1835', game, [288, 384], 3, 3)
  fixed(before, 'e1836', game, [352, 400], 0, 0)
  fixed(before, 'e1837', game, [320, 448], 0, 0)
  fixed(after, 'e1814', game, [320, 352], 3, 3)
  fixed(after, 'e1815', game, [352, 336], 3, 3)
  fixed(after, 'e1837', game, [336, 392], 0, 0)
  const lying = physical(after, 'e1837')
  const upright = physical(after, 'e1838')
  assert.equal(lying[0], after[0])
  assert.equal(after.indexOf(lying.at(-1)) + 1, after.indexOf(upright[0]))
  elapsed(after[0].row, upright[0].row, 1500, 'on shore')
  const page = (i) => pages[i].frame
  const next = (i) => after.find((q) => q.row.id > page(i) && !q.row.slots.length).row
  // A second submission of the complete old page can fall between its
  // sample and the delivered key. Only the confirmed edge advances it.
  const line = (i) => {
    const previous = pages[i - 1]
    const row = after.find(
      (q) =>
        q.row.atMs >= previous.confirmedAtMs && q.row.id > previous.frame && q.row.slots.length,
    )?.row
    assert(row && row.id <= page(i), `missing opening of page ${i}`)
    if (!game)
      assert.deepEqual(
        row.slots.map((slot) => slot.ids),
        [pages[i].ids],
      )
    return row
  }
  const recognition = next(2)
  const childPath = child(src, after, recognition, game)
  const headings = turning(src, after, game, line(1), recognition, line, next)
  moveParty(c, game, after, after.find((q) => q.row.id === page(3)).row)
  const looking = changeRows(after, (q) => leader(q.row).facing)
  assert.deepEqual(
    looking.map((q) => leader(q.row).facing),
    ['down', 'up', 'down'],
  )
  assert.equal(looking[1].row.id, next(14).id)
  assert.equal(looking[2].row.id, next(16).id)
  // L20465, L20475 and L20485 redraw the changed cast before the next speech.
  for (const i of [14, 16, 18]) elapsed(next(i), line(i + 1), 100, 'turn before speech')
  elapsed(next(15), line(16), 800, 'speaks after the turn')
  for (const reload of views.slice(1)) fixed(reload.rooms[0], 'e1838', game, [336, 392], 2, 2)
  return { childPath, headings }
}
