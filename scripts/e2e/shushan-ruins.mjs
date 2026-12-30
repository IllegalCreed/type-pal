import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { dissolves, exposure, filmBoundaries } from './shushan-ruins-light.mjs'
import { inspectSlowWalk } from './shushan-slow-walk.mjs'
import { hasInk, sprite } from './story-world-frames.mjs'
import { compact } from './suzhou-world-draws.mjs'

const directions = ['down', 'left', 'up', 'right']
const visits = [149, 150, 151, 173, 174, 193, 194, 195, 196, 197, 198, 199, 174, 177, 174]
const sequence = (count, start = 0) => Array.from({ length: count }, (_, i) => start + i)
const sampled = (rows, id) =>
  rows.flatMap((q) => {
    const p = sprite(q, id)
    return p ? [{ q, p }] : []
  })
const states = (part, n, select) => compact(sampled(part, `e${n}`), ({ p }) => select(p))
const frames = (part, n) => states(part, n, (p) => p.frame)
const path = (part, n) => states(part, n, (p) => p.position)
const phase = (p) => [...p.position, p.facing, p.frame]
const firstFull = (part) => part.find((q) => !q.fading)
const command = (c) => c.occurrence?.command?.command

// Check sprite identity on every visible sample. The general world oracle
// already binds the sampled indexed image and mask to the source archive.
function participants(source, part, n, visit) {
  const scene = `s${n}`
  const actors = new Map(
    source.scenes[scene].eventObjects.filter((e) => e.spriteNum).map((e) => [`e${e.id}`, e]),
  )
  const selected = new Set()
  const walked = new Set([3346, 3347])
  const expectedParty = visit === 14 ? [2] : visit === 4 ? [232, 538, 232] : [232]
  const party = compact(part, (q) => sprite(q)?.asset)
  assert.deepEqual(party, expectedParty, `${scene} party appearance visit ${visit}`)
  const camera = part[0].world.camera
  for (const q of part) {
    const label = `${scene} cast frame ${q.id}`
    if (visit !== 4) assert.deepEqual(q.world.camera, camera, label)
    for (const p of q.cast) {
      if (p.id === 'party') continue
      const original = actors.get(p.id)
      assert(original && p.asset === original.spriteNum, `${label} ${p.id} asset`)
      if (!original.autoLabel && !walked.has(original.id) && original.id !== 2945)
        assert.deepEqual(p.position, [original.x, original.y], label)
      selected.add(p.id)
    }
  }
  return [...selected].sort()
}

function frozen(part, source, n, ids) {
  const scene = `s${n}`
  for (const id of ids) {
    const obj = source.scenes[scene].eventObjects.find((q) => q.id === id)
    const key = `e${id}`
    const wanted = [
      obj.x,
      obj.y,
      directions[obj.direction],
      obj.direction * obj.nSpriteFrames + obj.currentFrameNum,
    ]
    for (const row of part) {
      const pose = sprite(row, key)
      assert(pose, `${scene} lost ${key} at ${row.id}`)
      assert.deepEqual(phase(pose), wanted, `${scene} ${key} pose ${row.id}`)
    }
  }
}

function waypoint(part, id, required) {
  const track = path(part, id)
  let at = 0
  for (const p of track) if (same(p, required[at])) at++
  assert.equal(at, required.length, `e${id} missed ${required[at]}`)
  return track
}

