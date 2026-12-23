import assert from 'node:assert/strict'
import { battleEvents, stock } from './suzhou-battle-contract.mjs'
import { drops, heroes, wornStats } from './suzhou-cave-gains.mjs'
import { foxEffects } from './suzhou-fox-effects.mjs'
import { foxRounds } from './suzhou-fox-rounds.mjs'
import { bossMenu } from './suzhou-guardian-battle.mjs'
import { confirmRewardPages, recovery, snapshot, spellRewards } from './suzhou-guardian-rewards.mjs'

function challenge({ commands, teams, definitions, positions, enemies, fields, battleSprites }) {
  assert.deepEqual(
    commands.slice(9549, 9554).map((t) => [t.opcode, ...t.operands]),
    [
      [73, 65535, 0, 0],
      [69, 38, 0, 0],
      [74, 27, 0, 0],
      [7, 44, 41075, 0],
      [69, 40, 0, 0],
    ],
  )
  const body = definitions.s047.entities.find((e) => e.id === 'e760').behaviors.trigger.default.flow
    .stages[0].body
  const index = body.findIndex((t) => t.kind === 'startBattle')
  const { enemyTeamId, fieldId, music, boss } = body[index]
  assert.deepEqual([enemyTeamId, fieldId, music, boss], ['team-44', 27, 'music.pal.038', true])
  const fox = enemies.find((e) => e.id === 'enemy-469'),
    bee = enemies.find((e) => e.id === 'enemy-403')
  assert.deepEqual(teams[44], { id: enemyTeamId, slots: [null, fox.id, null, null, null] })
  assert.deepEqual(
    [fox.stats.health, fox.stats.dualMove, bee.stats.health, bee.stats.dualMove],
    [1500, true, 32, false],
  )
  const field = fields.find((f) => f.id === fieldId)
  assert.deepEqual([field.background, field.magicEffect.thunder], ['battle-background.pal.027', 0])
  const points = positions.layouts[4].map(({ x, y }, slot) => [
    x,
    y + (slot === 1 ? fox : bee).yPosOffset,
  ])
  assert.deepEqual(points, [
    [70, 140],
    [100, 124],
    [160, 100],
    [30, 110],
    [90, 80],
  ])
  for (const [enemy, id, idle] of [
    [fox, 72, 1],
    [bee, 6, 4],
  ]) {
    assert.equal(enemy.battleSprite, `enemy-battle-${id}`)
    const { profile } = battleSprites.find((t) => t.id === enemy.battleSprite)
    assert.deepEqual(
      [profile.idle, profile.magic.count, profile.attack.count],
      [{ start: 0, count: idle }, 0, 0],
    )
  }
  assert.deepEqual(fox.sounds, {
    attack: 'sound.pal.458',
    magic: 'sound.pal.459',
    death: 'sound.pal.269',
    call: 'sound.pal.092',
  })
  assert.equal(bee.sounds.death, 'sound.pal.030')
  return { fox, bee, field, index, points }
}

function opening(ctx, of, one, team, stats, { index, fox }) {
  const contacts = of('scene-route-trigger').filter((t) => t.owner === 'e760')
  assert.equal(contacts.length, 1)
  const game = ctx.r.engine === 'game',
    trigger = one('trigger')
  for (const event of [contacts[0], trigger]) {
    assert.deepEqual([event.scene, event.owner, event.position], ['s047', 'e760', [62, -24, 0]])
    if (game) assert.equal(event.ip, 9498)
  }
  assert(contacts[0].order < trigger.order)
  assert.deepEqual(
    one('party-battle-sprites').sprites,
    game ? [0, 6] : ['player-fighter-0', 'player-fighter-6'],
  )
  return bossMenu(ctx, of, one, stats, team, game, {
    teamId: 44,
    music: 38,
    roster: [null, { id: fox.id, hp: fox.stats.health }, null, null, null],
    resume: 9553,
    trigger,
    clear: [['initial', index], [['top', 'retained', ['dlg.3414', 'dlg.3415'], null]]],
  })
}

