import assert from 'node:assert/strict'
import { actorRenderPasses, admitsEventSprite } from './native-actor-passes.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { directions, pixel } from './suzhou-world-draws.mjs'

export function checkPose({ row, pass }, game, id, point, dir, frame) {
  const s = pass.actors.get(id),
    key = `${id} beat ${pass.tick} at frame ${row.id}`
  assert(s?.visible, `early exit ${key}`)
  assert.deepEqual([pixel(s.position, game), s.facing], [point, directions[dir]], key)
  if (s.frame != null || !game) assert.equal(s.frame ?? s.viewportCull?.frame, frame, key)
  const paint = row.cast.find((a) => a.id === id)
  if (paint)
    assert.deepEqual(
      [paint.position, paint.facing, paint.frame],
      [point, directions[dir], frame],
      key,
    )
  return Boolean(paint)
}

export function nativePoseFrame(state, actor, game) {
  const local = state.frame ?? 0
  if (!game) return local
  const n = actor.nSpriteFrames
  return directions.indexOf(state.facing) * n + (n === 3 ? cycle[local % 4] : local)
}

function restoredRect(e, commit, actor, game) {
  const { state: s, id } = e
  const key = `restored ${id} at ${e.renderId}`
  assert(commit && commit.sceneVisit === e.sceneVisit, `unbound visit for ${key}`)
  const committed = commit.state
  assert.equal(s.visible, committed.visible, `restored visibility ${id}`)
  if (!s.visible) return null
  assert.deepEqual([s.position, s.facing], [committed.position, committed.facing], key)
  if (s.frame != null || !game)
    assert.equal(s.frame ?? s.viewportCull?.frame, nativePoseFrame(committed, actor, game), key)
  const [x, y] = pixel(s.position, game)
  const [left, top, w, h] = s.geometry.worldRect
  assert.deepEqual([left + Math.floor(w / 2), top + h], [x, y + 7], key)
  return s.geometry.worldRect
}

// A restored route has one visit and no separate presentation recorder.
// The native tap compresses unchanged draws, even if the camera moves.
export function restoreSpans(fresh, source, game, scene, views) {
  const latest = new Map()
  const rectangles = new Map()
  for (const event of fresh.events) {
    const { id } = event
    if (event.scene !== scene || !source.has(id)) continue
    if (event.kind === 'actor') latest.set(id, event)
    if (event.kind === 'actor-render') {
      assert(Number.isSafeInteger(event.throughRenderId), `missing restored span end for ${id}`)
      rectangles.set(event, restoredRect(event, latest.get(id), source.get(id), game))
    }
  }
  const frames = new Map(views.map((v) => [v.renderId, v]))
  const next = new Map()
  for (const [renderId, event] of actorRenderPasses(fresh)) {
    const { id } = event
    if (!rectangles.has(event)) continue
    const key = `restored ${id} at ${renderId}`
    const pass = frames.get(renderId)
    assert(pass && event.sceneVisit === pass.sceneVisit, `wrong visit for ${key}`)
    assert.equal(renderId, next.get(id) ?? views[0].renderId, `missing ${key}`)
    next.set(id, renderId + 1)
    const rect = rectangles.get(event)
    if (!rect) continue
    assert.equal(event.state.drawStatus === 'drawn', admitsEventSprite(rect, pass.view.camera), key)
  }
  for (const id of source.keys())
    assert.equal(next.get(id), views.at(-1).renderId + 1, `truncated restored ${id}`)
}