// 0x10/11/7c/82 snap as soon as either coordinate is closer than two
// speed units. In particular 24881 is one horizontal jump, not a tween.
// Sprite 460 has no directions, but its two real cels still alternate.
const speedOf = new Map([
  [0x10, 3],
  [0x11, 2],
  [0x7c, 4],
  [0x82, 8],
])
function originalWalk(source, n, id, start, end) {
  const actor = source.scenes[`s${n}`].eventObjects.find((p) => p.id === id)
  let { x, y, direction: dir, currentFrameNum: f, nSpriteFrames: count } = actor
  const steps = []
  let tick = -1
  function keep(ip) {
    tick++
    const frame = count * dir + (count === 3 ? ([0, 1, 0, 2][f] ?? f) : f)
    const state = [x, y, directions[dir], frame]
    if (!same(steps.at(-1)?.state, state)) steps.push({ ip, state, tick })
  }
  keep(start - 1)
  for (let ip = start; ip <= end; ip++) {
    const {
      opcode,
      operands: [a, b, c],
    } = source.commands[ip]
    if (opcode === 9) {
      tick += a || 1
      continue
    }
    if (ip === 28709) {
      assert.equal(opcode, 0x24)
      continue
    }
    if (opcode === 0xf || opcode === 0x14) {
      dir = opcode === 0xf ? a : 0
      f = opcode === 0xf ? b : a
      keep(ip)
      continue
    }
    const v = speedOf.get(opcode)
    assert(v && (count || id === 2461), `unexpected walk L${ip} e${id}`)
    const tx = 32 * a + 16 * c,
      ty = 16 * b + 8 * c
    for (let i = 0; ; i++) {
      assert(i < 300, 'walk overflow')
      const dx = tx - x,
        dy = ty - y
      dir = dy < 0 ? (dx < 0 ? 1 : 2) : dx < 0 ? 0 : 3
      if (Math.abs(dx) < 2 * v || Math.abs(dy) < 2 * v) {
        x = tx
        y = ty
        f = 0
        keep(ip)
        break
      }
      x += Math.sign(dx) * 2 * v
      y += Math.sign(dy) * v
      f = (f + 1) % (count === 3 ? 4 : count || 2)
      keep(ip)
    }
  }
  return steps
}

function movingActor(rows, source, n, id, start, end) {
  const plan = originalWalk(source, n, id, start, end)
  const key = `e${id}`
  const poses = states(rows, id, phase)
  const at = plan.findIndex(({ state }) => same(state, poses[0]))
  assert(at >= 0, `${key} first gesture at L${start}`)
  assert(poses.length > 1, `${key} missing travel`)
  for (const [i, pose] of poses.entries()) {
    const target = plan[at + i]
    assert.deepEqual(pose, target?.state, `${key} stride ${i} L${target?.ip}`)
  }
  assert(at + poses.length === plan.length, `${key} short of L${end}`)
  return [at, at + poses.length - 1]
}

