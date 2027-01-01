import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { pixel } from './suzhou-world-draws.mjs'

// L27070–83. The two composite paths change speed after their first
// destination. A slow attempt is eligible when (object number + 1) XOR
// frameNum is odd. Reforge authors this stagger relative to the reveal.
const lanes = [
  [2909, 21, 0],
  [2910, 16, 24],
  [2911, 26, 8],
  [2912, 0, 32],
  [2913, 0, 20],
]
function cadence([n, normal, slow], origin) {
  const first = normal + 1
  const delay = (origin + first + n) % 2
  const beats = [
    0,
    ...Array.from({ length: normal }, (_, i) => i + 1),
    ...Array.from({ length: slow }, (_, i) => first + delay + i * 2),
  ]
  if (n === 2911) beats.push(beats.at(-1) + 1) // L27078 turns back after landing
  return beats
}

function lane(window, game, laneSpec, reveal) {
  const [n] = laneSpec
  const id = `e${n}`
  const origin = game ? reveal : 1
  const expected = cadence(laneSpec, origin)
  const changes = []
  let lastTick
  for (const { pass, row } of window) {
    const actor = pass.actors.get(id)
    assert(actor.visible)
    const drawn = row.cast.find((a) => a.id === id)
    const pose = [
      ...pixel(actor.position, game),
      actor.facing,
      actor.drawStatus,
      actor.frame,
      drawn?.asset,
      drawn?.frame,
    ]
    const repeated = lastTick === pass.tick
    lastTick = pass.tick
    if (equal(changes.at(-1)?.pose, pose)) continue
    assert(!repeated, `staggered paints within a village beat ${id} at ${pass.tick}`)
    changes.push({ at: pass.tick - reveal, pose, drawn })
  }
  assert.deepEqual(
    changes.map((x) => x.at),
    expected,
    `village gait ${id}`,
  )
  for (const [i, { pose }] of changes.entries()) {
    if (!i) continue
    const turn = n === 2911 && i === changes.length - 1
    assert.equal(equal(pose.slice(0, 2), changes[i - 1].pose.slice(0, 2)), turn)
    if (turn) assert.equal(pose[2], 'down')
  }
  return { id, changes, beats: cadence(laneSpec, 1) }
}

// Keep the original draws for all page checks. Only after checking every
// actor against its native clock, pair the same numbered strides for the
// combined cast comparison, including entry into and exit from the viewport.
export function inspectApproach(room, game, aligned) {
  const first = room.findIndex(({ pass }) => pass.actors.get('e2912').visible)
  assert(first > 0)
  const reveal = room[first].pass.tick
  for (const [n] of lanes)
    assert.equal(
      room.findIndex(({ pass }) => pass.actors.get(`e${n}`).visible),
      first,
    )
  const window = room.slice(first).filter(({ pass }) => pass.tick - reveal <= 65)
  assert.deepEqual(
    [...new Set(window.map(({ pass }) => pass.tick - reveal))],
    Array.from({ length: 66 }, (_, i) => i),
  )
  const paths = lanes.map((spec) => lane(window, game, spec, reveal))
  if (game && reveal % 2 === 0) {
    for (const { pass, row } of window) {
      const cast = new Map(row.cast.map((a) => [a.id, a]))
      for (const { id, changes, beats } of paths) {
        const i = beats.findLastIndex((t) => t <= pass.tick - reveal)
        const { drawn } = changes[i]
        if (drawn) cast.set(id, drawn)
        else cast.delete(id)
      }
      aligned.set(row, [...cast.values()])
    }
  }
  return paths.map(({ id, changes }) => [id, changes.map((c) => c.pose)])
}
