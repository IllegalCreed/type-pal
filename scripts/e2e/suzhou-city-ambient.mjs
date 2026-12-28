import assert from 'node:assert/strict'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'

// Page animations have no automatic VM. Start from the persisted fractional
// phase, consume only unpaused native action advances, then require the pose
// on both the clipped and visible spans, not just one sample per cycle.
const flicker = [[0, 2, 3, 1], [1, 1, 1, 1], 1]
const boat = [[0, 1, 0], [13, 10, 1], 0]
const ambient = {
  e579: flicker,
  e580: [...flicker, 2],
  e625: [...flicker, 3],
  e626: [...flicker, 2],
  e407: [[0, 1, 2, 3, 0], [1, 2, 2, 2, 1], 0],
  e416: [[0, 0, 1, 2, 3, 2, 1], [1, 9, 3, 3, 21, 2, 2], 1],
  e417: [[0, 1, 2, 3], [1, 1, 1, 1], 0],
  e517: [[0, 1, 0], [1, 2, 1], 0],
  e1802: boat,
  e1803: boat,
  e1804: boat,
  e2072: boat,
  e1832: [[0, 1, 0], [1, 2, 1], 0],
}
export const hasAmbientAction = (id) => Object.hasOwn(ambient, id)
export const ambientPose = (id, index) => ambient[id][0][index]
export function checkAmbientAction(story, scene, id, actor, views, advances = []) {
  const [frames, lengths, loop, entry] = ambient[id]
  const loading = suzhouEntry(story, false).payload.sceneRuntime[scene]?.actions?.find(
    (a) => a.entity === id,
  )?.base
  let index = loading?.stepIndex ?? 0
  let elapsed = loading?.elapsedInStepMs ?? 0
  let count = 0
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
    while (advances[count]?.begin.order < v.pass.order) {
      const { begin, end } = advances[count]
      assert(end.order < v.pass.order, `unfinished action advance ${id}`)
      check(begin)
      elapsed += begin.dtMs
      index = end.state.stepIndex
      // Use the native boundary comparison to resolve a sub-nanosecond
      // rounding tie only; both accumulated time and the next paint must agree.
      const prev = begin.state.stepIndex
      if (index !== prev) {
        // Page startAtMs skips the indicated loop poses only on entry.
        assert.equal(
          index,
          prev === 0 && entry ? entry : prev === frames.length - 1 ? loop : prev + 1,
        )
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
