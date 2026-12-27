import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { bossGrowth } from './baihe-boss-compare.mjs'
import { repoRoot } from './browser-journey.mjs'
import { ABBOT_PARTY } from './jade-abbot-route.mjs'
import { verifyEntryBands } from './story-battle-entry.mjs'
import { bindBattleMenu } from './story-battle-menu.mjs'
import { asset, compact, hasInk } from './story-world-frames.mjs'
import {
  battleEvents,
  bindBattleSounds,
  stock,
  verifyEntryClear,
} from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { restoreMusicEvents } from './suzhou-recording.mjs'

const enemies = ['enemy-527', 'enemy-454']
const reward = { party: ABBOT_PARTY, exp: 76, cash: 100 }
const where = [105, 85, 0]

// Enemy 454 still has a turn-start address on disk. L41279 already
// retired it on this save. A live hook invalidates the first-menu win.
function roster(ctx, source, start) {
  const raw = (name) => {
    const path = `data/extracted/data/${name}.json`
    assert(ctx.r.dependencies.definition.declared.includes(path) && ctx.r.hashes[path])
    return JSON.parse(readFileSync(resolve(repoRoot, path), 'utf8'))
  }
  const objects = raw('enemy-objects'),
    definitions = raw('enemies')
  const team = raw('enemy-teams')[33]
  assert.deepEqual(team.enemyObjectIndexes, [527, 454, 65535, 65535, 65535])
  assert.deepEqual(source.teams.find((e) => e.id === 'team-33').slots, enemies)
  for (const [obj, id, hp, exp, cash] of [
    [527, 129, 1800, 51, 51],
    [454, 57, 420, 25, 49],
  ]) {
    const info = objects.find((e) => e.objectIndex === obj)
    const native = definitions.find((e) => e.id === id)
    const rf = source.enemies.find((e) => e.id === `enemy-${obj}`)
    assert.deepEqual(
      [info.enemyId, info.scriptOnTurnStart, info.scriptOnReady, info.scriptOnBattleEnd],
      [id, obj === 454 ? 41267 : 0, 0, 0],
    )
    assert.deepEqual(
      [native.health, native.exp, native.cash, native.idleFrames],
      [hp, exp, cash, 1],
    )
    assert.deepEqual(
      [rf.stats.health, rf.stats.exp, rf.stats.cash, rf.ai.hooks, rf.onDefeated],
      [hp, exp, cash, undefined, undefined],
    )
    if (start.gs) {
      const row = start.gs.rgObject[obj]?.rgwData
      if (obj === 454 || row) assert.deepEqual(row.slice(0, 5), [id, 0, 0, 0, 0])
    }
  }
  const op = source.commands[41279]
  assert.deepEqual([op.opcode, ...op.operands], [144, 454, 0, 0])
}

function cast(rows, of, menu, applied, summary, game) {
  const draws = of('fighter-drawn')
  const plan = [
    ['enemy', 1, 140, 106, 73, 66],
    ['enemy', 0, 70, 130, 135, 86],
    ['player', 2, 270, 146, 61, 61],
    ['player', 1, 234, 170, 56, 63],
    ['player', 0, 180, 180, 57, 66],
  ]
  const positions = draws.map((x) => [x.side, x.slot, x.x, x.y, ...x.size])
  assert.deepEqual(positions.slice(0, 5), plan)
  const dying = draws.slice(plan.length)
  assert(game ? dying.length === 2 : dying.length > 2 && dying.length % 2 === 0)
  if (!game) {
    const opacity = dying.filter((_, i) => i % 2 === 0).map((q) => q.alpha ?? 1)
    assert.equal(opacity[0], 1)
    assert(opacity.every((a, i) => a >= 0 && (!i || a < opacity[i - 1])))
    assert(opacity.at(-1) < 0.05 && Math.abs(dying.at(-1).atMs - dying[0].atMs - 1152) < 65)
  }
  for (const [i, q] of draws.entries()) {
    assert.deepEqual(positions[i], plan[i < 5 ? i : (i - 5) % 2])
    assert.equal(q.fading, i >= 5)
    if (i >= 5 && (i - 5) % 2) assert.equal(q.alpha, draws[i - 1].alpha)
    if (q.side === 'player') {
      const sprite = [0, 1, 6][q.slot]
      assert.equal(q.asset, game ? sprite : `player-fighter-${sprite}`)
    }
    assert.equal(q.frame, 0)
    if (q.fading) assert(q.side === 'enemy' && applied.order < q.order && q.order < summary.order)
  }
  for (const [side, slot] of plan) {
    const all = draws.filter((q) => q.side === side && q.slot === slot)
    assert(all[0].order < menu.order)
    assert.deepEqual(compact(all.map((q) => q.fading)), side === 'enemy' ? [false, true] : [false])
  }
  assert.deepEqual(
    of('boss-frame').map((q) => [q.slot, q.frame, q.x, q.y]),
    [
      [1, 0, 140, 106],
      [0, 0, 70, 130],
    ],
  )
  const { frame } = bindBattleMenu(menu, rows)
  assert(frame.effects.battle && !hasInk(frame) && !frame.black)
  return { plan, frame: frame.id }
}

