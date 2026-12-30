import assert from 'node:assert/strict'

// This wrapper is installed only by the Ming collector, after the shared battle observer.
// Read the command submitted to the compositor, including its selected fallback frame.
function installMingShifts(game) {
  const sink = globalThis.__battleEvidence
  const label = sink.labelFighter
  const drawn = sink.fighterDrawn
  const ids = new WeakMap()
  const prior = new Map()
  let paint
  let live
  sink.mingPaint = (id, roles) => {
    paint = id
    live = roles
  }
  sink.labelFighter = (...args) => {
    label(...args)
    const [fighter, side, slot, , frame] = args
    if (fighter && side === 'player') ids.set(fighter, { slot, frame })
  }
  sink.fighterDrawn = (fighter, selected) => {
    drawn(fighter, selected)
    const actor = ids.get(fighter)
    if (!actor) return
    const { slot } = actor
    const shift = game ? fighter.iColorShift : fighter.colorShift
    const frame = selected ?? actor.frame
    const key = JSON.stringify([frame, shift])
    if (!shift && prior.get(slot) === key) return
    prior.set(slot, key)
    const gs = globalThis.__tpgs
    const player = (game ? gs?.battleState : globalThis.__rfBattle?.state)?.players[slot]
    if (!player) return
    // HP/MP are updated in the live battle roles before the overworld save is synchronized.
    const role = game ? live?.roles[player.roleId] : player
    if (!role) return
    const hp = [role.hp, game ? role.maxHP : role.maxHp]
    const mp = [role.mp, game ? role.maxMP : role.maxMp]
    globalThis.__defeat.event('ming-shift', { paint, slot, frame, shift, hp, mp })
  }
}

export function mingObservation(engine) {
  return `(${installMingShifts})(${engine === 'game'})`
}

const compact = (values) => values.filter((v, i) => !i || v !== values[i - 1])
function awakening(events, start, end) {
  const colors = events.of('ming-shift')
  let reference
  for (const slot of [0, 1, 2]) {
    const actors = colors.filter((q) => q.slot === slot)
    const prior = actors.findLast((q) => q.atMs <= start)
    assert(prior, `missing opening player draw ${slot}`)
    const window = [prior, ...actors.filter((q) => q.atMs > start && q.atMs < end)]
    assert.deepEqual(
      compact(window.map((q) => q.shift)),
      [0, 2, 4, 6, 8, 0],
      `L42319 white flash ${slot}`,
    )
    const bright = window.filter((q) => q.shift > 0)
    const sync = bright.map((q) => [q.paint, q.shift])
    if (reference) assert.deepEqual(sync, reference, 'white flash out of step')
    reference = sync
    for (const [i, q] of bright.entries()) {
      assert(
        Number.isSafeInteger(q.paint) && q.paint === bright[0].paint + i,
        'missing flash paint',
      )
      for (const [value, limit] of [q.hp, q.mp]) {
        assert(Number.isInteger(limit) && limit > 0)
        assert.equal(value, limit, 'L42317–18 restored party')
      }
      if (slot === 1) assert.equal(q.frame, 6, 'L42319 caster')
    }
  }
}

function checkCast(events, game, rows) {
  assert.deepEqual(compact(rows.map((q) => q.phase)), ['in', 'hold', 'out'], 'missing summon phase')
  const frames = []
  let last
  for (const q of rows) {
    if (last) {
      assert.equal(q.paint, last.paint + 1, 'interrupted summon')
      assert(q.order > last.order && q.atMs >= last.atMs)
    }
    if (game) {
      if (q.phase !== 'hold') {
        assert(Number.isInteger(q.step) && q.step >= 0 && q.step < 72)
        if (last?.phase === q.phase) assert(q.step >= last.step)
      }
    } else {
      assert(Number.isFinite(q.alpha) && q.alpha >= 0 && q.alpha <= 1)
      if (q.phase === 'hold') assert.equal(q.alpha, 1)
      if (q.alpha === 1) assert.equal(q.players, 0, 'summon must replace party')
      if (last?.phase === q.phase)
        assert(q.phase === 'out' ? q.alpha <= last.alpha : q.alpha >= last.alpha)
    }
    last = q
    if (game ? q.phase === 'out' : q.alpha === 0) {
      assert.equal(q.draw, null)
      continue
    }
    assert(q.draw, 'missing summon draw')
    const [asset, index, ...dimensions] = q.draw
    assert.equal(asset, game ? 'player-15' : 'player-summon-15')
    assert.deepEqual(dimensions, [240, 183, 120, 173])
    frames.push(index)
  }
  assert.deepEqual(compact(frames), [0, 1, 2, 3, 4], 'wine god frame order')
  const inCast = (q) => q.order >= rows[0].order && q.order <= last.order
  // The field spell uses magic 61, FIRE 34. Its own sound is suppressed during a summon.
  const fire = events.of('effect-drawn').filter((q) => inCast(q) && q.x === 160 && q.y === 216)
  assert.deepEqual(
    compact(fire.map((q) => q.frame)),
    Array.from({ length: 11 }, (_, i) => i),
    'wine god FIRE frames',
  )
  for (const q of fire) {
    if (game) assert.equal(q.source, 34)
    else assert.equal(q.size[0], 320)
  }
  assert(
    !events.of('sfx-request').some((q) => inCast(q) && q.asset === 176),
    'secondary sound replayed',
  )
}

export function assertMingDraws(events, game, casts, start, end) {
  awakening(events, start, end)
  const strips = []
  for (const q of events.of('summon-paint')) {
    if (q.phase === 'in' && strips.at(-1)?.at(-1).phase !== 'in') strips.push([])
    assert(strips.length, 'summon had no entrance')
    strips.at(-1).push(q)
  }
  assert.equal(strips.length, casts, 'missing wine god performance')
  const starts = events.of('sfx-start').filter((q) => q.asset === 301)
  assert.equal(starts.length, casts)
  for (const [i, rows] of strips.entries()) {
    assert(starts[i].order < rows[0].order && (!i || starts[i].order > strips[i - 1].at(-1).order))
    checkCast(events, game, rows)
  }
}
