import assert from 'node:assert/strict'
import { stock } from './suzhou-battle-contract.mjs'
import { applyExp, heroes, teach } from './suzhou-cave-gains.mjs'

const growth = [
  ['maxMP', 'rgMagicExp', 50, '真气'],
  ['magicAttack', 'rgMagicPowerExp', 52, '灵力'],
]
const cash = (s) => s.gs?.dwCash ?? s.world.money
export const snapshot = ({ id, hp, mp, maxHP, maxMP, level, exp, equipment }) => ({
  id,
  hp,
  mp,
  maxHP,
  maxMP,
  level,
  exp,
  weapon: equipment.weapon,
})

// Spell count contributes 2..3 points to MP and one to magic strength.
// Each hidden stat gets the doubled, truncated share of the same XP.
// Apply hidden growth between the main level page and the lesson.
function hiddenGrowth({ initial, source, hero, i, page, amount, count, roll, name, save, casts }) {
  const role = i === 0 ? 0 : 2,
    game = !!initial.gs
  const hidden = {}
  for (const [stat, group, word, label] of growth) {
    const n = stat === 'maxMP' ? count : casts
    const old = game ? initial.gs.Exp[group][role] : initial.world.party[i].hiddenExp?.[stat]
    let level = game
      ? old.wLevel
      : (old?.level ?? source.actors.find((a) => a.id === hero.id).battler.baseStats.level)
    let exp = (game ? old.wExp : (old?.exp ?? 0)) + 2 * Math.trunc((amount * n) / (count + casts)),
      delta = 0
    while (exp >= source.expTable[level]) {
      assert(source.expTable[level] > 0)
      exp -= source.expTable[level++]
      delta += 1 + Math.floor(2 * roll())
    }
    hidden[stat] = { level, exp, delta }
    if (game) assert.deepEqual(save.gs.Exp[group][role], { wLevel: level, wExp: exp, wCount: n })
    else assert.deepEqual(save.world.party[i].hiddenExp[stat], { level, exp })
    if (!delta) continue
    if (stat === 'maxMP') hero.maxMP += delta
    else hero.stats[1] += delta
    page.push(
      game
        ? { kind: 'hidden-exp-up', data: { roleId: role, name, statLabelWord: word, delta } }
        : { kind: 'hidden-up', name, statLabel: label, delta },
    )
  }
  return hidden
}

export function recovery(hero) {
  for (const [stat, max] of [
    ['hp', 'maxHP'],
    ['mp', 'maxMP'],
  ])
    hero[stat] += Math.floor((hero[max] - hero[stat]) / 2)
}

export function confirmRewardPages(ctx, one, page, finished, { exp, cash: money, prefix }) {
  const { r, steps, rows } = ctx
  const summary = one('victory-summary-drawn')
  assert.deepEqual([summary.exp, summary.cash], [exp, money])
  assert.deepEqual(r.settlementScreens, page)
  assert.deepEqual(
    r.settlement,
    page.map(({ kind }, index) => ({ index, kind })),
  )
  const confirms = [...steps.delivered].filter(
    ([key]) => key.reason === 'confirm an actually drawn settlement page',
  )
  assert.equal(confirms.length, page.length)
  let since = summary.atMs
  return confirms.map(([, event], i) => {
    const row = rows.findLast((f) => f.atMs <= event.atMs && f.effects.battle)
    assert(
      row && row.atMs >= since && event.atMs <= finished.atMs && !row.black,
      `missing visible settlement page ${i}`,
    )
    since = event.atMs
    return { id: `${prefix}-reward-${i}`, frame: row.id }
  })
}

export function spellRewards({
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
}) {
  const learned = []
  const page = [
    game
      ? { kind: 'exp-cash', expGained: exp, cashGained: money, isBoss: true }
      : { kind: 'exp-cash', exp, cash: money },
  ]
  const growth = team.map((hero, i) => {
    const program = teach(source, hero.id, i)
    const earned = applyExp(hero, i, program, exp, source, roll, game, learned)
    const promoted = earned[0]?.kind === 'level-up'
    if (promoted) page.push(earned.shift())
    const hidden = hiddenGrowth({
      initial,
      source,
      hero,
      i,
      page,
      amount: exp,
      count: counts[i],
      casts: casts[i],
      roll,
      name: program.name,
      save,
    })
    if (promoted) hero.mp = hero.maxMP
    page.push(...earned)
    return { id: hero.id, level: hero.level, exp: hero.exp, hidden }
  })
  return { page, learned, growth }
}

export function guardianRewards(ctx, source, one, initial, team, { roll, counts }, guard) {
  const game = ctx.r.engine === 'game',
    { save } = ctx
  const { exp, cash: money } = guard
  assert.deepEqual([exp, money, cash(initial)], [250, 1100, 2660])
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
    casts: [10, 10],
  })
  assert(growth.every((g) => Object.values(g.hidden).every((stat) => stat.delta > 0)))
  assert.equal(page.length, 7)
  assert.deepEqual(learned, [['li-xiaoyao', '311']])
  const won = one('battle-finished'),
    balance = cash(initial) + money
  if (game) assert.deepEqual([won.result, won.gameOver, won.continuation], ['won', false, 9493])
  else assert.deepEqual([won.result, won.slots], ['victory', ['enemy-486']])
  // Game reports its party after half-recovery. Reforge reports before it.
  if (game) team.forEach(recovery)
  assert.deepEqual(won.party, team.map(snapshot))
  if (!game) team.forEach(recovery)
  assert.deepEqual(heroes(save), team)
  assert.deepEqual(
    [cash(save), won.cash, ctx.story.final.money, ...(ctx.fresh ? [ctx.fresh.final.money] : [])],
    Array(ctx.fresh ? 4 : 3).fill(balance),
  )
  assert.deepEqual(won.inventory, stock(initial))
  assert.deepEqual(stock(save), won.inventory)
  const witnesses = confirmRewardPages(ctx, one, page, won, {
    exp,
    cash: money,
    prefix: 'guardian',
  })
  return { witnesses, gain: { exp, money, balance, growth, learned }, after: team.map(snapshot) }
}
