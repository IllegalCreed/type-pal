import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'

// The independent world tap run-length encodes unchanged draws. Join by the
// native render immediately before submission, never by a nearby story cue.
// Party followers are blitted only in the composite and need a route oracle.
export function inspectStoryActorDraws(rows, trace, engine, issue) {
  const stamps = trace.worldRenders
  const byPass = new Map()
  const recorded = new Set(stamps.map((stamp) => stamp.renderId))
  const game = engine === 'game'
  for (const event of trace.events) {
    if (event.kind !== 'actor-render' || event.state.drawStatus !== 'drawn') continue
    const { state, id, renderId, throughRenderId = renderId } = event
    const [col, row] = state.position
    const pos = game ? state.position : [16 * (col - row), 8 * (col + row)]
    const rect = [...state.geometry.worldRect]
    if (!game && id === 'party') rect[1] -= 3
    const value = [pos, rect, state.frame, state.facing, state.frameResourceId]
    // A pose can span draws that never reached the composite. Only expand
    // the recorded native passes, including those between two submissions.
    const missing = `incomplete render span: ${id} at ${renderId}–${throughRenderId}`
    assert(
      Number.isSafeInteger(renderId) &&
        Number.isSafeInteger(throughRenderId) &&
        throughRenderId >= renderId &&
        throughRenderId - renderId < recorded.size,
      missing,
    )
    for (let i = renderId; i <= throughRenderId; i++) {
      assert(recorded.has(i), missing)
      if (!byPass.has(i)) byPass.set(i, new Map())
      const cast = byPass.get(i)
      if (cast.has(id)) issue('duplicate-actor-in-native-pass', null, { id, renderId: i })
      cast.set(id, value)
    }
  }
  let index = 0
  for (const row of rows) {
    if (!row.lit) continue
    while (stamps[index + 1]?.atMs <= row.atMs) index++
    const stamp = stamps[index]
    const submitted = byPass.get(stamp?.renderId)
    if (!submitted || stamp.atMs > row.atMs || stamp.scene !== row.world.scene) {
      issue('missing-native-draw-pass', row)
      continue
    }
    const [cx, cy] = row.world.camera
    const expected = new Map(
      [...submitted].filter(([id, [, [x, top, w, h]]]) => {
        const y = !game && id === 'party' ? top + 3 : top
        return x + w > cx && x < cx + 320 && y + h > cy && y < cy + 200
      }),
    )
    const actual = new Map()
    for (const p of row.cast) {
      if (/^(party-member|follower)-\d+$/u.test(p.id)) continue
      if (actual.has(p.id)) issue('duplicate-actor-in-composite', row, { id: p.id })
      actual.set(p.id, [p.position, p.rect, p.frame, p.facing, p.frameResourceId])
    }
    if (equal(expected, actual)) continue
    for (const id of new Set([...expected.keys(), ...actual.keys()])) {
      if (!equal(expected.get(id), actual.get(id)))
        issue('native-actor-draw-mismatch', row, {
          id,
          renderId: stamp.renderId,
          expected: expected.get(id),
          actual: actual.get(id),
        })
    }
  }
}
