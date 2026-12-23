import assert from 'node:assert/strict'
import { delay } from './suzhou-serpent-room.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { blackoutWindows, changeRows, compact, windows } from './suzhou-world-draws.mjs'

const transitions = [
  ['s034', [544, 1024], 's035', [1360, 664]],
  ['s035', [320, 752], 's036', [928, 384]],
  ['s037', [896, 576], 's039', [1456, 872]],
]
const normal = [255, 255, 255],
  night = [117, 229, 255]

// L_8855 replaces the battle with the breached room. The final narration
// may be held for a refresh, never a lit or blank map behind it.
export function serpentCuts(rows, game) {
  const a = rows.findIndex((r) => r.effects.battle)
  const b = rows.findIndex((r) => r.lit && r.world.scene === 's037')
  assert(
    a > 0 && b > a && rows[a - 1].lit && rows[a - 1].world.scene === 's036',
    'serpent battle boundary',
  )
  const first = rows[b],
    previous = rows[a - 1]
  assert(
    !first.slots.length && !first.marks.length && !previous.slots.length && !previous.marks.length,
    'ink across battle',
  )
  let held = false
  for (const row of rows.slice(a, b)) {
    assert(!row.black && !row.cinematic && !row.lit, `unexpected battle overlay ${row.id}`)
    if (row.effects.battle) assert(!held, 'battle resumed after closing')
    else {
      assert(row.effects.held && !row.world, `unexpected submission after battle ${row.id}`)
      held = true
    }
  }
  const [hall, garden, west] = windows(rows.slice(0, a), [
    ['s034', 'day'],
    ['s035', 'night'],
    ['s036', 'night'],
  ])
  const [dim, bright, hill] = windows(rows.slice(b), [
    ['s037', 'night'],
    ['s037', 'day'],
    ['s039', 'night'],
  ])
  const parts = [hall, garden, west, dim.concat(bright), hill]
  const cuts = blackoutWindows(rows)
  assert.equal(cuts.length, transitions.length, 'unexpected serpent blackout')
  const covered = new Set()
  const fades = cuts.map(({ from, firstBlack, end, to }, i) => {
    const [out, depart, incoming, arrive] = transitions[i],
      before = rows[from - 1],
      after = rows[end + 1]
    const key = `serpent cut ${i}`
    assert(before.lit && after.lit && rows[to + 1].lit, key)
    const outMs = rows[firstBlack].atMs - rows[from].atMs
    // RF may first submit the new room once the ramp is already running.
    // Measure the *observed* slope using both palette values, not the
    // asset-loading time between the black and first non-black frames.
    const duration = rows[to].atMs - after.atMs
    const ramp = after.effects.paletteFade - rows[to].effects.paletteFade
    const inMs = game ? rows[to].atMs - rows[end].atMs : duration / ramp
    if (!game) assert(after.effects.paletteFade >= 0.8 && ramp > 0.75, key)
    assert(
      Math.abs(outMs - 600) < 100 && Math.abs(inMs - 600) < 110,
      `${key} durations ${outMs}/${inMs}`,
    )
    assert.equal(before.slots.length, i === 2 ? 1 : 0, key)
    for (let j = from; j <= to; j++) {
      const row = rows[j],
        leaving = j < firstBlack
      covered.add(row)
      if (row.black) continue
      assert(row.lit || (row.effects.held && leaving), key)
      assert.deepEqual(
        [row.world.scene, row.world.camera, row.slots],
        leaving ? [out, depart, before.slots] : [incoming, arrive, []],
        `${key} at ${row.id}`,
      )
      if (!leaving) assert(!row.marks.length, key)
    }
    return {
      from: rows[from].id,
      firstBlack: rows[firstBlack].id,
      firstLight: after.id,
      end: rows[to].id,
      outMs,
      inMs,
    }
  })
  for (const [i, row] of rows.entries()) {
    if (i >= a && i < b) continue
    assert(
      !row.effects.battle &&
        !row.cinematic &&
        !row.effects.dither &&
        !row.effects.shake &&
        !row.effects.wave,
      `unplanned effect ${row.id}`,
    )
    if (!covered.has(row))
      assert(row.lit && !row.fading && !row.backdropBlack, `unexpected darkness ${row.id}`)
    if (row.black) continue
    const dark = row.world.ambience === 'night'
    if (game) assert.equal(row.effects.nightPalette, dark, `wrong palette ${row.id}`)
    else if (row.world.scene !== 's037')
      assert.deepEqual(row.effects.tint, dark ? night : normal, `wrong tint ${row.id}`)
  }
  return { parts, fades }
}

