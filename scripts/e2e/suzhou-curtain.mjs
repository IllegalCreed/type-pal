import assert from 'node:assert/strict'
import { hasInk } from './story-world-frames.mjs'

// Same fade contract for 0x46 transfers, scripted arrivals and cuts
// within one room. The caller supplies both cameras from source data.
export function inspectCurtain({
  game,
  rows,
  masked,
  cut,
  ip,
  scenes,
  departing,
  incoming,
  fullCamera = incoming,
  moving,
  hold,
  firstFullInk,
  outDuration = 600,
}) {
  const { from, firstBlack, end, to } = cut
  const before = rows[from - 1],
    after = rows[end + 1],
    full = rows[to + 1]
  const key = `cave transfer L_${ip}`
  assert(before.lit && after.lit && full.lit && from < firstBlack && end < to, key)
  const outMs = rows[firstBlack].atMs - rows[from].atMs
  const ramp = after.effects.paletteFade - rows[to].effects.paletteFade
  const inMs = game ? rows[to].atMs - rows[end].atMs : (rows[to].atMs - after.atMs) / ramp
  if (!game) assert(after.effects.paletteFade >= 0.8 && ramp > 0.75, key)
  // A longer fade becomes visually black before the final palette step.
  // Keep the original short transfer limit and also check the full clock.
  const visibleOut =
    outDuration === 600 ? 600 : outDuration * (1 - 7.5 / Math.max(...before.image.luma))
  assert(Math.abs(outMs - visibleOut) < 100 && Math.abs(inMs - 600) < 110, `${key} duration`)
  if (hold) assert(Boolean(before.dialogueWait) === (hold !== 'timed') && hasInk(before), key)
  let origin = from
  for (let j = from - 1; j <= to + 1; j++) {
    const row = rows[j],
      leaving = j < firstBlack
    if (j >= from && j <= to) masked.add(row)
    if (row.black) continue
    assert(row.lit || (row.effects.held && leaving), key)
    if (hold && leaving && row !== before) {
      assert(row.effects.held, key)
      assert.equal(row.dialogueWait, before.dialogueWait, key)
    }
    assert.deepEqual(
      [row.world.scene, row.world.camera, row.slots, row.marks],
      [
        scenes[Number(!leaving)],
        leaving ? departing : moving ? moving.get(row.id) : row === full ? fullCamera : incoming,
        ...(hold && leaving
          ? [before.slots, before.marks]
          : row === full && firstFullInk
            ? firstFullInk(ip)
            : [[], []]),
      ],
      `${key} at ${row.id}`,
    )
    if (row.effects.held) assert.deepEqual(row.cast, before.cast, `${key} held actors`)
    if (!masked.has(row)) continue
    if (game) assert.equal(row.effects.paletteFade, leaving ? 'out' : 'in', key)
    else {
      const last = rows[j - 1].effects.paletteFade
      // Resource IO may hold the exact departing pixels before the first
      // fade tick. Check both elapsed times, and never skip a moving tick.
      if (leaving && row.effects.paletteFade === 0) {
        assert(row.effects.held && last === 0 && row.pixels === before.pixels, `${key} preload`)
        assert(row.atMs - rows[from].atMs < 100, `${key} preload delay`)
        origin = j
        continue
      }
      assert(
        leaving ? row.effects.paletteFade > last : row.effects.paletteFade < last,
        `${key} fade direction at ${row.id} (${last} → ${row.effects.paletteFade})`,
      )
    }
  }
  assert(
    Math.abs(rows[firstBlack].atMs - rows[origin].atMs - visibleOut) < 100,
    `${key} moving fade`,
  )
  return {
    from: rows[from].id,
    firstBlack: rows[firstBlack].id,
    firstLight: after.id,
    end: rows[to].id,
    outMs,
    inMs,
  }
}