// Both archived native runs (75ac7609a) show the same interior footprint
// once Game's y+4 bottom clip is taken into account. Keep every observed
// extra as evidence, but compare the common footprint only. Even a clipped
// entry must follow the original steps. At the last two ticks the actors
// may already be under black on one side.
function hallway(part, source, game) {
  const reveal = game ? part.find((q) => q.atMs - part[0].atMs >= 790) : firstFull(part)
  assert(reveal, 'hallway full reveal')
  const casts = {},
    edges = []
  const elapsed = reveal.atMs - part[0].atMs
  assert(Math.abs(elapsed - 800) <= 110, 'hallway reveal clock')
  for (const [i, [start, end, first, last, opening]] of [
    [24846, 24848, 0, 69, [784, 968, 'right', 9]],
    [24850, 24854, 13, 36],
    [24856, 24860, 2, 69, [976, 984, 'down', 0]],
    [24862, 24867, 0, 63, [848, 1048, 'up', 6]],
    [24869, 24879, 0, 25, [752, 1096, 'up', 6]],
    [24881, 24889, 0, 34, [832, 1088, 'down', 0]],
    [24976, 24980, 12, 59],
    [24982, 24986, 31, 69],
  ].entries()) {
    const id = 2456 + i,
      key = `e${id}`,
      p = sprite(reveal, key)
    assert.deepEqual(p && phase(p), opening, `${key} first full hallway`)
    const plan = originalWalk(source, 149, id, start, end)
    const active = sampled(part, key)
    const common = []
    let previous = -1,
      previousEdge = false
    for (const { q, p } of active) {
      const label = `${key} hallway frame ${q.id}`
      const state = phase(p)
      const index = plan.findIndex((step, h) => h >= previous && same(state, step.state))
      assert(index >= 0, label)
      const tick = plan[index].tick
      const late = tick >= 70
      const edge = p.rect[1] - q.world.camera[1] + 4 >= 200
      if (previous !== index) {
        assert(previous < 0 || index === previous + 1 || (previousEdge && edge), label)
        assert(Math.abs(q.atMs - reveal.atMs - (tick - 8) * 100) < 115, `${label} time`)
        if (edge || late) {
          assert((edge && !game) || (late && tick <= 71), label)
          edges.push([q.id, key, edge ? 'lower' : 'tail', index, state])
        } else common.push([p.asset, p.frame, p.facing, ...p.position])
      }
      previous = index
      previousEdge = edge
    }
    const raw = source.scenes.s149.eventObjects.find((e) => e.id === id)
    assert.deepEqual(
      common,
      plan.slice(first, last + 1).map(({ state: [x, y, d, f] }) => [raw.spriteNum, f, d, x, y]),
      `${key} shared poses`,
    )
    casts[key] = common
  }
  return { reveal: reveal.id, casts, edges }
}
function approach(part) {
  const walking = sampled(part, 'e2465')
  const path = compact(walking, ({ p }) => phase(p))
  const travel = sequence(15, 1).map((i) => [1024 + 8 * i, 624 - 4 * i, 'up', [6, 7, 6, 8][i % 4]])
  assert.deepEqual(path, [...travel, [1144, 564, 'left', 3]], 'sword master walk and reply')
  const full = firstFull(part)
  // The first 0x09 beat advances the auto script and then blocks
  // inside PAL_MakeScene's fade. The next beat is after the reveal.
  assert(full && Math.abs(full.atMs - part[0].atMs - 600) < 100, 'cliff reveal clock')
  for (const { q, p } of walking) {
    if (q.id > full.id) break
    assert.deepEqual(phase(p), travel[0], 'first step held throughout cliff reveal')
  }
  const stop = walking.find(({ p }) => p.position[0] === 1144).q
  const left = walking.find(({ p }) => p.facing === 'left').q
  assert(stop.atMs + 350 <= left.atMs && left.atMs - stop.atMs < 560, 'cliff pause before the turn')
  const steps = walking.filter(({ p }, i, a) => !i || p.position[0] !== a[i - 1].p.position[0])
  for (const [i, step] of steps.entries()) {
    const elapsed = i ? step.q.atMs - full.atMs : 0
    assert(Math.abs(elapsed - 100 * i) < 115, `cliff walk cadence at step ${i + 1}`)
  }
  for (const q of part)
    assert(
      sprite(q, 'e2465') && sprite(q, 'e2464')?.frame === 6 && !sprite(q, 'e2466'),
      'incomplete cliff tableau',
    )
  return [steps[0].q.id, full.id, stop.id, left.id]
}
function cliff(part, ctx) {
  const greeting = part.find((q) => hasInk(q))
  assert(greeting, 'missing greeting on the cliff')
  const entry = approach(part.filter((q) => q.id < greeting.id))
  const walking = sampled(part, 'e2465')
  assert.deepEqual(
    compact(
      walking.filter(({ q }) => q.id >= greeting.id),
      ({ p }) => phase(p),
    ),
    [
      [1144, 564, 'left', 3],
      [1144, 564, 'right', 9],
    ],
    'sword master reply',
  )
  assert.deepEqual(frames(part, 2464), [6, 9, 6], 'wine master turns')
  const flying = sampled(part, 'e2466')
  const exits = compact(flying, ({ p }) => phase(p))
  let x = 1152,
    y = 560
  const route = [[x, y, 'down', 1]]
  for (let k = 0; k < 20; k++) {
    x += [6, 8, 10, 12][Math.min(k, 3)]
    y -= Math.min(k, 4)
    route.push([x, y, 'down', 1])
  }
  const start = route.findIndex((q) => same(q, exits[0]))
  assert(start >= 0 && start <= 1 && exits.length >= 8, 'missing sword flight')
  assert.deepEqual(exits, route.slice(start, start + exits.length), 'sword flight path and pose')
  assert(flying[0].q.id === walking.at(-1).q.id + 1, 'sword master replacement gap')
  const first = flying[0].q
  for (const q of part) {
    assert(sprite(q, 'e2464'), 'wine master disappeared')
    if (q.id < first.id) assert(sprite(q, 'e2465') && !sprite(q, 'e2466'), 'early flight')
    else assert(!sprite(q, 'e2465'), 'sword master returned')
  }
  if (ctx.r.engine === 'reforge') {
    const writes = ctx.story.causes.filter(
      (c) =>
        c.phase === 'command' &&
        c.scene === 's150' &&
        command(c)?.target?.entity === 'e2465' &&
        ['animEntity', 'nudgeEntity'].includes(command(c).kind),
    )
    assert.deepEqual(
      writes.map((c) => [c.occurrence.timing, command(c).kind]),
      Array.from({ length: 15 }, () => [
        ['interactive', 'nudgeEntity'],
        ['interactive', 'animEntity'],
      ]).flat(),
      'sword master must walk in the foreground',
    )
  }
  return [...entry, greeting.id, first.id, exits.length]
}

