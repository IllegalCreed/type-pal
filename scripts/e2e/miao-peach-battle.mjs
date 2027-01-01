import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { forestPlayers } from './miao-fights.mjs'
import { travelKit } from './miao-home-compare.mjs'
import { woodCommand } from './miao-peach-taoist.mjs'
import { objectState } from './mountain-dialogue.mjs'
import { settlementPages } from './shushan-pillar-rewards.mjs'
import { verifyEntryBands } from './story-battle-entry.mjs'
import { bindBattleMenu, unitCommand } from './story-battle-menu.mjs'
import { asset, compact, hasInk } from './story-world-frames.mjs'
import { battleEvents, bindBattleSounds } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { restoreMusicEvents } from './suzhou-recording.mjs'

const actors = ['li-xiaoyao', 'anu']
const ready = [42716, 42718, 42719, 42722, 42725, 42726, 42732, 42734, 42736, 42738, 42740]
const hard = 'enemy-474',
  guard = 'enemy-512'
export function woodEnemies(src) {
  const data = (name) => JSON.parse(readFileSync(`data/extracted/data/${name}.json`, 'utf8'))
  const objects = data('enemy-objects'),
    stats = data('enemies')
  const raw = objects.find((q) => q.objectIndex === 474)
  assert.deepEqual(
    [raw.scriptOnTurnStart, raw.scriptOnReady, raw.scriptOnBattleEnd],
    [42705, 42716, 0],
  )
  assert.deepEqual(data('enemy-teams')[221].enemyObjectIndexes, [0, 474, 0, 65535, 65535])
  assert.deepEqual(src.teams.find((t) => t.id === 'team-221').slots, [null, hard, null])
  const master = src.enemies.find((q) => q.id === hard)
  const henchman = src.enemies.find((q) => q.id === guard)
  for (const [who, a, hp, exp, cash] of [
    [master, 77, 6600, 6400, 5210],
    [henchman, 113, 1400, 350, 250],
  ]) {
    assert.equal(who.battleSprite, `enemy-battle-${a}`)
    for (const v of [who.stats, stats[a]])
      assert.deepEqual([v.health, v.exp, v.cash], [hp, exp, cash])
  }
  const { turnStart, ready: hook } = master.ai.hooks
  assert.equal(turnStart.initial, 'initial')
  assert.equal(hook.initial, 'initial')
  const lines = [...turnStart.states.initial.body, hook.states['state-L_42726'].body[0]]
  assert.deepEqual(
    lines.map((c) => c.cue.rows.map((r) => r.text)),
    src.battleGroups.map((g) => g.rows.map((r) => r.id)),
  )
  assert.equal(lines[2].cue.autoAdvance, 571)
  for (const [i, ip] of ready.slice(0, -1).entries()) {
    const state = hook.states[i ? `state-L_${ip}` : 'initial']
    const next = ready[i + 1]
    assert.deepEqual(state.next, { kind: 'advance', state: `state-L_${next}` })
    const leaf = state.body.map((t) => t.kind)
    const raw = src.commands.slice(ip, next)
    assert.deepEqual(
      leaf,
      raw.flatMap((c, j) => {
        if (c.opcode === 158) {
          assert.deepEqual(c.operands, [512, 0, 0])
          assert.deepEqual(state.body[0].effect, { kind: 'summon', enemyId: guard, count: 1 })
          return ['effect']
        }
        if (c.opcode === 103) {
          const id = c.operands[0]
          assert.deepEqual(state.body.at(-1).fallback, {
            action: id === 65535 ? { kind: 'pass' } : { kind: 'cast', skillId: String(id) },
            chancePercent: 100,
          })
          return ['setFallback']
        }
        if (c.op === 'showDialog') return j ? [] : ['dialog']
        assert(c.op === 'end' && c.advance && j === raw.length - 1)
        return []
      }),
    )
  }
  return {
    exp: master.stats.exp + 2 * henchman.stats.exp,
    cash: master.stats.cash + 2 * henchman.stats.cash,
  }
}
function activeHooks(ctx, events, dialogue) {
  const game = ctx.r.engine === 'game'
  const changes = events.of('wood-ready')
  const pointers = compact(
    changes.map((q) => (game ? q.ready : q.ready === 'initial' ? 42716 : Number(q.ready.slice(8)))),
  )
  assert(pointers.length >= 7 && pointers.length <= ready.length)
  assert.deepEqual(pointers, ready.slice(0, pointers.length))
  // On turn four Anu acts first. The second summon reuses the slot
  // vacated by the first. Count occupancy edges, not distinct positions.
  const alive = compact(changes.map((q) => q.summoned.length))
  assert.deepEqual(alive, [0, 1, 0, 1, 0])
  assert(changes.every((q) => !q.summoned.length || q.summoned[0] === 0))
  const draws = events.of('fighter-drawn').filter((q) => q.side === 'enemy' && q.slot !== 1)
  assert(draws.every((q) => q.slot === 0))
  const summoning = changes.filter((q, j) => q.summoned.length && !changes[j - 1]?.summoned.length)
  assert.deepEqual(
    summoning.map((q) => q.turn),
    [3, 4],
  )
  for (const [index, start] of summoning.entries()) {
    const end = changes.find((q) => q.order > start.order && !q.summoned.length)
    assert.equal(end?.turn, start.turn + 1)
    const casts = events
      .of('action')
      .filter(
        (q) =>
          q.turn === end.turn &&
          (game
            ? !q.actor.isEnemy && q.actor.idx === 1 && q.action.actionId === 394
            : q.action.side === 'player' && q.action.idx === 1 && Number(q.action.skillId) === 394),
      )
    assert.equal(casts.length, 1)
    const next = summoning[index + 1]?.order ?? events.one('victory-summary-drawn').order
    // Game reports a resolved spell, Reforge announces the action before impact.
    const action = casts[0].order
    assert(game ? end.order < action && action < next : start.order < action && action < end.order)
    const actual = draws.find((q) => q.order >= start.order && q.order < end.order)
    assert(actual && !actual.fading)
    assert.deepEqual([actual.x, actual.y, actual.size], [70, 140, [79, 89]])
  }
  const [a, b, c] = dialogue.battle
  const commands = events.of('command')
  const last = commands.findLast((q) => q.turn === 6)
  const next = commands.find((q) => q.turn === 7)
  const clear = ctx.rows.find((q) => q.id === c.clear)
  assert(a.atMs < b.atMs && b.atMs < commands[0].atMs)
  assert(last && next && last.atMs < c.atMs && c.atMs < clear.atMs && clear.atMs <= next.atMs)
  return pointers
}
function actions(ctx, events) {
  const { r } = ctx
  const game = r.engine === 'game'
  const selections = r.woodSelections
  assert.deepEqual(
    selections.map((s) => woodCommand(s)),
    r.battlePlan,
  )
  const commands = events.of('command').map(({ turn, slot, action }) => {
    const c = unitCommand(turn, slot, action, game)
    return [turn, actors[slot], c.kind, c.skillId, c.target]
  })
  assert.deepEqual(
    commands,
    r.battlePlan.map((c) => [
      c.turn,
      c.actorId,
      c.kind,
      c.skillId ?? null,
      c.targetId === null ? null : actors.indexOf(c.targetId),
    ]),
  )
  const moves = events.of('action').map(({ turn, actor, action }) => {
    const enemy = game ? actor.isEnemy : action.side === 'enemy'
    const slot = game ? actor.idx : action.idx
    const raw = game ? action.type : action.kind
    const kind = raw === 'magic' ? 'cast' : raw
    const skill = kind === 'cast' ? Number(game ? action.actionId : action.skillId) : null
    return { turn, enemy, slot, kind, skill }
  })
  const boss = moves.filter((m) => m.enemy && m.slot === 1)
  assert.deepEqual(
    boss
      .filter((m) => m.skill)
      .slice(0, 3)
      .map((m) => [m.turn, m.skill]),
    [
      [1, 349],
      [2, 349],
      [6, 375],
    ],
  )
  const payments = moves.filter((m) => !m.enemy && m.slot === 1 && m.skill === 394)
  assert(payments.length >= 3 && payments.length <= 5)
  const frames = events.of('effect-drawn')
  assert(frames.length && frames.every((q) => Number.isInteger(q.frame) && q.frame >= 0))
  return { commands, moves, cost: payments.length * 5000 }
}
function gains(ctx, events, dialogue, cost, stats) {
  const { r, rows, save, story } = ctx
  const before = travelKit(JSON.parse(ctx.original), [0, 4])
  const after = travelKit(save, [4, 0])
  const summary = events.one('victory-summary-drawn')
  const finish = events.one('battle-finished')
  assert.deepEqual([summary.exp, summary.cash], [stats.exp, stats.cash])
  const receipts = settlementPages(r.settlementScreens, r.engine === 'game')
  assert.deepEqual(receipts[0], ['exp-cash', stats.exp, stats.cash])
  assert.deepEqual(
    [receipts.length, r.settlement.length],
    [dialogue.rewards.length, dialogue.rewards.length],
  )
  const witnesses = dialogue.rewards.map((key, i) => {
    const start = dialogue.rewards[i - 1]?.atMs ?? summary.atMs
    const shown = rows.findLast((q) => q.atMs >= start && q.atMs < key.atMs)
    assert(shown?.effects.battle && !shown.black && !hasInk(shown) && key.atMs <= finish.atMs)
    return { id: `wood-settlement-${i}`, frame: shown.id }
  })
  const expected = before.money - cost + stats.cash
  assert.deepEqual([finish.cash, story.final.money, after.money], [expected, expected, expected])
  assert.deepEqual([r.before, r.after], [before, after])
  assert.deepEqual(after.inventory, { ...before.inventory, 261: 1, 269: 1 })
  assert.deepEqual(after.party, ['anu', 'li-xiaoyao'])
  assert.equal(after.weapon, before.weapon)
  for (const skill of before.skills) assert(after.skills.includes(skill))
  assert.equal(objectState(save, 's182', 2984, 1), 0)
  const team = heroes(save, after.party, [4, 0])
  assert.deepEqual(
    finish.party.map((p) => p.id),
    actors,
  )
  for (const p of team) {
    const actual = finish.party.find((q) => q.id === p.id)
    assert.deepEqual([actual.level, actual.exp, actual.hp, actual.mp], [p.level, p.exp, p.hp, p.mp])
  }
  return { witnesses, receipts, kit: after }
}
export function woodBattle(ctx, src, dialogue) {
  const { r, rows, recording } = ctx
  const game = r.engine === 'game'
  const events = battleEvents(recording, r.engine)
  const { of, one } = events
  const stats = woodEnemies(src)
  for (const k of [
    'story-victory-requested',
    'cave-victory-request',
    'cave-victory-applied',
    'defeated-script-start',
  ])
    assert.deepEqual(of(k), [])
  const prep = one('prepared'),
    menu = one('command-menu-drawn'),
    done = one('battle-finished')
  assert.deepEqual(
    [prep.auto, prep.boss, asset(prep.music), prep.players.map((p) => (game ? p.id : p.roleId))],
    [false, true, 38, actors],
  )
  assert.deepEqual([done.result, r.outcome], game ? ['won', 'won'] : ['victory', 'victory'])
  if (game) {
    const c = one('battle-caller')
    assert.deepEqual(
      [c.enemyTeamId, c.battleFieldId, c.isBoss, prep.field, prep.resume, done.continuation],
      [221, 14, true, 14, { lost: 41075, won: 27242 }, 27242],
    )
    assert.deepEqual(prep.slots.filter(Boolean), [{ id: hard, hp: 6600 }])
  } else assert.deepEqual([prep.team, one('field').fieldId], ['team-221', 14])
  const launched = of('script-op').filter((c) => (game ? c.opcode === 7 : c.op === 'startBattle'))
  assert.equal(launched.length, 1)
  const [launch] = launched
  assert(launch.scene === 's181' && launch.order < prep.order && prep.order < menu.order)
  if (game) assert.deepEqual([launch.ip, launch.operands], [27241, [221, 41075, 0]])
  else {
    const end = one('script-result')
    assert.deepEqual([end.path, end.arm], [launch.path, 'none'])
    assert(done.order < end.order)
  }
  verifyEntryBands(of, one, menu)
  const frame = bindBattleMenu(menu, rows).frame
  assert(frame.effects.battle && !frame.black && !hasInk(frame))
  const team = heroes(JSON.parse(ctx.original), actors, [0, 4])
  const slots = forestPlayers(src, team)
  assert.deepEqual(
    one('party-battle-sprites').sprites.map(asset),
    slots.map((v) => v[0]),
  )
  for (const [i, [, x, y, w, h]] of slots.entries()) {
    const q = of('fighter-drawn').find((p) => p.side === 'player' && p.slot === i)
    assert.deepEqual([q.x, q.y, ...q.size, q.frame], [x, y, w, h, 0])
  }
  const pointers = activeHooks(ctx, events, dialogue)
  const { commands, moves, cost } = actions(ctx, events)
  const { witnesses, receipts, kit } = gains(ctx, events, dialogue, cost, stats)
  const music = recording.events
    .filter((q) => q.kind.startsWith('music-'))
    .map((q) => [q.kind, q.track, q.context])
  assert.deepEqual(
    music,
    [
      ...restoreMusicEvents(r, 56),
      ['music-stop', 56],
      ['music-start', 38],
      ['music-start', 2],
      ['music-start', 56],
    ].map((p) => [...p, 'running']),
  )
  const sound = bindBattleSounds(recording.events)
  assert(sound.requests.length)
  const cues = sound.requests.map((q) => q.asset)
  return {
    shared: { pointers, commands, moves, cost, receipts, kit, cues },
    witnesses: [{ id: 'first-native-menu', frame: frame.id }, ...witnesses],
  }
}
