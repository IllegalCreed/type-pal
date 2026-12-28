import assert from 'node:assert/strict'
import { cycle } from './suzhou-party-clock.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { blackoutWindows, changeRows } from './suzhou-world-draws.mjs'
import { actorDraws } from './yangzhou-field-cast.mjs'

// All three changes are exchanges: the foot of the bed is occupied
// before the cut, a separate drinking pose is used behind the curtain,
// and the maid replaces it only after the exchange with Liu.
export function bedside(ctx) {
  const { rows, r } = ctx
  const page = (n) => r.pages[n - 1].readyFrame
  const first = (id) => rows.find((q) => q.cast.some((a) => a.id === id))?.id
  const curtain = blackoutWindows(rows).at(-1)
  const seated = rows[curtain.end + 1].id
  const approach = first('e2206'),
    rise = first('e2207')
  const join = rows.find(
    (q) => q.id > page(29) && q.cast.some((a) => a.id === 'party-member-1'),
  )?.id
  assert(approach > page(8) && approach < page(9) && page(9) < seated && seated < page(10))
  assert(rise > page(21) && rise < page(22) && join > page(29))
  return (id, row, _pass, fresh) => {
    const n = fresh ? Infinity : row.id
    switch (id) {
      case 'e2206':
        return n >= approach && n < seated
      case 'e2207':
        return n >= rise
      case 'e2208':
        return n < seated
      case 'e2209':
        return n >= seated
      case 'e2210':
        return n >= seated && n < rise
      case 'e2211':
        return n >= seated && n < join
    }
  }
}

function approach(ctx, room) {
  const game = ctx.r.engine === 'game'
  const visible = room.filter((v) => v.pass.actors.get('e2206').visible)
  const changes = changeRows(visible, (v) => v.row.cast.find((a) => a.id === 'e2206'))
  const start = changes[0].row.atMs
  // L17343 is a half-rate 0x7c, followed by the turn and 0x82 runs.
  // L17365 yields 31 ticks. A later first half-step puts the last
  // 0x82 after the text, behind the blackout without a new world draw.
  const delay = game
    ? ctx.story.causes.find(
        (c) => c.actor === 2206 && c.ip === 17343 && c.phase === 'command' && c.tick % 2 === 0,
      ).tick - changes[0].pass.tick
    : 1
  assert([1, 2].includes(delay))
  const plan = [[832, 704, 1, 3, 0]]
  for (let n = 1; n <= 8; n++)
    plan.push([832 - 8 * n, 704 - 4 * n, 1, 3 + cycle[n % 4], delay + 2 * n - 2])
  plan.push([768, 672, 2, 6, delay + 15])
  for (let n = 1; n <= 10; n++)
    plan.push([768 + 16 * n, 672 - 8 * n, 2, 6 + cycle[n % 4], delay + 18 + n])
  plan.push([912, 584, 1, 4, delay + 29])
  if (delay === 1) plan.push([896, 576, 1, 3, 31])
  assert.equal(changes.length, plan.length, 'medicine poses')
  let i = 0
  for (const v of visible) {
    if (changes[i + 1] === v) i++
    const [x, y, d, f, t] = plan[i]
    assert(checkPose(v, game, 'e2206', [x, y], d, f))
    const dt = changes[i].row.atMs - start
    assert(Math.abs(dt - 100 * t) < 90, `medicine step ${i} at ${dt} ms`)
  }
  return { delay, plan }
}
function checkSequence(room, id, x, y, frames) {
  const expected = frames.map(([f, dir = 'down']) => [x, y, dir, f])
  assert.deepEqual(actorDraws(room, id), expected, id)
}
export function bedActors(ctx, room) {
  const walk = approach(ctx, room)
  checkSequence(room, 'e2208', 880, 568, [[0]])
  checkSequence(room, 'e2209', 912, 552, [[2], [1], [0]])
  checkSequence(room, 'e2210', 912, 584, [[0], [1], [0], [1], [0]])
  checkSequence(room, 'e2211', 864, 560, [[3, 'right']])
  const turns = [[3, 'left'], [0], [3, 'left'], [0]]
  const game = ctx.r.engine === 'game'
  // L17487 hands her back to L35636. Game's next free update
  // may be just after the end marker; the native reload owes left.
  const join = room.find(
    (v) =>
      v.row.id > ctx.r.pages.at(-1).readyFrame && v.row.cast.some((a) => a.id === 'party-member-1'),
  )
  if (!game || join.pass.actors.get('e2207').facing === 'left') turns.push([3, 'left'])
  checkSequence(room, 'e2207', 912, 568, turns)
  const drinks = changeRows(
    room.filter((v) => v.pass.actors.get('e2210').visible),
    (v) => v.row.cast.find((a) => a.id === 'e2210').frame,
  )
  for (const [i, n] of [6, 4, 8].entries()) {
    const ms = drinks[i + 2].row.atMs - drinks[i + 1].row.atMs
    assert(Math.abs(ms - n * 100) < 90, `drinking beat ${i}: ${ms}`)
  }
  return walk
}
