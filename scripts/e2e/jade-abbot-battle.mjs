import assert from 'node:assert/strict'
import { ABBOT_PARTY } from './jade-abbot-route.mjs'
import { verifyEntryBands } from './story-battle-entry.mjs'
import { bindBattleMenu } from './story-battle-menu.mjs'
import { asset, compact, hasInk } from './story-world-frames.mjs'
import {
  battleEvents,
  bindBattleSounds,
  defeatedNotices,
  stock,
} from './suzhou-battle-contract.mjs'

import { restoreMusicEvents } from './suzhou-recording.mjs'

const count = (bag, id) => bag.reduce((n, p) => n + (String(p.itemId) === id ? p.count : 0), 0)
const noAward = (bag) => bag.filter((p) => !['214', '274'].includes(p.itemId))
const reward = (bag) => ['214', '274'].map((id) => count(bag, id))
const slotsOf = (t) => t.slots.slice(0, 3).map((e) => (e ? [e.id, e.hp] : null))
const one = (a, kind) => {
  assert.equal(a.length, 1, `expected one ${kind}`)
  return a[0]
}
function settlement(pages, game) {
  return pages.map((x) => {
    if (x.kind === 'exp-cash') return ['rewards', x.expGained ?? x.exp, x.cashGained ?? x.cash]
    if (x.kind === 'learn-magic') {
      const a = game ? x.data : x
      if (game) assert.equal(a.magicId, 313)
      return ['learn', a.name, a.magicName]
    }
    if (x.kind === 'level-up') {
      if (game) {
        const { name, level, hp, mp, attack, magic, defense, dexterity, flee } = x.data
        return [
          'level',
          name,
          level.old,
          level.cur,
          hp.curMax - hp.oldMax,
          mp.curMax - mp.oldMax,
          ...[attack, magic, defense, dexterity, flee].map((s) => s.cur - s.old),
        ]
      }
      const { before, after, from, to } = x.report
      return [
        'level',
        x.name,
        from,
        to,
        ...['maxHP', 'maxMP', 'attack', 'magicAttack', 'defense', 'speed', 'luck'].map(
          (k) => after[k] - before[k],
        ),
      ]
    }
    assert.equal(x.kind, game ? 'hidden-exp-up' : 'hidden-up')
    const a = game ? x.data : x
    return [
      'hidden',
      a.name,
      game ? { 50: '真气', 52: '灵力' }[a.statLabelWord] : a.statLabel,
      a.delta,
    ]
  })
}
function inspectFrames(ctx, of, menu, first) {
  const players = [
    [180, 180],
    [234, 170],
    [270, 146],
  ]
  const actors = []
  for (const side of ['player', 'enemy']) {
    for (let slot = 0; slot < 3; slot++) {
      const all = of('fighter-drawn').filter((t) => t.side === side && t.slot === slot)
      const summons = side === 'enemy' && !first && slot !== 1
      const enter = all[0]
      assert(enter && enter.frame === 0 && !enter.fading)
      assert.deepEqual(
        [enter.x, enter.y],
        side === 'player'
          ? players[slot]
          : [
              [70, 140],
              [100, 110],
              [160, first ? 106 : 100],
            ][slot],
      )
      if (summons) {
        const cue = one(
          of('sfx-request').filter((x) => x.asset === 212),
          'summon',
        )
        assert(
          menu.order < cue.order && cue.order < enter.order && enter.order < of('action')[3].order,
        )
        assert.deepEqual(enter.size, [49, 65])
      } else assert(enter.order < menu.order)
      for (const t of all)
        assert(
          Number.isInteger(t.frame) &&
            t.frame >= 0 &&
            t.size.length === 2 &&
            t.size.every((n) => n > 0),
        )
      const lines = compact(all.map((t) => [t.x, t.y, t.frame, t.fading, ...t.size]))
      assert.deepEqual(compact(lines.map((u) => u[3])), side === 'player' ? [false] : [false, true])
      actors.push({ side, slot, lines })
    }
  }
  const { frame } = bindBattleMenu(menu, ctx.rows)
  assert(frame.effects.battle && !hasInk(frame) && !frame.black)
  return actors
}
function spells(of, game) {
  const values = of('effect-drawn')
  const grounds = of('guardian-ground')
  const stamps = game
    ? Array.from({ length: 5 }, (_, i) =>
        grounds.find(
          (q) =>
            q.count === i + 1 &&
            q.frame === 12 &&
            q.source === 8 &&
            q.x === (i < 3 ? 148 : i === 3 ? 118 : 208),
        ),
      )
    : of('guardian-stamp')
  assert.equal(stamps.length, 5)
  const residue = stamps.map(({ x, y, frame, size }) => [x, y, frame, size])
  assert.deepEqual(
    residue.map((v) => v.slice(0, 3)),
    [
      [148, 142, 12],
      [148, 142, 12],
      [148, 142, 12],
      [118, 172, 12],
      [208, 132, 12],
    ],
  )
  assert.deepEqual(compact(grounds.map((q) => q.count)), [1, 2, 3, 4, 5])
  if (!game) assert(grounds.every((q) => q.working))
  assert.deepEqual(
    [values.length, values.filter((x) => x.action === 'physical').length],
    [383, 150],
  )
  return { effects: values.map((t) => [t.x, t.y, t.frame, t.action]), residue }
}
function verifyRound(ctx, of, prep, game) {
  const commands = of('command'),
    actions = of('action')
  assert.deepEqual([commands.length, actions.length], [15, 22])
  const plan = commands.map(({ turn, slot, action }) => [
    turn,
    slot,
    String(game ? action.actionId : action.skillId),
    game ? action.target : action.targetEnemyIdx,
  ])
  const expected = Array.from({ length: 15 }, (_, i) => [
    1 + Math.floor(i / 3),
    i % 3,
    ['349', '327', '340'][i % 3],
    i < 9 ? 1 : i < 12 ? 0 : 2,
  ])
  assert.deepEqual(plan, expected)
  assert.deepEqual(
    ctx.r.battlePlan,
    expected.map(([turn, slot, skillId, t]) => ({
      turn,
      actorId: ABBOT_PARTY[slot],
      kind: 'cast',
      skillId,
      targetSide: 'enemy',
      targetId: (t === 1 ? 'enemy-524@' : 'enemy-442@') + t,
    })),
  )
  const moves = actions.map((e) => {
    const a = e.action,
      side = game ? (e.actor.isEnemy ? 'enemy' : 'player') : a.side
    const kind = game ? (a.type === 'magic' ? 'cast' : a.type) : a.kind
    const slot = game ? e.actor.idx : a.idx
    const target =
      kind === 'pass' ? null : game ? a.target : (a.targetPlayerIdx ?? a.targetEnemyIdx)
    const skill = kind === 'cast' ? String(game ? a.actionId : a.skillId) : null
    const delta = e.party.map((p, i) => [p.hp - prep.players[i].hp, p.mp - prep.players[i].mp])
    return [e.turn, side, slot, kind, skill, target, slotsOf(e), delta]
  })
  assert.deepEqual(moves[2][6], [null, ['enemy-524', 696], null])
  assert.deepEqual(moves[3].slice(0, 7), [
    1,
    'enemy',
    1,
    'pass',
    null,
    null,
    [
      ['enemy-442', 330],
      ['enemy-524', 696],
      ['enemy-442', 330],
    ],
  ])
  assert.deepEqual(moves[9].slice(0, 6), [2, 'enemy', 1, 'cast', '383', 1])
  assert.equal(moves[9][7][1][0] - moves[8][7][1][0], -84)
  assert.deepEqual(
    moves.at(-1)[6].map((t) => t[1]),
    [0, 0, 0],
  )
  return moves
}
export function verifyAbbotBattle(ctx) {
  const { r, recording, save } = ctx,
    game = r.engine === 'game'
  const { events } = recording
  const all = (kind) => events.filter((q) => q.kind === kind)
  const single = (kind) => one(all(kind), kind)
  const trigger = single('trigger')
  assert.deepEqual([trigger.scene, trigger.owner, trigger.position], ['s058', 'e958', [84, 42, 0]])
  if (game) assert.equal(trigger.ip, 11399)
  const entries = all('entry-source')
  for (const kind of [
    'prepared',
    'entry-source',
    'command-menu-drawn',
    'battle-finished',
    'victory-summary-drawn',
  ])
    assert.equal(all(kind).length, 2, kind)
  const upper = all('battle-finished')
  const stages = []
  for (let i = 0; i < 2; i++) {
    const first = i === 0,
      team = first ? 28 : 35,
      music = first ? 42 : 45
    const scoped = events.filter(
      (q) =>
        q.order > (i ? upper[0].order : trigger.order) &&
        q.order <= (first ? upper[0].order : events.at(-1).order),
    )
    const { of, one: required } = battleEvents({ ...recording, events: scoped }, r.engine)
    const menu = required('command-menu-drawn')
    const source = verifyEntryBands(of, required, menu)
    const prep = required('prepared'),
      won = required('battle-finished')
    assert.equal(source.order, entries[i].order)
    assert.deepEqual(
      [prep.boss, prep.auto, menu.turn, asset(prep.music), won.result],
      [true, false, 1, music, game ? 'won' : 'victory'],
    )
    assert.deepEqual(
      prep.players.map((x) => x.id ?? x.roleId),
      ABBOT_PARTY,
    )
    if (game) {
      const c = required('battle-caller')
      assert.deepEqual([c.enemyTeamId, c.battleFieldId, c.isBoss, prep.field], [team, 56, true, 56])
      const next = first ? 11492 : 11536
      assert.deepEqual(prep.resume, { lost: 41075, won: next })
      assert.equal(won.continuation, next)
      assert.deepEqual(
        slotsOf(prep),
        first
          ? [
              ['enemy-451', 800],
              ['enemy-482', 1100],
              ['enemy-453', 800],
            ]
          : [null, ['enemy-524', 1050], null],
      )
    } else assert.deepEqual([prep.team, required('field').fieldId], [`team-${team}`, 56])
    const summary = required('victory-summary-drawn')
    assert.deepEqual(
      [summary.exp, summary.cash, of('rng').length],
      first ? [350, 673, 6] : [240, 4789, 98],
    )
    assert(
      source.order < prep.order &&
        prep.order < menu.order &&
        menu.order < summary.order &&
        summary.order < won.order,
    )
    const stage = {
      team,
      music,
      draws: inspectFrames(ctx, of, menu, first),
      exp: summary.exp,
      cash: summary.cash,
      rng: of('rng').map((t) => t.value),
    }
    if (first) {
      const req = required('story-victory-requested'),
        applied = required('story-victory-applied')
      assert(menu.order < req.order && req.order < applied.order && applied.order < summary.order)
      assert.deepEqual(
        [req.turn, applied.turn, applied.beforeHp, applied.afterHp, r.guardBattle.victory.requests],
        [1, 1, [800, 1100, 800], [0, 0, 0], [true, false]],
      )
      assert.deepEqual([of('command'), of('action'), of('defeated-script-start')], [[], [], []])
      stage.growth = settlement(
        r.guardBattle.settlement.map((q) => q.screen),
        game,
      )
      assert.deepEqual(
        stage.growth.map((g) => g.slice(0, 2)),
        [
          ['rewards', 350],
          ['level', '赵灵儿'],
          ['learn', '赵灵儿'],
        ],
      )
      assert.deepEqual(stage.growth.at(-1), ['learn', '赵灵儿', '旋风咒'])
    } else {
      assert.deepEqual([of('story-victory-requested'), of('story-victory-applied')], [[], []])
      stage.moves = verifyRound(ctx, of, prep, game)
      Object.assign(stage, spells(of, game))
      const grant = required('defeated-script-start'),
        end = required('defeated-script-end')
      const notices = defeatedNotices(r, of, won)
      assert.equal(notices.length, 1)
      const [notice] = notices
      assert.deepEqual(
        [grant.slot, grant.id, end.slot, end.id, notice.text],
        [game ? 1 : 0, 'enemy-524', game ? 1 : 0, 'enemy-524', '得到罗汉袍'],
      )
      assert(summary.order < grant.order && grant.order < end.order && grant.order < notice.order)
      assert.deepEqual(reward(end.inventory), [1, 0])
      stage.growth = settlement(r.settlementScreens, game)
      assert.deepEqual(
        stage.growth.map((g) => g.slice(0, 2)),
        [
          ['rewards', 240],
          ['level', '李逍遥'],
          ['hidden', '李逍遥'],
          ['hidden', '李逍遥'],
          ['hidden', '赵灵儿'],
          ['hidden', '赵灵儿'],
          ['level', '林月如'],
          ['hidden', '林月如'],
          ['hidden', '林月如'],
        ],
      )
    }
    stages.push(stage)
  }
  const { sounds, requests } = bindBattleSounds(events)
  assert.equal(requests.length, 50)
  assert.equal(sounds.length, 49)
  assert.deepEqual(
    requests.filter((q) => !sounds.some((a) => a.cue === q.cue)).map((q) => [q.cue, q.asset]),
    [[2, 190]],
  )
  for (const id of [212, 93]) assert.equal(sounds.filter((q) => q.asset === id).length, 1)
  const music = recording.events.filter((q) => q.kind.startsWith('music-'))
  const score = [-10, 42, 2, -2, 45, 2, -2, 78]
  assert.equal(asset(ctx.rows[0].effects.music), 10)
  assert.deepEqual(
    music.map((q) => [q.kind, q.track, q.context]),
    [
      ...restoreMusicEvents(r, 10),
      ...score.map((n) => [n < 0 ? 'music-stop' : 'music-start', Math.abs(n)]),
    ].map((pair) => [...pair, 'running']),
  )
  const tracks = music.filter((q) => q.kind === 'music-start' && q.track !== 4)
  const after = single('post-battle-party')
  assert.deepEqual(reward(upper[0].inventory), [0, 0])
  assert.deepEqual(reward(upper[1].inventory), game ? [1, 0] : [0, 0])
  assert.deepEqual(reward(after.inventory), [1, 1])
  assert.deepEqual(noAward(after.inventory), upper[0].inventory)
  assert.equal(upper[1].cash - upper[0].cash, 4789)
  assert.equal(after.cash, upper[1].cash)
  assert.deepEqual(r.abbotExit.inventory, after.inventory)
  if (save) assert.deepEqual(stock(save), after.inventory)
  return {
    stages,
    audio: sounds.map((q) => [q.cue, q.asset, q.frames]),
    tracks: tracks.map((q) => q.track),
    cash: after.cash,
    bag: after.inventory,
  }
}
