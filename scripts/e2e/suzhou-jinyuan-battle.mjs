import assert from 'node:assert/strict'
import { bindInnAmbushBattleMenu } from './inn-ambush-compare.mjs'
import {
  bindBattleSounds,
  partyStats,
  stock,
  verifyEntryBands,
  verifyEntryClear,
} from './suzhou-battle-contract.mjs'
import { VICTORY_BEATS } from './suzhou-jinyuan-route.mjs'

const actors = ['li-xiaoyao', 'zhao-linger']
const opponents = [
  ['enemy-477', 500],
  ['enemy-476', 540],
  ['enemy-481', 500],
]
const fieldSpots = [
  ['enemy', 0, 70, 140, [102, 95]],
  ['enemy', 1, 100, 110, [115, 101]],
  ['enemy', 2, 160, 100, [65, 73]],
  ['player', 0, 200, 176, [57, 66]],
  ['player', 1, 256, 152, [56, 63]],
]

function fighters(events, game, menu, applied, reward) {
  const track = events.filter((t) => t.kind === 'fighter-drawn')
  const fade = []
  const opening = fieldSpots.map(([side, slot, x, y, size]) => {
    const poses = track.filter((p) => p.side === side && p.slot === slot)
    const [first] = poses
    assert(
      first && first.order < menu.order && !first.fading && first.frame === 0,
      `opening draw ${side}/${slot}`,
    )
    for (const p of poses) {
      assert.deepEqual([p.x, p.y, p.size], [x, y, size])
      assert(Number.isInteger(p.frame) && p.frame >= 0)
      if (side === 'player')
        assert.deepEqual(
          [p.asset, p.frame, p.fading],
          [game ? slot : `player-fighter-${slot}`, 0, false],
        )
    }
    if (side === 'enemy') {
      const dying = poses.filter((p) => p.fading)
      assert(dying.length && poses.indexOf(dying[0]) === poses.length - dying.length)
      assert(dying[0].order > applied.order && dying.at(-1).order < reward.order)
      assert(dying.every((p) => p.frame === dying[0].frame))
      const clock = dying.at(-1).atMs - dying[0].atMs
      if (game) assert.equal(dying.length, 1)
      else {
        const opacity = dying.map((p) => p.alpha ?? 1)
        assert.equal(opacity[0], 1)
        assert(opacity.every((a, i) => a >= 0 && (!i || a < opacity[i - 1])))
        assert(opacity.at(-1) < 0.05 && Math.abs(clock - 1152) < 65)
      }
      fade.push({ slot, frames: dying.length, clock })
    }
    return [first.side, first.slot, first.x, first.y, first.size]
  })
  assert(track.every((p) => fieldSpots.some(([side, slot]) => p.side === side && p.slot === slot)))
  return { opening, fade }
}

function experience(save) {
  return save.world
    ? [...save.world.party, ...save.world.reserve].map((p) => p.exp)
    : save.gs.Exp.rgPrimaryExp.slice(0, 2).map((e) => e.wExp)
}
const money = (save) => save.world?.money ?? save.gs.dwCash
function rewardChanges(input, save, prepared, won, reward) {
  const initial = partyStats(input)
  // 017 的升级会改变两端上限。核开战时实际读到的体力、真气，不能用另一端的数值代替。
  const roles = input.gs?.PlayerRolesRuntime
  const carried = input.world
    ? input.world.party.map((p) => [p.id, p.hp, p.mp])
    : actors.map((id, i) => [id, roles.rgwHP[i], roles.rgwMP[i]])
  assert.deepEqual(
    prepared.players.map((p) => [p.id ?? p.roleId, p.hp, p.mp]),
    carried,
    'gambling party HP/MP differs from the gate save',
  )
  const end = save.world ? { world: { party: [...save.world.party, ...save.world.reserve] } } : save
  assert.deepEqual(partyStats(end), initial)
  assert.deepEqual(stock(input), stock(save))
  const before = experience(input)
  const after = experience(save)
  const gains = after.map((x, i) => x - before[i])
  const cash = money(save) - money(input)
  assert.deepEqual([reward.exp, reward.cash, gains, cash], [62, 113, [62, 62], 113])
  assert.deepEqual(
    won.party.map((p) => [p.id, p.exp]),
    actors.map((id, i) => [id, after[i]]),
  )
  assert.equal(won.cash, money(save))
  return { initial, gains, cash }
}

