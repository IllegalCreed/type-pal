import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { elderFighters, elderSpans } from './guiyin-elder-fighters.mjs'
import { bindBattleMenu } from './story-battle-menu.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { drawSpell, phase } from './suzhou-guardian-effects.mjs'
import { restoreMusicEvents } from './suzhou-recording.mjs'

const points = [
  [260, 170],
  [224, 194],
  [170, 204],
]
const size = [220, 110]
const buffers = {
  113: 46582,
  501: 93400,
  265: 20956,
  94: 6794,
  16: 16986,
  23: 29063,
  24: 44079,
  25: 46286,
}

function audio(ctx, of, one, game, menu, finished) {
  const { r, recording } = ctx
  const music = recording.events.filter((q) => q.kind.startsWith('music-'))
  assert.deepEqual(
    of('cave-audio-gesture').map((q) => q.trusted),
    !game && r.mode !== 'continuous' ? [true] : [],
  )
  const score = [-19, 40, ...(game ? [] : [-40]), 33]
  assert.deepEqual(
    music.map((q) => [q.kind, q.track, q.context]),
    [
      ...restoreMusicEvents(r, 19),
      ...score.map((t) => [t < 0 ? 'music-stop' : 'music-start', Math.abs(t)]),
    ].map((q) => [...q, 'running']),
  )
  const [stop, battle] = music.slice(-score.length)
  const start = one('entry-source')
  assert(stop.order < start.order && start.order < battle.order && battle.order < menu.order)
  assert(music.at(-1).order > finished.order)
  const { requests, sounds } = bindBattleSounds(recording.events)
  assert.deepEqual([requests.length, sounds.length], [14, 14])
  for (const q of sounds) {
    assert.equal(q.frames, buffers[q.asset])
    assert(q.order < finished.order)
  }
  const ambush = requests.shift()
  assert(ambush.asset === 113 && ambush.order > stop.order && ambush.order < start.order)
  return requests
}

function admission(source, r) {
  const table = (file, id) => {
    const path = `data/extracted/data/${file}.json`
    const bytes = readFileSync(resolve(repoRoot, path))
    assert(r.dependencies.definition.declared.includes(path))
    assert.equal(r.hashes[path], sha256(bytes))
    return JSON.parse(bytes)[id]
  }
  const spell = table('object-magics', 385)
  const skill = table('magic', spell.magicNumber)
  assert.deepEqual(
    [spell.id, spell.magicNumber, spell.scriptOnUse, spell.scriptOnSuccess],
    [385, 74, 43111, 0],
  )
  assert.deepEqual(
    [skill.id, skill.effect, skill.type, skill.keepEffect, skill.baseDamage, skill.elemental],
    [74, 45, 'attackAll', 65535, 255, 4],
  )
  const shake = source.commands[spell.scriptOnUse]
  assert.deepEqual(
    [shake.opcode, ...shake.operands, source.commands[43112].op],
    [53, 14, 0, 0, 'end'],
  )
  const { animation } = source.skills.skills.find((q) => q.id === '385')
  assert.deepEqual(animation, {
    effectSprite: 45,
    placement: 'attackAll',
    xOffset: -10,
    yOffset: 24,
    layerOffset: -25,
    speed: 4,
    fireDelay: 0,
    effectTimes: 0,
    shake: 0,
    wave: 0,
    sound: 'sound.pal.175',
    keepEffect: true,
    preShake: { frames: 14, level: 4 },
  })
  const sound = source.enemies.find((q) => q.id === 'enemy-496').sounds
  const enemy = (id) => source.raw.enemies.find((q) => q.id === id)
  assert.deepEqual(
    [enemy(119).magicSound, sound.magic, sound.suppressMagicEffectSound],
    [-501, 'sound.pal.501', true],
  )
  assert.deepEqual([enemy(129).attackSound, enemy(129).callSound], [265, 94])
  return animation
}

// The foreground draws front to back. The final frames are retained in
// reverse order, once per target, and must remain until the defeat handoff.
function stamp(q, count, i) {
  const [x, y] = points[2 - (i % 3)]
  assert.deepEqual([q.count, q.x, q.y, q.frame, q.size], [count, x, y, 6, size])
}
function ground(of, game, rows, finished, last) {
  const stamps = of('guardian-stamp')
  assert.equal(stamps.length, game ? 0 : 6)
  for (const [i, q] of stamps.entries()) {
    const shot = last[Math.floor(i / 3)]
    stamp(q, i + 1, i)
    assert(q.order < shot.order)
    phase(q, shot, 0)
  }
  const retained = of('guardian-ground')
  const frames = rows.filter((q) => q.effects.battle && q.atMs >= retained[0].atMs)
  const counts = [0, 0],
    first = []
  let index = 0,
    level = 0,
    previous = last[0]
  for (const frame of frames) {
    const start = retained[index]
    assert(start.atMs <= frame.atMs && start.atMs - previous.atMs < 100)
    if (start.count !== level) {
      level += 3
      assert.equal(start.count, level)
      phase(start, last[level / 3 - 1], 0)
      first.push(frame.id)
    }
    for (let i = 0; i < (game ? level : 1); i++) {
      const q = retained[index++]
      assert(q.atMs <= frame.atMs && q.count === level)
      if (game) {
        stamp(q, level, i)
        assert.equal(q.source, 45)
      } else assert.deepEqual([q.working, q.tag], [true, `base+b${level}`])
      previous = q
    }
    counts[level / 3 - 1]++
    assert(!retained[index] || retained[index].atMs > frame.atMs)
  }
  assert.deepEqual([level, index], [6, retained.length])
  assert(previous.order < finished.order && finished.atMs - previous.atMs < 100)
  return { counts, first }
}