function continuous(part, id, from = true, until = true) {
  const key = `e${id}`
  const first = part.findIndex((q) => sprite(q, key))
  const last = part.findLastIndex((q) => sprite(q, key))
  assert(
    first >= 0 && (!from || first === 0) && (!until || last === part.length - 1),
    `${key} wrong entrance or departure`,
  )
  for (let i = first; i <= last; i++)
    assert(sprite(part[i], key), `${key} missing at frame ${part[i].id}`)
}

function spirits(part, source) {
  const first = source.commands[24912].operands[0] - 1
  const stages = compact(part, (q) =>
    q.cast
      .filter((p) => p.id !== 'party')
      .map((p) => Number(p.id.slice(1)))
      .sort(),
  )
  assert.deepEqual(
    stages,
    [[], [first], sequence(4, first), sequence(6, first)],
    'three groups of spirits after the empty reveal',
  )
  const expected = new Map()
  for (let ip = 24912; ip <= 24966; ip++) {
    const c = source.commands[ip]
    if (c.opcode !== 0x49 && c.opcode !== 0x16) continue
    const [target, direction, frame] = c.operands
    const id = target - 1
    const actor = source.scenes.s151.eventObjects.find((p) => p.id === id)
    if (c.opcode === 0x49)
      expected.set(id, [actor.direction * actor.nSpriteFrames + actor.currentFrameNum])
    else expected.get(id).push(direction * actor.nSpriteFrames + frame)
  }
  for (const [id, list] of expected)
    assert.deepEqual(
      frames(part, id),
      compact(list, (x) => x),
      `spirit e${id}`,
    )
}

