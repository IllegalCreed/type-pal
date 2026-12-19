import assert from 'node:assert/strict'
import { test } from 'node:test'
import { restoreSpans } from './suzhou-street-poses.mjs'

// The errand child's Reforge foot [89,21,0] projects to (1088,880).
// Two renders share one receipt. Only the camera changes between them.
const visit = { scene: 's023', sceneVisit: 4 }
const views = [19, 20].map((renderId, i) => ({
  ...visit,
  renderId,
  view: { camera: { x: 944 + 16 * i, y: 760 } },
}))
const pose = { position: [89, 21, 0], facing: 'down', frame: 0, visible: true }
const commit = { ...visit, kind: 'actor', id: 'e429', state: pose }
const draw = {
  ...visit,
  id: 'e429',
  kind: 'actor-render',
  renderId: 19,
  throughRenderId: 20,
  state: { ...pose, drawStatus: 'drawn', geometry: { worldRect: [1079, 848, 18, 39] } },
}
function check(...draws) {
  const source = new Map([['e429', { nSpriteFrames: 3 }]])
  restoreSpans({ events: [commit, ...draws], worldRenders: views }, source, false, 's023', views)
}

test('the restored NPC span cannot include an unrecorded render', () => {
  check(draw)
  assert.throws(() => check({ ...draw, throughRenderId: 21 }), /span.*e429/)
})

test('a matching pose from another visit cannot satisfy the final restored pass', () => {
  const first = { ...draw, throughRenderId: 19 }
  const last = { ...draw, renderId: 20 }
  check(first, last)
  assert.throws(() => check(first, { ...last, sceneVisit: 3 }), /visit.*e429/)
  assert.throws(
    () => check(first, { ...last, state: { ...last.state, frame: 1 } }),
    /restored e429 at 20/,
  )
})

test('the native draw queue includes the exact left and top culling boundaries', () => {
  const sample = (x, y) => {
    const worldRenders = [{ ...views[0], view: { camera: { x, y } } }]
    const fresh = { worldRenders, events: [commit, { ...draw, throughRenderId: 19 }] }
    restoreSpans(fresh, new Map([['e429', { nSpriteFrames: 3 }]]), false, 's023', worldRenders)
  }
  // The rectangle ends at x=1097 and the admission test uses foot+11=891.
  sample(1097, 760)
  sample(944, 891)
  assert.throws(() => sample(1098, 760), /restored e429 at 19/)
  assert.throws(() => sample(944, 892), /restored e429 at 19/)
})
