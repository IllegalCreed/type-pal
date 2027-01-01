import assert from 'node:assert/strict'

// A pre-step hostile can own the immediately following clock before another
// field submission. The entry band must still be the exact last image.
export function nextBeatContact({ story, events, before, next, pass, request, actor, prior }) {
  const { id, position, scene, field, team } = request
  const visit = pass.sceneVisit
  const error = `unproved next-beat contact ${id}`
  assert(prior?.state === true && prior.sceneVisit === visit && prior.order < pass.order, error)
  assert(
    before.lit &&
      !before.fading &&
      !before.slots.length &&
      !before.marks.length &&
      before.world.scene === scene,
    error,
  )
  assert.deepEqual(
    [actor.id, actor.triggerMode, actor.nSpriteFrames],
    [Number(id.slice(1)), 5, 0],
    error,
  )
  const party = before.cast.find((q) => q.id === 'party')
  const enemy = before.cast.find((q) => q.id === id)
  const [col, row] = position
  const x = (col - row) * 16,
    y = (col + row) * 8
  assert.deepEqual(party.position, [x, y], error)
  assert(enemy && Math.abs(x - enemy.position[0]) + 2 * Math.abs(y - enemy.position[1]) < 48, error)
  assert(
    next.id === before.id + 1 &&
      next.effects.battle &&
      next.effects.battleEntry &&
      !next.painted &&
      !next.world,
    error,
  )
  assert.equal(next.pixels, before.pixels, 'different first battle pixels')
  assert(
    !story.worldRenders.some((p) => p.order > pass.order && p.atMs <= next.atMs),
    'unobserved exterior pass',
  )
  const follows = (q) => q.order > pass.order && q.atMs <= next.atMs
  const changes = story.events.filter((q) => follows(q) && q.kind === 'control')
  assert.equal(changes.length, 1, 'ambiguous hostile ownership')
  const [lock] = changes
  assert.deepEqual(
    [lock.scene, lock.sceneVisit, lock.source, lock.before, lock.state, lock.tick],
    [scene, visit, 'commit:hostile-ownership', true, false, pass.tick + 1],
    'wrong hostile ownership',
  )
  const clocks = story.causes.filter((q) => follows(q) && ['clock', 'cadence'].includes(q.phase))
  assert.deepEqual(
    clocks.map((q) => q.phase),
    ['clock', 'cadence'],
    'not the next field clock',
  )
  const [clock, beat] = clocks
  assert(
    clocks.every(
      (q) => q.scene === scene && q.sceneVisit === visit && !q.frozen && q.tick === pass.tick,
    ),
    'foreign or frozen field clock',
  )
  assert.deepEqual(clock.clock, beat.clock, 'different field clock')
  assert.deepEqual(
    [beat.clock.frameId, beat.stepMs, beat.before.tick, beat.after.tick, beat.order + 1],
    [pass.causalFrame.frameId + 1, 100, pass.tick, lock.tick, lock.order],
    'wrong contact beat',
  )
  assert(
    !story.events.some(
      (q) =>
        q.kind === 'actor' && follows(q) && q.order < lock.order && q.source !== 'render:world',
    ),
    'intervening actor update',
  )
  const trace = events.filter((q) => q.atMs > before.atMs && q.atMs <= next.atMs)
  // Band zero is the saved overworld. The field can finish loading
  // on the next frame. Bind both orders to this same contact and require
  // the delayed field immediately before preparation of this team.
  const [route, trigger, contact, source, , first] = trace
  const loading = first?.kind === 'entry-band'
  assert.deepEqual(
    trace.map((q) => q.kind),
    [
      'scene-route-trigger',
      'trigger',
      'cave-contact',
      'entry-source',
      'music-stop',
      ...(loading ? [] : ['field']),
      'entry-band',
    ],
    'unbound entry chain',
  )
  const band = trace.at(-1)
  const stage = loading ? events[events.indexOf(band) + 1] : first
  if (loading) {
    const prepared = events[events.indexOf(band) + 2]
    assert(stage && prepared && next.atMs < stage.atMs && stage.atMs <= prepared.atMs)
    assert.deepEqual(
      [stage.kind, stage.order, prepared.kind, prepared.order, prepared.team],
      ['field', band.order + 1, 'prepared', band.order + 2, `team-${team}`],
      'field load belongs to another encounter',
    )
  }
  for (const q of [route, trigger]) {
    assert.deepEqual(
      [q.scene, q.owner, q.position],
      [scene, id, [...position, 0]],
      'wrong enemy trigger',
    )
  }
  assert.deepEqual(
    [contact.scene, contact.id, contact.position, contact.enemyTeamId],
    [scene, id, position, `team-${team}`],
    'wrong enemy contact',
  )
  assert(
    before.atMs < clock.atMs &&
      clock.atMs <= beat.atMs &&
      beat.atMs <= route.atMs &&
      contact.atMs <= lock.atMs &&
      lock.atMs <= source.atMs &&
      trace.every(
        (q, i) => !i || (q.order === trace[i - 1].order + 1 && q.atMs >= trace[i - 1].atMs),
      ),
    'out of order contact',
  )
  assert.deepEqual(
    [stage.fieldId, band.band, band.pixels],
    [field, 0, source.pixels],
    'unrelated entry band',
  )
  return { preempt: true, tick: lock.tick, turn: lock.order }
}
