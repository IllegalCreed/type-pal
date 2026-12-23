import assert from 'node:assert/strict'
import {
  calcMagicDamage,
  calcPhysicalAttackDamage,
  getEnemyDexterity,
} from '../../packages/game/src/core/battle/formulas.ts'
import { buildActionQueue } from '../../packages/game/src/core/battle/turn-queue.ts'
import { foxPlan } from './suzhou-fox-route.mjs'
import { cast, spellOrders } from './suzhou-guardian-rounds.mjs'

// The hook runs for both entries of a double turn. A failed chance ends
// this attempt without advancing the stored script address.
function foxScript(commands, fox, bee) {
  const ready = fox.ai.hooks.ready
  assert.deepEqual(fox.ai.fallback, { action: { kind: 'cast', skillId: '316' }, chancePercent: 40 })
  assert.deepEqual(ready.states['state-L_42432'].body[0].effect, {
    kind: 'summon',
    enemyId: bee.id,
    count: 4,
  })
  for (const [line, stage] of [
    [42428, ready.initial],
    [42441, 'state-L_42440'],
    [42447, 'state-L_42446'],
  ]) {
    const { kind, cond } = ready.states[stage].next
    assert.equal(kind, 'branch')
    assert.deepEqual(cond, { kind: 'chance', percent: commands[line].operands[0] - 1 })
  }
  let ip = 42428,
    fallback = 316
  return (roll, slots) => {
    const first = ip
    let cursor = ip
    let summoned = false
    while (true) {
      const line = commands[cursor++]
      if (line.op === 'end') {
        assert(line.advance)
        ip = cursor
        break
      }
      const [value, count, to] = line.operands
      assert.equal(to, 0)
      if (line.opcode === 6) {
        assert.equal(count, 0)
        if (1 + Math.floor(roll() * 100) >= value) break
      } else if (line.opcode === 103) {
        assert.equal(count, 0)
        fallback = value
      } else {
        assert.deepEqual([cursor - 1, line.opcode, value, count], [42432, 158, 403, 4])
        assert.deepEqual(
          slots.map((e) => e?.id ?? null),
          [null, fox.id, null, null, null],
        )
        for (const slot of [0, 2, 3, 4]) slots[slot] = { id: bee.id, hp: bee.stats.health }
        summoned = true
      }
    }
    const target = Math.floor(roll() * 2)
    const skill =
      fallback && roll() * 100 < (first === 42428 ? fox.ai.fallback.chancePercent : 100)
        ? fallback
        : 0
    return { first, skill, target, summoned }
  }
}

function initiative(slots, stats, roll, fox, bee) {
  const jitter = (n) => Math.trunc(n * (0.9 + 0.2 * roll()))
  const enemies = slots.flatMap((enemy, idx) => {
    if (!enemy?.hp) return []
    const st = (idx === 1 ? fox : bee).stats
    const speed = getEnemyDexterity(st)
    return [
      {
        idx,
        dex: jitter(speed),
        dualMove: st.dualMove,
        ...(st.dualMove ? { dex2: jitter(speed) } : {}),
      },
    ]
  })
  const players = stats.map(({ speed }, idx) => ({ idx, dex: jitter(speed) }))
  return buildActionQueue({ players, enemies })
}

function playerTurn(slot, state, command) {
  const { team, stats, slots, roll, counts, skills, fox, bee } = state
  const { skillId } = command
  const skill = skills.find((s) => s.id === skillId)
  assert.equal(skillId, slot ? '337' : '349')
  assert.equal(skill.target, slot ? 'allEnemies' : 'oneEnemy')
  const [effect] = skill.effects
  assert.deepEqual([effect.kind, effect.elemental], ['damage', 0])
  const action = {
    side: 'player',
    idx: slot,
    kind: 'cast',
    skillId,
    ...(!slot && { targetEnemyIdx: 1 }),
    magicHits: [],
  }
  team[slot].mp -= skill.cost.mp
  for (const [idx, enemy] of slots.entries()) {
    if (!enemy?.hp || (!slot && idx !== 1)) continue
    const st = (idx === 1 ? fox : bee).stats
    const value = cast(stats[slot].magicAttack, st.defense + (st.level + 6) * 4, effect.power, roll)
    const hpLost = Math.min(value, enemy.hp)
    enemy.hp -= hpLost
    action.magicHits.push({ idx, value, hpLost })
  }
  counts[slot] += 2 + Math.floor(roll() * 2)
  return action
}

