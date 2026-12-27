import assert from 'node:assert/strict'
import { compact } from './story-world-frames.mjs'
import { phase } from './suzhou-guardian-effects.mjs'

const pose = ({ frame, x, y }) => [frame, x, y]
const anchors = [
  [70, 140],
  [100, 120],
  [160, 100],
]
const formation = [
  [180, 180, 57, 66],
  [234, 170, 56, 63],
  [270, 146, 61, 61],
]

// Game reports at resolution, Reforge at commitment. Bind each move to
// the interval for that actor instead of comparing two independent lists.
export function elderSpans(of, moves, game, finished) {
  const commands = of('command'),
    actions = of('action')
  return moves.map((m, i) => {
    const { turn } = m
    const start = game
      ? Math.max(actions[i - 1]?.order ?? 0, commands[turn * 3 - 1].order)
      : actions[i].order
    const end = game
      ? actions[i].order
      : Math.min(
          actions[i + 1]?.order ?? finished.order,
          commands[turn * 3]?.order ?? finished.order,
        )
    assert(end > start)
    return {
      ...m,
      action: actions[i],
      start,
      end,
      contains: (p) => p.order > start && p.order < end,
    }
  })
}

// Reforge dispatch carries less than one 40ms beat into the attack.
// Bound that one carry using every observed first eligible update, including
// the intermediate offsets, not separate tolerances around the two returns.
// At each visible pose the present-mode player discards a full-frame
// backlog, preserving that submitted pose. The next beat then has an
// exact origin. The sound-only frame at 160ms cannot reset the clock.
function spearClock(story, of, m) {
  const clocks = story.causes.filter((q) => q.phase === 'clock')
  const clock = (q) => {
    const index = clocks.findLastIndex((t) => t.atMs <= q.atMs)
    const previous = clocks[index - 1].clock
    const cur = clocks[index].clock
    assert(!cur.frozen && !cur.stepping && cur.frameId === previous.frameId + 1)
    assert(cur.now > previous.now)
    return { id: cur.frameId, now: cur.now, before: previous.now }
  }
  const first = clock(m.sound)
  const poses = of('fighter-drawn').filter(
    (t) => m.contains(t) && (t.side === 'enemy' || t.frame !== 0),
  )
  const times = [0, 80, 120, 200, 280, ...(m.blocked ? [] : [360]), 400, 440, 560, 600]
  assert.equal(poses.length, times.length)
  assert.deepEqual(clock(m.action), first)
  assert.deepEqual(clock(poses[0]), first)
  if (m.blocked) poses.splice(5, 0, m.hit)
  else assert.deepEqual(clock(poses[5]), clock(m.hit))
  const timesAndDurations = [
    [80, 40],
    [120, 40],
    [200, 80],
    [280, 80],
    [360, 40],
    [400, 40],
    [440, 120],
    [560, 40],
    [600, 200],
  ]
  let admissible = [{ low: 0, high: 40, origin: null, resets: [] }]
  const ticks = [first.id]
  for (const [i, [beat, duration]] of timesAndDurations.entries()) {
    const { id, before, now } = clock(poses[i + 1])
    assert(id > ticks.at(-1))
    ticks.push(id)
    const next = []
    for (const q of admissible) {
      const reset = { origin: now - beat, resets: [...q.resets, beat] }
      if (q.origin !== null) {
        const due = q.origin + beat
        if (before < due && due <= now) next.push(now - due >= duration ? { ...q, ...reset } : q)
        continue
      }
      const low = Math.max(q.low, beat - (now - first.now))
      const high = Math.min(q.high, beat - (before - first.now))
      const cut = beat + duration - (now - first.now)
      if (low < Math.min(cut, high)) next.push({ ...q, low, high: Math.min(cut, high) })
      if (Math.max(low, cut) < high) next.push({ ...q, low: Math.max(low, cut), high, ...reset })
    }
    assert(next.length, 'inconsistent spear dispatch cadence')
    admissible = next
  }
  return { dispatch: first.id, recovery: ticks.at(-2), home: ticks.at(-1), ticks, admissible }
}

