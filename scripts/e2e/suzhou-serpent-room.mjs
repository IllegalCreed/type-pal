import assert from 'node:assert/strict'
import { cycle } from './suzhou-party-clock.mjs'
import { steps } from './suzhou-serpent-patrol.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import { directions, leader, pixel } from './suzhou-world-draws.mjs'

export function delay(a, b, ticks, game, key) {
  if (game) assert.equal(b.pass.tick - a.pass.tick, ticks, key)
  else {
    const dt = b.pass.atMs - a.pass.atMs
    assert(Math.abs(dt - 100 * ticks) < 50, `${key}: ${ticks} beats took ${Math.round(dt)}ms`)
  }
}

// The world tap still includes the cast outside the viewport. Game
// records facing and foot but sometimes omits the frame of a culled NPC.
export function poses(views, game, id, spec) {
  const changed = []
  let index = -1
  for (const view of views) {
    const { row, pass } = view,
      s = pass.actors.get(id)
    assert(s, `missing ${id} at ${row.id}`)
    const [x, y] = pixel(s.position, game)
    const matches = (p) =>
      !p
        ? !s.visible
        : s.visible &&
          x === p[0][0] &&
          y === p[0][1] &&
          s.facing === directions[p[1]] &&
          ((game && s.frame == null) || (s.frame ?? s.viewportCull?.frame) === p[2])
    if (index < 0 || !matches(spec[index].pose)) {
      const cue = spec[++index],
        key = `${id} pose ${index} at ${row.id}`
      assert(cue, key)
      if (cue.beats) delay(changed.at(-1), view, cue.beats, game, key)
      changed.push(view)
    }
    const pose = spec[index].pose
    if (pose) checkPose(view, game, id, ...pose)
    else assert(!s.visible && !row.cast.some((a) => a.id === id), `unexpected ${id} at ${row.id}`)
  }
  assert.equal(changed.length, spec.length, `truncated ${id}`)
  return changed
}

export function cue(pose, beats) {
  return { pose, beats }
}
const stand = (p, d, beats) => cue([p, d, d * 3], beats)
function march(point, op, start) {
  const interval = op.opcode === 0x11 ? 2 : 1
  return steps(point, op).map((pose, i) => cue(pose, i ? interval : start))
}

function pursuit(config, views) {
  const { game, commands, story } = config
  const op = script(commands),
    start = [1120, 688],
    first = [1104, 696],
    point = [1072, 696]
  const enter = game && views[0].pass.tick % 2 ? 1 : 2
  const n = op(8989, 9)[0]
  const exit = []
  let [x, y] = point
  for (let i = 0; i < n; i++) {
    const [dx, dy] = i === 0 ? [-4, 2] : op(Math.min(9017 + i, 9021), 0x6c).slice(1)
    x += dx
    y += dy
    exit.push(cue([[x, y], 0, cycle[(i + 1) % 4]], i ? 1 : undefined))
  }
  const final = exit.pop()
  const run = poses(views, game, 'e616', [
    stand(start, 3),
    ...march(start, commands[9005], enter),
    stand(first, op(9006, 15)[0], 1),
    cue([first, 0, op(9007, 20)[0]], 1),
    stand(first, op(9011, 15)[0], op(9008, 9)[0] + op(9010, 9)[0] + 2),
    ...march(first, commands[9013], op(9012, 9)[0] + 2),
    ...march([1088, 688], commands[9014], 2),
    stand(point, op(9015, 15)[0], 1),
    ...[8869, 8942, 8945, 8962].map((ip, i) =>
      stand(point, op(ip, 22)[1], i === 2 ? 1 : undefined),
    ),
    ...exit,
    cue(null, 1),
  ])
  const [left, down, up] = run.slice(18, 21)
  assert.deepEqual(
    [left, down, up].map((v) => leader(v.row).position),
    [
      [1040, 696],
      [1024, 704],
      [928, 752],
    ],
    'Yueru did not follow Li',
  )
  delay(down, up, 7 + op(8961, 9)[0], game, 'Yueru turns after Li')
  // The eighteenth nudge and the hide are committed in the same beat.
  // The final foot must exist in the state log and never be drawn.
  const hidden = story.events.find(
    (e) => e.id === 'e616' && e.kind === 'actor' && e.before?.visible && !e.state.visible,
  )
  assert(hidden && hidden.order < run.at(-1).pass.order, 'late Yueru exit')
  assert.deepEqual(pixel(hidden.before.position, game), final.pose[0], 'missing hidden exit step')
  return run
}

function guests(config, views) {
  const { game, commands } = config
  const op = script(commands),
    door = [1328, 568]
  const maid = poses(views, game, 'e617', [
    cue(null),
    stand(door, 0, op(8861, 9)[0]),
    ...march(door, commands[9092], 1),
    ...march([1104, 680], commands[9094]),
    stand([1056, 656], op(9095, 15)[0], 1),
    stand([1056, 656], op(9096, 15)[0], 1),
  ])
  const firstTitle = views.find((v) => v.row.slots.length)
  const arrival = maid.find(
    (v) =>
      v.pass.actors.get('e617').visible &&
      pixel(v.pass.actors.get('e617').position, game)[0] === 1104,
  )
  assert(firstTitle && arrival, 'missing maid speaking position')
  delay(arrival, firstTitle, 2, game, 'e617 speech after arrival')
  const window = op(8878, 9)[0]
  const chief = [1200, 632],
    winter = [1216, 624]
  function pair(id, point, ip, lag, more = []) {
    const leg = march(point, commands[ip], lag)
    const opening = Math.floor((window - lag) / 2) + 1
    leg[opening].beats = undefined
    const changed = poses(views, game, id, [cue(null), stand(point, 0), ...leg, ...more])
    return { first: changed[1], resume: changed[opening + 2] }
  }
  const gate = views.find((v) => v.pass.actors.get('e618').visible)
  assert(gate, 'missing Lin Tiannan')
  const even = game && gate.pass.tick % 2 === 0
  const master = pair('e618', chief, 9098, even ? 2 : 1, [
    ...march([1104, 680], commands[9100]),
    stand([1088, 672], op(8973, 22)[1]),
  ])
  const aide = pair('e619', winter, 9103, op(9102, 9)[0] + (even ? 1 : 2))
  assert.equal(master.first, aide.first, 'staggered entrance')
  const depart = maid.at(-10),
    early = game && depart.pass.tick % 2 === 0
  const [together, later] = early ? [master, aide] : [aide, master]
  assert.equal(together.resume, depart, 'departures split')
  delay(depart, later.resume, 1, game, 'paired departure')
  return { maid, master }
}

export function brokenRoom(config, views) {
  const yueru = pursuit(config, views)
  const { maid, master } = guests(config, views)
  return {
    witnesses: [
      { id: 'lamp-lit', frame: yueru[6].row.id },
      { id: 'maid-entrance', frame: maid[1].row.id },
      { id: 'father-entrance', frame: master.first.row.id },
      { id: 'yueru-exit', frame: yueru.at(-1).row.id },
    ],
  }
}
