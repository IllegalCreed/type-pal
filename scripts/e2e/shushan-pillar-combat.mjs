import assert from 'node:assert/strict'
import { money } from './mountain-dialogue.mjs'
import { inspectFighters } from './shushan-fighters.mjs'
import { assertMingDraws } from './shushan-ming-draws.mjs'
import { checkMingSelections, friendReply } from './shushan-ming-pages.mjs'
import { selectAction } from './shushan-pillar-dialogue.mjs'
import { settlementPages } from './shushan-pillar-rewards.mjs'
import { verifyEntryBands } from './story-battle-entry.mjs'
import { asset } from './story-world-frames.mjs'
import { battleEvents, defeatedNotices, stock } from './suzhou-battle-contract.mjs'
import { applyExp, heroes, teach } from './suzhou-cave-gains.mjs'

const li = 'li-xiaoyao',
  zhao = 'zhao-linger',
  lin = 'lin-yueru'
const members = [zhao, li, lin]
const slots = [1, 0, 2]
function summarize(team) {
  return team.map(({ id, level, exp, equipment }) => [id, level, exp, equipment])
}
const inventory = (w) => Object.fromEntries(stock(w).map((s) => [s.itemId, s.count]))
function adjust(items, key, delta) {
  const count = (items[key] ?? 0) + delta
  assert(Number.isSafeInteger(count) && count >= 0, `invalid item ${key}`)
  if (count) items[key] = count
  else delete items[key]
}
function checkSettlements(ctx, source, dialogue, events) {
  const { r, rows } = ctx
  const { one, of } = events
  const { fight, spec } = source
  const game = r.engine === 'game'
  const summary = one('victory-summary-drawn'),
    finish = one('battle-finished')
  assert.deepEqual([summary.exp, summary.cash], [fight.exp, fight.cash])
  const screens = spec.dragon ? r.settlement.map((p) => p.screen) : r.settlementScreens
  const opened = of('cave-settlement')
  assert.equal(opened.length, spec.dragon ? screens.length : 0)
  assert.equal(screens.length, dialogue.rewards.length)
  const witnesses = []
  for (const [i, screen] of screens.entries()) {
    const edge = dialogue.rewards[i]
    const shown = opened[i]
    const start = shown?.atMs ?? dialogue.rewards[i - 1]?.atMs ?? summary.atMs
    assert(summary.atMs <= start && start < edge.atMs && edge.atMs < finish.atMs)
    assert.deepEqual([r.settlement[i].index, r.settlement[i].kind], [i, screen.kind])
    if (spec.dragon) {
      assert.deepEqual([shown.index, shown.id, shown.screen], [i, spec.actor, screen])
      assert(r.settlement[i].atMs <= shown.atMs)
    }
    const frame = rows.find(
      (q) => q.atMs >= start && q.atMs < edge.atMs && q.effects.battle && !q.black,
    )
    assert(frame, `missing drawn reward ${i}`)
    witnesses.push({ id: `settlement-${i}`, frame: frame.id })
  }
  assert.deepEqual(
    screens[0],
    game
      ? { kind: 'exp-cash', expGained: fight.exp, cashGained: fight.cash, isBoss: !spec.dragon }
      : { kind: 'exp-cash', exp: fight.exp, cash: fight.cash },
  )
  return { screens, witnesses }
}

function dragon(ctx, source, events, screens, bag) {
  const { r, save, original, recording } = ctx
  const { spec, fight } = source
  const { one, of } = events
  const menu = one('cave-command-menu'),
    command = one('command-menu-drawn')
  const request = one('cave-victory-request'),
    applied = one('cave-victory-applied')
  const summary = one('victory-summary-drawn')
  assert(
    menu.order < command.order &&
      command.order < request.order &&
      request.order < applied.order &&
      applied.order < summary.order,
  )
  const before = JSON.parse(original)
  assert.deepEqual(
    [
      menu.turn,
      command.turn,
      request.scene,
      request.id,
      request.position,
      request.team,
      request.field,
      request.roster,
      request.cash,
      applied.id,
      applied.after,
    ],
    [
      1,
      1,
      's144',
      spec.actor,
      spec.foot.position,
      fight.team,
      32,
      [[fight.foe, fight.hp]],
      money(before),
      spec.actor,
      [0],
    ],
  )
  assert(request.menu <= menu.atMs && request.atMs - request.menu < 150)
  const { atMs, order, seq, kind, ...view } = request
  assert.deepEqual(r.battle.victory, { mode: 'quick-victory', requests: [true, false], ...view })
  assert.deepEqual(
    [r.battle.team, r.battle.field, r.battle.result, r.outcome],
    [`team-${fight.team}`, 32, 'victory', 'victory'],
  )
  assert.deepEqual(r.battle.settlement, r.settlement)
  assert.deepEqual(
    recording.events.filter((e) =>
      ['command', 'action', 'effect-drawn', 'drop-sample'].includes(e.kind),
    ),
    [],
  )
  const team = heroes(before, members, slots)
  const learned = []
  const draws = of('rng')
  let cursor = 0
  const roll = () => draws[cursor++].value
  const game = r.engine === 'game'
  const upgrades = team.flatMap((h, i) =>
    applyExp(h, i, teach(source, h.id, i, slots), fight.exp, source, roll, game, learned, slots),
  )
  assert.equal(draws.length, cursor, 'unexpected settlement RNG')
  assert.deepEqual(screens.slice(1), upgrades)
  for (const h of team) {
    h.hp += Math.floor((h.maxHP - h.hp) / 2)
    h.mp += Math.floor((h.maxMP - h.mp) / 2)
  }
  if (spec.last) {
    adjust(bag, 290, -1)
    const e = team[0].equipment.accessory
    if (e) adjust(bag, e, 1)
    for (const id of Object.values(team[2].equipment)) adjust(bag, id, 1)
    assert.deepEqual(heroes(save, [li], [0]), [team[1]])
  } else assert.deepEqual(heroes(save, members, slots), team)
  assert.equal(money(save), money(before))
  return { learned, team: summarize(team) }
}