function attackPath(slot) {
  const [x, y] = anchors[slot]
  if (slot === 1)
    return [
      [0, 112, 126, -80],
      [0, 116, 128, -40],
      ...[0, 80, 160, 240, 320, 400, 560, 640].map((t, i) => [i + 1, 116, 128, t]),
      [0, x, y, 1560],
    ]
  return [
    [1, x, y, 0],
    [1, x - 2, y - 1, 80],
    [1, x - 4, y - 2, 120],
    [1, 190, 154, 200],
    [2, 190, 154, 280],
    [0, x, y, 560],
  ]
}
function opponent(of, draws, slot, spans, game) {
  const initial = [0, ...anchors[slot]]
  const bosses = of('boss-frame').filter((t) => t.slot === slot)
  const path = [initial]
  for (const m of spans) {
    if (m.side !== 'enemy' || m.slot !== slot) continue
    const kind = game && m.kind === 'cast' ? 'magic' : m.kind
    const seq = attackPath(slot)
    const own = bosses.filter(
      (t) => m.contains(t) && (t.frame !== 0 || t.x !== initial[1] || t.y !== initial[2]),
    )
    assert.equal(own.length, seq.length - 1)
    for (const [i, [f, x, y, time]] of seq.entries()) {
      const t = draws[path.length]
      assert(m.contains(t), 'enemy pose outside action')
      if (game || slot === 1) phase(t, m.sound, time)
      if (i < own.length) {
        assert.deepEqual(own[i].active, {
          turn: m.turn,
          side: 'enemy',
          slot,
          kind,
          target: m.target,
        })
        assert.deepEqual(pose(own[i]), [f, x, y])
        phase(t, own[i], 0)
      }
      path.push([f, x, y])
    }
  }
  assert.deepEqual(draws.map(pose), path)
  assert.deepEqual(compact(bosses.map(pose)), path)
}

function team(draws, slot, spans, game) {
  const [x, y] = formation[slot]
  let cursor = 0
  function step(frame, dx = 0, dy = 0) {
    const q = draws[cursor++]
    assert.deepEqual(pose(q), [frame, x + dx, y + dy])
    return q
  }
  step(0)
  for (const m of spans) {
    if (m.side === 'player') {
      if (m.slot === slot) phase(step(3), m.action, 0)
      continue
    }
    if (m.kind === 'cast') {
      for (const [i, [dx, dy]] of [
        [0, 0],
        [4, 2],
        [6, 3],
        [7, 3],
      ].entries()) {
        const q = step(4, dx, dy)
        assert(m.contains(q))
        phase(q, m.shot, 630 + 40 * i)
      }
      phase(step(m.hp[slot] === 0 ? 2 : 3), m.shot, 870)
    } else if (slot === m.target) {
      const frame = m.blocked ? 3 : 4
      for (const [dx, dy, t] of [
        [0, 0, 0],
        [8, 4, 40],
        [10, 5, 80],
      ]) {
        if (m.blocked && t === 0) continue
        const q = step(frame, dx, dy)
        assert(m.contains(q))
        if (game) phase(q, m.hit, t)
      }
      const home = step(3)
      if (game) phase(home, m.hit, 240)
    }
    if (m.turn === 1 && m === spans.findLast((q) => q.turn === 1)) step(0)
  }
  assert.equal(cursor, draws.length)
}

export function elderFighters(of, spans, menu, game, story) {
  const renders = of('fighter-drawn')
  let seen = 0
  for (const side of ['enemy', 'player'])
    for (const slot of [0, 1, 2]) {
      const player = side === 'player'
      const draws = renders.filter((t) => t.side === side && t.slot === slot)
      assert(draws[0].order < menu.order)
      const size = player ? formation[slot].slice(2) : slot === 1 ? [88, 155] : [135, 86]
      const fighter = [0, 1, 6][slot]
      for (const q of draws) {
        assert.deepEqual([q.size, q.alpha, q.fading], [size, null, false])
        if (player) assert.equal(q.asset, game ? fighter : `player-fighter-${fighter}`)
        seen++
      }
      if (player) team(draws, slot, spans, game)
      else opponent(of, draws, slot, spans, game)
    }
  assert.equal(seen, renders.length)
  for (const q of of('boss-frame')) assert(anchors[q.slot])
  const spears = game
    ? []
    : spans.filter((m) => m.kind === 'attack').map((m) => spearClock(story, of, m))
  return { fighters: seen, spears }
}
