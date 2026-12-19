import assert from 'node:assert/strict'
import { checkPose } from './suzhou-street-poses.mjs'

// Page animations have no automatic VM. Start from the persisted fractional
// phase, consume only unpaused native action advances, then require the pose
// on both the clipped and visible spans, not just one sample per cycle.
const ambient = {
  e407: [[0, 1, 2, 3, 0], [1, 2, 2, 2, 1], 0],
  e416: [[0, 0, 1, 2, 3, 2, 1], [1, 9, 3, 3, 21, 2, 2], 1],
  e417: [[0, 1, 2, 3], [1, 1, 1, 1], 0],
  e517: [[0, 1, 0], [1, 2, 1], 0],
}
export const hasAmbientAction = (id) => Object.hasOwn(ambient, id)
export const ambientPose = (id, index) => ambient[id][0][index]
export function checkAmbientAction(story, scene, id, actor, views) {
  const [frames, lengths, loop] = ambient[id]
  const events = story.causes.filter((c) => c.entity === id && c.phase.startsWith('action-'))
  const loading = story.restoreCommits[0].payload.sceneRuntime[scene]?.actions?.find(
    (a) => a.entity === id,
  )?.base
  let index = loading?.stepIndex ?? 0
  let elapsed = loading?.elapsedInStepMs ?? 0
  let cursor = 0,
    count = 0
  function check(e) {
    const s = e.state
    assert(
      !s.finished &&
        s.source === 'automatic' &&
        s.binding.loop &&
        s.binding.sprite === `sprite-${actor.spriteNum}`,
      `wrong ambient binding ${id}`,
    )
    assert.equal(s.stepIndex, index, `wrong action step ${id}`)
    assert(Math.abs(s.elapsedInStepMs - elapsed) < 1e-6, `wrong action time ${id}`)
  }
  for (const v of views) {
    while (events[cursor]?.order < v.pass.order) {
      const e = events[cursor++]
      if (e.phase !== 'action-gate' || e.paused) continue
      const begin = events[cursor++],
        end = events[cursor++]
      assert(
        begin?.phase === 'action-advance-start' &&
          end?.phase === 'action-advance-end' &&
          !end.failed &&
          end.order < v.pass.order,
        `missing action advance ${id}`,
      )
      assert.deepEqual([e.trackId, e.dtMs, begin.advanceId], [end.trackId, end.dtMs, end.advanceId])
      check(begin)
      elapsed += e.dtMs
      index = end.state.stepIndex
      // Use the native boundary comparison to resolve a sub-nanosecond
      // rounding tie only; both accumulated time and the next paint must agree.
      const prev = begin.state.stepIndex
      if (index !== prev) {
        assert.equal(index, prev === frames.length - 1 ? loop : prev + 1)
        elapsed -= lengths[prev] * 100
      }
      assert(
        elapsed >= -1e-6 && elapsed <= lengths[index] * 100 + 1e-6,
        `wrong action boundary ${id}`,
      )
      check(end)
      count++
    }
    checkPose(v, false, id, [actor.x, actor.y], actor.direction, ambientPose(id, index))
  }
  assert(count > 0, `frozen ambient action ${id}`)
  return { advances: count, samples: views.length }
}
