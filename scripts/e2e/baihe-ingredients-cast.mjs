import assert from 'node:assert/strict'
import { animates } from './baihe-background.mjs'
import { changeRows, compact, leader, pixel } from './suzhou-world-draws.mjs'

const pose = (row, id) => row.cast.find((a) => a.id === id)
const at = (id, f) => ({ id, frame: f.id })

// Independent map-grid path. Keep the two short diagonal landings and
// L10384's last (+48,+8) snap, including motion outside the viewport.
function trail(commands) {
  const steps = [[86, 38]]
  const run = (n, dc, dr) => {
    for (let i = 0; i < n; i++) {
      const [c, r] = steps.at(-1)
      steps.push([c + dc, r + dr])
    }
  }
  run(14, -1, 0)
  run(4, 0, -0.375)
  steps.push([72, 36])
  run(20, -1, 0)
  steps.push([51, 35])
  run(14, 0, -1)
  run(8, 1, 0)
  steps.push([61, 20])
  run(18, 0, -1)
  run(4, -0.375, 0)
  steps.push([59, 2])
  run(6, 0, -1)
  run(13, 1, 0)
  steps.push([72, -3.625], [72, -3])
  run(6, -1, 0)
  for (let i = 0; i < 12; i++) {
    const [x, y] = commands[10448 + Math.min(i, 3)].operands.slice(1).map((n) => n - 65536)
    run(1, x / 32 + y / 16, y / 16 - x / 32)
  }
  return steps.map((p) => pixel(p, false))
}

function catching({ r, story, recording, rows }, source, room, witnesses) {
  const game = r.engine === 'game'
  const events = story.events.filter(
    (e) => e.kind === 'actor' && e.id === 'e796' && e.scene === 's048' && e.state?.position,
  )
  const route = compact(events, (e) => pixel(e.state.position, game))
  assert.deepEqual(route, trail(source.commands))
  const frames = room.map((v) => v.row)
  const deer = (f) => pose(f, 'e796')
  const trap = (f) => pose(f, 'e797')
  const animal = changeRows(rows.filter(deer), (f) => [deer(f).position, deer(f).frame])
  const caught = animal.find((f) => deer(f).frame === 16)
  assert(caught)
  const strike = animal.indexOf(caught)
  const armed = animal[strike - 1]
  const sound = recording.events.find((e) => e.kind === 'sfx-start')
  assert(Math.abs(sound.atMs - caught.atMs) < 100)
  const turning = animal[strike + 1]
  const releaseFrames = animal.slice(strike + 2)
  assert.equal(releaseFrames.length, 11)
  assert.deepEqual(
    [deer(armed).position, trap(armed).position, deer(caught).position, deer(turning).frame],
    [[1120, 512], [1120, 512], [1104, 504], 4],
  )
  assert.deepEqual(
    releaseFrames.map((f) => [deer(f).position, deer(f).frame]),
    route.slice(114, -1).map((p, i) => [p, 4 + ((i + 1) % 4)]),
  )
  const states = compact(room, ({ pass }) =>
    ['e796', 'e797'].map((id) => pass.actors.get(id).visible),
  )
  assert.deepEqual(states, [
    [true, true],
    [true, false],
    [true, true],
    [true, false],
    [false, false],
  ])
  assert.deepEqual(
    compact(frames.filter(trap), (f) => [trap(f).position, trap(f).frame]),
    [
      [[784, 1016], 0],
      [[1120, 512], 0],
    ],
  )
  // Require the actual pose sequence, including all four starts, the
  // one-tick latch and the first release pose under the incoming fade.
  const expected = [
    [0, 8],
    [0, 12],
  ]
  const add = (start, n, base) => {
    for (let i = 0; i < n; i++) expected.push([start + i, base + ((i + 1) % 4)])
  }
  add(1, 9, 4)
  expected.push([19, 12])
  add(20, 9, 4)
  expected.push([81, 8], [81, 0])
  add(82, 4, 4)
  expected.push([86, 4])
  add(87, 5, 8)
  expected.push([92, 8])
  add(93, 3, 12)
  expected.push([105, 12], [105, 4], [106, 1], [107, 0])
  add(108, 5, 4)
  expected.push([113, 16], [113, 4])
  add(114, 11, 4)
  const poses = animal.map((f) => [deer(f).position, deer(f).frame])
  assert.deepEqual(
    poses,
    expected.map(([i, k]) => [route[i], k]),
  )
  for (const [i, f] of animal.entries()) {
    const [j, k] = expected[i]
    if (i === 0 || j !== expected[i - 1][0] + 1 || [20, 115].includes(j)) continue
    const ms = f.atMs - animal[i - 1].atMs
    assert(
      Math.abs(ms - ([1, 82, 106].includes(j) ? 200 : 100)) < 55,
      `deer pose ${j}/${k} at ${f.id}: ${ms}`,
    )
  }
  const released = releaseFrames[0]
  assert(released.fading && Math.abs(releaseFrames[1].atMs - released.atMs - 700) < 100)
  witnesses.push(
    at('deer-trigger', animal[1]),
    at('trap-caught', caught),
    at('deer-released', releaseFrames[1]),
  )
  return { route, poses }
}