// 本场速胜不移动我方，敌人消失和奖励框都不覆盖下方三块区域。
// 取同一战场开菜单前最后一帧作底图，按原生 64×40 亮度样本逐帧检查。
function verifySelectionCleared(battle, menu, applied, reward) {
  const base = battle[battle.indexOf(menu) - 1]
  assert(base, 'missing pre-selection battlefield')
  const after = battle.filter((f) => f.atMs >= applied.atMs)
  const dying = after.filter((f) => f.id < reward.id)
  assert(dying.length > 0, 'missing post-selection enemy fade')
  function check(label, x, y, width, height, frames) {
    const different = (frame) => {
      for (let row = y; row < y + height; row++) {
        const start = row * 64 + x
        for (let i = start; i < start + width; i++)
          if (frame.image.luma[i] !== base.image.luma[i]) return true
      }
      return false
    }
    assert(different(menu), `missing selection ${label} at ${menu.id}`)
    const dirty = frames.find(different)
    assert(!dirty, `selection ${label} still drawn at ${dirty?.id}`)
  }
  check('commands', 0, 29, 16, 11, after)
  check('Li status', 18, 33, 15, 7, after)
  check('Zhao status', 33, 33, 15, 7, after)
  // 结算框阴影会覆盖箭头，单独在敌人消失期间验证。
  check('arrow', 38, 20, 3, 2, dying)
  return { base: base.id, first: after[0].id, reward: reward.id, last: after.at(-1).id }
}

