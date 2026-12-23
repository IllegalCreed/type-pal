import assert from 'node:assert/strict'
import { hasInk } from './story-world-frames.mjs'
import { cycle, settle } from './suzhou-party-clock.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { at, beat, cue, drawn, script, track } from './suzhou-tournament-stage.mjs'
import { warmup } from './suzhou-tournament-warmup.mjs'
import { activeWorldTicks, directions, escort, leader } from './suzhou-world-draws.mjs'

function greeting(rows, story, game, continuous) {
  assert(
    rows.every((r) => leader(r).asset === 2),
    'wrong Li appearance before impact',
  )
  const input = game ? 'commit:tickSceneInput' : 'commit:player.input'
  const move = story.events.find(
    (e) =>
      e.kind === 'actor' &&
      e.id === 'party' &&
      e.source === input &&
      e.before &&
      e.state.position[0] !== e.before.position[0],
  )
  const ticks = activeWorldTicks(story, game, 's032')
  assert(move && ticks.has(move.tick), 'missing tournament approach')
  let phase = suzhouEntry(story, game).stepFrame
  for (const tick of ticks) if (tick < move.tick) phase = settle(phase)
  const lift = 3 + cycle[(phase + 1) % 4]
  const rear = game || continuous ? [1248, 800] : [1232, 792]
  const turns = track('Liu greeting', rows, (r) => [drawn(r), drawn(r, 'e550')], [
    cue([at(1216, 784, 'left'), at(1200, 760, 'left')]),
    cue([at(1200, 776, 'left', lift), at(1200, 760, 'left')]),
    cue([at(1200, 776, 'left'), at(1200, 760, 'down')]),
  ])
  const lock = story.events.find((e) => e.kind === 'control' && !e.state && e.atMs > rows[0].atMs)
  assert(
    lock?.scene === 's032' && lock.atMs <= turns[2].atMs,
    'missing control lock on Liu greeting',
  )
  return { lift, rear, turns }
}

function cameras(rows, raw) {
  let x = 1040,
    y = 664
  const pan = [cue([1056, 672]), cue([x, y])]
  for (const ip of [7752, 7860, 7911, 7936]) {
    const [dx, dy, n] = raw(ip, 0x7f)
    for (let i = 0; i < n; i++) {
      x += dx
      y += dy
      pan.push(cue([x, y], i ? 1 : undefined))
    }
  }
  const frames = track('arena pan', rows, (r) => r.world.camera, pan)
  for (const r of frames.slice(2)) assert(!hasInk(r), `dialogue during arena pan ${r.id}`)
  return frames
}

// The 0x7d flight starts at the final automatic exchange, not the
// placement in the map. A legal branch can change its landing point.
function impact(rows, raw, final) {
  const [[x, y], [a, b]] = final
  const strike = raw(7758, 0x7d)
  const lin = (frame) => at(x + strike[1], y + strike[2], 'down', frame)
  const left = (frame) => at(a, b, 'down', frame)
  const plan = [cue([lin(2), left(0)]), cue([lin(11), left(0)], 1), cue([lin(11), left(3)], 1)]
  let u = a,
    v = b
  for (const ip of [7766, 7769, 7772, 7774, 7776, 7778, 7780, 7783, 7785, 7787]) {
    const [target, dx, dy] = raw(ip, 0x7d)
    assert.equal(target, 550)
    u += dx
    v += dy
    plan.push(cue([lin(11), at(u, v, 'down', ip < 7769 ? 3 : ip < 7783 ? 4 : 5)], 1))
  }
  const exit = raw(8014, 0x7d)
  const fallen = at(u, v, 'down', raw(7864, 0x16)[2])
  const fighter = at(x + strike[1] + exit[1], y + strike[2] + exit[2], 'down', 0)
  plan.push(
    cue([lin(11), null], 1),
    cue([lin(0), null], 3),
    cue([null, null], 8),
    cue([null, fallen]),
    cue([fighter, fallen]),
  )
  const frames = track('challenger flight', rows, (r) => [drawn(r, 'e547'), drawn(r, 'e549')], plan)
  return {
    hit: frames[12],
    knocked: frames[13],
    swap: frames[15],
    fallen,
    landing: frames[16],
    fighter: frames[17],
  }
}

function linSteps(rows, raw) {
  let x = 1088,
    y = 688
  const pose = (ip, beats) => {
    const [target, dir, frame] = raw(ip, 0x16)
    assert.equal(target, 549)
    return cue(at(x, y, directions[dir], dir * 3 + frame), beats)
  }
  const plan = [
    cue(null),
    cue(at(x, y, 'right')),
    pose(7812),
    pose(7814, 4),
    pose(7816, 1),
    pose(7818, 4),
    pose(7825),
    pose(7827, 1),
  ]
  const walk = (n, dir, beats, phase) => {
    for (let j = 1; j <= n; j++) {
      x += dir === 1 ? -4 : 4
      y += dir === 1 ? -2 : 2
      plan.push(
        cue(
          at(x, y, directions[dir], dir * 3 + cycle[(j + phase) % 4]),
          j === 1 ? (plan.length === 8 ? 1 : undefined) : beats,
        ),
      )
    }
  }
  walk(4, 1, 2, 0)
  plan.push(pose(7853))
  walk(10, 3, 2, 0)
  walk(12, 1, 1, 2)
  plan.push(
    pose(7914, 2),
    pose(7916, 4),
    pose(7928),
    pose(7995),
    pose(7997, 1),
    pose(8009),
    pose(8011, 1),
    cue(null, 4),
  )
  return track('Lin gestures and walks', rows, (r) => drawn(r, 'e548'), plan)
}