function rewards(ctx, s, of, won, control, roles) {
  const { recording, r, save } = ctx
  const rolls = of('rng')
  const result = bossGrowth(ctx, s, reward, r.engine === 'game', rolls, won)
  const final = heroes(save, ABBOT_PARTY, [0, 1, 2])
  assert.deepEqual(
    won.party,
    final.map(({ id, hp, mp, maxHP, maxMP, level, exp, equipment }) => ({
      id,
      hp,
      mp,
      maxHP,
      maxMP,
      level,
      exp,
      weapon: equipment.weapon,
    })),
  )
  assert.deepEqual(
    [control.party, control.position, control.cash, control.inventory, asset(control.music)],
    [won.party, where, result.cash, won.inventory, 78],
  )
  assert.deepEqual(stock(save), won.inventory)
  const growth = final.map((e, i) => {
    const v = roles[i]
    return [
      e.id,
      e.level,
      e.exp,
      e.maxHP - v.maxHP,
      e.maxMP - v.maxMP,
      ...e.stats.map((n, j) => n - v.stats[j]),
    ]
  })
  const { sounds, requests } = bindBattleSounds(recording.events)
  assert.deepEqual(
    requests.map((q) => q.asset),
    [190, 243],
  )
  const audio = sounds.map((q) => [q.cue, q.asset, q.frames])
  assert.deepEqual(audio, [
    [1, 190, 23767],
    [2, 243, 47225],
  ])
  return {
    audio,
    growth,
    rolls: rolls.map((q) => q.value),
    cash: result.cash,
    learned: result.learned,
  }
}

function audioTrack({ r, recording }, of, menu, applied, won) {
  const gesture = r.engine === 'reforge' && r.mode !== 'continuous'
  assert.deepEqual(
    of('cave-audio-gesture').map((q) => q.trusted),
    gesture ? [true] : [],
  )
  const music = recording.events.filter((q) => q.kind.startsWith('music-'))
  const score = [-78, 40, 2, 78]
  assert.deepEqual(
    music.map((q) => [q.kind, q.track, q.context]),
    [
      ...restoreMusicEvents(r, 78),
      ...score.map((t) => [t < 0 ? 'music-stop' : 'music-start', Math.abs(t)]),
    ].map((t) => [...t, 'running']),
  )
  const [stop, battle, win, field] = music.slice(-4)
  assert(stop.order < battle.order && battle.order < menu.order)
  assert(applied.order < win.order && win.order < won.order && won.order < field.order)
  return score
}