function enemyTurn(state) {
  const { team, stats, slots, roll, ready, fox, skills, field } = state
  const { first, skill, target, summoned } = ready(roll, slots)
  const kind = skill === 65535 ? 'pass' : skill ? 'cast' : 'attack'
  assert.equal(summoned, kind === 'pass')
  const player = team[target]
  const action = { side: 'enemy', idx: 1, kind }
  const base = (fox.stats.level + 6) * 6
  if (kind !== 'pass') action.targetPlayerIdx = target
  if (kind === 'attack') {
    action.blocked = Math.floor(roll() * 17) >= 10
    if (!action.blocked) {
      const str = base + fox.stats.attackStrength + Math.floor(roll() * 3)
      action.damage =
        calcPhysicalAttackDamage(str, stats[target].defense, 2) + Math.floor(roll() * 2)
      player.hp -= action.damage
      assert.equal(fox.attackEquivItem, undefined)
      roll()
    }
  } else if (kind === 'cast') {
    action.skillId = String(skill)
    const spec = skills.find((s) => s.id === action.skillId)
    assert.equal(spec.target, 'oneEnemy')
    if (Math.floor(roll() * 3) === 0) action.autoDefend = [target]
    if (skill === 303) {
      const [gate, sleep, cost] = spec.execution.enemy.effects
      assert.deepEqual(
        [gate, sleep, cost],
        [
          { kind: 'gate', chance: 70 },
          { kind: 'applyStatus', status: 'sleep', turns: 3 },
          { kind: 'resourceDelta', resource: 'hp', delta: -1 },
        ],
      )
      assert(1 + Math.floor(roll() * 100) >= gate.chance, 'unexpected sleep')
      action.failureFeedback = 'spellIneffective'
    } else {
      const [effect] = spec.effects
      assert.deepEqual([skill, effect.kind, effect.elemental], [316, 'damage', 2])
      const value = calcMagicDamage({
        magStr: base + fox.stats.magicStrength,
        def: stats[target].defense,
        magicData: { baseDamage: effect.power, elemental: effect.elemental },
        rngFactor: 1 + roll() * 0.1,
        elemRes: { thunder: 100 },
        resistMult: 20,
        fieldEffect: field.magicEffect,
      })
      player.hp -= Math.trunc(value / (action.autoDefend ? 2 : 1))
    }
  }
  const original = {
    type: kind === 'cast' ? 'magic' : kind,
    target,
    ...(kind === 'cast' && { actionId: skill }),
  }
  return { action, original, first, summoned }
}

export function foxRounds(ctx, source, of, team, stats, { fox, bee, field }) {
  const game = ctx.r.engine === 'game'
  const { raw, plan } = spellOrders(ctx, of, game, team, {
    turns: 8,
    planFor: foxPlan,
    targetSlot: 1,
    roster: (turn) => (turn === 3 ? [bee.id, fox.id, bee.id, bee.id, bee.id] : [null, fox.id]),
  })
  const draws = of('rng'),
    actions = of('action'),
    counts = [0, 0]
  let cursor = 0
  const roll = () => draws[cursor++].value
  const slots = [null, { id: fox.id, hp: fox.stats.health }, null, null, null]
  const state = {
    team,
    stats,
    slots,
    roll,
    fox,
    bee,
    field,
    counts,
    skills: source.skills.skills,
    ready: foxScript(source.commands, fox, bee),
  }
  const balance = () =>
    team.map(({ id, hp, mp }, i) => ({
      id,
      hp,
      mp,
      ...(game && { defending: false, frame: 0, pos: i ? { x: 256, y: 152 } : { x: 200, y: 176 } }),
    }))
  const moves = []
  for (let turn = 1; turn <= 8; turn++) {
    const order = (turn - 1) * 2
    for (const actor of initiative(slots, stats, roll, fox, bee)) {
      if (actor.isEnemy && !slots[actor.idx].hp) continue
      const event = actions[moves.length]
      assert.equal(event.turn, turn)
      assert(
        event.order > raw[order + 1].order &&
          (!raw[order + 2] || event.order < raw[order + 2].order),
      )
      const before = balance()
      if (actor.isEnemy) assert.equal(actor.idx, 1, 'bees acted after being slain')
      const { action, original, first, summoned } = actor.isEnemy
        ? enemyTurn(state)
        : {
            action: playerTurn(actor.idx, state, plan[order + actor.idx]),
            original: raw[order + actor.idx].action,
          }
      if (game) {
        const { idx, isEnemy, fIsSecond, dex } = event.actor
        assert.deepEqual({ idx, isEnemy, fIsSecond, dex }, actor)
        if (isEnemy) assert.equal(event.actor.scriptReadyRan, true)
        assert.equal(event.actor.checkPlayerCasualties, isEnemy && action.kind !== 'pass')
        assert.deepEqual(event.before, before)
        assert.deepEqual(event.action, original)
      } else assert.deepEqual(event.action, action)
      assert.deepEqual(event.party, balance())
      assert.deepEqual(event.slots, slots)
      assert(team.every((p) => p.hp > 0 && p.mp >= 0))
      assert(
        draws[cursor - 1].order < event.order && draws[cursor].order > event.order,
        'unbound action roll',
      )
      moves.push({
        turn,
        action,
        remaining: slots[1].hp,
        draws: cursor,
        ...(first && { first, summoned }),
      })
      if (!slots[1].hp) break
    }
  }
  assert.deepEqual(
    [actions.length, moves.length, slots[1].hp, cursor, counts],
    [31, 31, 0, 135, [20, 20]],
  )
  assert.deepEqual(
    moves.filter((m) => m.summoned).map((m) => m.turn),
    [2],
  )
  assert.deepEqual(
    moves[8].action.magicHits.map((h) => h.hpLost),
    [32, 52, 32, 32, 32],
  )
  return { plan, moves, counts, roll, drawCount: () => cursor }
}