// L28705 advances on odd ticks. Dispatching L28709 therefore takes
// thirteen or fourteen updates. From that update through L28723 each
// auto call selects one frame, including the final selection on Game.
function lampClock(search, { r, story }, source) {
  const game = r.engine === 'game'
  const calls = story.causes.filter((e) => e.phase === 'command' && e.scene === 's195')
  const binding = (e, id) =>
    command(e)?.kind === 'selectEntityBehavior' && command(e).target.entity === id
  const origin = calls.find((e) => (game ? e.ip === 28719 : binding(e, 'e3337')))
  const on = calls.find((e) =>
    game ? e.ip === 28709 : binding(e, 'e3340') && command(e).selection.kind === 'use',
  )
  const speech = calls.find((e) => (game ? e.ip === 28723 : command(e)?.kind === 'dialog'))
  assert(origin && on && speech, 's195 lamp cues')
  const first = 13 + (game ? origin.tick % 2 : 0)
  const last =
    Math.ceil(64 / source.commands[28719].operands[0]) + 32 + source.commands[28722].operands[0]
  assert.deepEqual(
    [last, source.commands[28709].operands, source.commands[35653].to],
    [54, [3341, 35650, 0], 'L_35650'],
  )
  const light = calls.filter((e) =>
    game
      ? e.actor === 3340 && e.ip !== 35653
      : command(e)?.kind === 'setEntityFrame' && command(e).target.entity === 'e3340',
  )
  assert(
    light.length &&
      on.tick === light[0].tick &&
      on.order < light[0].order &&
      light.at(-1).order < speech.order,
    's195 lamp start or freeze',
  )
  if (game) {
    assert.equal(on.tick - origin.tick, first, 'L28709 activation')
    assert.equal(speech.tick - origin.tick, last, 'L28723 scene clock')
    assert.equal(light.length, last - first + 1, 'L35650 lamp count')
  } else {
    const stops = calls.filter(
      (e) => binding(e, 'e3340') && command(e).selection.kind === 'inherit',
    )
    assert(
      stops.length === 1 && stops[0].order > light.at(-1).order && stops[0].order < speech.order,
      's195 lamp cancellation',
    )
    // At 5400 ms the cancellation and the next automatic cue can be due
    // together. A final pose selected before cancellation must be drawn.
    assert(
      [last - first, last - first + 1].includes(light.length) &&
        Math.abs(speech.atMs - origin.atMs - last * 100) < 100 &&
        speech.atMs - stops[0].atMs < 100,
      's195 lamp count',
    )
    assert(
      light.every((e) => e.occurrence.self?.entity === 'e3340'),
      's195 forced lamp pose',
    )
  }
  const draws = sampled(search, 'e3340').filter(({ p }, i, a) => !i || p.frame !== a[i - 1].p.frame)
  const spoken = search.find(hasInk)
  assert(
    spoken && draws.length === light.length + 1 && draws[0].p.frame === 0,
    's195 missing lamp pose',
  )
  for (const [i, e] of light.entries()) {
    const { p, q } = draws[i + 1]
    assert.equal(e.tick, on.tick + i, 'L35650 lamp clock')
    const ip = 35650 + (i % 3)
    const frame = source.commands[ip].operands[0]
    assert.deepEqual(
      [game ? e.ip : command(e).frame, p.frame],
      [game ? ip : frame, frame],
      'L35650 lamp frame',
    )
    assert(search.find((row) => row.atMs >= e.atMs) === q, 's195 stale lamp pose')
    assert(
      Math.abs(e.atMs - origin.atMs - (first + i) * 100) < 100 &&
        q.atMs >= e.atMs &&
        q.atMs - e.atMs < 100,
      'L35650 lamp clock',
    )
  }
  const stop = draws.at(-1)
  assert(
    stop.q.id <= spoken.id &&
      search.every((q) => q.id < spoken.id || sprite(q, 'e3340')?.frame === stop.p.frame),
    's195 lamp during dialogue',
  )
  return {
    start: on.tick,
    updates: light.length,
    frame: stop.p.frame,
    dialogue: spoken.id,
    last: search.at(-1).id,
  }
}

