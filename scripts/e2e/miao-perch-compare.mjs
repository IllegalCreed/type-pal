import assert from 'node:assert/strict'
import { readSide, sideSource } from './baihe-side-evidence.mjs'
import { inspectMarch } from './miao-march-compare.mjs'
import { panCamera } from './miao-pans.mjs'
import { atPerch, perch } from './miao-perch.mjs'
import { compareSuzhouPair } from './suzhou-recording.mjs'
import { pixel } from './suzhou-world-draws.mjs'

// A tree landing and a pursuit share a world clock. The original draws a
// random sign on a tied axis. Derive both legal choices from the previous
// party position, then require every following pursuit step to match it.
function chase(ctx, game) {
  const { events } = ctx.story
  const moves = events.filter(
    (q) =>
      q.kind === 'actor' &&
      q.id === 'e3308' &&
      q.before &&
      q.before.position.join() !== q.state.position.join(),
  )
  const arrival = ctx.steps.stride.landings.get('e3308')
  const released = events.findLast((q) => q.kind === 'control' && q.order < arrival.order)
  assert(released.state)
  assert.equal(moves.length, game ? 6 : 4)
  assert.equal(moves[0].tick, released.tick + (game ? -4 : 1))
  let pos = [1424, 1208]
  const route = []
  for (const [i, q] of moves.entries()) {
    assert.deepEqual(
      [
        q.sceneVisit,
        q.source,
        q.tick,
        pixel(q.before.position, game),
        q.state.visible,
        q.state.state,
      ],
      [
        released.sceneVisit,
        game ? 'commit:monsterChasePlayer' : 'commit:meta.entity.pos',
        moves[0].tick + i,
        pos,
        true,
        2,
      ],
    )
    const previous = events.findLast(
      (e) => e.order < q.order && e.kind === 'actor' && e.id === 'party',
    )
    const target = pixel(previous.state.position, game)
    const next = pixel(q.state.position, game)
    const delta = target.map((t, a) => {
      if (t !== pos[a]) return Math.sign(t - pos[a])
      if (!game) return 1
      assert.equal(a, 1)
      return next[a] < pos[a] ? -1 : 1
    })
    assert.deepEqual(next, [pos[0] + 12 * delta[0], pos[1] + 6 * delta[1]])
    assert.equal(delta[0], -1)
    if (game) assert.equal(q.state.facing, delta[1] < 0 ? 'left' : 'down')
    route.push([q.tick, ...next])
    pos = next
  }
  const locked = events.find((q) => q.kind === 'control' && q.order > arrival.order)
  assert.equal(locked.tick, moves.at(-1).tick + 1)
  assert.deepEqual(
    [arrival.source, arrival.state.facing],
    game ? ['commit:pushPartyAwayFromBlockingNpcs', 'right'] : ['commit:player.input', 'left'],
  )
  return { ticks: route, source: arrival.source, facing: arrival.state.facing }
}

export async function comparePerch(game, reforge) {
  const source = await sideSource(perch, [])
  return compareSuzhouPair('164', game, reforge, source, async (file, engine, base, findings) => {
    const spec = atPerch(engine),
      g = engine === 'game'
    if (g) spec.walks[0].chaseYield = { from: [118, 33], blocker: [1352, 1208], facing: 'down' }
    const src = { ...base, spec, contacts: { 164: [[3308, g ? 37 : 38]] } }
    spec.cameraOk = panCamera(src)
    const ctx = await readSide(file, engine, src, findings)
    const result = inspectMarch(ctx, src)
    const { side, shared } = result
    side.arrival = chase(ctx, g)
    assert.deepEqual(shared.steps, [37, ...(g ? [] : [1]), 10, ...(ctx.fresh ? [1] : [])])
    const path = shared.paths[0]
    const west = path.findIndex(
      (p, i) => p[2] === 1344 && p[3] === 1200 && path[i - 1]?.[2] === 1360,
    )
    assert(west > 0)
    assert.deepEqual(path[west], [1184, 1088, 1344, 1200, side.arrival.facing])
    // Compare the whole physical route. Preserve the independent native
    // inputs and headings above, including the west step with no Game key.
    shared.steps = [37, 1, ...shared.steps.slice(g ? 1 : 2)]
    shared.paths = [path.map((p, i) => (i === west ? p.slice(0, 4) : p)), ...shared.paths.slice(1)]
    shared.contacts = shared.contacts.map(([n]) => [n, west])
    return result
  })
}
