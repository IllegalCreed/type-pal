import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { verifyReforgeTimerRegistration } from './runtime-wait-history.mjs'
import { cameraAt, sprite } from './story-world-frames.mjs'
import {
  changeRows,
  directions,
  escort,
  inspectLayers,
  inspectPoses,
  inspectPresence,
  leader,
  member,
  pixel,
} from './suzhou-world-draws.mjs'

export const script = (commands) => (ip, opcode) => {
  const c = commands[ip]
  assert.equal(c.opcode, opcode, `source changed at L_${ip}`)
  return c.operands.map((n) => (n << 16) >> 16)
}

// In the hall and east chamber the gameplay clock drives waits, motion
// and turning. Pixel readback ends later. Bind every refresh to exactly
// one delivered frame and every wait to its first eligible refresh.
export function timedRoom({ causes }, passes) {
  const frames = [...passes]
  const first = frames[0][1].causalFrame.frameId
  const last = frames.at(-1)[1].causalFrame.frameId
  const clocks = causes.filter(
    (c) => c.phase === 'clock' && c.clock.frameId >= first && c.clock.frameId <= last,
  )
  assert.equal(frames.length, clocks.length, 'missing room refresh')
  const timers = causes.filter(
    (c) =>
      c.phase === 'wait-start' &&
      c.occurrence?.timing === 'interactive' &&
      c.clock.frameId >= first &&
      c.clock.frameId <= last,
  )
  const ends = causes.filter((c) => c.phase === 'wait-end')
  assert(timers.length, 'missing room waits')
  for (const t of timers) {
    verifyReforgeTimerRegistration(t, clocks[0])
    const i = clocks.findIndex((c) => c.order > t.order && !c.frozen && c.now >= t.deadline)
    const [end, duplicate] = ends.filter((c) => c.waitId === t.waitId)
    assert(i >= 0 && end && !duplicate, 'missing room expiry')
    assert(clocks[i].order < end.order && end.order < frames[i][1].order, 'late room expiry')
    assert.deepEqual(
      [end.runId, end.reason, end.clock],
      [t.runId, 'deadline', clocks[i].clock],
      'wrong room deadline',
    )
  }
  return frames.map(([row, pass], i) => {
    const time = clocks[i]
    assert.deepEqual(pass.causalFrame, time.clock, 'wrong room refresh')
    assert(
      time.order < pass.order &&
        pass.atMs <= row.atMs &&
        row.atMs - pass.atMs < 50 &&
        (!clocks[i + 1] || row.atMs <= clocks[i + 1].atMs),
      `late room pixels at ${row.id}`,
    )
    return { ...row, beatAt: time.now }
  })
}

export function beat(start, end, count) {
  const elapsed =
    start.beatAt == null || end.beatAt == null ? end.atMs - start.atMs : end.beatAt - start.beatAt
  assert(
    Math.abs(elapsed - 100 * count) < 50,
    `expected ${count} beats from frame ${start.id} to ${end.id}, got ${Math.round(elapsed)} ms`,
  )
}

// Validate runs in both directions. Missing, extra, transient or reordered
// poses all change a boundary, even if the actor returns to the same place.
export function track(name, rows, read, expected) {
  const changes = changeRows(rows, read)
  for (const [i, row] of changes.entries()) {
    const cue = expected[i]
    assert.deepEqual(read(row), cue?.value, `${name} change ${i} at ${row.id}`)
    if (cue.beats) beat(changes[i - 1], row, cue.beats)
  }
  assert.equal(changes.length, expected.length, `incomplete ${name}`)
  return changes
}
export const cue = (value, beats) => ({ value, beats })
export const at = (x, y, facing, frame = 3 * directions.indexOf(facing)) => [x, y, facing, frame]
export const drawn = (row, id = 'party') => {
  const actor = sprite(row, id)
  return actor ? [...actor.position, actor.facing, actor.frame] : null
}

// Permit only the camera paths reachable by L_7752/7860/7911/7936 and
// L_7961-7982. The score then enforces the exact order and every hold.
export function tournamentCamera(row) {
  const lead = leader(row)
  if (!lead) return false
  const [x, y] = lead.position
  const [a, b] = row.world.camera
  if (row.world.scene === 's032') {
    if (x === 1200 && y === 776) return a >= 896 && a <= 1040 && a % 2 === 0 && b === a / 2 + 144
    if ((x === 1192 && y === 772) || (x === 1184 && y === 768)) return a === 992 && b === 640
    if (x === 1176 && y === 760) return a === 992 && b === 636
    if (x <= 1168 && x >= 1056 && a === x - 176 && b === y - 120) return true
  }
  return equal(cameraAt(lead.position), row.world.camera)
}

const animated = new Set([
  'e547',
  'e548',
  'e549',
  'e550',
  'e551',
  'e559',
  'e566',
  'e572',
  'e573',
  'e576',
  'e580',
  'e623',
  'e624',
  'e626',
])

// All actors have a native candidate, including the crowd outside the
// viewport. Distinguish true absence from clipping and validate the PAL
// culling edge, draw anchor, depth and asset for every painted sample.
export function stage(rows, passAt, source, commands, game, hashes) {
  const passes = new Map()
  for (const row of rows) {
    const pass = passAt(row)
    passes.set(row, pass)
    assert(
      leader(row) && row.cast.every((a) => member(a.id) || source.has(a.id)),
      `unexpected cast at ${row.id}`,
    )
    assert.equal(
      new Set(row.cast.map((a) => a.id)).size,
      row.cast.length,
      `duplicate cast at ${row.id}`,
    )
    inspectPresence(row, pass, source, game, (id) => {
      const state = pass.actors.get(id)
      const actor = source.get(id)
      if (state?.visible && !animated.has(id))
        assert.deepEqual(
          pixel(state.position, game),
          [actor.x, actor.y],
          `${id} moved at ${row.id}`,
        )
      // The challenger is hidden only while Li holds the first two
      // impact gestures. L_7866 brings him back at his landing point.
      if (id === 'e549') return leader(row).asset !== 242 || leader(row).frame >= 2
      // Lin's retreat includes clipped steps. Its full native visibility
      // window through L_8080 is checked by the separate movement score.
      if (id === 'e548') return state?.visible
      if (['e547', 'e576', 'e623', 'e624'].includes(id)) return Boolean(sprite(row, id))
      return undefined
    })
    const cast = row.cast.filter((a) => !member(a.id))
    inspectPoses({ ...row, cast }, source, commands, animated, animated)
    const follower = sprite(row, escort)
    if (follower) assert.equal(follower.asset, 3, `escort asset at ${row.id}`)
  }
  const native = (row, id) => {
    const state = passes.get(row).actors.get(id)
    assert(state, `missing ${id} candidate at ${row.id}`)
    return state.visible ? [...pixel(state.position, game), state.facing] : null
  }
  const layers = (changes = []) => {
    const current = new Map(source)
    for (const row of rows) {
      for (const [first, id, layer] of changes) {
        if (row === first) current.set(id, { ...source.get(id), sLayer: layer })
      }
      inspectLayers(row, current, game, hashes, tournamentCamera)
    }
  }
  return { passes, native, layers }
}