function memories(parts, source) {
  const [ring, dress, search, blade, sigh, promise, tower] = parts
  for (const [p, ids] of [
    [ring, [3331, 3332]],
    [dress, [3333]],
    [search, [3337, 3340]],
    [blade, [3341]],
    [sigh, [3345]],
    [promise, [3346, 3347]],
  ])
    for (const id of ids) continuous(p, id)
  continuous(blade, 3342, true, false)
  continuous(search, 3338, false, true)
  continuous(promise, 3348, false, true)
  frozen(ring, source, 193, sequence(13, 3318))
  // Each 0x14 sets a pose on one auto beat. The next instruction
  // consumes the specified number of beats, including during L28628.
  const gestures = sampled(ring, 'e3331').filter(
    ({ p }, i, a) => !i || p.frame !== a[i - 1].p.frame,
  )
  const framesAt = []
  let elapsed = 0
  for (let ip = 28639; ip <= 28659; ip += 2) {
    const action = source.commands[ip]
    assert.equal(action.opcode, 0x14)
    framesAt.push([action.operands[0], elapsed])
    if (ip === 28659) break
    const hold = source.commands[ip + 1]
    assert.equal(hold.opcode, 9)
    elapsed += (hold.operands[0] + 1) * 100
  }
  assert.deepEqual(
    gestures.map(({ p }) => p.frame),
    framesAt.map(([f]) => f),
    'arena gestures',
  )
  for (const [i, { q }] of gestures.entries()) {
    assert(Math.abs(q.atMs - ring[0].atMs - framesAt[i][1]) < 115, `late arena gesture F${q.id}`)
  }
  movingActor(ring, source, 193, 3332, 28661, 28661)
  frozen(dress, source, 194, [3334, 3335, 3336])
  assert.deepEqual(frames(dress, 3333), [0, 1, 0, 1], 'dressing turns')
  frozen(search, source, 195, [3339])
  const turn = search.findIndex(
    (q) => sprite(q, 'e3337').position[0] === 1072 && sprite(q, 'e3337').facing === 'up',
  )
  assert(turn > 0, 'L28728 last look up')
  movingActor(search.slice(0, turn), source, 195, 3337, 28705, 28715)
  for (const q of search.slice(turn))
    assert.deepEqual(phase(sprite(q, 'e3337')), [1072, 696, 'up', 6])
  movingActor(search, source, 195, 3338, 28703, 28703)
  assert.deepEqual(frames(blade, 3341), [6, 0, 1, 2], 'drawing sword')
  assert.deepEqual(frames(blade, 3342), [3], 'blade scene witness')
  movingActor(blade, source, 196, 3343, 28737, 28737)
  assert.deepEqual(frames(blade, 3344), [0, 2, 3], 'sword replacement poses')
  for (const q of blade)
    assert(Boolean(sprite(q, 'e3343')) !== Boolean(sprite(q, 'e3344')), 'sword actor handoff')
  assert.deepEqual(frames(sigh, 3345), [1, 2], 'sigh')
  for (const [id, initial] of [
    [3346, [384, 1744]],
    [3347, [352, 1760]],
  ]) {
    const wanted = [initial]
    for (let ip = 28805; ip <= 28827; ip++) {
      const c = source.commands[ip]
      if (c.opcode !== 0x6c || c.operands[0] !== id + 1) continue
      const [x, y] = wanted.at(-1)
      const signed = (v) => (v > 32767 ? v - 65536 : v)
      wanted.push([x + signed(c.operands[1]), y + signed(c.operands[2])])
    }
    assert.deepEqual(path(promise, id), wanted, `promise steps e${id}`)
  }
  assert.deepEqual(frames(promise, 3346), [0, 1, 0, 1, 6], 'promise poses e3346')
  assert.deepEqual(frames(promise, 3347), [0, 6, 7, 6, 7, 9, 0], 'promise poses e3347')
  movingActor(promise, source, 198, 3348, 28836, 28838)
  frozen(tower, source, 199, [3349, 3350])
}

function home(parts, source) {
  const [first, second, third] = parts
  for (const n of [2871, 2873]) continuous(first, n, true, false)
  // The fixed 94 x 44 sprite briefly clears the top of the viewport
  // when the bedside walk turns at [608,464]. Require every intersection.
  const bed = source.scenes.s174.eventObjects.find((q) => q.id === 2872)
  assert.deepEqual([bed.spriteNum, bed.x, bed.y], [364, 624, 456])
  for (const row of first) {
    const [x, y] = row.world.camera
    const inside = 577 < x + 320 && 671 > x && 419 < y + 200 && 463 > y
    const p = sprite(row, 'e2872')
    assert.equal(Boolean(p), inside, `bedside clip ${row.id}`)
    if (inside) assert.deepEqual([p.rect, p.frame], [[577, 419, 94, 44], 0])
  }
  continuous(first, 2869, false, true)
  for (const n of [2869, 2872]) {
    continuous(second, n)
    continuous(third, n)
  }
  continuous(first, 2874, false, true)
  continuous(second, 2874, true, false)
  frozen(second, source, 174, [2872])
  assert.deepEqual(frames(first, 2871), [0, 1, 2], 'waking')
  assert.deepEqual(frames(first, 2873), [6, 9], 'healer turns')
  waypoint(first, 2874, [[608, 496]])
  assert.deepEqual(frames(first, 2869), [0, 1, 2, 3], 'fatal news')
  for (const q of first) {
    const walking = sprite(q)?.asset === 538
    if (walking) assert(!sprite(q, 'e2871'), 'two visible copies of Li')
    assert(!(sprite(q, 'e2873') && sprite(q, 'e2874')), 'duplicate healer')
  }
  for (const part of parts) {
    for (const q of part)
      for (const id of ['e2870', 'e2875', 'e2876', 'e2877', 'e2878'])
        assert(!sprite(q, id), `unselected ${id} frame ${q.id}`)
  }
  assert.equal(frames(second, 2869)[0], 3)
  assert(frames(second, 2874).length && path(second, 2874).length > 1, 'departure from the bedside')
  assert.deepEqual(frames(third, 2869), [4])
  frozen(third, source, 174, [2872])
}

