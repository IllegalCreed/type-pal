import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { bossContract } from './baihe-boss-victory.mjs'
import { repoRoot } from './browser-journey.mjs'
import { verifyEntryBands } from './story-battle-entry.mjs'
import { bindBattleMenu } from './story-battle-menu.mjs'
import { asset, compact, hasInk } from './story-world-frames.mjs'
import { battleEvents, bindBattleSounds, stock } from './suzhou-battle-contract.mjs'
import { applyExp, heroes, teach } from './suzhou-cave-gains.mjs'

const indices = [0, 1, 2]
function verifyDefinition({ r }, s, spec) {
  const raw = (key) => {
    const name = `data/extracted/data/${key}.json`
    assert(r.dependencies.definition.declared.includes(name) && r.hashes[name], name)
    return JSON.parse(readFileSync(resolve(repoRoot, name), 'utf8'))
  }
  const { scene, id, owner, ip, team, hook, entry, start, hp, cash, exp, field, music } = spec
  const e = raw('enemy-objects').find((x) => x.objectIndex === id)
  const def = raw('enemies').find((x) => x.id === e.enemyId)
  const slots = raw('enemy-teams')
    [team].enemyObjectIndexes.filter((k) => k !== 65535)
    .map((i) => (i ? `enemy-${i}` : null))
  assert.deepEqual(slots, team === 26 ? ['enemy-472'] : [null, 'enemy-473', null])
  assert.deepEqual(s.teams.find((x) => x.id === `team-${team}`).slots, slots)
  assert.deepEqual(
    [def.health, def.cash, def.exp, e.scriptOnTurnStart, e.scriptOnBattleEnd, e.scriptOnReady],
    [hp, cash, exp, hook === 'turnStart' ? entry : 0, 0, hook === 'ready' ? entry : 0],
  )
  assert.equal(
    s.scenes[scene].eventObjects.find((x) => `e${x.id}` === owner).triggerLabel,
    `L_${ip}`,
  )
  assert.deepEqual(
    s.commands.slice(start - 2, start + 1).map((x) => [x.opcode, ...x.operands]),
    [
      [69, music, 0, 0],
      [74, field, 0, 0],
      [7, team, 41075, 0],
    ],
  )
  // These AI cursors change skills or summon enemies in later rounds. A
  // dialogue, cutscene, reward hook or changed restart address disallows bypass.
  const end = team === 26 ? 42507 : 42561
  assert(
    s.commands
      .slice(entry, end + 1)
      .every((c) => c.op === 'end' || (c.op === 'raw' && [71, 103, 158].includes(c.opcode))),
  )
  assert.equal(s.commands[end].resetTo, entry)
  const rf = s.enemies.find((x) => x.id === `enemy-${id}`)
  assert.deepEqual(
    [rf.stats.health, rf.stats.exp, rf.stats.cash, Object.keys(rf.ai.hooks), rf.onDefeated],
    [hp, exp, cash, [hook], undefined],
  )
  for (const state of Object.values(rf.ai.hooks[hook].states))
    for (const op of state.body)
      assert(
        ['setFallback', 'playSound'].includes(op.kind) ||
          (op.kind === 'effect' && op.effect.kind === 'summon'),
      )
  return { slots, dy: rf.yPosOffset }
}
function fighters(rows, events, spec, { slots, dy }, menu, applied, summary) {
  const draws = events.filter((e) => e.kind === 'fighter-drawn')
  const enemySlot = slots.indexOf(`enemy-${spec.id}`)
  const [width, height, count] = spec.team === 26 ? [165, 140, 2] : [156, 122, 1]
  const plan = [
    ['player', 0, 180, 180, 57, 66, 1],
    ['player', 1, 234, 170, 56, 63, 1],
    ['player', 2, 270, 146, 61, 61, 1],
    ['enemy', enemySlot, 100, 110 + dy, width, height, count],
  ]
  let seen = 0
  const cast = plan.map(([side, slot, x, y, w, h, n]) => {
    const a = draws.filter((e) => e.slot === slot && e.side === side)
    seen += a.length
    assert(a[0]?.order < menu.order && a[0].frame === 0 && !a[0].fading)
    for (const p of a) {
      assert.deepEqual([p.x, p.y, ...p.size], [x, y, w, h])
      assert(Number.isInteger(p.frame) && p.frame >= 0 && p.frame < n)
      if (p.fading) assert(applied.order < p.order && p.order < summary.order)
    }
    assert.deepEqual(compact(a.map((p) => p.fading)), side === 'player' ? [false] : [false, true])
    return [side, slot, x, y, w, h]
  })
  assert.equal(seen, draws.length)
  const { frame } = bindBattleMenu(menu, rows)
  assert(frame.effects.battle && !hasInk(frame) && !frame.black)
  return cast
}
export function bossGrowth(ctx, s, spec, game, draws, won) {
  const start = JSON.parse(ctx.original),
    { r, save } = ctx
  const roles = heroes(start, spec.party, indices)
  const cash = (start.gs?.dwCash ?? start.world.money) + spec.cash
  const learned = []
  let k = 0
  const roll = () => draws[k++].value
  const screens = [
    game
      ? { kind: 'exp-cash', expGained: spec.exp, cashGained: spec.cash, isBoss: true }
      : { kind: 'exp-cash', exp: spec.exp, cash: spec.cash },
    ...roles.flatMap((h, i) =>
      applyExp(h, i, teach(s, h.id, i, indices), spec.exp, s, roll, game, learned, indices),
    ),
  ]
  assert.equal(k, draws.length)
  assert.deepEqual(
    r.settlement.map((q) => q.screen),
    screens,
  )
  assert.deepEqual(
    r.settlement.map((q, j) => [q.index === j, q.kind]),
    screens.map((q) => [true, q.kind]),
  )
  assert.deepEqual([won.inventory, won.cash], [stock(start), cash])
  for (const h of roles) {
    h.hp += Math.floor((h.maxHP - h.hp) / 2)
    h.mp += Math.floor((h.maxMP - h.mp) / 2)
  }
  if (save) {
    assert.equal(save.gs?.dwCash ?? save.world.money, cash)
    assert.deepEqual(heroes(save, spec.party, indices), roles)
  }
  assert.equal(ctx.story.final.money, cash)
  return { cash, learned, party: roles.map((h) => [h.id, h.hp, h.mp, h.level, h.exp]) }
}
export function verifyBossVictory(ctx, team, s) {
  const spec = bossContract(team),
    { r, recording, rows } = ctx
  const def = verifyDefinition(ctx, s, spec)
  const game = r.engine === 'game'
  const { one, of } = battleEvents(recording, r.engine)
  const trigger = one('trigger'),
    prep = one('prepared'),
    menu = one('command-menu-drawn')
  const req = one('story-victory-requested'),
    applied = one('story-victory-applied')
  const summary = one('victory-summary-drawn'),
    won = one('battle-finished')
  const entry = verifyEntryBands(of, one, menu)
  const timeline = [trigger, entry, prep, menu, req, applied, summary, won]
  for (const [i, v] of timeline.entries()) if (i) assert(v.order > timeline[i - 1].order)
  assert.deepEqual(
    [trigger.scene, trigger.owner, trigger.position],
    [spec.scene, spec.owner, [...spec.position, 0]],
  )
  assert.deepEqual(
    [prep.boss, prep.auto, menu.turn, asset(prep.music), won.result],
    [true, false, 1, spec.music, game ? 'won' : 'victory'],
  )
  assert.deepEqual(
    prep.players.map((x) => x.id ?? x.roleId),
    spec.party,
  )
  if (game) {
    const c = one('battle-caller')
    assert.deepEqual(
      [
        trigger.ip,
        c.enemyTeamId,
        c.battleFieldId,
        c.isBoss,
        prep.field,
        prep.resume,
        won.continuation,
      ],
      [
        spec.ip,
        team,
        spec.field,
        true,
        spec.field,
        { lost: 41075, won: spec.start + 1 },
        spec.start + 1,
      ],
    )
    assert.deepEqual(
      prep.slots.map((t) => (t ? [t.id, t.hp] : null)),
      def.slots.map((t) => (t ? [t, spec.hp] : null)),
    )
  }
  // enemySlotDefs() returns script owners in slot order without empty
  // positions. The raw lineup and every fighter's indexed draw still
  // have to match the sparse source formation (including slot 1 of 27).
  else
    assert.deepEqual(
      [prep.team, one('field').fieldId, won.slots],
      [`team-${team}`, spec.field, def.slots.filter((id) => id !== null)],
    )
  assert.deepEqual(
    [
      req.turn,
      req.team,
      applied.turn,
      applied.team,
      applied.beforeHp,
      applied.afterHp,
      summary.cash,
      summary.exp,
    ],
    [1, team, 1, team, [spec.hp], [0], spec.cash, spec.exp],
  )
  assert.deepEqual(
    [
      r.battlePages,
      r.battlePlan,
      r.outcome,
      r.battle.team,
      r.battle.field,
      r.battle.result,
      r.battle.settlement,
    ],
    [[], [], 'victory', `team-${team}`, spec.field, 'victory', r.settlement],
  )
  const { mode, requests, ...receipt } = r.battle.victory
  assert.deepEqual([mode, requests], ['quick-victory', [true, false]])
  assert.equal(req.requestedAtMs, receipt.requestedAtMs)
  assert(receipt.appliedAtMs >= receipt.requestedAtMs)
  for (const [name, v] of Object.entries(receipt)) assert.deepEqual(v, applied[name], name)
  for (const kind of [
    'command',
    'action',
    'defeated-script-start',
    'defeated-script-end',
    'effect-drawn',
  ])
    assert.deepEqual(of(kind), [])
  const cast = fighters(rows, recording.events, spec, def, menu, applied, summary)
  const rewards = bossGrowth(ctx, s, spec, game, of('rng'), won)
  bindBattleSounds(recording.events)
  return { team, exp: spec.exp, field: spec.field, music: spec.music, cast, ...rewards }
}

export function bossResult(ctx, battle) {
  const { party, ...rewards } = battle
  const initial = heroes(JSON.parse(ctx.original), bossContract(battle.team).party, indices)
  // Earlier encounters can leave different base stats. verifyBossVictory
  // recomputes each complete save. Pair the actual incremental gains here.
  const growth = party.map(([id, hp, mp, level, exp], i) => [
    id,
    hp - initial[i].maxHP,
    mp - initial[i].maxMP,
    level,
    exp,
  ])
  const rolls = ctx.recording.events.filter((e) => e.kind === 'rng').map((e) => e.value)
  return { ...rewards, growth, rolls }
}
