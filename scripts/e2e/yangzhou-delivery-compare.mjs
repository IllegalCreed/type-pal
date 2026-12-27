import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { sprite } from './story-world-frames.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { changeRows, compact } from './suzhou-world-draws.mjs'
import { verifyMerchantBag } from './yangzhou-bag-compare.mjs'
import { delivery } from './yangzhou-delivery.mjs'
import { actorDraws, partyAt } from './yangzhou-field-cast.mjs'
import { morningInn, verifyMerchantEntry } from './yangzhou-laments-compare.mjs'
import { changesFor } from './yangzhou-night-compare.mjs'

function merchantExit(room) {
  const poses = actorDraws(room, 'e1782')
  const expected = [
    [1408, 400, 'down', 0],
    [1402, 397, 'left', 4],
    [1392, 392, 'left', 3],
    [1398, 395, 'right', 10],
    [1408, 400, 'right', 9],
    [1408, 400, 'down', 0],
    [1408, 400, 'left', 3],
    [1402, 397, 'left', 4],
    [1392, 392, 'left', 3],
  ]
  for (let i = 1; i <= 18; i++) {
    const step = i === 18 ? 112 : 6 * i
    expected.push([1392 - step, 392 + step / 2, 'down', [0, 1, 0, 2][i % 4]])
  }
  assert.deepEqual(poses, expected)
  const leaving = room
    .slice(
      room.findIndex(
        ({ row }) =>
          sprite(row, 'e1782')?.frame === 3 && sprite(row, 'e1782')?.position[0] === 1408,
      ),
    )
    .map((q) => q.row)
  const ticks = new Map(room.map(({ row, pass }) => [row.id, pass.tick]))
  const at = leaving[0].atMs
  const check = (q, ms) => {
    assert(q, `missing merchant exit draw at ${ms} ms`)
    // L14134 and L14135 each yield once. A seventh-tick stride
    // can still fall near 600 ms if the first beat was already due.
    assert.equal(
      ticks.get(q.id) - ticks.get(leaving[0].id),
      ms / 100,
      `merchant exit world beat at ${q.id}`,
    )
    assert(
      Math.abs(q.atMs - at - ms) < 85,
      `merchant exit at ${q.id} expected ${ms} ms, got ${q.atMs - at}`,
    )
  }
  const beats = changeRows(leaving, (q) => sprite(q, 'e1782')?.position ?? null)
  assert.equal(beats.length, 22)
  for (const [i, row] of beats.entries()) check(row, (i + (i < 3 ? 0 : 3)) * 100)
  check(
    leaving.find((q) => !sprite(q, 'e1783')),
    300,
  )
  for (const [i, id] of ['party', 'party-member-1'].entries()) {
    const turns = changeRows(leaving, (q) => sprite(q, id).facing)
    assert.deepEqual(
      turns.map((q) => sprite(q, id).facing),
      ['up', 'down'],
    )
    check(turns[1], 1300 + 200 * i)
  }
  return poses
}
function exchange(ctx, _source, views, _actors, pages, receipt) {
  const [inn, room] = views[0].rooms
  verifyMerchantEntry(inn)
  const { r, story, steps } = ctx
  const game = r.engine === 'game'
  assert.deepEqual(r.before, r.bag.before)
  assert.deepEqual(r.after, r.bag.after)
  const calls = interactiveRuns(story, game)
  assert.deepEqual(
    calls.map((c) => (game ? [c.actor, c.ip] : [c.author?.entity, c.stage])),
    game
      ? [
          [1730, 35655],
          [1751, 13359],
          [1728, 13115],
          [null, 39715],
          [1782, 14063],
        ]
      : [
          ['e1730', 'initial'],
          ['e1751', 'initial'],
          ['e1728', 'initial'],
          ['e1782', 'main'],
        ],
  )
  const [door, key] = [...steps.delivered][0]
  assert.deepEqual(
    [door.reason, door.key],
    ['open both leaves of the merchant room door', game ? 'Space' : 'Enter'],
  )
  assert(
    steps.walks[1].at(-1).order < key.order &&
      key.order < calls[1].order &&
      calls[1].order < steps.walks[2][0].order,
  )
  const team = views.flatMap((v) => v.rooms.map((part) => compact(part, ({ row }) => partyAt(row))))
  assert.deepEqual(
    receipt.pages.map((p) => p.ids),
    pages.map((p) => p.ids),
  )
  const poses = merchantExit(room)
  return {
    shared: { team, poses, ...receipt.shared },
    menu: receipt.merchant,
    parcelFrames: receipt.witnesses,
  }
}
export function inspectDelivery(ctx, source) {
  const result = inspectScene(ctx, source, {
    interactions: verifyMerchantBag,
    lengths: [32, 40, 2, 3, ...(ctx.fresh ? [1] : [])],
    contacts: [
      ['s093', 'e1730', [61, 30, 0]],
      ['s093', 'e1751', [71, 8, 0]],
      ['s093', 'e1728', [71, 6, 0]],
      ...(ctx.r.engine === 'game' ? [['s097', 'e1782', [69, -18, 0]]] : []),
    ],
    track: 54,
    ports: [13115],
    transferLegs: [2],
    active: changesFor(ctx, { e1782: [true, false], e1783: [false, true, false] }, morningInn),
    special: exchange,
  })
  const { witnesses, parcelFrames } = result.side
  const control = witnesses.pop()
  witnesses.push(...parcelFrames)
  witnesses.sort((a, b) => a.frame - b.frame)
  witnesses.push(control)
  return result
}
export async function compareDelivery(game, reforge) {
  return compareSide(game, reforge, await sideSource(delivery, [[14063, 14126]]), inspectDelivery)
}
