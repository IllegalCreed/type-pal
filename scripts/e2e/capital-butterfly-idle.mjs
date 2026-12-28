import assert from 'node:assert/strict'
import enemies from '../../data/extracted/data/enemies.json' with { type: 'json' }
import objects from '../../data/extracted/data/enemy-objects.json' with { type: 'json' }
import sprites from '../../projects/pal/content/battle-sprites.json' with { type: 'json' }
import { phase } from './suzhou-guardian-effects.mjs'

function idlePeriod(source) {
  const { enemyId } = objects.find((o) => o.objectIndex === 468)
  const disk = enemies.find((e) => e.id === enemyId)
  const id = source.enemies.find((e) => e.id === 'enemy-468').battleSprite
  const { idle, idleTicksPerFrame } = sprites.find((s) => s.id === id).profile
  assert.deepEqual([disk.id, disk.idleFrames, disk.idleAnimSpeed], [71, 2, 4])
  assert.deepEqual([id, idle, idleTicksPerFrame], ['enemy-battle-71', { start: 0, count: 2 }, 4])
  return 40 * disk.idleAnimSpeed
}

// Calibrate from the mandatory recovery after the first spell, outside
// the menus. The wing moves within x=25..149, y=35..129. Use the same
// high-contrast samples in every submitted menu frame on this side.
function wings(fight, poses) {
  const active = poses.findIndex((p) => p.active)
  assert(active > 0)
  const first = poses.findIndex((p, i) => i > active && !p.active)
  const pair = poses.slice(first, first + 2)
  assert.deepEqual(
    pair.map((p) => [p.x, p.y, p.frame]),
    [
      [100, 141, 0],
      [100, 141, 1],
    ],
  )
  const [a, b] = pair.map((p) => fight.find((q) => q.atMs > p.atMs + 64).image.luma)
  const keys = Array.from(a.keys()).filter(
    (k) => k % 64 >= 5 && k % 64 < 30 && k >= 7 * 64 && k < 26 * 64 && Math.abs(a[k] - b[k]) > 35,
  )
  assert.equal(keys.length, 125, 'incomplete butterfly wing samples')
  return (row, frame) => {
    const sample = frame ? b : a
    assert(
      keys.every((k) => row.image.luma[k] === sample[k]),
      `butterfly wing at submission ${row.id}`,
    )
  }
}

// The command window ends with the first player's defense. Game advances
// on native battle ticks, Reforge on elapsed animation time. A late input
// can expose the next idle cel before the action resets the fighters.
export function verifyButterflyIdle(source, game, of, fight, poses) {
  const period = idlePeriod(source)
  const check = wings(fight, poses)
  const menus = []
  const observed = new Set()
  for (const first of of('command').filter((q) => q.slot === 0)) {
    const turn = first.turn
    const second = of('command').find((q) => q.turn === turn && q.slot === 1)
    const [reset, next] = of('action').filter((q) => q.turn === turn)
    const origin =
      turn === 1
        ? of('command-menu-drawn')[0]
        : turn <= 3
          ? of('paint').findLast((q) => q.order < first.order)
          : poses.findLast((q) => q.order < first.order)
    // After a cast two hold ticks separate the recovery from selection.
    const due = period + (turn > 3 ? 80 : 0)
    const edges = poses.filter((q) => q.order > first.order && q.order < next.order)
    assert(edges.length === 0 || edges.length === 2, 'incomplete menu idle')
    const [blink, rest] = edges
    if (blink) {
      assert(second.order < blink.order && blink.order < reset.order && reset.order < rest.order)
      assert.deepEqual(
        edges.map((q) => [q.slot, q.x, q.y, q.frame, q.active]),
        [
          [0, 100, 141, 1, null],
          [0, 100, 141, 0, null],
        ],
      )
      phase(blink, origin, due)
      assert(Math.abs(rest.atMs - reset.atMs) < 10, 'late defense pose')
      for (const q of edges) observed.add(q)
    }
    // Game stamps the canvas before the draw callback returns. Reforge stamps it after.
    const lead = game ? 2 : 0
    const frames = fight.filter((q) => q.atMs >= first.atMs - lead && q.atMs < next.atMs - lead)
    const stand = frames.find((q) => q.atMs >= reset.atMs - lead)
    assert(stand && stand.atMs - reset.atMs < 40, 'missing defense paint')
    assert(frames[0].atMs < second.atMs)
    for (const q of frames) {
      const raised = blink && q.atMs >= blink.atMs - lead && q.id < stand.id
      if (q.id < stand.id) {
        const elapsed = q.atMs - origin.atMs
        assert(
          raised ? elapsed > due - 40 && elapsed < due + 80 : elapsed < due + 40,
          'menu idle clock',
        )
      }
      check(q, raised)
    }
    if (blink)
      assert(
        frames.some((q) => q.atMs >= blink.atMs - lead && q.id < stand.id),
        'unpainted menu idle',
      )
    menus.push({
      turn,
      frames: frames.map((q) => q.id),
      edge: blink?.order ?? null,
      reset: stand.id,
    })
  }
  assert.equal(menus.length, 6)
  return { menus, casts: poses.filter((q) => !observed.has(q)) }
}
