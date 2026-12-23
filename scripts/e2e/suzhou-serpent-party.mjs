import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { cycle, freeClock, settle } from './suzhou-party-clock.mjs'
import { cue, delay, poses } from './suzhou-serpent-room.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import { compact, directions, escort, leader, pixel } from './suzhou-world-draws.mjs'

const rear = (row) => row.cast.find((a) => a.id === escort)
const foot = (p, d = 0) => cue([p, d, d * 3])
const origins = [
  [1120, 1264, 0],
  [1520, 776, 1],
  [1088, 496, 0],
  [1056, 688, 0],
  [1616, 984, 0],
]
function partners(config, views, landings) {
  const { game, commands } = config
  const op = script(commands)
  const point = [704, 752],
    pursuit = []
  let [x, y] = point
  for (const [i, ip] of [8796, 8799, 8802, 8805].entries()) {
    const [, dx, dy] = op(ip, 0x6c)
    x += dx
    y += dy
    pursuit.push(cue([[x, y], 0, cycle[(i + 1) % 4]], 1))
  }
  const meet = poses(views[1], game, 'e596', [
    foot(point),
    foot(point, 2),
    foot(point, op(8790, 15)[0]),
    cue([point, op(8793, 15)[0], 0], 1),
    ...pursuit,
    cue(null),
  ])
  const chase = landings[1]
  for (let i = 2; i <= 7; i++) assert.equal(meet[i], chase[i + 1], 'Yueru missed a turn or step')
  assert.equal(meet.at(-1), chase[9], 'Yueru changed roles outside L_8826')
  const hill = [784, 888]
  const hillTurns = poses(views[4], game, 'e633', [
    foot(hill, 1),
    foot(hill),
    foot(hill, op(9250, 22)[1]),
    foot(hill, op(9255, 22)[1]),
    cue(null),
  ])
  assert.equal(
    hillTurns.at(-1),
    views[4].find((v) => leader(v.row).asset === 7),
    'leader handoff',
  )
  return [
    { id: 'garden-turn', frame: meet[2].row.id },
    { id: 'west-party', frame: chase[9].row.id },
    { id: 'wall-exit', frame: landings[3][0].row.id },
    { id: 'hillside-turn', frame: hillTurns[2].row.id },
  ]
}

function follower(row, scene, index, manual, steps, fore) {
  const back = rear(row)
  if (scene === 4 && fore.asset === 7) {
    assert.deepEqual(
      [back?.position, back?.asset, back?.facing, back?.frame],
      [[736, 928], 2, 'up', 6],
      `new partner at ${row.id}`,
    )
    return
  }
  const pair = scene === 2 || (scene === 1 && index >= manual + 10)
  if (!pair) {
    assert(!back, `early follower at ${row.id}`)
    return
  }
  let point,
    heading = 'down'
  if (scene === 2 && index < 3) point = [1104, 488]
  else {
    const base = steps[index - 2]
    point = base.pos.map((n, i) => 2 * n - steps[index - 1].pos[i])
    heading = base.face
  }
  assert.deepEqual(
    [back?.position, back?.asset, back?.facing, back?.frame],
    [point, 245, heading, 3 * directions.indexOf(heading) + (fore.frame % 3)],
    `Yueru trail at ${row.id}`,
  )
}

function plan(commands, room) {
  const ops =
    room === 1
      ? [
          8775, 8785, 8787, 8789, 8792, 8795, 8798, 8801, 8804, 8826, 8828, 8830, 8832, 8834, 8836,
          8838,
        ]
      : room === 3
        ? [8943, 8946, 8948, 8950, 8952, 8954, 8956, 8958]
        : []
  const op = script(commands)
  return ops.map((ip) => {
    const [dx, dy] = op(ip, 0x6e)
    if (room === 3) assert.deepEqual(op(ip + 1, 0x7f), [-dx, -dy, 0])
    return [dx, dy]
  })
}