function leadSteps(rows, raw, lift) {
  const plan = [cue([...at(1200, 776, 'left'), 2])]
  for (const [ip, beats] of [
    [7797],
    [7800, 2],
    [7866],
    [7868, 2],
    [7870, 2],
    [7872, 2],
    [7874, 2],
    [7876, 2],
    [7878, 2],
    [7880, 3],
    [7884, 5],
    [7896],
    [7905],
    [7934],
  ]) {
    const [d, f] = raw(ip, 0x15)
    plan.push(cue([...at(1200, 776, directions[d], 3 * d + f), ip < 7895 ? 242 : 2], beats))
  }
  const first = rows.findIndex((r) => leader(r).position[0] !== 1200)
  const hero = track(
    'Li hit and recovery',
    rows.slice(0, first),
    (r) => [...drawn(r), leader(r).asset],
    plan,
  )
  let x = 1200,
    y = 776,
    a = 992,
    b = 640,
    phase = lift === 4 ? 2 : 0
  const launch = []
  for (const ip of [7961, 7964, 7967, 7969, 7972, 7974, 7976, 7978, 7980, 7982]) {
    const [dx, dy] = raw(ip, 0x6e)
    x += dx
    y += dy
    a += dx
    b += dy
    if (ip < 7971) {
      const [cx, cy] = raw(ip + 1, 0x7f)
      a += cx
      b += cy
    }
    phase = (phase + 1) % 4
    launch.push(
      cue(
        [...at(x, y, 'left', 3 + cycle[phase]), 2, a, b],
        ip === 7961 ? undefined : ip <= 7967 ? 2 : 1,
      ),
    )
  }
  const jump = track(
    'Li leap and counter-pan',
    rows.slice(first),
    (r) => [...drawn(r), leader(r).asset, ...r.world.camera],
    launch,
  )
  return { hero, jump }
}

export function contest(rows, stage, story, source, game, continuous) {
  const raw = script(source.commands)
  const warm = warmup(rows, stage.passes, story, source, game)
  const { lift, rear, turns } = greeting(rows.slice(0, warm.count), story, game, continuous)
  const aftermath = rows.slice(warm.count)
  const flight = impact(aftermath, raw, warm.final)
  const lin = linSteps(rows, raw)
  const { hero, jump } = leadSteps(aftermath, raw, lift)
  const pan = cameras(
    rows.filter((r) => r.id < jump[0].id),
    raw,
  )
  beat(warm.arrival, aftermath[0], raw(7753, 9)[0] + 1)
  beat(pan[89], flight.landing, raw(7861, 9)[0] + 1)
  assert.equal(lin[1].id, flight.swap.id)
  assert.equal(lin.at(-1).id, flight.fighter.id)
  assert.equal(hero[1].id, flight.knocked.id)
  assert.equal(hero[3].id, flight.landing.id)
  for (let i = 0; i < 10; i++) beat(flight.landing, lin[13 + i], 2 * i + 1)
  for (let i = 0; i < 12; i++)
    assert.equal(lin[23 + i].id, pan[90 + i].id, `uncoupled Lin pan step ${i}`)
  const liu = track('Liu', rows, (r) => drawn(r, 'e550'), [
    cue(at(1200, 760, 'left')),
    cue(at(1200, 760, 'down')),
    cue(at(1216, 752, 'down')),
    cue(at(1216, 752, 'left')),
    cue(at(1216, 752, 'down'), 4),
    cue(at(1216, 752, 'left')),
  ])
  assert.equal(liu[2].id, flight.hit.id)
  beat(hero[12], liu[3], 1)
  assert.equal(liu[5].id, jump[4].id)
  for (const r of rows) {
    const visible = r.id < jump[0].id && r.world.camera[0] + 320 > rear[0] - 13
    const p = (game || continuous) && r.id < turns[1].id ? [1264, 808] : rear
    const stride = r.id >= turns[1].id && r.id < turns[2].id ? lift : 3
    assert.deepEqual(drawn(r, escort), visible ? [...p, 'left', stride] : null, `escort at ${r.id}`)
    assert.deepEqual(stage.native(r, 'e551'), [1008, 648, 'right'])
    if (drawn(r, 'e551')) assert.equal(drawn(r, 'e551')[3], 3)
    for (const id of ['e547', 'e548', 'e549'])
      assert.equal(!!stage.native(r, id), !!drawn(r, id), `hidden ${id} at ${r.id}`)
  }
  return { warm, flight, lin, hero, pan, jump, liu, lift }
}
