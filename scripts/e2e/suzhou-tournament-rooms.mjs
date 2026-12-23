import assert from 'node:assert/strict'
import { hasInk } from './story-world-frames.mjs'
import { cycle, restoredStride } from './suzhou-party-clock.mjs'
import { at, beat, cue, drawn, script, track } from './suzhou-tournament-stage.mjs'
import { escort, leader, renderPasses } from './suzhou-world-draws.mjs'

function turns(rows, id, x, y, sequence, width = 3) {
  const dirs = ['down', 'left', 'up', 'right']
  const plan = sequence.map(([d, n]) => cue(at(x, y, dirs[d], d * width), n))
  return track(id, rows, (r) => drawn(r, id), plan)
}

export function hall(rows, commands, timing) {
  const raw = script(commands)
  const li = turns(rows, 'party', 1232, 1240, [[0], [3], [0], [1], [0]])
  const ling = turns(rows, 'e572', 1216, 1216, [[3], [0], [3, raw(8378, 9)[0]], [0], [3]])
  const father = turns(rows, 'e573', 1184, 1264, [[2], [3], [2], [3, raw(8303, 9)[0]], [2], [1]], 1)
  // L_8454 snaps to the target in the last step. L_8456 is allowed
  // only during two timed waits, interrupted by Li calling him back.
  assert.deepEqual(raw(8454, 0x10), [38, 80, 1])
  assert.deepEqual(raw(8456, 0x7c), [42, 84, 1])
  const plan = [cue(null), cue(at(1344, 1344, 'left'))]
  for (let i = 1; i <= 17; i++)
    plan.push(cue(at(1344 - 6 * i, 1344 - 3 * i, 'left', 3 + cycle[i % 4]), 1))
  plan.push(cue(at(1232, 1288, 'left'), 1), cue(at(1232, 1288, 'up')), cue(at(1232, 1288, 'left')))
  const hidden = timing?.hiddenLanding ?? false
  for (let i = 1; i <= 14 - Number(hidden); i++)
    plan.push(
      cue(
        at(1232 + 8 * i, 1288 + 4 * i, 'right', 9 + cycle[i % 4]),
        i === 1 || i === 5 ? undefined : 2,
      ),
    )
  plan.push(cue(null, hidden ? 2 : 1))
  const liu = track('guest hall Liu', rows, (r) => drawn(r, 'e576'), plan)
  const delay = timing?.delay ?? 0
  beat(liu[22], li[1], raw(8340, 9)[0] - 1 - delay)
  beat(liu.at(-1), father[4], raw(8348, 9)[0])
  const paused = rows.filter((r) => liu[25].id < r.id && r.id < liu[26].id && hasInk(r))
  assert(
    paused.length > 0 && paused.every((r) => leader(r).facing === 'right'),
    'Liu must stop during the call',
  )
  const order = [
    liu[1],
    liu[19],
    father[1],
    father[2],
    father[3],
    liu[20],
    liu[21],
    liu[22],
    li[1],
    liu.at(-1),
    father[4],
    li[2],
    ling[1],
    ling[2],
    li[3],
    li[4],
    ling[3],
    ling[4],
    father[5],
  ]
  for (let i = 1; i < order.length; i++)
    assert(order[i - 1].id < order[i].id, `wrong hall turn at ${order[i].id}`)
  return { li, ling, father, liu }
}

function maid(rows, id, x, y, count) {
  const plan = [cue(at(x, y, 'left'))]
  for (let i = 1; i <= count; i++) {
    const pose = at(x - 8 * i, y + 4 * i, 'down', cycle[i % 4])
    plan.push(cue(pose, i === 1 || i === 21 ? undefined : 2))
  }
  plan.push(cue(null, 1))
  return track(id, rows, (r) => drawn(r, id), plan)
}

export function chamber(rows, story, r, commands, timing) {
  const raw = script(commands)
  assert.deepEqual(raw(9043, 0x7c), [43, 73, 1])
  assert.equal(commands[9042].advance, true)
  const li = turns(rows, 'party', 1536, 1072, [[3], [0], [3, 8], [2, 4], [1, 1], [2, 8]])
  const first = maid(rows, 'e623', 1552, 1096, 20)
  const second = maid(rows, 'e624', 1568, 1088, 22)
  const delay = timing?.delay ?? 0
  for (let i = 1; i <= 20; i++) beat(first[i], second[i], 1)
  assert.equal(first.at(-1).id, second[20].id, 'front maid exits on the rear maid’s twentieth step')
  const cueEnd = rows.findIndex(hasInk)
  const cleared = rows.find((row, i) => i > cueEnd && !hasInk(row))
  assert(cueEnd > 0 && cleared)
  beat(cleared, first[1], 1 + delay)
  beat(cleared, li[1], raw(8467, 9)[0])
  const page = rows.filter((row) => row.id >= first[1].id && hasInk(row))
  assert(
    page.length && page.every((row) => row.id >= second[20].id && row.id < second[21].id),
    'maid moved during dialogue',
  )
  beat(second[20], page[0], 1 - delay)
  const control = r.markers.control
  const controls = story.events.filter((e) => e.kind === 'control' && e.atMs <= r.markers.end.atMs)
  const release = controls.filter((e) => e.state && e.atMs > r.markers.start.atMs)
  assert.equal(release.length, 1, 'missing or duplicate chamber release')
  const returned = release[0]
  assert.equal(returned.scene, 's038')
  assert.equal(controls.at(-1), returned, 'lost control after release')
  assert(controls.findLast((e) => e.atMs <= r.markers.start.atMs)?.state, 'missing initial control')
  assert(returned.atMs >= page.at(-1).atMs && returned.atMs <= control.atMs + 100)
  // Reforge resumes the short tail after one beat. PAL grants the next
  // eligible even tick to e624, regardless of the button's release phase.
  const delayAfterRelease = r.engine === 'game' && returned.tick % 2 === 0 ? 2 : 1
  beat({ atMs: returned.atMs, id: control.frameId }, second[21], delayAfterRelease)
  assert(control.frameId >= page.at(-1).id && control.frameId <= r.markers.end.frameId)
  assert(
    second[21].atMs >= returned.atMs && second.at(-1).id <= r.markers.end.frameId,
    'last maid did not finish after release',
  )
  assert(r.markers.end.atMs - control.atMs < 1000, 'late exit')
  return { li, first, second, control }
}

export function readback(rows, fresh, game) {
  const input = game ? 'commit:tickSceneInput' : 'commit:player.input'
  const move = fresh.events.find(
    (e) =>
      e.kind === 'actor' &&
      e.id === 'party' &&
      e.source === input &&
      e.before &&
      e.before.position[0] !== e.state.position[0],
  )
  const { lift, turns } = restoredStride(fresh, game, move)
  const pass = renderPasses(fresh)
  const idle = [...turns].find((t) => t > move.tick)
  let lifted = false
  for (const row of rows) {
    assert(!drawn(row, 'e623') && !drawn(row, 'e624') && !hasInk(row), `stale chamber at ${row.id}`)
    const tick = pass(row).tick
    lifted ||= tick === move.tick
    const frame = idle !== undefined && tick >= idle ? 3 : 3 + lift
    assert.deepEqual(
      drawn(row),
      tick < move.tick ? at(1536, 1072, 'up') : at(1520, 1064, 'left', frame),
      `east chamber readback at ${row.id}`,
    )
  }
  assert(lifted, 'restored step not drawn')
}

export function solo(rows) {
  for (const row of rows)
    assert(leader(row).asset === 2 && !drawn(row, escort), `wrong solo appearance at ${row.id}`)
}
