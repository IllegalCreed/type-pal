import assert from 'node:assert/strict'
import { waveCycle } from './baihe-pool-clocks.mjs'
import { bindSceneHandoffVideo, lumaDistance } from './scene-handoff.mjs'

// Game reports control on the destination tile. If that draw is a stride,
// the next field tick must restore the exact idle sprite from the preceding
// tile. Derive the expected draw from the walk, never from the tail itself.
function settleStep(frames, frame, pose, arrival) {
  const previous = frames[frame - 1]
  const next = frames[frame + 1]
  assert(previous?.painted && next && !previous.effects.held, 'unproved final stride')
  const elapsed = next.atMs - frames[frame].atMs
  assert(elapsed >= 75 && elapsed <= 125, 'missing field tick on release')
  const prior = pose(previous)
  assert.deepEqual([prior.scene, prior.map], [arrival.scene, arrival.map])
  assert.equal(prior.party.length, arrival.party.length)
  const party = arrival.party.map((actor, index) => {
    const before = prior.party[index]
    const direction = ['down', 'left', 'up', 'right'].indexOf(actor.facing)
    const standing = direction * 3
    assert(direction >= 0 && [standing + 1, standing + 2].includes(actor.frame))
    assert.deepEqual(
      [before.id, before.asset, before.facing, before.frame],
      [actor.id, actor.asset, actor.facing, standing],
    )
    assert(
      Number.isInteger(before.frameResourceId) && before.frameResourceId !== actor.frameResourceId,
    )
    const [x, y] = before.position
    const dx = direction < 2 ? -16 : 16
    const dy = direction === 0 || direction === 3 ? 8 : -8
    assert.deepEqual(actor.position, [x + dx, y + dy])
    const [left, top, w, h] = before.rect
    return {
      ...actor,
      frame: standing,
      frameResourceId: before.frameResourceId,
      rect: [left + dx, top + dy, w, h],
    }
  })
  return { ...arrival, party }
}

// A wave displaces the finished image even when the party has stopped. Prove
// the stationary subjects and the live effect separately through the last draw.
export function terminalWave({ engine, frames, worlds }, frame) {
  if (!frames[frame]?.effects.fieldMotion?.wave) return null
  const rows = frames.slice(frame)
  const pose = (row) => {
    const { scene, map, camera, cast } = worlds[row.world]
    const party = cast.filter((a) => a.id.startsWith('party'))
    assert(party.some((a) => a.id === 'party'))
    return { scene, map, camera, party }
  }
  const arrival = pose(rows[0])
  const settling = engine === 'game' && arrival.party.some((a) => a.frame % 3 !== 0)
  const held = settling ? settleStep(frames, frame, pose, arrival) : arrival
  for (const [i, row] of rows.entries()) {
    const { effects } = row
    assert.equal(row.id, frame + i)
    assert(row.painted && !effects.held && !effects.blackHold && !effects.battle)
    assert(!row.cinematic && !row.dialogue && !row.ink && !effects.paletteFade && !effects.dither)
    assert.equal(effects.wave, 2)
    assert.deepEqual(pose(row), i ? held : arrival, 'moving wave endpoint')
  }
  const advances = waveCycle(rows)
  assert(advances > 0, 'frozen terminal wave')
  if (settling) {
    assert(rows.length >= 3 && rows.at(-1).atMs - rows[1].atMs >= 75, 'release not held')
    return { frames: rows.length, advances, settledAt: rows[1].id }
  }
  return { frames: rows.length, advances }
}

// Match the entire held interval to its own time on the submitted canvas,
// then to the verified source video. Only the shorter panel may repeat its
// final picture after its last frame.
export function bindWaveTail(decoded, samples, ending, startedAt, trim, sourceEnd) {
  const last = decoded.at(-1)
  const sample = samples.at(-1)
  const end = sourceEnd ?? last.seconds
  const delta = startedAt + end * 1000 - sample.atMs
  assert(Math.abs(delta) <= 85, 'wave recording misses the final capture')
  assert(end - trim >= (ending.atMs - startedAt) / 1000 - trim + 0.1)
  const binding = bindSceneHandoffVideo(
    decoded,
    samples,
    {
      source: { atMs: ending.atMs - 65 },
      firstTargetDialogue: { atMs: startedAt + end * 1000 },
    },
    startedAt,
    trim,
  )
  assert.equal(binding.status, 'passed', JSON.stringify(binding))
  const terminal = Buffer.from(sample.luma, 'base64')
  let error = lumaDistance(terminal, last.luma)
  if (sourceEnd !== undefined) {
    assert(last.seconds >= end - trim - 0.085, 'short wave panel')
    for (const frame of decoded)
      if (frame.seconds > end - trim) error = Math.max(error, lumaDistance(terminal, frame.luma))
  }
  assert(error <= 8, 'wave terminal frame differs from its last capture')
  return { binding, error }
}
