import assert from 'node:assert/strict'
import {
  calcMagicDamage,
  calcPhysicalAttackDamage,
} from '../../packages/game/src/core/battle/formulas.ts'
import { tournamentPlan } from './suzhou-tournament-route.mjs'

const hero = 'li-xiaoyao'
const lin = 'enemy-483'

// Script L_8023, team 24. The seeded battle consumes one or two initiative
// rolls per fighter. These are 1-based indices in the observed stream.
// A blocked swing consumes neither the strength nor the rounding roll.
const rounds = [
  [
    ['lash', 6],
    ['lash', 9],
    ['sword', 10],
  ],
  [['block'], ['hit', 19], ['sword', 22]],
  [['heal'], ['hit', 29], ['block']],
  [
    ['hit', 39],
    ['hit', 44],
    ['sword', 47],
  ],
  [['block'], ['lash', 56], ['sword', 57]],
  [['heal'], ['hit', 64], ['block']],
  [['block'], ['hit', 76], ['sword', 79]],
  [['block'], ['hit', 88], ['sword', 91]],
]
function verifyCommands(r, of, menu, game) {
  const commands = of('command')
  const snapshot = { enemies: [{ id: `${lin}@0` }] }
  const plan = rounds.map((_, i) =>
    tournamentPlan({ turn: i + 1, selectingPlayerId: hero, snapshot }),
  )
  assert.deepEqual(r.battlePlan, plan)
  assert.equal(commands.length, plan.length)
  let previous = of('command-menu-drawn')[0].atMs
  const keys = []
  for (const [i, c] of commands.entries()) {
    const { turn, kind, targetSide, itemId, skillId } = plan[i]
    const item = kind === 'item'
    const action = game
      ? {
          type: item ? 'item' : 'magic',
          actionId: Number(itemId ?? skillId),
          target: 0,
          targetSide,
        }
      : item
        ? { kind, itemId }
        : { kind, skillId, targetEnemyIdx: 0 }
    assert.deepEqual([c.turn, c.slot, c.action], [turn, 0, action])
    const edges = menu.filter((a) => a.atMs >= previous && a.atMs <= c.atMs)
    assert(
      edges.length &&
        edges.at(-1).key === (game ? 'Space' : 'Enter') &&
        c.atMs - edges.at(-1).atMs < 100,
    )
    assert.equal(edges[0].key, item ? (game ? 'KeyE' : 'ArrowDown') : 'ArrowLeft')
    keys.push(...edges)
    previous = c.atMs
  }
  assert.deepEqual(keys, menu, 'unbound tournament battle keys')
  return plan
}

// Lin (PAL enemy 85) has level 5, attack +2, magic -9 and defense -5.
// Both spells are non-elemental. Li wears the same +12 defense gear on
// both routes, but his native level rolls before arriving can differ.
function expectedResults(stats, draws) {
  const [, maxHP, maxMP, , magic, defense] = stats
  let hp = maxHP,
    mp = maxMP,
    enemy = 450
  const roll = (n) => draws[n - 1].value
  function spell(magStr, def, baseDamage, n) {
    return calcMagicDamage({
      magStr,
      def,
      magicData: { baseDamage, elemental: 0 },
      rngFactor: 1 + roll(n) * 0.1,
    })
  }
  return rounds.flatMap((round, i) =>
    round.map(([kind, n]) => {
      switch (kind) {
        case 'lash':
          hp -= Math.trunc(spell(57, defense + 12, 40, n) / (n === 6 ? 2 : 1))
          break
        case 'hit':
          hp -=
            calcPhysicalAttackDamage(68 + Math.floor(roll(n) * 3), defense + 12, 2) +
            Math.floor(roll(n + 1) * 2)
          break
        case 'block':
          break
        case 'heal':
          hp = Math.min(hp + 200, maxHP)
          break
        case 'sword':
          mp -= 10
          enemy = Math.max(0, enemy - spell(magic, 39, 77, n))
          break
        default:
          assert.fail('unknown tournament action')
      }
      return [i + 1, kind, enemy, hp, mp]
    }),
  )
}

export function tournamentRounds({ r, steps }, of, stats) {
  const game = r.engine === 'game'
  const plan = verifyCommands(r, of, steps.menu, game)
  assert.equal(of('rng').length, 100)
  const expected = expectedResults(stats, of('rng'))
  const commands = of('command')
  const actual = of('action').map(({ turn, action, actor, slots, party, order }, i) => {
    assert(order > commands[turn - 1].order && (!commands[turn] || order < commands[turn].order))
    assert.deepEqual(
      slots.filter(Boolean).map((t) => t.id),
      [lin],
    )
    assert.deepEqual(
      party.map((t) => t.id),
      [hero],
    )
    const enemy = game ? actor.isEnemy : action.side === 'enemy'
    const type = game ? action.type : action.kind
    const id = Number(action.actionId ?? action.skillId ?? action.itemId ?? 0)
    const target = game ? action.target : enemy ? action.targetPlayerIdx : action.targetEnemyIdx
    const { hp, mp } = party[0]
    const prev = i ? expected[i - 1][3] : stats[1]
    const kind =
      type === 'attack'
        ? hp === prev
          ? 'block'
          : 'hit'
        : id === 101
          ? 'heal'
          : id === 356
            ? 'lash'
            : 'sword'
    const [opponent, command, asset] = {
      block: [true, 'attack', 0],
      hit: [true, 'attack', 0],
      heal: [false, 'item', 101],
      lash: [true, game ? 'magic' : 'cast', 356],
      sword: [false, game ? 'magic' : 'cast', 345],
    }[kind]
    assert.deepEqual(
      [enemy, type, id, game ? actor.idx : action.idx, target],
      [opponent, command, asset, 0, !game && id === 101 ? undefined : 0],
    )
    if (!game && type === 'attack') assert.equal(action.blocked, kind === 'block')
    if (!game && kind === 'lash') assert.deepEqual(action.autoDefend, i === 0 ? [0] : undefined)
    return [turn, kind, slots[0].hp, hp, mp]
  })
  assert.deepEqual(actual, expected, 'tournament HP/MP replay')
  return { plan, actual }
}