function actionName(action, game) {
  const name = game ? action.type : action.kind
  return name === 'magic' ? 'cast' : name
}
function spell(action, game) {
  return actionName(action, game) === 'cast'
    ? String(game ? action.actionId : action.skillId)
    : null
}
function emperor(ctx, source, events, dialogue, bag) {
  const { r, rows, steps, save, original } = ctx
  const { one, of } = events
  const game = r.engine === 'game'
  assert.deepEqual(of('cave-victory-request'), [])
  assert.deepEqual(of('cave-victory-applied'), [])
  const commands = of('command')
  const actors = [li, zhao, lin]
  const plan = commands.map(({ slot, turn, action }) => [
    turn,
    actors[slot],
    actionName(action, game),
    spell(action, game),
  ])
  assert.deepEqual(
    plan,
    r.battlePlan.map((a) => [a.turn, a.actorId, a.kind, a.skillId ?? null]),
  )
  assert.deepEqual(
    plan.slice(0, 3).map((q) => q.slice(0, 2)),
    actors.map((id) => [1, id]),
  )
  assert.deepEqual(
    r.mingRoster.map((p) => p.id),
    actors,
  )
  for (const [turn, id, kind, skill] of plan) {
    assert(Number.isInteger(turn) && turn >= 1 && turn <= 10)
    if (kind === 'cast') {
      assert.equal(skill, { [li]: '370', [zhao]: '300', [lin]: '394' }[id])
      assert(r.mingRoster.find((p) => p.id === id).skills.includes(skill))
    } else assert.equal(kind, id === zhao ? 'defend' : 'attack')
  }
  const firstMenu = one('command-menu-drawn')
  const button = [...steps.delivered].find(([a]) => a.reason === selectAction)?.[1]
  assert(firstMenu.atMs <= button.atMs && button.atMs <= commands[0].atMs)
  const actions = of('action')
  const selected = actions.map(({ turn, actor, action }) => [
    turn,
    game ? actor.isEnemy : action.side === 'enemy',
    game ? actor.idx : action.idx,
    actionName(action, game),
    spell(action, game),
  ])
  const ready = actions.filter((_, i) => selected[i][1])
  const speech = (ip) => {
    const page = dialogue.battle[source.battleGroups.findIndex((g) => g.rows[0].ip === ip)]
    return rows.find((q) => q.id === page.frame)
  }
  friendReply(ctx, events, speech)
  const awake = speech(42322)
  checkMingSelections(r, events, speech(42306).atMs, awake.atMs)
  const second = commands.find((e) => e.turn === 2)
  assert(ready.length >= 2 && ready[0].turn === 1 && ready[1].turn === 2, 'both Ming ready hooks')
  assert(speech(42386).atMs < ready[0].atMs && ready[0].atMs < awake.atMs)
  assert(
    awake.atMs < second.atMs &&
      second.atMs < speech(42391).atMs &&
      speech(42391).atMs < ready[1].atMs,
  )
  assert(ready[1].atMs < one('victory-summary-drawn').atMs)
  assert(
    of('sfx-start').some(
      (e) => e.asset === 10 && e.atMs > speech(42306).atMs && e.atMs < second.atMs,
    ),
    'awakening sound',
  )
  const count = (id) => selected.filter((a) => !a[1] && a[4] === id).length
  const alcohol = count('370')
  assert(alcohol <= 2)
  assertMingDraws(events, game, alcohol, speech(42306).atMs, awake.atMs)
  if (alcohol) adjust(bag, 86, -alcohol)
  adjust(bag, 230, 1)
  const amount = money(JSON.parse(original)) - 5000 * count('394') + source.fight.cash
  assert.equal(money(save), amount)
  const post = one('post-battle-party')
  const team = heroes(save, members, slots)
  assert.deepEqual(
    post.party.map((p) => p.id),
    actors,
  )
  assert.deepEqual([post.cash, post.inventory], [amount, stock(save)])
  for (const p of team) {
    const actor = post.party.find((a) => a.id === p.id)
    assert.deepEqual([actor.hp, actor.mp, actor.level, actor.exp], [p.hp, p.mp, p.level, p.exp])
  }
  assert.equal(r.outcome, game ? 'won' : 'victory')
  return { plan, actions: selected, team: summarize(team) }
}