function checkDrops(ctx, source, game, rounds, one, initial) {
  const finished = one('battle-finished')
  const types = new Set([
    'battle-finished',
    'rng',
    'drop-sample',
    'defeated-script-start',
    'defeated-script-end',
  ])
  const summary = one('victory-summary-drawn')
  const events = ctx.recording.events.filter((t) => types.has(t.kind) && t.order > summary.order)
  let i = 0
  const take = (kind) => {
    const e = events[i++]
    assert.equal(e.kind, kind)
    return e
  }
  const notes = [],
    inventory = stock(initial)
  if (!game) take('battle-finished')
  const roll = () => {
    const draw = rounds.roll()
    assert.equal(take('rng').value, draw)
    return draw
  }
  drops('s047', [[403], [469], [403], [403], [403]], source, roll, take, inventory, notes, game)
  if (game) take('battle-finished')
  assert.equal(i, events.length)
  assert.deepEqual(notes, [])
  assert.deepEqual(finished.inventory, stock(initial))
  assert.equal(rounds.drawCount(), 146)
  return events.filter((e) => e.kind === 'drop-sample').map((e) => e.value)
}

function settlement(ctx, source, of, one, initial, team, rounds, { fox, bee }) {
  const game = ctx.r.engine === 'game',
    save = ctx.save
  const { counts, roll, moves } = rounds
  const draws = of('rng')
  assert.equal(draws.length, 146)
  assert(
    draws[135].order > of('action').at(-1).order &&
      draws[141].order < one('victory-summary-drawn').order,
  )
  const exp = fox.stats.exp + 4 * bee.stats.exp,
    money = fox.stats.cash + 4 * bee.stats.cash
  const cash = (s) => s.gs?.dwCash ?? s.world.money
  assert.deepEqual([exp, money, cash(initial)], [188, 358, 3760])
  const casts = team.map(
    (_, i) => moves.filter(({ action }) => action.side === 'player' && action.idx === i).length,
  )
  assert.deepEqual(casts, [8, 8])
  const { page, learned, growth } = spellRewards({
    game,
    save,
    source,
    initial,
    team,
    exp,
    money,
    counts,
    roll,
    casts,
  })
  assert.deepEqual(learned, [['lin-yueru', '340']])
  assert.equal(page.length, 4)
  assert.equal(rounds.drawCount(), 142)
  const won = one('battle-finished'),
    balance = cash(initial) + money
  if (game) assert.deepEqual([won.result, won.gameOver, won.continuation], ['won', false, 9553])
  else
    assert.deepEqual([won.result, won.slots], ['victory', [bee.id, fox.id, bee.id, bee.id, bee.id]])
  if (game) team.forEach(recovery)
  assert.deepEqual(won.party, team.map(snapshot))
  if (!game) team.forEach(recovery)
  assert.deepEqual(heroes(save), team)
  assert.deepEqual(
    [cash(save), won.cash, ctx.story.final.money, ...(ctx.fresh ? [ctx.fresh.final.money] : [])],
    Array(ctx.fresh ? 4 : 3).fill(balance),
  )
  const samples = checkDrops(ctx, source, game, rounds, one, initial)
  const witnesses = confirmRewardPages(ctx, one, page, won, { exp, cash: money, prefix: 'fox' })
  return {
    witnesses,
    gain: { exp, money, balance, growth, learned, samples },
    after: team.map(snapshot),
  }
}

export function foxBattle(ctx, source) {
  const { of, one } = battleEvents(ctx.recording, ctx.r.engine)
  const encounter = challenge(source)
  const initial = JSON.parse(ctx.original)
  const team = heroes(initial),
    stats = team.map((t) => wornStats(t, source.items))
  const { frame, draw } = opening(ctx, of, one, team, stats, encounter)
  const rounds = foxRounds(ctx, source, of, team, stats, encounter)
  const { plan, moves } = rounds
  const {
    gain,
    after,
    witnesses: pages,
  } = settlement(ctx, source, of, one, initial, team, rounds, encounter)
  const { cues, witnesses, profile } = foxEffects(
    ctx,
    source,
    of,
    one,
    moves,
    encounter.points,
    draw,
  )
  return {
    shared: { plan, moves, gain, cues },
    side: { before: stats, after, draws: of('rng').length, actual: moves, cues, gain, ...profile },
    witnesses: [{ id: 'fox-menu', frame: frame.id }, ...witnesses, ...pages],
  }
}
