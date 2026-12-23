import assert from 'node:assert/strict'
import { compact } from './story-world-frames.mjs'
import { phase } from './suzhou-guardian-effects.mjs'
import { allyPath, verifyFade, verifyParty } from './suzhou-guardian-fighters.mjs'

const position = (t) => [t.x, t.y]
const pose = (t) => [t.frame, t.x, t.y]

function displaced(slot, draws, spans, game, [x, y]) {
  const changes = draws.filter((t) => t.x !== x || t.y !== y)
  let i = 0
  const starts = new Map()
  for (const span of spans) {
    const { action, turn, start, end } = span
    const enemy = action.side === 'enemy'
    let path = []
    if (action.magicHits?.some((t) => t.idx === slot))
      path = [
        [x - 8, y],
        [x - 4, y],
        [x - 6, y],
      ]
    else if (slot === 1 && enemy) {
      if (action.kind === 'cast')
        path = [
          [112, 130],
          [116, 132],
        ]
      else if (action.kind === 'attack') {
        const strike = action.targetPlayerIdx ? [212, 136] : [156, 160]
        path = [[98, 123], [96, 122], [94, 121], strike]
      }
    }
    if (!path.length) continue
    const samples = changes.slice(i, i + path.length)
    assert.deepEqual(samples.map(position), path)
    const active = {
      turn,
      side: action.side,
      slot: action.idx,
      kind: game && action.kind === 'cast' ? 'magic' : action.kind,
      target: action.targetPlayerIdx ?? action.targetEnemyIdx ?? (game ? -1 : null),
    }
    for (const [j, t] of samples.entries()) {
      assert(t.order > start && t.order < end, 'fighter moved outside its own action')
      assert.deepEqual(t.active, active)
      phase(t, samples[0], j === 3 ? 160 : 40 * j)
    }
    const returned = draws[draws.indexOf(samples.at(-1)) + 1]
    assert.deepEqual(position(returned), [x, y])
    assert(returned.order <= end, 'fighter failed to return')
    starts.set(span, samples[0])
    i += path.length
  }
  assert.equal(i, changes.length, 'unbound fighter motion')
  return starts
}

function beeMotion(live, summon, impact, game, actions) {
  const times = [0, 1200, 1240]
  for (const [i, ms] of times.entries()) {
    assert.equal(live[i].frame, i)
    phase(live[i], summon, ms)
  }
  const hit = live.indexOf(impact)
  assert(hit > 3)
  const before = live.slice(0, hit)
  const frames = before.map((t) => t.frame)
  assert.deepEqual([...new Set(frames)].sort(), [0, 1, 2, 3])
  // Game advances idle only on gesture ticks. Reforge uses a 40 ms
  // idle clock after the summon, and freezes the defeated visual at 0.
  for (let i = 3; i < frames.length; i++) {
    const current = before[i],
      prev = before[i - 1]
    const next = (prev.frame + 1) % 4
    const reset = game
      ? actions.slice(5, 8).some((a) => prev.order < a.order && current.order > a.order)
      : current.order > actions[8].order
    if (reset) assert.equal(current.frame, 0, 'missing bee reset')
    else if (game || i > 3) assert.equal(current.frame, next, 'skipped bee pose')
    const gap = current.atMs - prev.atMs
    if (!game && i > 3) assert(gap > 0 && gap < 80, 'stalled swarm')
  }
  phase(before[3], summon, 2420)
  const recoil = live.slice(hit)
  assert.equal(recoil.length, 4)
  assert(recoil.every((t) => t.frame === (game ? before.at(-1).frame : 0)))
  return { frames, recoil: recoil[0].frame }
}

export function foxFighters(of, spans, game, points, requests, summary) {
  const all = of('fighter-drawn'),
    players = all.filter((t) => t.side === 'player'),
    enemies = all.filter((t) => t.side === 'enemy')
  assert.equal(all.length, players.length + enemies.length)
  assert(players.every((t) => t.slot === 0 || t.slot === 1))
  verifyParty(players, spans, game, (action, i) =>
    action.side === 'enemy' && action.kind === 'cast' && action.targetPlayerIdx !== i
      ? []
      : allyPath(action, i),
  )
  const poses = of('boss-frame')
  for (const t of [...poses, ...enemies]) assert(Object.hasOwn(points, t.slot))
  const death = requests.at(-1),
    summon = requests.find((t) => t.asset === 212),
    beeDeaths = requests.filter((t) => t.asset === 30)
  assert.equal(beeDeaths.length, 4)
  assert(beeDeaths[0].order > spans[8].start && beeDeaths.at(-1).order < spans[9].end)
  const foxEnd = verifyFade(
    enemies.filter((t) => t.slot === 1),
    death,
    summary,
    game,
    [0, ...points[1]],
  )
  const swarm = []
  let boss
  for (const [slot, point] of points.entries()) {
    const fox = slot === 1,
      sequence = enemies.filter((t) => t.slot === slot)
    const live = sequence.filter((t) => !t.fading)
    const draws = poses.filter((t) => t.slot === slot)
    assert.deepEqual(compact(draws.map(pose)), live.map(pose))
    for (const t of sequence) {
      assert.deepEqual(t.size, fox ? [122, 111] : [30, 64])
      assert(Number.isInteger(t.frame) && t.frame >= 0 && t.frame < (fox ? 1 : 4))
    }
    const steps = displaced(slot, draws, spans, game, point)
    if (fox) {
      assert.deepEqual(pose(live[0]), [0, ...point])
      assert(live[0].order < of('command-menu-drawn')[0].order)
      boss = steps
      continue
    }
    assert(live[0].order > summon.order && live[0].order < of('action')[5].order)
    assert.equal(steps.size, 1)
    const impact = steps.get(spans[8])
    const hit = live.find((t) => t.x === impact.x && t.y === impact.y)
    assert(hit.order < beeDeaths[0].order)
    const motion = beeMotion(live, summon, hit, game, of('action'))
    const fade = verifyFade(sequence, beeDeaths.at(-1), of('action')[9], game, [0, ...point])
    phase(sequence[live.length], beeDeaths[0], 0)
    const clock = sequence.map((t) => t.atMs)
    if (swarm.length) {
      assert.deepEqual(motion, swarm[0].motion)
      assert.equal(clock.length, swarm[0].clock.length)
      assert(
        clock.every((ms, i) => Math.abs(ms - swarm[0].clock[i]) < 15),
        'split swarm',
      )
    }
    swarm.push({ motion, clock, fade })
  }
  assert.equal(boss.size, 30)
  return {
    boss,
    profile: {
      players: players.length,
      enemies: enemies.length,
      foxEnd,
      beeIdle: swarm[0].motion,
      beeFades: swarm.map((t) => t.fade),
    },
  }
}
