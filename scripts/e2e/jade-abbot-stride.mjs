import assert from 'node:assert/strict'
import { sprite } from './story-world-frames.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { cycle, freeClock, settle } from './suzhou-party-clock.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'

// Field updates determine the starting foot before the first question. An
// interactive trigger settles the Reforge party once more (main.fireTrigger).
// No free walking is possible until the party leaves the vanished temple.
export function abbotStride({ story, r }, raw, paths, frames) {
  const game = r.engine === 'game'
  const entry = suzhouEntry(story, game)
  const trigger = interactiveRuns(story, game)[0]
  const { free } = freeClock(story, game)('s058', trigger.sceneVisit)
  const idle = [...free].filter((tick) => (game ? tick < trigger.tick : tick <= trigger.tick))
  let phase = entry.stepFrame
  for (const _ of idle) phase = settle(phase)
  if (!game) phase = settle(phase)
  const launch = phase
  const steps = []
  // Positions are the original PAL screen-space feet. The first walk is
  // the failed escape. Only Li is present on the two slow walks to Ling'er.
  for (const [ip, opcode, start, delta, count, actors] of [
    [11524, 123, 704, 16, 13, 3],
    [11679, 112, 704, -4, 8, 1],
    [11689, 112, 672, 4, 8, 1],
  ]) {
    const end = start + count * delta
    assert.deepEqual(
      [raw[ip].opcode, raw[ip].operands],
      [opcode, [Math.floor(end / 32), Math.floor((end / 2 + 672) / 16), end % 32 ? 1 : 0]],
    )
    for (let n = 1; n <= count; n++) {
      phase = (phase + 1) % 4
      const x = start + n * delta
      steps.push({ ip, actors, x, foot: n === count ? 0 : cycle[phase] })
    }
    phase = settle(phase)
  }
  let next = 0,
    current
  const ids = ['party', 'party-member-1', 'party-member-2']
  const lifts = new Map()
  for (const f of frames) {
    const [x, y] = sprite(f).position
    if (steps[next]?.x === x) current = steps[next++]
    if (!current || x !== current.x) continue
    assert.equal(y, x / 2 + 672)
    for (const id of ids.slice(0, current.actors)) {
      const actor = sprite(f, id)
      assert.equal(actor?.frame % 3, current.foot, `L${current.ip} ${id} foot at frame ${f.id}`)
    }
    if (current.foot) lifts.set(f.id, current.foot)
  }
  assert.equal(next, steps.length)
  // Compare every actor and transition. Only the identity of a proven
  // raised foot is relative to the independently calculated starting foot.
  for (const id of ids)
    for (const { row, value } of paths[id]) {
      if (!value || value.frame % 3 === 0) continue
      assert.equal(lifts.get(row.id), value.frame % 3, `unexpected lift ${id} at ${row.id}`)
    }
  return { entry: entry.stepFrame, idle, launch, feet: steps.map((s) => s.foot) }
}