// The battle animation uses its own shake clock. Each submitted image
// in each of the seven FIRE steps gets the shift of that step. A capture
// or a slower host may redraw the same step, but never advances its sign.
function shake(of, game, rows, draw, animation) {
  const shifts = of('elder-shake')
  const fire = of('effect-drawn').filter((q) => q.x === points[0][0])
  const wounds = of('fighter-drawn').filter(
    (q) => q.side === 'player' && q.slot === 0 && q.frame === 4 && q.x === 180,
  )
  assert.deepEqual([fire.length, wounds.length], [14, 2])
  const { frames, level } = animation.preShake
  let cursor = 0
  const bands = fire.map((q, i) => {
    const until = q.frame === 6 ? wounds[Math.floor(i / 7)] : fire[i + 1]
    const first = draw(q.atMs).id,
      end = draw(until.atMs).id
    const submissions = rows.filter((r) => r.id >= first && r.id < end)
    const time = frames - q.frame
    const dy = time % 2 ? -level : level
    assert(submissions.length > 0)
    for (const row of submissions) {
      const t = shifts[cursor++]
      assert(t && row.effects.battle && draw(t.atMs) === row, 'missing or displaced shake')
      if (game) {
        assert.deepEqual([t.time, t.level], [time, level])
        assert.equal(dy > 0 ? t.top : t.bottom, true)
      } else {
        assert(t.worldScale > 0)
        assert.deepEqual([t.dy, t.band], [dy, level * t.worldScale])
      }
    }
    return { first, count: submissions.length, dy }
  })
  assert.equal(shifts.length, cursor)
  return bands
}

export function elderEffects(ctx, source, of, one, moves, menu, finished) {
  const game = ctx.r.engine === 'game'
  const animation = admission(source, ctx.r)
  const spans = elderSpans(of, moves, game, finished)
  const requests = audio(ctx, of, one, game, menu, finished)
  const shots = of('effect-drawn')
  const last = [],
    cues = [113],
    witnesses = []
  const { draw } = bindBattleMenu(menu, ctx.rows)
  const witness = (id, q) => {
    const frame = draw(q.atMs)
    assert(frame.effects.battle && !frame.black && frame.atMs - q.atMs < 100)
    witnesses.push({ id, frame: frame.id })
  }
  for (const [i, m] of spans.entries()) {
    if (m.side !== 'enemy') continue
    const cue = (n) => {
      const q = requests.shift()
      assert.equal(q.asset, n)
      assert(m.contains(q), 'sound outside its action')
      cues.push(n)
      return q
    }
    if (m.kind === 'cast') {
      m.sound = cue(501)
      m.shot = shots[0]
      phase(m.shot, m.sound, 720)
      const inset = shots.slice(0, 21)
      assert(inset.every(m.contains))
      drawSpell(shots, game, {
        sprite: animation.effectSprite,
        frames: 7,
        points,
        size,
        speed: animation.speed,
      })
      last.push(inset[18])
      witness(`elder-cast-${m.turn}`, inset[9])
      if (m.turn === 2) {
        assert.deepEqual(
          requests.map((q) => q.asset).sort((a, b) => a - b),
          [23, 24, 25],
        )
        const death = requests[0]
        for (const q of requests) {
          assert(m.contains(q) && q.atMs - death.atMs < 1000 / 60)
          phase(q, m.shot, 630)
        }
        cues.push(23, 24, 25)
      }
    } else {
      m.sound = cue(265)
      m.hit = cue(m.blocked ? 16 : 94)
      if (game) phase(m.hit, m.sound, 360)
      witness(`elder-spear-${i}`, m.hit)
    }
  }
  assert.deepEqual([last.length, shots.length], [2, 0])
  const burn = ground(of, game, ctx.rows, finished, last)
  const bands = shake(of, game, ctx.rows, draw, animation)
  const { fighters, spears } = elderFighters(of, spans, menu, game, ctx.story)
  witness('elder-defeat', of('fighter-drawn').at(-1))
  return {
    effects: { cues, fighters, smolder: [3, 6], flames: 42, shake: bands.map((q) => q.dy) },
    witnesses,
    receipts: { burn, bands, spears },
  }
}
