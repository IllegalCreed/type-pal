import assert from 'node:assert/strict'
import { readStoneElderSources } from './boss-entrances/stone-elder-presentation.mjs'
import { cameraAt, compact } from './story-world-frames.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { changeRows, leader, member } from './suzhou-world-draws.mjs'

// L12677–12802: the leader is now Ling'er. The other two are scene actors,
// including when the rightmost casualty is outside the 320-pixel viewport.
export function elderAftermath(ctx, source, views, confirmations) {
  const { commands, scenes } = source
  const game = ctx.r.engine === 'game'
  const facts = readStoneElderSources(commands, scenes.s067, scenes.s077, 41432)
  const stationary = {
    ...facts.approach,
    ...facts.fallen,
    e1342: [138, [1344, 1040], 3],
  }
  const facing = { e1342: 1, e1343: 0, e1344: 3, e1345: 3, e1346: 0, e1347: 0 }
  const rows = views.map((v) => v.row)
  const point = [1232, 984]
  const origin = cameraAt(point)
  const pans = changeRows(rows, (q) => q.world.camera)
  const expected = [
    origin,
    ...facts.cameraTravel.map(([dx, dy]) => [origin[0] + dx, origin[1] + dy]),
  ]
  assert.deepEqual(
    pans.map((q) => q.world.camera),
    expected,
  )
  const turns = changeRows(rows, (q) => [leader(q).asset, leader(q).frame, leader(q).facing])
  const figures = turns.map((q) => {
    const a = leader(q)
    return [a.asset, a.frame, a.facing, confirmations.filter((c) => c.atMs <= q.atMs).length]
  })
  assert.deepEqual(figures, [
    [facts.injuredSprite, 0, 'down', 1],
    [facts.injuredSprite, 1, 'down', 1],
    [3, 3, 'left', 1],
    [3, 0, 'down', 2],
    [3, 9, 'right', 2],
    [3, 3, 'left', 4],
    [3, 0, 'down', 20],
  ])
  const timings = facts.fall.map((ms, i) => {
    const elapsed = turns[i + 1].atMs - turns[i].atMs
    assert(Math.abs(elapsed - ms) <= 65, `injury pose ${i}`)
    return elapsed
  })
  assert(Math.abs(turns[4].atMs - turns[3].atMs - 100) <= 65)
  const [dx, dy, n] = commands[12697].operands
  assert.deepEqual([dx, dy, n], [16, 8, 8])
  assert(turns[4].id < pans[1].id)
  for (let i = 1; i < pans.length; i++) {
    const ms = pans[i].atMs - (i === 1 ? turns[4] : pans[i - 1]).atMs
    if (i !== n + 1) assert(Math.abs(ms - 100) <= 65, `camera beat ${i}`)
  }
  const warning = ctx.r.pages[2]
  assert(warning.sampledFrame >= pans[n].id && warning.sampledFrame < pans[n + 1].id)
  assert(pans[n + 1].atMs >= confirmations[2].atMs && pans.at(-1).id <= ctx.r.pages[3].readyFrame)
  const witnesses = [
    ...turns.map((q, i) => ({ id: `linger-turn-${i}`, frame: q.id })),
    ...[1, n, n + 1, n * 2].map((i) => ({ id: `pan-${i}`, frame: pans[i].id })),
  ]
  const seen = new Set()
  for (const view of views) {
    const { row } = view
    assert.deepEqual(
      row.cast.filter((a) => member(a.id)).map((a) => a.id),
      ['party'],
    )
    assert.deepEqual(leader(row).position, point)
    for (const [id, [sprite, foot, frame]] of Object.entries(stationary)) {
      if (!checkPose(view, game, id, foot, facing[id], frame)) continue
      const actor = row.cast.find((a) => a.id === id)
      assert.equal(actor.asset, sprite)
      seen.add(id)
    }
  }
  assert.deepEqual(seen, new Set(Object.keys(stationary)))
  assert.deepEqual(compact(rows.map((q) => q.cast.some((a) => a.id === 'e1346'))), [
    false,
    true,
    false,
  ])
  return {
    shared: { figures, camera: expected, stationary },
    witnesses,
    receipts: { timings, frames: rows.length, pan: pans.map((q) => q.id) },
  }
}