export function outpostBattle(ctx, source, settle) {
  const { r, recording, rows, story, save } = ctx
  const game = r.engine === 'game'
  const start = JSON.parse(ctx.original)
  roster(ctx, source, start)
  const roles = heroes(start, ABBOT_PARTY, [0, 1, 2])
  const { of, one } = battleEvents(recording, r.engine)
  const touch = one('scene-route-trigger'),
    trigger = one('trigger')
  for (const q of [touch, trigger]) {
    assert.deepEqual([q.scene, q.owner, q.position], ['s055', 'e935', where])
    if (game) assert.equal(q.ip, 10805)
  }
  const menu = one('command-menu-drawn')
  const entry = verifyEntryBands(of, one, menu)
  const prep = one('prepared'),
    req = one('story-victory-requested'),
    applied = one('story-victory-applied')
  const summary = one('victory-summary-drawn'),
    won = one('battle-finished'),
    control = one('world-control')
  const sequence = [touch, trigger, entry, prep, menu, req, applied, summary, won, control]
  for (const [i, x] of sequence.entries())
    if (i) assert(x.order > sequence[i - 1].order && x.atMs >= sequence[i - 1].atMs)
  assert.deepEqual(
    [prep.boss, prep.auto, asset(prep.music), menu.turn, won.result],
    [true, false, 40, 1, game ? 'won' : 'victory'],
  )
  assert.deepEqual(
    prep.players.map((q) => [q.id ?? q.roleId, q.hp, q.mp]),
    roles.map((q) => [q.id, q.hp, q.mp]),
  )
  if (game) {
    const caller = one('battle-caller')
    assert.deepEqual(
      [caller.enemyTeamId, caller.battleFieldId, caller.isBoss, prep.field],
      [33, 45, true, 45],
    )
    assert.deepEqual(prep.slots, [
      { id: enemies[0], hp: 1800 },
      { id: enemies[1], hp: 420 },
    ])
    assert.deepEqual([prep.resume, won.continuation, won.gameOver], [{ won: 10828 }, 10828, false])
    assert.deepEqual(
      [start.gs.wNumBattleMusic, save.gs.wNumBattleMusic, save.gs.wNumBattleField],
      [40, 40, 45],
    )
  } else {
    const result = one('script-result')
    assert.deepEqual(
      [prep.team, one('field').fieldId, won.slots, result.arm, result.path],
      ['team-33', 45, enemies, 'none', ['initial', 12]],
    )
    verifyEntryClear(
      story.causes,
      entry,
      ['initial', 12],
      [['bottom', 'retained', ['dlg.3860'], null]],
    )
  }
  assert.deepEqual(
    [req.turn, applied.turn, applied.beforeHp, applied.afterHp, summary.exp, summary.cash],
    [1, 1, [1800, 420], [0, 0], 76, 100],
  )
  assert.deepEqual(
    [
      r.battlePlan,
      r.battlePages,
      r.outcome,
      r.battle.team,
      r.battle.field,
      r.battle.result,
      r.battle.settlement,
    ],
    [[], [], 'victory', 'team-33', 45, 'victory', r.settlement],
  )
  assert.deepEqual(r.battle.victory, {
    mode: 'quick-victory',
    requests: [true, false],
    requestedAtMs: req.requestedAtMs,
    appliedAtMs: applied.appliedAtMs,
    turn: 1,
    beforeHp: [1800, 420],
    afterHp: [0, 0],
  })
  assert(req.requestedAtMs === applied.requestedAtMs && applied.appliedAtMs >= req.requestedAtMs)
  for (const kind of [
    'command',
    'action',
    'defeated-script-start',
    'defeated-script-end',
    'effect-drawn',
  ])
    assert.deepEqual(of(kind), [])
  assert.equal(settle.length, r.settlement.length)
  for (const [i, key] of settle.entries()) {
    const at = r.settlement[i].atMs
    assert(
      (i ? settle[i - 1].atMs < at : summary.atMs <= at) && at <= key.atMs && key.atMs <= won.atMs,
    )
  }
  const { plan, frame } = cast(rows, of, menu, applied, summary, game)
  const music = audioTrack(ctx, of, menu, applied, won)
  const details = rewards(ctx, source, of, won, control, roles)
  return { frame, entry, won, control, shared: { team: 33, field: 45, music, plan, ...details } }
}
