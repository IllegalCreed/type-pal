import assert from 'node:assert/strict'
import { asset } from './story-world-frames.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { guardianFighters } from './suzhou-guardian-fighters.mjs'

// FIRE sprite, unrolled frame count, dimensions, audible cue.
// AttackAll projects onto all three normal enemy locations, even for a
// single enemy. The healer moves ten pixels left before she casts.
const spells = {
  298: [29, 24, [79, 79], 139],
  337: [6, 12, [218, 50], 129],
  338: [10, 10, [149, 102], 126],
  345: [5, 26, [149, 123], 123],
  349: [32, 16, [125, 125], 159],
}
function targets(action) {
  switch (action.skillId) {
    case '298':
      return [action.targetAllyIdx ? [238, 152] : [192, 180]]
    case '337':
      return [
        [160, 100],
        [100, 110],
        [70, 140],
      ]
    case '338':
      return [[196, 170]]
    case '345':
      return [[100, 120]]
    case '349':
      return [[90, 135]]
    default:
      throw new Error('unexpected guardian effect')
  }
}

// PAL describes the action at resolution. Reforge describes the same action
// at commitment. An effect or cue must belong to the corresponding interval.
export function spansFor(of, moves, game, death) {
  const orders = of('command'),
    actions = of('action')
  return moves.map(({ turn, action }, i) => {
    const start = game
      ? Math.max(actions[i - 1]?.order ?? 0, orders[turn * 2 - 1].order)
      : actions[i].order
    const end = game
      ? actions[i].order
      : Math.min(actions[i + 1]?.order ?? death.order, orders[turn * 2]?.order ?? death.order)
    assert(end > start)
    return { turn, action, start, end }
  })
}

// Each timestamp comes from the renderer. The game update and the final
// submission are quantized separately. Keep the whole phase on its clock.
export function phase(t, first, elapsed) {
  assert(Math.abs(t.atMs - first.atMs - elapsed) < 40, 'effect cadence')
}

function verifyMagic(span, source, shots, cue, game) {
  const { action } = span
  const { animation } = source.skills.skills.find((s) => s.id === action.skillId)
  const [sprite, frames, size, sound] = spells[action.skillId]
  assert.deepEqual([animation.effectSprite, asset(animation.sound)], [sprite, sound])
  const points = targets(action)
  const enemy = action.side === 'enemy'
  if (enemy) assert.equal(animation.keepEffect, true)
  const link = cue(enemy ? 485 : sound)
  const start = shots[0]
  phase(start, link, enemy ? 120 : 0)
  drawSpell(shots, game, { sprite, frames, size, points, speed: animation.speed })
  return start
}

export function drawSpell(shots, game, { sprite, frames, size, points, speed }) {
  const start = shots[0]
  const beat = 50 + 10 * speed
  for (let i = 0; i < frames; i++) {
    for (const pos of points) {
      const t = shots.shift()
      assert.deepEqual([t.action, t.frame, t.x, t.y], [null, i, ...pos])
      assert.deepEqual([t.source, t.size], game ? [sprite, null] : [null, size])
      phase(t, start, beat * i)
    }
  }
}

export function windup(slot, shots, cue) {
  const link = cue(slot ? 11 : 9)
  const first = shots[0]
  phase(first, link, 40)
  for (let i = 0; i < 10; i++) {
    const t = shots.shift()
    assert.deepEqual(
      [t.action, t.frame, t.x, t.y],
      ['physical', i + (slot ? 35 : 15), slot ? 246 : 190, slot ? 148 : 172],
    )
    phase(t, first, i * 40)
  }
}

function stamp(t, count) {
  assert.deepEqual([t.count, t.x, t.y, t.frame, t.size], [count, 196, 170, 9, [149, 102]])
}

// Game blits one copy for each previous spell. Reforge draws only the
// accumulating backing canvas, with one stamp when the burst finishes.
function ground(of, game, finished) {
  const last = of('effect-drawn').filter((t) => t.x === 196 && t.frame === 9)
  assert.equal(last.length, 3)
  const stamps = of('guardian-stamp')
  assert.equal(stamps.length, game ? 0 : 3)
  for (const [i, t] of stamps.entries()) {
    stamp(t, i + 1)
    assert(t.order < last[i].order)
    phase(t, last[i], 0)
  }
  const ground = of('guardian-ground'),
    counts = [0, 0, 0],
    first = []
  let n = 0,
    previous = last[0]
  for (const t of ground) {
    if (t.count !== n) {
      assert.equal(t.count, ++n)
      phase(t, last[n - 1], 0)
      first.push(t.order)
    }
    assert(t.atMs - previous.atMs < 100, 'ground layer lost')
    if (game) {
      stamp(t, n)
      assert.equal(t.source, 10)
    } else assert.deepEqual([t.working, t.tag], [true, `base+b${n}`])
    counts[n - 1]++
    previous = t
  }
  assert.equal(n, 3)
  assert(previous.order < finished.order && finished.atMs - previous.atMs < 100)
  if (game) for (const [i, count] of counts.entries()) assert.equal(count % (i + 1), 0)
  return { counts, first }
}

export function guardianEffects(ctx, source, of, one, moves, draw) {
  const game = ctx.r.engine === 'game'
  const { requests, sounds } = bindBattleSounds(ctx.recording.events)
  assert.equal(requests.length, 63)
  const cues = requests.map((t) => t.asset)
  assert.deepEqual(
    sounds.map((t) => t.cue),
    requests.map((t) => t.cue),
  )
  const death = requests.at(-1),
    summary = one('victory-summary-drawn')
  assert(
    death.asset === 190 &&
      death.order > of('action').at(-1).order &&
      sounds.at(-1).order < summary.order,
  )
  const spans = spansFor(of, moves, game, death)
  const { strikes, profile } = guardianFighters(of, spans, game, death, summary)
  const effects = of('effect-drawn')
  const witnesses = []
  let cursor = 0,
    consumed = 0
  for (const span of spans) {
    const { action, start, end } = span
    const shots = effects.filter((t) => t.order > start && t.order < end)
    consumed += shots.length
    const cue = (id) => {
      const request = requests[cursor],
        heard = sounds[cursor++]
      assert.equal(request.asset, id)
      assert(request.order > start && heard.order < end, `misplaced cue ${id}`)
      return request
    }
    const enemy = action.side === 'enemy'
    let moment
    if (action.kind === 'attack') {
      moment = strikes.shift()
      phase(moment, cue(484), 240)
      if (action.blocked) phase(cue(action.targetPlayerIdx ? 17 : 15), moment, 40)
    } else if (action.kind === 'cast') {
      if (!enemy) windup(action.idx, shots, cue)
      moment = verifyMagic(span, source, shots, cue, game)
      if (enemy) phase(moment, strikes.shift(), 40)
    }
    assert.equal(shots.length, 0)
    if (!moment) continue
    const frame = draw(moment.atMs)
    assert(frame?.effects.battle && !frame.black && frame.atMs - moment.atMs < 100)
    witnesses.push({ id: `guardian-action-${witnesses.length + 1}`, frame: frame.id })
  }
  assert.deepEqual(
    [witnesses.length, cursor, consumed, effects.length, strikes.length],
    [37, 62, 736, 736, 0],
  )
  const burns = ground(of, game, one('battle-finished'))
  return { cues, witnesses, profile: { ...profile, burns, effects: consumed } }
}
