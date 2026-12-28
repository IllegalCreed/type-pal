import assert from 'node:assert/strict'
import { beat, poses, walkPoses } from './capital-motion.mjs'
import { hasInk } from './story-world-frames.mjs'
import { walkEvents } from './suzhou-city-paths.mjs'
import { changeRows, leader, member } from './suzhou-world-draws.mjs'

export function summitPresence(rows) {
  const pair = rows.find((q) => q.cast.some((a) => a.id === 'party-member-1'))
  const departure = rows.find((q) => !q.cast.some((a) => a.id === 'e2517'))
  assert(pair && departure && pair.id > departure.id)
  return (id, q) =>
    id === 'e2517' ? q.id < departure.id : id === 'e2519' ? q.id < pair.id : undefined
}

function aligned(a, b, ms) {
  assert(Math.abs(b.atMs - a.atMs - ms) < 90, `gate timing at ${b.id} after ${a.id}`)
}

export function summit(ctx, room, fresh) {
  const game = ctx.r.engine === 'game'
  const master = poses(room, game, 'e2517', [
    ...[2, 3, 0].map((d) => [1104, 1560, d, 3 * d]),
    ...walkPoses(10, 1104, 1560, 8, -4, 2),
  ])
  const turn = poses(
    room,
    game,
    'e2519',
    [2, 1, 3, 2, 3, 2, 3, 0, 3].map((d) => [1008, 1576, d, d]),
  )
  const frames = room.map((v) => v.row)
  const changes = changeRows(frames, (q) => leader(q).frame)
  const facing = [6, 9, 0, 3, 6, 3, 6, 3]
  assert.deepEqual(
    changes.map((q) => leader(q).frame),
    facing,
  )
  const player = frames.find((q) => q.cast.some((a) => a.id === 'party-member-1'))
  const gone = frames.find((q) => !q.cast.some((a) => a.id === 'e2517'))
  for (const q of frames) {
    assert.deepEqual(
      q.cast.filter((a) => member(a.id)).map((a) => [a.id, a.asset, a.position]),
      [
        ['party', 2, [1024, 1600]],
        ...(q.id < player.id ? [] : [['party-member-1', 7, [1040, 1608]]]),
      ],
    )
  }
  const lit = frames.find((q) => !q.fading)
  aligned(lit, master[1], 400)
  aligned(master[1], master[2], 200)
  beat(master, 3, 12, 200)
  aligned(master[12], gone, 100)
  const blank = (i) => frames.find((q) => q.id > ctx.r.pages[i].readyFrame && !hasInk(q))
  const off = blank(66)
  aligned(off, turn[5], 800)
  aligned(turn[5], turn[6], 800)
  const keys = [...ctx.steps.delivered].filter(([a]) => a.phase === 'flight').map(([, e]) => e)
  assert.equal(keys.length, 12)
  for (const [q, ms] of [
    [turn[1], 500],
    [changes[1], 700],
    [turn[2], 1100],
    [changes[2], 1300],
    [turn[3], 1700],
    [changes[3], 1700],
    [turn[4], 1900],
    [changes[4], 2500],
  ])
    aligned(blank(62), q, ms)
  if (game) {
    // The 0x7C walker uses odd world ticks, independent of key cadence.
    const moves = walkEvents(ctx.story, 'e2517')
    assert.equal(moves.length, 10)
    for (const [i, m] of moves.entries()) {
      assert.equal(m.tick % 2, 1)
      assert(Math.abs(m.atMs - master[3 + i].atMs) < 50)
    }
    assert([1, 2].includes(Math.round((master[3].atMs - off.atMs) / 100)))
  } else aligned(off, master[3], 100)
  assert(gone.atMs < keys[5].atMs && player.atMs >= keys[11].atMs)
  if (fresh)
    for (const { row, pass } of fresh) {
      assert(!pass.actors.get('e2517').visible && !pass.actors.get('e2519').visible)
      assert.deepEqual(
        row.cast.filter((a) => member(a.id)).map((a) => a.asset),
        [2, 7],
      )
    }
  return { actor: master.map((v) => v.id), turn: turn.map((v) => v.id), facing, free: player.id }
}
