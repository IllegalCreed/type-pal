import assert from 'node:assert/strict'
import { verifyEntryBands } from './story-battle-entry.mjs'
import { bindBattleMenu } from './story-battle-menu.mjs'
import { hasInk } from './story-world-frames.mjs'
import { battleEvents, verifyEntryClear } from './suzhou-battle-contract.mjs'
import { heroes, wornStats } from './suzhou-cave-gains.mjs'
import { guardianEffects } from './suzhou-guardian-effects.mjs'
import { guardianRewards } from './suzhou-guardian-rewards.mjs'
import { guardianRounds } from './suzhou-guardian-rounds.mjs'

function challenge({ commands, teams, enemies, definitions, positions }) {
  const raw = commands.slice(9489, 9494).map(({ opcode, operands }) => [opcode, ...operands])
  assert.deepEqual(raw, [
    [20, 1, 0, 0],
    [69, 39, 0, 0],
    [74, 27, 0, 0],
    [7, 45, 41075, 0],
    [69, 40, 0, 0],
  ])
  const body = definitions.s041.entities.find((t) => t.id === 'e671').behaviors.trigger.default.flow
    .stages[0].body
  const { kind, enemyTeamId, fieldId, music, boss } = body[10]
  assert.deepEqual(
    [kind, enemyTeamId, fieldId, music, boss],
    ['startBattle', 'team-45', 27, 'music.pal.039', true],
  )
  assert.deepEqual(teams[45], { id: enemyTeamId, slots: ['enemy-486'] })
  const enemy = enemies.find((t) => t.id === 'enemy-486')
  assert.deepEqual(positions.layouts[0], [{ x: 100, y: 110 }])
  assert.deepEqual(
    [enemy.battleSprite, enemy.yPosOffset, enemy.stats.health, enemy.stats.dualMove],
    ['enemy-battle-88', 10, 1800, true],
  )
  assert.deepEqual(enemy.sounds, {
    attack: 'sound.pal.484',
    magic: 'sound.pal.485',
    death: 'sound.pal.190',
    suppressMagicEffectSound: true,
  })
  return enemy.stats
}

export function bossMenu(
  ctx,
  of,
  one,
  stats,
  team,
  game,
  { teamId, music, roster, resume, trigger, clear },
) {
  assert.equal(of('cave-victory-request').length, 0)
  const prep = one('prepared'),
    menu = one('command-menu-drawn')
  const entry = verifyEntryBands(of, one, menu)
  assert(
    trigger.order < entry.order &&
      entry.order < prep.order &&
      (game || of('entry-band')[0].order < prep.order) &&
      prep.order < of('entry-band')[game ? 0 : 1].order,
  )
  assert.deepEqual([prep.boss, prep.auto, menu.turn], [true, false, 1])
  if (game) {
    const caller = one('battle-caller')
    assert.deepEqual([caller.enemyTeamId, caller.battleFieldId, caller.isBoss], [teamId, 27, true])
    assert.deepEqual(
      [prep.field, prep.music, prep.slots, prep.resume],
      [27, music, roster, { lost: 41075, won: resume }],
    )
    assert.deepEqual(
      prep.players,
      team.map(({ id, hp, mp }, i) => ({
        id,
        hp,
        mp,
        defending: false,
        frame: 0,
        pos: i ? { x: 256, y: 152 } : { x: 200, y: 176 },
      })),
    )
  } else {
    assert.deepEqual(
      [one('field').fieldId, prep.team, prep.music],
      [27, `team-${teamId}`, `music.pal.0${music}`],
    )
    assert.deepEqual(
      prep.players,
      stats.map(({ defense, magicAttack, speed, hp, mp }, i) => ({
        roleId: team[i].id,
        hp,
        mp,
        defense,
        magicStrength: magicAttack,
        speed,
      })),
    )
    verifyEntryClear(ctx.story.causes, entry, ...clear)
  }
  const { frame, draw } = bindBattleMenu(menu, ctx.rows)
  assert(frame.effects.battle && !frame.black && !hasInk(frame))
  assert(frame.atMs <= ctx.steps.menu[0].atMs)
  return { frame, draw }
}

export function guardianBattle(ctx, source) {
  const { recording, r, original } = ctx,
    game = r.engine === 'game'
  const { of, one } = battleEvents(recording, r.engine)
  const guard = challenge(source),
    initial = JSON.parse(original)
  const team = heroes(initial),
    stats = team.map((h) => wornStats(h, source.items))
  const contact = one('scene-route-trigger'),
    trigger = one('trigger')
  for (const event of [contact, trigger]) {
    assert.deepEqual([event.scene, event.owner, event.position], ['s041', 'e671', [77, 23, 0]])
    if (game) assert.equal(event.ip, 9472)
  }
  assert(contact.order < trigger.order)
  const { frame, draw } = bossMenu(ctx, of, one, stats, team, game, {
    teamId: 45,
    music: 39,
    roster: [{ id: 'enemy-486', hp: 1800 }],
    resume: 9493,
    trigger,
    clear: [['initial', 10], [['bottom', 'retained', ['dlg.3381'], 'portrait.pal.005']]],
  })
  const rounds = guardianRounds(ctx, source, of, team, stats, guard)
  const { plan, moves } = rounds
  const {
    gain,
    after,
    witnesses: rewards,
  } = guardianRewards(ctx, source, one, initial, team, rounds, guard)
  const { cues, witnesses, profile } = guardianEffects(ctx, source, of, one, moves, draw)
  return {
    shared: { plan, moves, gain, cues },
    side: { before: stats, after, draws: of('rng').length, actual: moves, cues, gain, ...profile },
    witnesses: [{ id: 'guardian-menu', frame: frame.id }, ...witnesses, ...rewards],
  }
}
