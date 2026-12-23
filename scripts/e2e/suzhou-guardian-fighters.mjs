import assert from 'node:assert/strict'
import { asset, compact } from './story-world-frames.mjs'

const anchors = [
  [200, 176],
  [256, 152],
]
const pose = ({ frame, x, y }) => [frame, x, y]
const idle = [0, 100, 120]
export function allyPath(action, i) {
  if (action.kind === 'pass') return []
  if (action.side === 'player') {
    return action.idx === i
      ? [
          [0, -4, -2],
          [0, -7, -3],
          [0, -9, -4],
          [0, -10, -4],
          [5, -10, -4],
          [6, -10, -4],
        ]
      : []
  }
  if (action.kind === 'attack') {
    const frame = action.blocked ? 3 : 4
    return action.targetPlayerIdx === i
      ? [
          [frame, 0, 0],
          [frame, 8, 4],
          [frame, 10, 5],
        ]
      : []
  }
  return [
    ...(action.autoDefend?.includes(i) ? [[3, 0, 0]] : []),
    [4, 0, 0],
    [4, 4, 2],
    [4, 6, 3],
    [4, 7, 3],
  ]
}

export function verifyParty(players, spans, game, pathFor = allyPath) {
  for (const [i, [x, y]] of anchors.entries()) {
    const unit = players.filter((t) => t.slot === i)
    let cursor = 0
    const step = (f, dx, dy) => {
      const draw = unit[cursor++]
      assert.deepEqual(pose(draw), [f, x + dx, y + dy])
      return draw.order
    }
    step(0, 0, 0)
    for (const { action, start, end } of spans) {
      const path = pathFor(action, i)
      for (const point of path) {
        const order = step(...point)
        assert(order > start && order < end, 'fighter pose outside its action')
      }
      // The original resets the caster on the submission after resolution.
      if (path.length) step(0, 0, 0)
    }
    assert.equal(cursor, unit.length)
  }
  for (const draw of players) {
    const { slot, size, fading, alpha } = draw
    assert.deepEqual([size, fading, alpha], [slot ? [61, 61] : [57, 66], false, null])
    assert.deepEqual(
      [asset(draw.asset), typeof draw.asset],
      [slot ? 6 : 0, game ? 'number' : 'string'],
    )
  }
}

function guardPath(action) {
  if (action.side === 'player') {
    return action.skillId === '298' ? [] : [[0, 92, 120], [0, 96, 120], [0, 94, 120], idle]
  }
  if (action.kind === 'pass') return []
  if (action.kind === 'cast')
    return [[0, 112, 126], [0, 116, 128], [2, 116, 128], [3, 116, 128], idle]
  const [x, y] = anchors[action.targetPlayerIdx]
  return [[2, 100, 120], [2, 98, 119], [2, 96, 118], [2, x - 44, y - 16], [3, x - 44, y - 16], idle]
}

export function verifyFade(sequence, death, summary, game, at = idle) {
  const first = sequence.findIndex((t) => t.fading)
  assert(first > 0 && sequence.slice(first).every((t) => t.fading))
  const fade = sequence.slice(first)
  assert(death.order < fade[0].order && fade.at(-1).order < summary.order)
  for (const [i, t] of fade.entries()) {
    assert.deepEqual(pose(t), at)
    if (i === 0) assert.equal(t.alpha, null)
    else assert(t.alpha > 0 && t.alpha < (fade[i - 1].alpha ?? 1))
  }
  // Game deduplicates the same fading sprite. Reforge exposes each alpha.
  if (game) assert.equal(fade.length, 1)
  else assert(fade.length > 2 && fade[1].alpha > 0.9 && fade.at(-1).alpha < 0.1)
  return fade.length
}

function verifyGuard(of, sequence, spans, game) {
  const live = sequence.filter((t) => !t.fading)
  const poses = of('boss-frame')
  assert.deepEqual(compact(poses.map(pose)), live.map(pose))
  for (const t of sequence) {
    assert.deepEqual([t.slot, t.size], [0, t.frame === 3 ? [211, 116] : [142, 114]])
    assert(Number.isInteger(t.frame) && t.frame >= 0 && t.frame <= 3)
  }
  assert.deepEqual(pose(live[0]), idle)
  assert(
    live.some((t) => t.frame === 1),
    'missing breathing cycle',
  )
  // The Game impact phase holds frame zero. Reforge advances the two
  // breathing frames during recoil. Retain those frames separately, and
  // compare every displaced foot and every actual attack frame.
  const recoil = [],
    strikes = []
  let covered = 0
  for (const { turn, action, start, end } of spans) {
    const samples = poses.filter((t) => t.order > start && t.order < end)
    const path = compact([idle, ...samples.map((t) => [t.frame === 1 ? 0 : t.frame, t.x, t.y])])
    assert.deepEqual(path, [idle, ...guardPath(action)])
    if (path.length === 1) continue
    const kind = game && action.kind === 'cast' ? 'magic' : action.kind
    const target = action.targetPlayerIdx ?? action.targetEnemyIdx ?? (game ? -1 : null)
    for (const t of samples) {
      if (t.x === 100 && t.y === 120 && t.frame < 2) continue
      covered++
      assert.deepEqual(t.active, { turn, side: action.side, slot: action.idx, kind, target })
      if (action.side === 'player') {
        if (game) assert.equal(t.frame, 0)
        recoil.push([t.x, t.frame])
      }
    }
    if (action.side === 'enemy') strikes.push(samples.find((t) => t.frame === 3))
  }
  assert.equal(
    covered,
    poses.filter((t) => t.x !== 100 || t.y !== 120 || t.frame >= 2).length,
    'out-of-action motion',
  )
  assert.equal(strikes.length, 17)
  return { strikes, recoil }
}

export function guardianFighters(of, spans, game, death, summary) {
  const draws = of('fighter-drawn')
  const players = draws.filter((t) => t.side === 'player')
  const enemies = draws.filter((t) => t.side === 'enemy')
  assert.equal(draws.length, players.length + enemies.length)
  assert(players.every((t) => t.slot === 0 || t.slot === 1))
  verifyParty(players, spans, game)
  const fade = verifyFade(enemies, death, summary, game)
  const { strikes, recoil } = verifyGuard(of, enemies, spans, game)
  return { strikes, profile: { fade, recoil, players: players.length, enemies: enemies.length } }
}
