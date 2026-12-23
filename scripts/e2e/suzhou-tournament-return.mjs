import assert from 'node:assert/strict'
import { hasInk } from './story-world-frames.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { at, cue, drawn, script, track } from './suzhou-tournament-stage.mjs'
import { escort, leader } from './suzhou-world-draws.mjs'

// L_7788-7793 move two spectators when the challenger lands. Both
// are clipped at impact, so the painted rows alone cannot date the move.
export function crowd(rows, stage, hit, commands) {
  const raw = script(commands)
  for (const [id, ip, x, y] of [
    ['e559', 7790, 1216, 752],
    ['e566', 7792, 1232, 760],
  ]) {
    const [target, dx, dy] = raw(ip, 0x7d)
    assert.equal(target, Number(id.slice(1)) + 1)
    let returned = false
    for (const row of rows) {
      const moved = row.id >= hit.id
      const pose = moved ? at(x + dx, y + dy, 'down', 0) : at(x, y, 'left', 1)
      assert.deepEqual(stage.native(row, id), pose.slice(0, 3), `bystander ${id} at ${row.id}`)
      if (drawn(row, id)) {
        assert.deepEqual(drawn(row, id), pose, `wrong bystander ${id} at ${row.id}`)
        returned ||= moved
      }
    }
    assert(returned, `never saw displaced ${id}`)
  }
}

export function announcement(rows, stage, contest, commands) {
  const raw = script(commands)
  const { flight, lift } = contest
  assert(!hasInk(rows[0]), 'stale ink on battle return')
  const father = track(
    'Lin Tiannan',
    rows,
    (r) => drawn(r, 'e551'),
    [3, 0, 1, 2].map((f) => cue([1024, 688, ['down', 'left', 'up', 'right'][f], f])),
  )
  const plan = [cue(at(1104, 696, 'left'))]
  for (const [ip, beats] of [
    [8041],
    [8043, 4],
    [8045, 4],
    [8047, 4],
    [8074],
    [8076, 4],
    [8078, 3],
  ]) {
    const [dir] = raw(ip, 0x15)
    plan.push(cue(at(1104, 696, ['down', 'left', 'up', 'right'][dir]), beats))
  }
  // L_8086 advances gestures at speed two. The final landing is still
  // facing left for the redraw at L_8087, before the 0x15 turn.
  for (let i = 1; i <= 12; i++) {
    const frame = 3 + cycle[(i + (lift === 5 ? 2 : 0)) % 4]
    plan.push(cue(at(1104 - 4 * i, 696 - 2 * i, 'left', frame), i > 1 ? 1 : undefined))
  }
  plan.push(
    cue(at(1056, 672, 'down'), 1),
    cue(at(1056, 672, 'left'), 4),
    cue(at(1056, 672, 'down')),
  )
  const li = track('walk to Lin Tiannan', rows, (r) => drawn(r), plan)
  const [, dx, dy] = raw(9032, 0x6c)
  // First turn at L_9031. L_9032 then runs through the last visible
  // step and the clipped tail. L_8080 hides her before the next redraw.
  const path = [cue([1064, 676, 'right']), cue([1064, 676, 'down']), cue([1064, 676, 'left'])]
  for (let i = 1; i <= 22; i++) path.push(cue([1064 + dx * i, 676 + dy * i, 'left'], 1))
  path.push(cue(null, 1))
  const lin = track('Lin leaves stage', rows, (r) => stage.native(r, 'e548'), path)
  for (const [other, step] of [
    [father[2], 8],
    [li[5], 10],
    [li[6], 14],
    [li[7], 17],
  ])
    assert.equal(other.id, lin[2 + step].id, `wrong reaction to Lin step ${step}`)
  let index = 0
  for (const row of rows) {
    while (lin[index + 1]?.id <= row.id) index++
    const yue = drawn(row, 'e548')
    if (yue) {
      const f = index === 0 ? 9 : index === 1 ? 0 : 3 + cycle[(index - 2) % 4]
      assert.deepEqual(yue, [...path[index].value, f], `wrong retreat stride at ${row.id}`)
    }
    const hero = leader(row)
    const [x, y] = hero.position
    assert.deepEqual(
      [hero.asset, ...row.world.camera],
      [2, x - 176, y - 120],
      `battle return at ${row.id}`,
    )
    assert(!drawn(row, escort) && !stage.native(row, 'e547'), `wrong party or Lin at ${row.id}`)
    assert.deepEqual(stage.native(row, 'e549'), flight.fallen.slice(0, 3))
    assert.deepEqual(stage.native(row, 'e550'), [1216, 752, 'left'])
    if (drawn(row, 'e549')) assert.deepEqual(drawn(row, 'e549'), flight.fallen)
    if (drawn(row, 'e550')) assert.deepEqual(drawn(row, 'e550'), at(1216, 752, 'left'))
  }
  return { li, lin, father }
}
