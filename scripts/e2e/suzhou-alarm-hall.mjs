import assert from 'node:assert/strict'
import { destination, quadrant } from './suzhou-city-paths.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { cue, script, track } from './suzhou-tournament-stage.mjs'
import { directions, leader, pixel } from './suzhou-world-draws.mjs'

// PAL 0x10 consumes one 6x3 step per world tick. A remainder smaller
// than another step is included in the landing, which resets the gait.
function walk(raw, plan, ip, count) {
  const [tx, ty] = destination(raw(ip, 0x10))
  let [x, y] = plan.at(-1).value
  for (let i = 1; i <= count; i++) {
    const dx = tx - x,
      dy = ty - y,
      dir = quadrant(dx, dy)
    assert(Math.abs(dx) === Math.abs(dy) * 2 && dy !== 0)
    const end = Math.abs(dy) < 6
    x = end ? tx : x + 6 * Math.sign(dx)
    y = end ? ty : y + 3 * Math.sign(dy)
    plan.push(cue([x, y, dir, dir * 3 + (end ? 0 : cycle[i % 4])], 1))
  }
}

// Use native positions for the clipped prefix and exit. A missing or
// delayed paint during a step still fails independently of the actor tap.
function score(config, rows, passes, id, plan) {
  const changes = track(
    id,
    rows,
    (row) => {
      const s = passes.get(row).actors.get(id)
      return s.visible ? [...pixel(s.position, config.game), s.facing] : null
    },
    plan.map(({ value, beats }) =>
      cue(value ? [value[0], value[1], directions[value[2]]] : null, beats),
    ),
  )
  let i = 0
  for (const row of rows) {
    if (row === changes[i + 1]) i++
    const pose = plan[i].value
    if (pose)
      checkPose({ row, pass: passes.get(row) }, config.game, id, pose.slice(0, 2), pose[2], pose[3])
  }
  return changes
}

// The exit waiter sees the first omitted sprite. The subsequent idle
// marker may sample a later refresh of that very same native submission.
function clippedExit({ report, story }, rows, passes, first) {
  const tail = rows.slice(rows.indexOf(first))
  const origin = passes.get(first)
  const exited = story.events.find(
    (e) => e.kind === 'actor-render' && e.id === 'e575' && e.renderId === origin.renderId,
  )
  assert(exited?.state.drawStatus === 'not-drawn', 'missing first clipped steward')
  assert.equal(rows.at(-1).id, report.markers.end.frameId, 'missing steward end marker')
  for (const [i, row] of tail.entries()) {
    const pass = passes.get(row)
    assert(
      pass.renderId === origin.renderId + i &&
        pass.renderId <= exited.throughRenderId &&
        pass.tick === origin.tick,
      'extra world step after steward exit',
    )
    assert(
      row.id === first.id + i && !row.slots.length && !row.marks.length && !row.fading,
      'interrupted steward exit',
    )
    assert.deepEqual(
      [row.world, row.pixels],
      [first.world, first.pixels],
      'changed steward exit picture',
    )
  }
}

export function alarmHall(config, rows, passes, pages, talk, fade) {
  const { commands, story, game } = config
  const raw = script(commands)
  const run = (id, plan) => score(config, rows, passes, id, plan)
  const touched = rows.find((r) => passes.get(r).order > talk.contact)
  const released = rows.find((r) => passes.get(r).order > talk.stop)
  const between = (n, row) =>
    assert(pages[n].frame < row.id && row.id <= pages[n + 1].frame, `cue after page ${n}`)
  const [actor, dx, dy] = raw(8623, 0x7d)
  const father = config.scenes.s034.eventObjects.find((a) => a.id === actor - 1)
  const turns = run(
    'e573',
    [raw(8622, 0x16)[1], 0, raw(8698, 15)[0], raw(8703, 15)[0]].map((dir) =>
      cue([father.x + dx, father.y + dy, dir, dir]),
    ),
  )
  assert.equal(turns[1].id, touched.id, 'father must greet Li on contact')
  between(31, turns[2])
  between(32, turns[3])
  const guest = run('e574', [cue([1184, 1264, 1, 3]), cue(null)])
  assert.equal(guest[1].id, fade.firstLight, 'fortune teller exit')
  between(34, guest[1])
  for (const [id, ip, width] of [
    ['e577', 8629, 3],
    ['e578', 8630, 1],
  ]) {
    const [, x, y] = raw(ip, 0x13)
    const call = story.causes.find(
      (c) =>
        c.phase === 'command' &&
        (game
          ? c.channel === 'auto' && c.actor === Number(id.slice(1))
          : c.occurrence?.self?.entity === id && c.occurrence.timing === 'auto'),
    )
    const faces = run(id, [cue([x, y, 3, 3 * width]), cue([x, y, 0, 0])])
    assert.equal(
      faces[1].id,
      rows.find((r) => passes.get(r).order > call.order).id,
      `attendant auto-facing ${id}`,
    )
  }
  const wait = raw(8735, 9)[0],
    total = wait + raw(8737, 9)[0]
  const maid = [cue(null), cue([992, 1280, 3, 9])]
  walk(raw, maid, 9105, 8)
  walk(raw, maid, 9106, 10)
  walk(raw, maid, 9108, 2)
  maid.push(cue([1088, 1264, raw(9109, 15)[0], 9], 1))
  maid[2].beats = undefined
  maid[total + 2].beats = undefined
  maid[20].beats = 1 + raw(9107, 9)[0]
  const winter = run('e581', maid)
  between(36, winter[1])
  between(37, winter[2])
  between(37, winter[total + 1])
  for (const row of rows.filter((r) => r.id >= touched.id)) {
    const li = leader(row),
      down = row.id >= winter[wait + 1].id
    assert.deepEqual(
      [li.position, li.facing, li.frame],
      [[1120, 1264], down ? 'down' : 'up', down ? 0 : 6],
      `wrong alarm turn at ${row.id}`,
    )
    if (row.id >= winter[2].id && row.id < winter[total + 1].id)
      assert(!row.slots.length && !row.marks.length, `ink during alarm run ${row.id}`)
  }
  const [, sx, sy] = raw(8625, 0x13)
  const steward = [cue([sx, sy, 3, 9]), cue([sx, sy, raw(8751, 0x16)[1], 6])]
  walk(raw, steward, raw(8756, 0x24)[1], 16)
  walk(raw, steward, 9028, 10)
  steward[2].beats = undefined
  const lin = run('e575', steward)
  between(40, lin[1])
  assert(pages[41].frame < released.id && released.id < lin[2].id, 'departure before control')
  assert.equal(lin[2].id, winter[total + 2].id, 'staggered alarm exits')
  clippedExit(config, rows, passes, lin.at(-1))
  return {
    witnesses: [
      ['winter-entrance', winter[1]],
      ['turn-to-winter', winter[wait + 1]],
      ['alarm-release', released],
      ['steward-departure', lin[2]],
    ].map(([id, row]) => ({ id, frame: row.id })),
  }
}
