import assert from 'node:assert/strict'
import { frogOrigin } from './mountain-fights.mjs'
import { caveBeats } from './suzhou-cave-party.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'

// Rebuild departure from the actual entry cursors and native world clock.
// Reading the runner's sampled guard alone would miss a late first key.
export function verifyPassDeparture(r, story, fragment = '085') {
  const [scene, direction, fast, slow, phase] = {
    '085': ['s102', 'ArrowUp', 1894, 1901, 14],
    '086': ['s101', 'ArrowLeft', 1849, 1853, 12],
    '086-plank': ['s101', 'ArrowUp', 1854, 1853, 2],
    '087': ['s101', 'ArrowUp', 1854, 1853, 14],
    '092': ['s104', 'ArrowLeft', 1929, 1934, 0],
  }[fragment]
  const game = r.engine === 'game'
  const { payload } = suzhouEntry(story, game)
  const { start, at, previous, next } = r.patrolDeparture
  const moved = story.events.find(
    (e) =>
      e.kind === 'actor' &&
      e.id === 'party' &&
      e.before &&
      e.source === (game ? 'commit:tickSceneInput' : 'commit:player.input') &&
      e.state.position.slice(0, 2).some((v, i) => v !== e.before.position[i]),
  )
  assert.equal(moved.scene, scene)
  const beats = caveBeats(story, game, []).get(moved.sceneVisit)
  const count = beats.findIndex((b) => b.tick === moved.tick)
  assert(count > 0, 'no pursuit observation before the first mountain step')
  const edge = story.causes.find((q) => q.order === beats[count - 1].order)
  const key = story.inputs.findLast((q) => q.type === 'keydown' && q.order < moved.order)
  assert.equal(key.key, direction)
  assert(
    start < at && edge.atMs <= at && at <= key.atMs && key.atMs < moved.atMs,
    'late patrol departure',
  )
  if (game) {
    const cursor = (n) => payload.gs.allEventObjects[n].autoCursor
    for (const [sample, n] of [
      [previous, phase + 17],
      [next, phase],
    ]) {
      const [ip, idleFrameCount, guard] = sample
      assert.equal(frogOrigin({ ip, idleFrameCount }), n % 9)
      assert.equal(guard, 41124 + (n % 2))
    }
    assert.equal((frogOrigin(cursor(fast)) + count) % 9, phase % 9)
    assert.equal(((cursor(slow)?.ip ?? 41124) - 41124 + count) % 2, phase % 2)
  } else {
    const expected = [fast, slow].map(
      (n) => (payload.sceneRuntime[scene]?.entities?.[`e${n}`]?.motion?.gait?.phase ?? 0) + count,
    )
    assert.deepEqual(
      previous,
      expected.map((k) => k - 1),
    )
    assert.deepEqual(next, expected)
    assert.deepEqual([next[0] % 9, next[1] % 2], [phase % 9, phase % 2])
  }
}
