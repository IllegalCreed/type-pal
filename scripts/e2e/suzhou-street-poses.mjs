import assert from 'node:assert/strict'
import { cycle } from './suzhou-party-clock.mjs'
import { directions, pixel } from './suzhou-world-draws.mjs'

export function checkPose({ row, pass }, game, id, point, dir, frame) {
  const s = pass.actors.get(id),
    key = `${id} beat ${pass.tick} at frame ${row.id}`
  assert(s.visible, `early exit ${key}`)
  assert.deepEqual([pixel(s.position, game), s.facing], [point, directions[dir]], key)
  if (s.frame != null || !game) assert.equal(s.frame ?? s.viewportCull?.frame, frame, key)
  const paint = row.cast.find((a) => a.id === id)
  if (paint)
    assert.deepEqual(
      [paint.position, paint.facing, paint.frame],
      [point, directions[dir], frame],
      key,
    )
}

export function nativePoseFrame(state, actor, game) {
  const local = state.frame ?? 0
  if (!game) return local
  const n = actor.nSpriteFrames
  return directions.indexOf(state.facing) * n + (n === 3 ? cycle[local % 4] : local)
}

// The one-step restore has logical updates and native submissions but no
// separate presentation recorder. Bind every NPC span to its committed pose,
// including the last update after the player moves. PAL culls at +11 before
// drawing at +7, so use the candidate edge for this native stream.
export function restoreSpans(fresh, source, game, scene, views) {
  const latest = new Map(),
    next = new Map()
  const passes = new Map(views.map((v) => [v.renderId, v]))
  for (const e of fresh.events) {
    const { state: s, id } = e
    if (e.scene !== scene || !source.has(id)) continue
    if (e.kind === 'actor') latest.set(id, s)
    if (e.kind !== 'actor-render') continue
    const key = `restored ${id} at ${e.renderId}`
    assert.equal(e.renderId, next.get(id) ?? views[0].renderId, `missing ${key}`)
    next.set(id, e.throughRenderId + 1)
    const committed = latest.get(id)
    assert.equal(s.visible, committed?.visible, `restored visibility ${id}`)
    if (!s.visible) continue
    assert.deepEqual([s.position, s.facing], [committed.position, committed.facing], key)
    const o = source.get(id)
    if (s.frame != null || !game)
      assert.equal(s.frame ?? s.viewportCull?.frame, nativePoseFrame(committed, o, game), key)
    const [x, y] = pixel(s.position, game),
      [l, t, w, h] = s.geometry.worldRect
    assert.deepEqual([l + Math.floor(w / 2), t + h], [x, y + 7], key)
    for (let i = e.renderId; i <= e.throughRenderId; i++) {
      const { x: cx, y: cy } = passes.get(i).view.camera
      assert.equal(
        s.drawStatus === 'drawn',
        l + w > cx && l < cx + 320 && t + 4 < cy + 200 && t + h + 4 > cy,
        key,
      )
    }
  }
  for (const id of source.keys())
    assert.equal(next.get(id), views.at(-1).renderId + 1, `truncated restored ${id}`)
}