export function verifyGamblingBattle(
  { r, recording, rows, story, original, save, steps: { delivered } },
  battleIndex,
) {
  const game = r.engine === 'game'
  const { events, errors, overflow } = recording
  assert.equal(overflow, false)
  assert.deepEqual(errors, [])
  const of = (kind) => events.filter((e) => e.kind === kind)
  const one = (kind) => {
    const all = of(kind)
    assert.equal(all.length, 1, `exactly one ${kind}`)
    return all[0]
  }
  const contacts = of('scene-route-trigger').map((t) => [t.scene, t.owner, t.position])
  assert.deepEqual(contacts, [
    ['s022', 'e414', [95, 41, 0]],
    ['s023', 'e453', [85, 16, 0]],
    ['s025', 'e493', [59, 28, 0]],
    ['s028', 'e524', [82, 20, 0]],
  ])
  const trigger = one('trigger')
  assert.deepEqual([trigger.scene, trigger.owner, trigger.position], contacts.at(-1))
  const prepared = one('prepared'),
    menu = one('command-menu-drawn')
  const entry = verifyEntryBands(of, one, menu)
  const calls = of('script-op').filter((t) => (game ? t.opcode === 7 : t.op === 'startBattle'))
  assert.equal(calls.length, 1)
  const [call] = calls
  assert.deepEqual(
    [prepared.boss, prepared.auto, menu.turn, prepared.music],
    [true, false, 1, game ? 37 : 'music.pal.037'],
  )
  assert.deepEqual(
    prepared.players.map((p) => p.id ?? p.roleId),
    actors,
  )
  let clear
  if (game) {
    assert.deepEqual(
      [trigger.ip, call.ip, call.operands, prepared.field, prepared.resume],
      [6756, 6766, [23, 41075, 0], 24, { won: 6767, lost: 41075 }],
    )
    assert.deepEqual(
      prepared.slots.map((s) => [s.id, s.hp]),
      opponents,
    )
  } else {
    const path = ['initial', battleIndex]
    assert.deepEqual(
      [call.path, prepared.team, one('field').fieldId, one('script-result').arm],
      [path, 'team-23', 24, 'none'],
    )
    clear = verifyEntryClear(
      story.causes,
      entry,
      path,
      [['bottom', 'retained', ['dlg.2468'], null]],
      ['initial', battleIndex - 1],
    )
  }
  const { initial, victory, result, commands, rounds, settlement } = r.battle
  assert.deepEqual(
    initial.enemies.map((e) => [e.id, e.hp]),
    opponents,
  )
  assert.deepEqual(
    [
      initial.enemyTeam,
      initial.field,
      result,
      commands,
      rounds,
      of('command'),
      of('action'),
      r.battlePages,
    ],
    ['team-23', 24, 'victory', [], 0, [], [], []],
  )
  assert.deepEqual(
    initial.players.map((p) => [p.id, p.hp, p.mp]),
    prepared.players.map((p) => [p.id ?? p.roleId, p.hp, p.mp]),
  )
  const request = one('story-victory-requested'),
    applied = one('story-victory-applied')
  assert.deepEqual(victory, {
    mode: 'quick-victory',
    requests: [true, false],
    turn: 1,
    requestedAtMs: request.requestedAtMs,
    appliedAtMs: applied.appliedAtMs,
    beforeHp: [500, 540, 500],
    afterHp: [0, 0, 0],
  })
  for (const k of ['requestedAtMs', 'appliedAtMs', 'turn', 'beforeHp', 'afterHp'])
    assert.deepEqual(applied[k], victory[k])
  const reward = one('victory-summary-drawn'),
    won = one('battle-finished')
  const sequence = [trigger, call, prepared, menu, request, applied, reward, won]
  for (const [i, e] of sequence.entries())
    if (i) assert(e.order > sequence[i - 1].order && e.atMs >= sequence[i - 1].atMs)
  assert.equal(won.result, game ? 'won' : 'victory')
  assert.deepEqual(r.settlement, settlement)
  assert.deepEqual(
    settlement.map((e) => [e.index, e.kind]),
    [[0, 'exp-cash']],
  )
  const [[action, confirm]] = [...delivered].filter(([a]) => a.phase === 'story-battle')
  assert.equal(action.reason, 'confirm the drawn victory reward')
  assert(
    reward.atMs <= settlement[0].atMs &&
      settlement[0].atMs <= confirm.atMs &&
      confirm.atMs <= won.atMs,
  )
  if (r.profile === 'capture') {
    assert(request.atMs >= r.markers.start.atMs + 100 * VICTORY_BEATS[r.engine])
    assert(confirm.atMs >= r.markers.start.atMs + 100 * VICTORY_BEATS.reward)
  }
  const music = of('music-start')
  const { requests, sounds } = bindBattleSounds(events)
  assert.deepEqual(
    music.map((t) => t.track),
    game ? [4, 50, 37, 2, 71] : [50, 37, 2, 71],
  )
  assert([...music, ...sounds].every((t) => t.context === 'running'))
  assert.deepEqual(
    sounds.map((t) => t.asset),
    [189, 187, 242],
  )
  assert.deepEqual(
    sounds.map((t) => [t.asset, t.cue]),
    requests.map((t) => [t.asset, t.cue]),
  )
  assert(sounds.every((t) => t.order > applied.order && t.order < reward.order && t.frames > 0))
  const { opening, fade } = fighters(events, game, menu, applied, reward)
  const battle = rows.filter((f) => f.effects.battle)
  assert(battle.length > 0 && battle.at(-1).id - battle[0].id === battle.length - 1)
  assert(
    battle.every((f) => !f.black && !f.marks.length && !f.slots.length),
    'dialogue residue or black battle frame',
  )
  const { frame } = bindInnAmbushBattleMenu(menu, battle)
  const rewardFrame = battle.find((f) => f.atMs >= reward.atMs)
  assert(frame.atMs <= request.atMs && rewardFrame && rewardFrame.atMs <= confirm.atMs)
  const selectionCleared = verifySelectionCleared(battle, frame, applied, rewardFrame)
  const {
    initial: stats,
    gains,
    cash,
  } = rewardChanges(JSON.parse(original), save, prepared, won, reward)
  return {
    shared: { contacts, opening, gains, sounds: sounds.map((t) => [t.asset, t.frames]) },
    battle: {
      stats,
      fade,
      clear,
      selectionCleared,
      cash,
      gains,
      pages: [],
      victory,
      tracks: music.map((t) => t.track),
      deathSounds: sounds.map((t) => t.asset),
    },
    witnesses: [
      { id: 'gambling-menu', frame: frame.id },
      { id: 'gambling-reward', frame: rewardFrame.id },
    ],
  }
}