export function pillarCombat(ctx, source, dialogue) {
  const { recording, r, original, save } = ctx
  const { spec, fight } = source
  const events = battleEvents(recording, r.engine)
  const { one, of } = events
  const before = JSON.parse(original)
  const bag = inventory(before)
  assert.deepEqual(
    [bag[290], inventory(save)[290] ?? 0],
    [1, spec.last ? 0 : 1],
    'book L23906 through L24972',
  )
  assert.deepEqual(
    [r.before.money, r.before.inventory, r.after.money, r.after.inventory],
    [money(before), bag, money(save), inventory(save)],
  )
  if (!fight) {
    assert.deepEqual(
      [of('prepared'), of('command'), of('battle-finished'), r.settlement],
      [[], [], [], []],
    )
    assert.deepEqual(heroes(save, members, slots), heroes(before, members, slots))
    assert.deepEqual(r.after, r.before)
    return { shared: { inventory: bag, money: money(save) }, witnesses: [] }
  }
  const game = r.engine === 'game'
  const boss = !spec.dragon
  const roles = boss ? [li, zhao, lin] : members
  const prepared = one('prepared'),
    menu = one('command-menu-drawn'),
    finish = one('battle-finished')
  const [launch, ...extra] = of('script-op').filter((t) =>
    game ? t.opcode === 7 : t.op === 'startBattle',
  )
  assert(
    !extra.length &&
      launch.scene === spec.start.scene &&
      launch.order < prepared.order &&
      prepared.order < menu.order,
  )
  verifyEntryBands(of, one, menu)
  const opening = inspectFighters(ctx, fight)
  assert.deepEqual(
    [
      prepared.players.map((p) => (game ? p.id : p.roleId)),
      prepared.auto,
      prepared.boss,
      asset(prepared.music),
    ],
    [roles, false, boss, fight.music],
  )
  assert.deepEqual(one('party-battle-sprites').sprites.map(asset), boss ? [0, 5, 6] : [5, 0, 6])
  if (game) {
    const call = one('battle-caller')
    assert.deepEqual(
      [
        launch.ip,
        prepared.field,
        prepared.resume,
        call.enemyTeamId,
        call.isBoss,
        call.battleFieldId,
      ],
      [fight.entry, 32, { lost: 41075, won: fight.entry + 1 }, fight.team, boss, 32],
    )
    assert.deepEqual(prepared.slots[fight.pos], { id: `enemy-${fight.foe}`, hp: fight.hp })
    assert.equal(prepared.slots.filter(Boolean).length, 1)
    assert.deepEqual([finish.gameOver, finish.continuation], [false, fight.entry + 1])
  } else {
    assert.deepEqual([prepared.team, one('field').fieldId], [`team-${fight.team}`, 32])
    assert.deepEqual(finish.slots, [`enemy-${fight.foe}`])
    if (boss) assert.equal(of('action')[0].slots[fight.pos].id, `enemy-${fight.foe}`)
  }
  const cast = of('fighter-drawn')
  for (const [i, id] of roles.entries())
    assert(
      cast.some((e) => e.side === 'player' && e.slot === i && e.order < menu.order),
      id,
    )
  assert(
    cast.some(
      (e) => e.side === 'enemy' && e.slot === fight.pos && !e.fading && e.order < menu.order,
    ),
  )
  assert(
    cast.some(
      (e) =>
        e.side === 'enemy' &&
        e.slot === fight.pos &&
        e.fading &&
        e.order < one('victory-summary-drawn').order,
    ),
  )
  assert.equal(finish.result, game ? 'won' : 'victory')
  const notices = defeatedNotices(r, of, finish)
  assert.deepEqual(
    notices.map((q) => q.text),
    boss ? ['得到菩提袈裟'] : [],
  )
  const { screens, witnesses } = checkSettlements(ctx, source, dialogue, events)
  witnesses.unshift({ id: 'first-battle-cast', frame: opening.frame })
  const state = boss
    ? emperor(ctx, source, events, dialogue, bag)
    : dragon(ctx, source, events, screens, bag)
  assert.deepEqual(inventory(save), bag)
  return {
    shared: {
      ...state,
      money: money(save),
      inventory: bag,
      summary: [fight.exp, fight.cash],
      fighterSamples: opening.samples,
      settlement: settlementPages(screens, game),
    },
    opening,
    witnesses,
  }
}