// L28628 opens the warm fade while both automatic scripts can already run.
// The first lit image can land on the standing pose or the first step.
function ringLaunch(ctx, source, part) {
  const plan = originalWalk(source, 193, 3332, 28661, 28661)
  const walk = inspectSlowWalk(ctx, source, part, 3332, 28661, plan)
  const events = ctx.story.causes.filter((c) => c.scene === 's193')
  const calls = events.filter((c) => c.phase === 'command')
  const label = 's193 e3332 launch'
  if (ctx.r.engine === 'game') {
    const setup = calls.filter((c) => c.ip >= 28624 && c.ip <= 28628)
    assert.deepEqual(
      setup.map((c) => c.ip),
      [28624, 28625, 28626, 28627, 28628],
      label,
    )
    assert(
      setup.every((c) => c.tick === walk.origin && c.runId === setup[0].runId),
      label,
    )
    const move = calls.find((c) => c.actor === 3332)
    assert.equal(move.ip, 28661, label)
    assert.equal(move.tick, walk.origin + 1, label)
    assert.equal(walk.first, move.tick + (move.tick & 1), label)
    return { ...walk, orders: [setup[0].order, setup[4].order, move.order] }
  }
  const select = calls.filter((c) => {
    const cmd = command(c)
    return cmd?.kind === 'selectEntityBehavior' && cmd.target.entity === 'e3332'
  })
  assert.equal(select.length, 1, label)
  const [cue] = select
  assert.deepEqual(cue.occurrence.path, ['initial', 'entry', 'prepare', 5], label)
  assert.deepEqual(command(cue), {
    kind: 'selectEntityBehavior',
    target: { scene: 's193', entity: 'e3332' },
    channel: 'auto',
    selection: { kind: 'use', value: 'default' },
  })
  const enable = events.find((c) => c.phase === 'auto-started' && c.entity === 'e3332')
  const runs = events.filter((c) => c.phase === 'run-started' && c.author?.entity === 'e3332')
  assert.equal(runs.length, 1, label)
  const [run] = runs
  assert.deepEqual([run.author.channel, run.author.behavior], ['auto', 'default'], label)
  const move = calls.find((c) => c.runId === run.runId)
  assert.equal(command(move).kind, 'moveEntity', label)
  const chain = [cue, enable, run, move]
  for (const [i, event] of chain.entries()) {
    assert.equal(event.tick, walk.origin, label)
    assert.equal(event.sceneVisit, cue.sceneVisit, label)
    if (i) assert(event.order > chain[i - 1].order, label)
  }
  return { ...walk, orders: chain.map((c) => c.order) }
}

function healerEntrance(ctx, source, part) {
  const plan = originalWalk(source, 177, 2944, 28020, 28020)
  const walk = inspectSlowWalk(ctx, source, part, 2944, 28020, plan)
  const calls = ctx.story.causes.filter((c) => c.phase === 'command' && c.scene === 's177')
  const game = ctx.r.engine === 'game'
  const start = calls.find((c) => (game ? c.ip === 27956 : command(c)?.kind === 'teleportParty'))
  const turn = calls.find((c) =>
    game
      ? c.ip === 28021
      : command(c)?.kind === 'setEntityFacing' && command(c).target.entity === 'e2944',
  )
  assert.equal(start?.tick, walk.origin, 'healer entry')
  assert.equal(turn?.tick, walk.arrival + 1, 'healer turn clock')
  const route = originalWalk(source, 177, 2944, 28020, 28021)
    .slice(walk.litStep)
    .map((s) => s.state)
  const [x, y] = route.at(-1)
  assert.deepEqual(
    states(part, 2944, phase),
    [...route, [x, y, 'down', 0]],
    'healer walk and turns',
  )
  const left = part.find((q) => sprite(q, 'e2944')?.facing === 'left')
  assert(left && part.find((q) => q.atMs >= turn.atMs) === left, 'healer late turn')
  return { ...walk, turn: left.id }
}

