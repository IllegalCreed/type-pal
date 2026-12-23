import assert from 'node:assert/strict'
import {
  calcMagicDamage,
  calcPhysicalAttackDamage,
} from '../../packages/game/src/core/battle/formulas.ts'
import { guardianPlan } from './suzhou-guardian-route.mjs'

const roles = ['li-xiaoyao', 'lin-yueru']
const guardian = 'enemy-486'

export function spellOrders({ r, steps }, of, game, team, { turns, planFor, targetSlot, roster }) {
  const raw = of('command')
  assert.equal(raw.length, 2 * turns, 'two orders per turn')
  const confirm = game ? 'Space' : 'Enter'
  let start = of('command-menu-drawn')[0].atMs
  let i = 0
  const plan = raw.map((event, index) => {
    const turn = 1 + Math.floor(index / 2),
      slot = index % 2
    const enemies = roster(turn).flatMap((id, slot) =>
      id ? [{ id: `${id}@${slot}`, alive: true }] : [],
    )
    const command = planFor({
      turn,
      selectingPlayerId: roles[slot],
      snapshot: { players: roles.map((id) => ({ id })), enemies },
    })
    const { skillId, targetSide, targetId } = command
    const healing = targetSide === 'player'
    const target = healing ? roles.indexOf(targetId) : targetId === null ? -1 : targetSlot
    const action = game
      ? { type: 'magic', actionId: Number(skillId), target, targetSide }
      : {
          kind: 'cast',
          skillId,
          ...(healing
            ? { targetAllyIdx: target }
            : target === targetSlot
              ? { targetEnemyIdx: target }
              : {}),
        }
    assert.deepEqual([event.turn, event.slot, event.action], [turn, slot, action])
    const first = i
    while (i < steps.menu.length && steps.menu[i].atMs <= event.atMs) i++
    const keys = steps.menu.slice(first, i)
    assert(
      keys.length >= 3 && keys[0].atMs >= start && keys[0].key === 'ArrowLeft',
      'open magic from the native menu',
    )
    assert(keys.every((e) => ['ArrowLeft', 'ArrowRight', confirm].includes(e.key)))
    assert(
      keys.at(-1).key === confirm && event.atMs - keys.at(-1).atMs < 100,
      'command without confirmation',
    )
    const skillIndex = team[slot].known.indexOf(skillId)
    assert(skillIndex >= 0, 'spell unavailable at encounter start')
    // Reforge processes selection immediately. The Game menu consumes
    // buffered keys at its next tick, so repeated edges are possible.
    if (!game) {
      const shift = healing ? Number(target !== slot) : enemies.findIndex((e) => e.id === targetId)
      assert(target === -1 || shift >= 0)
      const targetKeys = target === -1 ? [] : [...Array(shift).fill('ArrowRight'), confirm]
      assert.deepEqual(
        keys.map((e) => e.key),
        ['ArrowLeft', confirm, ...Array(skillIndex).fill('ArrowRight'), confirm, ...targetKeys],
      )
    }
    start = event.atMs
    return command
  })
  assert.equal(i, steps.menu.length, 'unbound menu inputs')
  assert.deepEqual(r.battlePlan, plan)
  return { plan, raw }
}

// L42457 tests a 1..100 draw against 30 on each ready callback, including
// the second action. Once advanced, the script holds for five more actions.
// The special remains active for three casts. A single pass precedes reset.
function readyScript(commands) {
  const [threshold, target] = commands[42457].operands
  assert.deepEqual([commands[42457].opcode, threshold, target], [6, 30, 0])
  for (const n of [42458, 42459, 42460, 42461, 42462, 42463, 42467, 42468, 42469, 42471, 42473]) {
    assert.deepEqual([commands[n].op, commands[n].advance], ['end', true])
  }
  assert.deepEqual(
    [42466, 42470, 42472].map((n) => [commands[n].opcode, ...commands[n].operands]),
    [
      [103, 338, 10, 0],
      [103, 65535, 0, 0],
      [103, 0, 0, 0],
    ],
  )
  assert.equal(commands[42474].resetTo, 42457)
  let ip = 42457,
    fallback = 'attack'
  return (roll) => {
    if (ip === 42457) {
      if (1 + Math.floor(100 * roll()) < threshold) ip = 42459
    } else if (ip === 42464) {
      fallback = '338'
      ip = 42468
    } else if (ip === 42470) {
      fallback = 'pass'
      ip = 42472
    } else if (ip === 42472) {
      fallback = 'attack'
      ip = 42474
    } else if (ip === 42474) ip = 42457
    else ip++
    return fallback
  }
}

function initiative(stats, guard, heal, roll) {
  const jitter = (n) => Math.trunc(n * (0.9 + roll() * 0.2))
  const speed = guard.dexterity + (guard.level + 6) * 3
  const a = jitter(speed),
    b = jitter(speed)
  const li = jitter(stats[0].speed)
  const lin = jitter(stats[1].speed * (heal ? 3 : 1))
  assert(lin > li && li > Math.max(a, b), 'turn order changed')
  return [lin, li, Math.max(a, b), Math.min(a, b)]
}

export function cast(strength, defense, power, roll) {
  return calcMagicDamage({
    magStr: strength,
    def: defense,
    magicData: { baseDamage: power, elemental: 0 },
    rngFactor: 1 + roll() * 0.1,
  })
}

