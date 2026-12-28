import assert from 'node:assert/strict'
import { waveCycle } from './baihe-pool-clocks.mjs'
import { bindSceneHandoffVideo, lumaDistance } from './scene-handoff.mjs'

// A wave displaces the finished image even when the party has stopped. Prove
// the stationary subjects and the live effect separately through the last draw.
export function terminalWave({ frames, worlds }, frame) {
  if (!frames[frame]?.effects.fieldMotion?.wave) return null
  const rows = frames.slice(frame)
  const pose = (row) => {
    const { scene, map, camera, cast } = worlds[row.world]
    const party = cast.filter((a) => a.id.startsWith('party'))
    assert(party.some((a) => a.id === 'party'))
    return { scene, map, camera, party }
  }
  const held = pose(rows[0])
  for (const [i, row] of rows.entries()) {
    const { effects } = row
    assert.equal(row.id, frame + i)
    assert(row.painted && !effects.held && !effects.blackHold && !effects.battle)
    assert(!row.cinematic && !row.dialogue && !row.ink && !effects.paletteFade && !effects.dither)
    assert.equal(effects.wave, 2)
    assert.deepEqual(pose(row), held, 'moving wave endpoint')
  }
  const advances = waveCycle(rows)
  assert(advances > 0, 'frozen terminal wave')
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
