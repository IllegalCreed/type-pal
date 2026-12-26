import assert from 'node:assert/strict'
import { POOL_BATTLES } from './baihe-pool-route.mjs'
import { foot } from './story-world-frames.mjs'
import { caveBeats } from './suzhou-cave-party.mjs'

// This detour outlasts the first fly's absence. Do not copy a combat-end
// visibility mask into the whole walk. Before the first search the only
// blocking world steps are the two pressure-plate calls. Game decrements
// before touch, Reforge checks the busy runner after the touch.
export function skullRevival({ story, original, save }, game) {
  const entry = JSON.parse(original)
  const ticks = [...caveBeats(story, game, []).values()]
  assert.equal(ticks.length, 1)
  const pauses = story.events.filter(
    (e) => e.kind === 'control' && !e.state && e.order > ticks[0][0].order,
  )
  assert.equal(pauses.length, 4)
  const blocked = new Set(
    pauses.slice(0, 2).map((p) => ticks[0].findLast((t) => t.order < p.order)),
  )
  assert.equal(blocked.size, 2)
  const eligible = ticks[0].filter((t) => t.order < pauses[2].order && (game || !blocked.has(t)))
  const births = new Map()
  const actor = (s, n) =>
    game ? s.gs.allEventObjects[n] : s.world.entityLifecycles.s059?.[`e${n}`]
  const remaining = (a) => (game ? a.sVanishTime : a.remainingTicks)
  for (const [, n] of POOL_BATTLES.encounters) {
    const a = actor(entry, n),
      id = `e${n}`
    assert.equal(game ? a.sState : a.phase, game ? -2 : 'despawned')
    const duration = remaining(a)
    assert(Number.isInteger(duration) && duration > 0 && duration < 800)
    const end = actor(save, n)
    if (n !== 1057) {
      assert.equal(game ? end.sState : end.phase, game ? -2 : 'despawned')
      assert(remaining(end) > 0)
      continue
    }
    // The final decrement continues immediately. Only the next eligible
    // world tick can expose a foot beyond the inclusive 320 x 320 box.
    const wake = eligible[duration]
    assert(wake, 'the first pursuer did not have time to return')
    const pos = game
      ? [a.x, a.y]
      : foot([entry.world.script.entityPos.s059[id].col, entry.world.script.entityPos.s059[id].row])
    const anchor = story.events.findLast(
      (e) => e.kind === 'actor' && e.id === 'party' && e.order < wake.order,
    )
    const [x, y] = game ? anchor.state.position : foot(anchor.state.position)
    assert(Math.abs(pos[0] - x) > 160 || pos[1] < y - 112 || pos[1] > y + 208)
    assert.equal(game ? end.sState : end, game ? 2 : undefined)
    births.set(id, wake)
  }
  assert.equal(births.size, 1)
  const orderByFrame = new Map()
  return {
    births,
    visible(id, row, pass) {
      if (pass) orderByFrame.set(row, pass.order)
      return orderByFrame.get(row) > births.get(id).order
    },
  }
}