function playerMove({ slot, team, stats, roll, def, remaining, command, counts, skills }) {
  const { skillId } = command
  const skill = skills.find((s) => s.id === skillId)
  const target = command.targetSide === 'player' ? roles.indexOf(command.targetId) : 0
  const effect = skill.effects[0]
  const action = { side: 'player', idx: slot, kind: 'cast', skillId }
  team[slot].mp -= skill.cost.mp
  if (skillId === '298') {
    assert.deepEqual(effect, { kind: 'healHp', amount: 220 })
    const ally = team[target]
    ally.hp = Math.min(ally.maxHP, ally.hp + effect.amount)
    action.targetAllyIdx = target
  } else {
    assert.deepEqual([effect.kind, effect.elemental], ['damage', 0])
    const value = cast(stats[slot].magicAttack, def, effect.power, roll)
    const hpLost = Math.min(value, remaining)
    remaining -= hpLost
    if (skill.target === 'oneEnemy') action.targetEnemyIdx = 0
    action.magicHits = [{ idx: 0, value, hpLost }]
  }
  counts[slot] += 2 + Math.floor(roll() * 2)
  return { remaining, action }
}

function enemyMove({ team, stats, guard, roll, ready, skills }) {
  const choice = ready(roll)
  const target = Math.floor(roll() * 2)
  const action = { side: 'enemy', idx: 0, kind: choice === '338' ? 'cast' : choice }
  const base = (guard.level + 6) * 6
  if (choice === 'attack') {
    action.targetPlayerIdx = target
    action.blocked = Math.floor(roll() * 17) >= 10
    if (!action.blocked) {
      const strength = base + guard.attackStrength + Math.floor(roll() * 3)
      action.damage =
        calcPhysicalAttackDamage(strength, stats[target].defense, 2) + Math.floor(roll() * 2)
      team[target].hp -= action.damage
      roll() // equivalent attack item check, including the empty slot
    }
  } else {
    roll() // L42466 and L42470 both replace the normal attack
    if (choice === '338') {
      action.targetPlayerIdx = target
      action.skillId = choice
      const [effect] = skills.find((x) => x.id === choice).effects
      assert.deepEqual(effect, { kind: 'damage', power: 44, elemental: 0 })
      const block = team.flatMap((_, i) => (Math.floor(roll() * 3) === 0 ? [i] : []))
      if (block.length) action.autoDefend = block
      for (const [i, p] of team.entries()) {
        const value = cast(base + guard.magicStrength, stats[i].defense, effect.power, roll)
        p.hp -= Math.trunc(value / (block.includes(i) ? 2 : 1))
      }
    }
  }
  const original = {
    type: choice === '338' ? 'magic' : choice,
    target,
    ...(choice === '338' ? { actionId: 338 } : {}),
  }
  return { action, original }
}

export function guardianRounds(ctx, source, of, team, stats, guard) {
  const game = ctx.r.engine === 'game',
    { raw, plan } = spellOrders(ctx, of, game, team, {
      turns: 10,
      planFor: guardianPlan,
      targetSlot: 0,
      roster: () => [guardian],
    })
  const ready = readyScript(source.commands)
  const draws = of('rng'),
    actions = of('action')
  assert.equal(draws.length, 171)
  assert.equal(actions.length, 38)
  let remaining = guard.health,
    cursor = 0
  const roll = () => draws[cursor++].value
  const counts = [0, 0],
    skills = source.skills.skills
  const def = guard.defense + (guard.level + 6) * 4
  const balance = () =>
    team.map(({ id, hp, mp }, i) => ({
      id,
      hp,
      mp,
      ...(game
        ? { defending: false, frame: 0, pos: i ? { x: 256, y: 152 } : { x: 200, y: 176 } }
        : {}),
    }))
  const moves = []
  for (let turn = 1; turn <= 10; turn++) {
    const start = (turn - 1) * 2
    const speeds = initiative(stats, guard, plan[start + 1].skillId === '298', roll)
    for (let n = 0; n < (turn === 10 ? 2 : 4); n++) {
      const enemy = n >= 2,
        slot = n === 0 ? 1 : 0
      const i = moves.length,
        event = actions[i]
      assert.equal(event.turn, turn)
      assert(
        event.order > raw[start + 1].order &&
          (!raw[start + 2] || event.order < raw[start + 2].order),
      )
      const before = balance()
      let expected, original
      if (enemy) {
        const outcome = enemyMove({ team, stats, guard, roll, ready, skills })
        expected = outcome.action
        original = outcome.original
      } else {
        original = raw[start + slot].action
        const move = playerMove({
          slot,
          team,
          stats,
          roll,
          def,
          remaining,
          command: plan[start + slot],
          counts,
          skills,
        })
        expected = move.action
        remaining = move.remaining
      }
      if (game) {
        const { idx, isEnemy, fIsSecond, dex } = event.actor
        assert.deepEqual([idx, isEnemy, fIsSecond, dex], [slot, enemy, n === 3, speeds[n]])
        assert.equal(event.actor.checkPlayerCasualties, enemy && expected.kind !== 'pass')
        assert.deepEqual(event.before, before)
        assert.deepEqual(event.action, original)
      } else assert.deepEqual(event.action, expected)
      assert(remaining > 0 || i === 37)
      assert(team.every((p) => p.hp > 0 && p.mp >= 0))
      assert.deepEqual(event.slots, [
        { id: guardian, hp: remaining },
        ...(game ? [] : [null, null, null, null]),
      ])
      assert.deepEqual(event.party, balance())
      assert(
        draws[cursor - 1].order < event.order && draws[cursor].order > event.order,
        'unassigned action roll',
      )
      moves.push({ turn, action: expected, remaining, draws: cursor })
    }
  }
  assert.deepEqual([remaining, cursor, counts], [0, 160, [28, 27]])
  assert(draws.at(-1).order < of('victory-summary-drawn')[0].order)
  return { plan, moves, counts, roll }
}
