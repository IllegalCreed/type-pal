import assert from 'node:assert/strict'
import { bossAwards, singleBossDefinition, verifyBossMenu } from './baihe-boss-compare.mjs'
import { compareSide, sideSource } from './baihe-side-evidence.mjs'
import { forestAudio } from './miao-audio.mjs'
import { inView, phoenixPerformance } from './miao-capture-arc.mjs'
import { forestPlayers } from './miao-fights.mjs'
import { solo } from './miao-home-compare.mjs'
import { encounter, phoenix } from './miao-phoenix.mjs'
import { confirm, result } from './mountain-dialogue.mjs'
import { mixedPages } from './shushan-pillar-dialogue.mjs'
import { timedGroup } from './shushan-pillar-source.mjs'
import { bindBattleMenu } from './story-battle-menu.mjs'
import { presses } from './story-dialogue-paint.mjs'
import { hasInk } from './story-world-frames.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { bossRewardPaint, fixedFighters } from './tower-battle.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

const reward = 'confirm drawn boss settlement'
const scene = 's185'
const after = 's188'
const joining = ['anu', 'li-xiaoyao']
const manual = (g) => (g.scene === scene ? 'save-the-egg' : 'anu-joins')

export async function phoenixSource() {
  const source = await sideSource(phoenix, [
    [26204, 26309, scene],
    [26368, 26592, after],
  ])
  const { groups, commands } = source
  for (const g of groups) timedGroup(g, commands, { 'dlg.9240': 'fff7a9a9' })
  assert.deepEqual(
    groups.filter((g) => g.pause).map((g) => g.rows[0].ip),
    [26205, 26297, 26427, 26431, 26437, 26457, 26464],
  )
  assert.deepEqual(
    [groups.length, groups.filter((g) => !g.pause).length],
    [phoenix.worldPages, phoenix.pages],
  )
  assert.deepEqual(commands[26310].operands, [2, 0, 0])
  assert.equal(commands[26310].opcode, 80)
  return {
    ...source,
    spec: { ...phoenix, cameraOk: inView },
    battleGroups: [],
    heldTransfers: [{ last: 26309, to: after }],
  }
}

function exchanges(ctx, src) {
  const { groups } = src
  const { r, steps } = ctx
  const prompts = groups.filter((g) => !g.pause)
  const keys = [...steps.delivered.keys()].filter((a) => a.phase !== 'terminal-save')
  assert.deepEqual(
    keys.map((a) => [a.phase, a.reason]),
    [
      ...r.settlement.map(() => ['story-battle', reward]),
      ...prompts.map((g) => [manual(g), confirm]),
    ],
  )
  assert.deepEqual(
    r.pages.map((p) => [p.id, p.scene]),
    prompts.map((g) => [manual(g), g.scene]),
  )
  return mixedPages(
    ctx,
    src,
    groups,
    {
      field: presses(r, steps.delivered, confirm),
      fight: [],
      rewards: presses(r, steps.delivered, reward),
    },
    [scene, after],
  )
}

function homecoming(ctx, src, of, won) {
  const { r, save } = ctx
  const before = solo(JSON.parse(ctx.original))
  const {
    roles: [li],
    cash,
    learned,
  } = bossAwards(ctx, src, encounter, r.engine === 'game', of('rng'), won, [0])
  const kit = {
    ...before,
    inventory: { ...before.inventory, 263: 1 },
    party: joining,
    skills: li.known.toSorted(),
  }
  assert(!before.inventory[263] && !before.inventory[275])
  assert.deepEqual([r.before, r.after], [before, kit])
  assert.equal(ctx.story.final.money, cash)
  if (save) {
    const [anu, leader] = heroes(save, joining, [4, 0])
    assert.deepEqual(leader, { ...li, hp: li.maxHP, mp: li.maxMP })
    assert.deepEqual([anu.hp, anu.mp], [anu.maxHP, anu.maxMP])
    assert.deepEqual(Object.fromEntries(stock(save).map((v) => [v.itemId, v.count])), kit.inventory)
  }
  return { kit, learned, level: li.level, exp: li.exp }
}

function battle(ctx, src, rewards) {
  const { rows, r } = ctx
  const { slots } = singleBossDefinition(ctx, src, encounter, ['enemy-464'])
  const proof = verifyBossMenu(ctx, encounter, slots)
  const { of, menu, applied, summary, won } = proof
  const { frame } = bindBattleMenu(menu, rows)
  assert(frame.effects.battle && !frame.black && !hasInk(frame))
  for (const row of rows) if (row.effects.battle) assert(!hasInk(row))
  const witnesses = [{ id: 'phoenix-menu', frame: frame.id }]
  const party = heroes(JSON.parse(ctx.original), encounter.party, [0])
  const draws = fixedFighters(
    ctx,
    src,
    of,
    slots,
    menu,
    applied,
    summary,
    party,
    forestPlayers(src, party),
  )
  assert.equal(r.settlement.length, rewards.length)
  for (const [i, screen] of r.settlement.entries()) {
    const key = rewards[i]
    assert(key.atMs < (r.settlement[i + 1] ?? won).atMs)
    const shown = bossRewardPaint(rows, summary, screen, key, rewards[i - 1])
    witnesses.push({ id: `phoenix-reward-${i}`, frame: shown.id })
  }
  return { proof, draws, witnesses, gains: homecoming(ctx, src, of, won) }
}

function inspect(ctx, src) {
  if (ctx.r.engine === 'reforge')
    for (const trace of [ctx.story, ctx.fresh]) if (trace) verifyWorldCadence(trace)
  const { pages, rewards } = exchanges(ctx, src)
  const { proof, draws, witnesses, gains } = battle(ctx, src, rewards)
  const { ambient, emitted } = forestAudio(ctx, src, true)
  const show = phoenixPerformance(ctx, src, proof, pages, ambient)
  return result(
    ctx,
    src.spec,
    pages,
    { ...gains, performance: show.shared },
    { ...show.details, emitted, battle: { pages: [], draws } },
    [...witnesses, ...show.witnesses],
  )
}
export async function comparePhoenix(game, reforge) {
  return compareSide(game, reforge, await phoenixSource(), inspect)
}