function fishing(rows, witnesses) {
  const fishingRows = rows.filter((f) => f.lit && leader(f)?.asset === 259)
  for (const f of fishingRows)
    assert.deepEqual([leader(f).position, leader(f).facing], [[224, 1456], 'down'])
  const turns = changeRows(fishingRows, (f) => leader(f).frame)
  const sequence = turns.map((f) => leader(f).frame)
  assert.deepEqual(
    sequence,
    [
      0, 1, 2, 3, 4, 5, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 17, 18, 17, 18, 19,
      20, 21, 22, 23, 24, 25, 26,
    ],
  )
  const times = { 0: 700, 8: 500, 18: 4000, 21: 1000, 23: 600 }
  const full = fishingRows.find((f) => !f.fading)
  for (let i = 0; i < turns.length - 1; i++) {
    const t = turns[i + 1].atMs - (i ? turns[i] : full).atMs
    assert(Math.abs(t - (times[i] ?? 200)) < 75, `rod ${i} held ${t}`)
  }
  assert.deepEqual(
    compact(fishingRows, (f) => !!pose(f, 'e819')),
    [true, false],
  )
  witnesses.push(at('rod-cast', turns[8]), at('rod-wait', turns[18]), at('rod-bite', turns[19]))
  return sequence
}

export function foragingCast(ctx, source, rooms, witnesses) {
  const { rows } = ctx
  const yueru = compact(rows, (f) => pose(f, 'e887')?.frame)
  assert.deepEqual(yueru, [0, 9, 0, 9, 0, undefined])
  const [first, second] = ctx.r.pages.slice(7, 9)
  const gap = rows.filter((f) => f.atMs > first.atMs && f.atMs <= second.atMs)
  const reset = gap.filter((f) => pose(f, 'e887')?.frame === 0)
  assert(reset.length && reset.every((f) => f.lit && !f.slots.length))
  const turnsBack = gap.find((f) => f.id > reset.at(-1).id && pose(f, 'e887')?.frame === 9)
  assert(
    turnsBack && turnsBack.atMs - reset[0].atMs >= 100,
    'Yueru must visibly return to idle between searches',
  )
  for (const [id, position] of [
    ['e876', [800, 336]],
    ['e877', [816, 344]],
    ['e887', [896, 880]],
    ['e897', [848, 888]],
  ]) {
    const drawn = rows.filter((f) => pose(f, id))
    assert(drawn.length)
    for (const f of drawn) {
      const a = pose(f, id)
      assert.deepEqual(a.position, position)
      if (id === 'e897') assert(a.frame === 0 || a.frame === 1)
      else if (id !== 'e887') assert.equal(a.frame, 0)
    }
  }
  // Each visit has its own animation phase. L10292 can run L35624
  // behind black, between the second and third pages. Check each submission
  // against the actual automatic command count, including that hidden beat.
  const changes = ctx.story.causes.filter((c) => animates(c, ctx.r.engine === 'game'))
  let index = 0
  for (const room of [rooms[0], rooms.at(-1)]) {
    let phase
    for (const { row, pass } of room) {
      while (changes[index]?.order < pass.order) index++
      const a = pose(row, 'e897')
      if (!a) continue
      phase ??= (a.frame + index) % 2
      assert.equal(a.frame, (phase + index) % 2, `A-Bao stirring at ${row.id}`)
    }
  }
  const brew = rooms
    .at(-1)
    .map((v) => v.row)
    .filter((f) => f.slots.length && f.world.camera[0] === 704)
  const cut = ctx.rows.find((f) => f.black && f.id > brew[0].id)
  const batches = [brew.filter((f) => f.id < cut.id), brew.filter((f) => f.id > cut.id)]
  for (const part of batches) assert.equal(compact(part, (f) => pose(f, 'e897').frame).length, 1)
  if (ctx.r.engine === 'reforge')
    assert.equal(compact(brew, (f) => pose(f, 'e897').frame).length, 1)
  const wand = compact(
    rooms.flat().filter((v) => v.pass.scene === 's051'),
    (v) => v.pass.actors.get('e877').visible,
  )
  assert.deepEqual(wand, [true, false])
  const rod = fishing(rows, witnesses)
  return { yueru, rod, ...catching(ctx, source, rooms[6], witnesses) }
}
