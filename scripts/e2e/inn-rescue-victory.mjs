import assert from 'node:assert/strict'
import { verifyInnBattleRecording } from './inn-battle-recording.mjs'
import { identifier } from './inn-rescue-frames.mjs'
import { INN_RESCUE_END } from './inn-rescue-route.mjs'

export const party = ['li-xiaoyao', 'zhao-linger']
export const enemies = ['enemy-495', 'enemy-495']

export function inspectRescueVictory(report, trace, source, incoming, inputs) {
  const game = report.engine === 'game'
  const { byKind, one, menu, ready, entrySource, bands } = verifyInnBattleRecording(
    trace,
    report.engine,
    1824,
  )
  const contact = one('trigger')
  assert.deepEqual(
    [contact.scene, contact.owner, contact.position.slice(0, 2)],
    ['s001', 'e27', INN_RESCUE_END.position],
  )
  if (game) assert.equal(contact.ip, 2499)
  const prepared = one('prepared')
  const caller = game ? one('battle-caller') : prepared
  const field = game ? caller.battleFieldId : one('field').fieldId
  const team = game ? `team-${caller.enemyTeamId}` : caller.team
  assert.deepEqual([team, field, prepared.boss, prepared.auto], ['team-18', 24, true, false])
  const actualPlayers = prepared.players.map((player) => [
    player.id ?? player.roleId,
    player.hp,
    player.mp,
  ])
  assert.deepEqual(
    actualPlayers.map(([role]) => role),
    party,
  )
  const leadingSave = game
    ? [incoming.gs.PlayerRolesRuntime.rgwHP[0], incoming.gs.PlayerRolesRuntime.rgwMP[0]]
    : [incoming.world.party[0].hp, incoming.world.party[0].mp]
  assert.deepEqual(
    actualPlayers[0].slice(1),
    leadingSave,
    'the lead fighter must inherit the 017 save',
  )
  assert.deepEqual(
    report.battle.initial.players.map(({ id, hp, mp }) => [id, hp, mp]),
    actualPlayers,
  )
  const initialEnemies = enemies.map((id, slot) => ({
    id,
    slot,
    hp: source.enemy.health,
    alive: true,
  }))
  assert.deepEqual(report.battle.initial.enemies, initialEnemies)
  assert.deepEqual([report.battle.initial.enemyTeam, report.battle.initial.field], [team, field])
  if (game)
    assert.deepEqual(
      prepared.slots.filter(Boolean).map(({ id, hp }) => [id, hp]),
      initialEnemies.map(({ id, hp }) => [id, hp]),
    )
  const { victory } = report.battle
  assert.deepEqual([report.battle.rounds, report.battle.commands], [0, []])
  assert.deepEqual(byKind('command'), [], 'story quick victory must not commit an order')
  assert.deepEqual(byKind('action'), [], 'story quick victory must not execute an action')
  assert.deepEqual(victory.requests, [true, false])
  assert.deepEqual([menu.turn, victory.turn], [1, 1])
  assert.deepEqual(
    victory.beforeHp,
    initialEnemies.map(({ hp }) => hp),
  )
  assert.deepEqual(
    victory.afterHp,
    enemies.map(() => 0),
  )
  const requested = one('story-victory-requested')
  const applied = one('story-victory-applied')
  assert.deepEqual([requested.requestedAtMs, requested.turn], [victory.requestedAtMs, victory.turn])
  assert.deepEqual(
    [applied.requestedAtMs, applied.appliedAtMs, applied.turn, applied.beforeHp, applied.afterHp],
    [victory.requestedAtMs, victory.appliedAtMs, victory.turn, victory.beforeHp, victory.afterHp],
  )
  const reward = one('victory-summary-drawn')
  assert(
    Number.isFinite(victory.requestedAtMs) &&
      Number.isFinite(victory.appliedAtMs) &&
      menu.atMs < victory.requestedAtMs &&
      victory.requestedAtMs <= victory.appliedAtMs &&
      victory.appliedAtMs < reward.atMs,
    'quick victory must apply after the painted command menu and before the native reward',
  )
  const roster = [0, 1].map((slot) => {
    const raw = byKind('boss-frame').find(
      (row) => row.slot === slot && row.atMs < victory.requestedAtMs,
    )
    assert(
      raw && Number.isInteger(raw.frame) && Number.isFinite(raw.x) && Number.isFinite(raw.y),
      `missing actual opening fighter draw in slot ${slot}`,
    )
    return [raw.slot, raw.frame, raw.x, raw.y]
  })
  const music = identifier(prepared.music)
  assert.equal(music, source.battleMusic)
  const audible = byKind('music-start').find(
    ({ track, context, order }) =>
      track === music && context === 'running' && order > ready.order && order < reward.order,
  )
  const finished = one('battle-finished')
  // The 017 leader gains a level in this zero-action victory. Only the
  // six primary stat rolls per level occur between application and payout.
  const initialLevel = game
    ? incoming.gs.PlayerRolesRuntime.rgwLevel[0]
    : incoming.world.party[0].level
  const gained = finished.party[0].level - initialLevel
  const rolls = byKind('rng')
  assert(Number.isSafeInteger(gained) && gained > 0, 'missing rescue level gain')
  assert.equal(rolls.length, 6 * gained, 'missing or extra rescue growth draw')
  assert(
    rolls.every(({ order }) => applied.order < order && order < reward.order),
    'growth draw outside quick victory settlement',
  )
  const control = one('world-control')
  assert(
    [contact, prepared, ready, menu, requested, applied, reward, finished, control].every(
      (event, index, list) => !index || event.order > list[index - 1].order,
    ),
    'battle order did not go from story trigger through victory and actual world control',
  )
  assert.deepEqual(
    [reward.exp, reward.cash],
    [source.enemy.exp * enemies.length, source.enemy.cash * enemies.length],
  )
  assert.equal(finished.result, game ? 'won' : 'victory')
  assert.equal(report.battle.result, 'victory')
  const presses = report.actions.filter(
    ({ phase, kind }) => phase === 'guard-battle' && kind === 'press',
  )
  const confirm = 'Enter'
  const confirmations = inputs.filter(
    (row) => row.type === 'keydown' && row.atMs >= menu.atMs && row.atMs <= finished.atMs,
  )
  assert.deepEqual(
    presses.map(({ key }) => key),
    report.battle.settlement.map(() => confirm),
    'the only battle inputs must confirm the native settlement',
  )
  assert.deepEqual(
    confirmations.map(({ key, repeat }) => [key, repeat]),
    presses.map(() => [confirm, false]),
    'the native battle input stream must contain one confirmation per settlement screen',
  )
  const settlement = report.battle.settlement.map(({ index, kind, atMs }, i, pages) => {
    assert.equal(index, i)
    assert(
      Number.isFinite(atMs) &&
        atMs >= reward.atMs &&
        atMs <= confirmations[i].atMs &&
        confirmations[i].atMs < (pages[i + 1]?.atMs ?? finished.atMs),
      'each settlement screen must be drawn before its own real confirmation',
    )
    return { kind: kind === 'hidden-exp-up' ? 'hidden-up' : kind }
  })
  assert.equal(settlement[0]?.kind, 'exp-cash')
  assert.equal(byKind('load-last-save').length, 0)
  assert.deepEqual(control.position.slice(0, 2), INN_RESCUE_END.position)
  assert.deepEqual(
    control.party.map(({ id }) => id),
    party,
  )
  assert.equal(identifier(control.music), 24)
  const priorCash = game ? incoming.gs.dwCash : incoming.world.money
  assert.equal(finished.cash, priorCash + reward.cash)
  assert.equal(control.cash, finished.cash)
  const exitLinger = finished.party[1]
  const liveLinger = control.party[1]
  const caps = [exitLinger.maxHP, exitLinger.maxMP]
  const beforeRecovery = actualPlayers[1].slice(1)
  const halfRecovery = beforeRecovery.map(
    (value, index) => value + Math.floor((caps[index] - value) / 2),
  )
  const atVictory = [exitLinger.hp, exitLinger.mp]
  const atControl = [liveLinger.hp, liveLinger.mp]
  assert.deepEqual(atVictory, game ? halfRecovery : beforeRecovery)
  assert.deepEqual(atControl, caps, 'the rescue story must restore Zhao Ling’er fully')
  return {
    team,
    field,
    party,
    enemies,
    music,
    audible: audible
      ? { atMs: audible.atMs, order: audible.order, context: audible.context }
      : null,
    opening: actualPlayers,
    roster,
    victory: { ...victory, requestOrder: requested.order, applicationOrder: applied.order },
    reward: { exp: reward.exp, cash: reward.cash },
    settlement,
    settlementMarks: report.battle.settlement.map(({ index, atMs }) => ({ index, atMs })),
    readyAtMs: ready.atMs,
    entryImage: {
      source: entrySource,
      firstBand: bands[0],
      lastBand: bands.at(-1),
      complete: ready,
    },
    rewardAtMs: reward.atMs,
    finishedAtMs: finished.atMs,
    controlAtMs: control.atMs,
    recovery: { beforeRecovery, atVictory, atControl, caps },
  }
}
