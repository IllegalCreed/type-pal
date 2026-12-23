import assert from 'node:assert/strict'
import { asset, hasInk } from './story-world-frames.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { foxFighters } from './suzhou-fox-fighters.mjs'
import { drawSpell, phase, spansFor, windup } from './suzhou-guardian-effects.mjs'

const effects = {
  303: [40, 17, [93, 93], 169],
  316: [1, 7, [31, 155], 106],
  337: [6, 12, [218, 50], 129],
  349: [32, 16, [125, 125], 159],
}
function magic(action, source, shots, cue, game, foe) {
  const { animation } = source.skills.skills.find((t) => t.id === action.skillId)
  const [sprite, frames, size, sound] = effects[action.skillId]
  assert.deepEqual([animation.effectSprite, asset(animation.sound)], [sprite, sound])
  const enemy = action.side === 'enemy'
  if (enemy) phase(cue(459), foe, 80)
  else windup(action.idx, shots, cue)
  const start = shots[0]
  phase(start, cue(sound), 0)
  const target = enemy ? (action.targetPlayerIdx ? [256, 152] : [200, 176]) : [100, 124]
  const points =
    action.skillId === '337'
      ? [
          [160, 100],
          [100, 110],
          [70, 140],
        ]
      : [[target[0] + animation.xOffset, target[1] + animation.yOffset]]
  drawSpell(shots, game, { sprite, frames, size, points, speed: animation.speed })
  if (!enemy) phase(foe, start, frames * (50 + 10 * animation.speed))
  return start
}

// Failure is an automatic narration, independent of the world-page list.
function dreams(ctx, source, starts, actions, game) {
  const { commands } = source
  const text = commands[43073].text
  assert.deepEqual(
    [commands[43089].operands, commands[43072].op, text],
    [[70, 43072, 0], 'setDialogStyleNarration', '失败　没有效果'],
  )
  const rows = ctx.rows.filter((t) => t.effects.battle)
  const banners = []
  for (let i = 0; i < rows.length; i++) {
    if (!hasInk(rows[i]) && !rows[i].dialogueWait && !rows[i].slots.length) continue
    const n = banners.length
    const first = rows[i]
    assert(n < starts.length && i > 0)
    const { start, index } = starts[n]
    phase(first, start, 1450)
    while (i < rows.length && hasInk(rows[i])) {
      const row = rows[i++]
      assert(!row.black && !row.dialogueWait)
      assert.deepEqual(row.marks, [['text', text, 112, 50]])
      assert.deepEqual(
        row.slots.map(({ slot, speaker, portrait, lines }) => [slot, speaker, portrait, lines]),
        [['narration', null, null, [text]]],
      )
    }
    const clear = rows[i]
    assert(!clear.black && !clear.dialogueWait && !clear.slots.length && !clear.marks.length)
    phase(clear, first, 1400)
    const action = actions[index]
    assert(action.atMs <= first.atMs && clear.atMs < actions[index + 1].atMs)
    if (game) {
      const close = ctx.recording.events.find(
        (e) => e.kind === 'paint' && e.surface === 'battle' && !e.box && e.atMs > first.atMs,
      )
      phase(close, clear, 0)
    } else {
      const close = ctx.story.causes.find(
        (t) => t.phase === 'dialogue' && t.source === 'close' && t.atMs > first.atMs,
      )
      assert.deepEqual(
        close.beforeSlots.map((s) => [s.dialogueId, s.pageTextIds]),
        [['__battle_action_feedback', [text]]],
      )
      assert.deepEqual(close.afterSlots, [])
      assert(close.atMs > rows[i - 1].atMs && close.atMs <= clear.atMs)
    }
    banners.push({ frame: first.id, clear: clear.id, holdMs: clear.atMs - first.atMs })
  }
  assert.deepEqual([banners.length, starts.length], [2, 2])
  return banners
}

export function foxEffects(ctx, source, of, one, moves, points, draw) {
  const game = ctx.r.engine === 'game'
  const { requests, sounds } = bindBattleSounds(ctx.recording.events)
  assert.equal(requests.length, 66)
  const cues = requests.map((t) => t.asset)
  // Four simultaneous deaths request one sound each. The mixer starts
  // only the first of those four identical buffers.
  const deaths = requests.filter((e) => e.asset === 30)
  assert.equal(deaths.length, 4)
  for (const t of deaths) phase(t, deaths[0], 0)
  assert.deepEqual(
    sounds.map((t) => t.cue),
    requests.filter((t) => !deaths.slice(1).includes(t)).map((t) => t.cue),
  )
  const death = requests.at(-1),
    summary = one('victory-summary-drawn')
  const actions = of('action')
  assert(
    death.asset === 269 &&
      death.order > actions.at(-1).order &&
      sounds.at(-1).order < summary.order,
  )
  const spans = spansFor(of, moves, game, death)
  const { boss, profile } = foxFighters(of, spans, game, points, requests, summary)
  const effects = of('effect-drawn'),
    witnesses = [],
    starts = []
  let cursor = 0,
    consumed = 0
  const witness = (id, moment) => {
    const row = draw(moment.atMs)
    assert(row?.effects.battle && !row.black && row.atMs - moment.atMs < 100)
    witnesses.push({ id, frame: row.id })
  }
  for (const [index, span] of spans.entries()) {
    const { action, start, end } = span
    const shots = effects.filter((t) => t.order > start && t.order < end)
    consumed += shots.length
    const cue = (id) => {
      const t = requests[cursor++]
      const heard = sounds.find((s) => s.cue === t.cue)
      assert.equal(t.asset, id)
      if (action.kind !== 'pass') assert(t.order > start && heard.order < end)
      return t
    }
    const foe = boss.get(span)
    let moment
    if (action.kind === 'attack') {
      const attack = cue(458)
      phase(foe, attack, 0)
      phase(cue(action.blocked ? (action.targetPlayerIdx ? 17 : 15) : 92), foe, 240)
      moment = foe
    } else if (action.kind === 'cast') {
      moment = magic(action, source, shots, cue, game, foe)
      if (action.skillId === '303') starts.push({ index, start: moment })
    } else {
      // The ready script runs before the pass is committed on both sides.
      moment = cue(212)
      assert(moment.order > actions[index - 1].order && moment.order < actions[index].order)
      phase(actions[index], moment, 2440)
    }
    assert.equal(shots.length, 0)
    witness(`fox-action-${index + 1}`, moment)
    if (index === 8) {
      assert.equal(requests[cursor], deaths[0])
      phase(deaths[0], moment, 960)
      cursor += 4
      witness('fox-bees-fade', deaths[0])
    }
  }
  assert.deepEqual([witnesses.length, cursor, consumed, effects.length], [32, 65, 624, 624])
  const banners = dreams(ctx, source, starts, actions, game)
  for (const [i, b] of banners.entries())
    witnesses.push(
      { id: `fox-feedback-${i}`, frame: b.frame },
      { id: `fox-clear-${i}`, frame: b.clear },
    )
  witness('fox-fade', death)
  return {
    cues,
    witnesses,
    profile: { ...profile, effects: consumed, banners, played: sounds.length },
  }
}