// The top strip is unoccluded throughout L_8863. Inspect the actual
// post-composition values alongside the palette writes, so a correct
// ambience label alone cannot hide a missing or premature light.
function reveal(game, views) {
  const lit = views.find((v) => v.row.world.ambience === 'day')
  delay(views[0], lit, 16, game, 'lamp ignition')
  const light = lit.pass.atMs
  const opening = views.filter((v) => !v.row.slots.length && v.row.atMs < light + 3700)
  const level = (v) => v.row.image.luma.subarray(0, 64).reduce((a, b) => a + b) / 64
  const changes = changeRows(opening, level)
  const lo = level(changes[0]),
    hi = level(changes.at(-1))
  assert(hi - lo > 15 && changes.length >= 32, 'missing illumination ramp')
  let n = 0
  for (const v of opening) {
    const { row } = v,
      dt = v.pass.atMs - light
    const t = Math.max(0, Math.min(1, dt / 3200))
    if (game) {
      if (v === changes[n + 1]) {
        n++
        assert.equal(v.pass.tick - lit.pass.tick, n, 'lamp palette beat')
      }
    } else {
      const values = row.effects.tint
      assert(
        values.length === 3 &&
          values.every((v, i) => Math.abs(v - (night[i] + t * (255 - night[i]))) <= 1),
        `room ramp tint ${row.id}`,
      )
    }
    assert(Math.abs(level(v) - (lo + (hi - lo) * t)) < 1.5, `wrong visible lamp light at ${row.id}`)
  }
  if (game) assert.equal(n, 31)
  else
    assert.deepEqual(
      compact(
        views.filter((v) => v.row.atMs > light + 3300),
        (v) => v.row.effects.tint,
      ),
      [normal],
    )
  return { first: lit.row.id, changes: changes.length, lo, hi }
}

export function lamp(config, views) {
  const { story, game, commands } = config
  const op = commands[9009]
  assert.deepEqual(op.operands.slice(0, 2), [614, 35650])
  const frames = story.causes.filter(
    (c) =>
      c.phase === 'command' &&
      (game
        ? c.actor === 613 && c.channel === 'auto' && c.command.op === 'raw'
        : c.occurrence?.self?.entity === 'e613' &&
          c.occurrence.timing === 'auto' &&
          c.occurrence.command.command?.kind === 'setEntityFrame'),
  )
  let count = 0
  for (const v of views) {
    while (frames[count]?.order < v.pass.order) {
      const c = frames[count],
        frame = commands[op.operands[1] + (count % 3)].operands[0]
      if (game) assert.equal(c.ip, op.operands[1] + (count % 3))
      else if (count) assert.equal(c.tick, frames[count - 1].tick + 1, 'room light stopped')
      assert.equal(
        game ? c.command.operands[0] : c.occurrence.command.command.frame,
        frame,
        'wrong lamp advance',
      )
      count++
    }
    checkPose(v, game, 'e613', [1120, 688], 0, count ? ((count - 1) % 3) + 1 : 0)
  }
  assert(count > 0, 'missing lamp advances')
  const first = views.find((v) => v.pass.order > frames[0].order)
  if (game) {
    const active = story.causes.filter(
      (c) => c.scene === 's037' && c.phase === 'auto-batch-start' && c.tick >= first.pass.tick,
    )
    assert.deepEqual(
      frames.map((c) => c.tick),
      active.map((c) => c.tick),
      'lamp auto clock',
    )
  }
  const arrival = views.find((v) => v.pass.actors.get('e616').frame === 12)
  delay(arrival, first, commands[9008].operands[0] + 2, game, 'room lamp first frame')
  return { count, ...reveal(game, views) }
}