// Derive the actual leading foot from the captured entry and each engine's
// free updates. The L_8766 proximity contact settles the current lift.
// Reforge retains the touch stride on direct transfers and across
// the battle return. Other scene changes reseed the formation.
export function serpentParty(config, rooms) {
  const { story, game, commands } = config
  let phase = suzhouEntry(story, game).stepFrame
  const clock = freeClock(story, game)
  const gait = [],
    landings = [],
    motion = []
  const resources = new Map(story.resources.map((e) => [e.order, e]))
  const manual = game ? 'commit:tickSceneInput' : 'commit:player.input'
  const moves = story.events.filter(
    (e) =>
      e.kind === 'actor' &&
      e.id === 'party' &&
      e.before &&
      !equal(e.state.position, e.before.position),
  )
  for (const [n, views] of rooms.entries()) {
    const first = views[0].pass
    const [x, y, d] = origins[n],
      face = directions[d]
    const roomMoves = moves.filter(
      (e) =>
        e.sceneVisit === first.sceneVisit &&
        e.order > first.order &&
        e.order <= views.at(-1).pass.order,
    )
    const keys = roomMoves.filter((e) => e.source === manual)
    const { free } = clock(first.scene, first.sceneVisit)
    const nudges = plan(commands, n)
    assert.equal(roomMoves.length, keys.length + nudges.length, 'unexpected party moves')
    if (!game && (n === 2 || n === 4)) phase = 0
    for (const t of free) if (t < keys[0]?.tick) phase = settle(phase)
    const steps = [{ pos: [x, y], face, foot: 0 }]
    const forced = []
    for (const [i, m] of roomMoves.entries()) {
      const view = views.find((v) => v.pass.order > m.order),
        key = `${first.scene} stride ${i}`
      const before = steps.at(-1).pos,
        pos = pixel(m.state.position, game)
      assert.deepEqual(pixel(m.before.position, game), before, key)
      assert(view, `missing landing ${key}`)
      const fore = leader(view.row),
        dir = directions.indexOf(m.state.facing)
      const vector = pos.map((z, j) => z - before[j])
      if (i < keys.length) {
        assert(m === keys[i] && m.tick === view.pass.tick && free.has(m.tick), key)
        assert.deepEqual(vector, [dir < 2 ? -16 : 16, dir === 0 || dir === 3 ? 8 : -8], key)
      } else {
        const j = i - keys.length
        if (n === 1 && j === 0) phase = settle(phase)
        assert.deepEqual(vector, nudges[j], key)
        if (n === 3 || j > 0)
          assert(!view.row.slots.length && !view.row.marks.length, `stale running text ${key}`)
        if (j > 0 && (n === 3 || (j !== 1 && j !== 9))) delay(forced.at(-1), view, 1, game, key)
        forced.push(view)
      }
      phase = (phase + 1) % 4
      assert.deepEqual(
        [fore?.position, fore?.facing, fore?.frame],
        [pos, directions[dir], 3 * dir + cycle[phase]],
        key,
      )
      steps.push({ pos, face: m.state.facing, foot: cycle[phase] })
      gait.push(fore.frame)
    }
    if (n === 1 && game) for (const t of free) if (t > roomMoves.at(-1).tick) phase = settle(phase)
    landings.push(forced)
    let i = 0
    const crew = [],
      holds = steps.map(() => [])
    let hidden = false
    for (const { row, pass } of views) {
      const key = `party at ${row.id}`,
        fore = leader(row)
      if (!equal(fore.position, steps[i].pos)) i++
      const s = steps[i]
      assert(s, key)
      assert.deepEqual(fore.position, s.pos, key)
      const swapped = n === 4 && fore.asset === 7,
        blind = n === 3 && fore.asset === 232
      if (blind) {
        if (!hidden) {
          delay(forced.at(-1), { row, pass }, 1, game, 'late disappearance')
          hidden = true
        }
        const a = resources.get(fore.frameResourceId)
        assert(
          i === steps.length - 1 && a.width === 1 && a.height === 1 && a.opaque[0] === 0,
          `wrong departure mask ${key}`,
        )
      } else if (!swapped) {
        assert(!hidden, key)
        assert.equal(fore.asset, 2, key)
      }
      if (!blind) holds[i].push([fore.facing, fore.frame])
      if ((n === 1 && i === keys.length) || (n === 4 && i === steps.length - 1)) {
        const npc = n === 1 ? 'e596' : 'e633'
        const contact = pass.actors.get(npc)
        if (n === 1 ? contact.facing === 'up' : contact.facing !== 'left' || !contact.visible)
          assert.equal(fore.frame % 3, 0, key)
      }
      follower(row, n, i, keys.length, steps, fore)
      const pose = (a) => (a ? [a.position, a.facing, a.asset] : null)
      crew.push([pose(fore), pose(rear(row))])
    }
    assert.equal(hidden, n === 3)
    assert.equal(i, steps.length - 1)
    const op = script(commands)
    for (const [j, s] of steps.entries()) {
      const initial = [s.face, 3 * directions.indexOf(s.face) + s.foot]
      const expected = [initial]
      const stand = (d) => [directions[d], 3 * d]
      const turn = (ip) => stand(op(ip, 0x15)[0])
      if (n === 1) {
        if (j === keys.length) expected.push(stand(0))
        if (j === keys.length + 1) expected.push(turn(8783))
        if (j === keys.length + 9) expected.push(turn(8812), turn(8818))
      }
      if (n === 3 && j === 0) expected.push(...[8887, 8905, 8933, 8935].map(turn))
      if (n === 4 && j === steps.length - 1) expected.push(stand(2))
      assert.deepEqual(
        compact(holds[j], (p) => p),
        compact(expected, (p) => p),
        `${first.scene} held posture ${j}`,
      )
    }
    motion.push(compact(crew, (v) => v))
  }
  return { gait, motion, witnesses: partners(config, rooms, landings) }
}