function farewell(part, source) {
  continuous(part, 2944)
  continuous(part, 2945, true, false)
  frozen(part, source, 177, [2946])
  waypoint(part, 2944, [[1424, 712]])
  const saint = path(part, 2945)
  assert.deepEqual(saint[0], [1392, 696])
  assert(
    saint.length > 5 && saint.at(-1)[0] < 1264 && saint.at(-1)[1] >= 760,
    'L28024 sword master exit',
  )
  assert(
    saint.every(([x, y], i) => !i || (x < saint[i - 1][0] && y > saint[i - 1][1])),
    'reversed departure',
  )
  assert.deepEqual(frames(part, 2945).slice(0, 4), [3, 9, 6, 9], 'final exchange')
  assert.equal(frames(part, 2944).at(-1), 0, 'healer looks down')
}

export function inspectRuins(ctx, source, parts) {
  const scenes = parts.slice(1)
  const game = ctx.r.engine === 'game'
  assert.deepEqual(
    scenes.map((part) => part[0]?.world?.scene),
    visits.map((n) => `s${n}`),
  )
  const actors = scenes.map((part, i) => {
    const n = visits[i]
    exposure(part, n, game, n >= 193 && n <= 199)
    return [n, part[0].id, part.at(-1).id, participants(source, part, n, i)]
  })
  const [hall, cliffScene, spiritsScene, dream, bed] = scenes
  const movies = filmBoundaries(ctx, source)
  const sage = cliff(cliffScene, ctx)
  // L24901 continues updating the actors as the hallway darkens.
  // A composite can be below the recorder's black threshold and still
  // carry the last submitted poses. Keep these distinct from lit samples.
  const lastHall = hall.at(-1)
  const dim = []
  if (!game) {
    for (const row of ctx.rows) {
      if (row.id <= lastHall.id) continue
      if (row.cinematic || row.effects.film || !row.painted || row.world?.scene !== 's149') break
      assert(
        row.black && row.fading && !hasInk(row) && row.effects.paletteFade >= 0.95,
        `unexpected hallway cut ${row.id}`,
      )
      dim.push(row)
    }
  }
  const visible = game
    ? ctx.rows.filter(
        (q) =>
          q.painted &&
          q.world?.scene === 's149' &&
          q.effects.caller >= 24899 &&
          q.effects.caller <= 24901,
      )
    : [...hall, ...dim]
  const gallery = hallway(visible, source, game)
  if (dim.length) gallery.dimmed = [dim[0].id, dim.at(-1).id]
  if (!game) {
    const steps = new Set(
      ctx.story.causes
        .filter(
          (c) =>
            c.phase === 'command' &&
            c.scene === 's149' &&
            command(c)?.kind === 'nudgeEntity' &&
            c.occurrence.path.includes('tracks'),
        )
        .map((c) => command(c).target.entity),
    )
    assert.deepEqual(
      [...steps].sort(),
      Object.keys(gallery.casts),
      'missing shared hallway choreography',
    )
  }
  const washes = dissolves(ctx.rows, source, game)
  spirits(spiritsScene, source)
  frozen(dream, source, 173, [2867])
  continuous(dream, 2866, true, false)
  const dreamFrames = sampled(dream, 'e2866').filter(
    ({ p }, i, a) => !i || p.frame !== a[i - 1].p.frame,
  )
  assert.deepEqual(
    dreamFrames.map(({ p }) => p.frame),
    sequence(38),
    'dream animation',
  )
  for (const [i, { q }] of dreamFrames.entries()) {
    if (!i) continue
    assert(Math.abs(q.atMs - dreamFrames[1].q.atMs - (i - 1) * 100) < 115, `dream clock F${q.id}`)
  }
  assert(!sprite(dream.at(-1), 'e2866'), 'dream did not fade')
  const lamp = lampClock(scenes[7], ctx, source)
  memories(scenes.slice(5, 12), source)
  home([bed, scenes[12], scenes[14]], source)
  farewell(scenes[13], source)
  const arena = ringLaunch(ctx, source, scenes[5])
  const healer = healerEntrance(ctx, source, scenes[13])
  return { actors, movies, sage, gallery, washes, lamp, arena, healer }
}
