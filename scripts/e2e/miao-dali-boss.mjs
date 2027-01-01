import assert from 'node:assert/strict'
import { bossAwards, singleBossDefinition, verifyBossMenu } from './baihe-boss-compare.mjs'
import { compareSide } from './baihe-side-evidence.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { daliKit } from './miao-dali.mjs'
import { battleStage } from './miao-dali-qilin.mjs'
import { daliRuns, verifyCaveMusic } from './miao-dali-source.mjs'
import { checkLavaWaves } from './miao-dali-wave.mjs'
import { forestPlayers } from './miao-fights.mjs'
import { travelKit } from './miao-home-compare.mjs'
import { confirm, objectState, result } from './mountain-dialogue.mjs'
import { mixedPages } from './shushan-pillar-dialogue.mjs'
import { bindBattleMenu } from './story-battle-menu.mjs'
import { presses } from './story-dialogue-paint.mjs'
import { asset, hasInk } from './story-world-frames.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { restoreMusicEvents } from './suzhou-recording.mjs'
import { bossRewardPaint, fixedFighters } from './tower-battle.mjs'
import { askKey } from './yangzhou-visits.mjs'

const reward = 'confirm drawn boss settlement'
const indices = [4, 0]
function inputs(ctx, src, e) {
  const { r, steps } = ctx
  const [v] = src.spec.dali
  const split = src.groups.findIndex((q) => q.pause || q.rows[0].ip > e.start)
  const count = split < 0 ? src.groups.length : split
  assert.equal(count, e.team === 224 ? 4 : 9)
  const { id } = v
  const phases = src.groups.map((_q, i) => (i < count ? id : `${id}-after`))
  const actions = [...steps.delivered.keys()].filter((k) => k.phase !== 'terminal-save')
  const key = askKey(r.engine)
  assert.deepEqual(
    actions.map((a) => [a.phase, a.reason, a.key]),
    [
      [src.spec.walks[0].id, `ask ${e.owner}`, key],
      ...phases.slice(0, count).map((p) => [p, confirm, key]),
      ...r.settlement.map(() => ['story-battle', reward, key]),
      ...phases.slice(count).map((p) => [p, confirm, key]),
    ],
  )
  assert.deepEqual(
    r.pages.map((q) => [q.id, q.scene]),
    phases.map((p) => [p, e.scene]),
  )
  const walk = fixedRoutePlan(r.engine, src.spec.walks[0])
  assert.deepEqual(
    steps.walks.map((w) => w.length),
    [walk.steps.length, ...(ctx.fresh ? [1] : [])],
  )
  return mixedPages(
    ctx,
    { ...src, groups: src.all },
    src.all,
    {
      field: presses(r, steps.delivered, confirm),
      fight: [],
      rewards: presses(r, steps.delivered, reward),
    },
    [e.scene],
  )
}
function outcome(ctx, src, e, of, won) {
  const { r, save } = ctx
  const { roles, cash, learned } = bossAwards(
    ctx,
    src,
    e,
    r.engine === 'game',
    of('rng'),
    won,
    indices,
  )
  const before = travelKit(JSON.parse(ctx.original), indices)
  const kit = daliKit(before, src.spec.dali)
  kit.money += e.cash
  kit.skills = roles[1].known.toSorted()
  assert.deepEqual([r.before, r.after, ctx.story.final.money], [before, kit, cash])
  assert.deepEqual(travelKit(save, indices), kit)
  assert.deepEqual(heroes(save, e.party, indices), roles)
  const gone = (scene, n) => assert.equal(objectState(save, scene, n, 2), 0, `${scene} e${n}`)
  if (e.team === 224) {
    verifyCaveMusic(JSON.parse(ctx.original), src, false)
    verifyCaveMusic(save, src, true)
    assert(!before.inventory[266] && !before.inventory[276])
    for (let n = 3353; n <= 3362; n++) gone('s201', n)
    for (let n = 3446; n <= 3457; n++) gone('s205', n)
  } else gone('s206', 3486)
  // The two 157 saves already differ in Li's caps and dexterity. Keep
  // that precise offset visible in the entry check and pair all new gains.
  const initial = heroes(JSON.parse(ctx.original), e.party, indices)
  const party = roles.map((h, i) => {
    const start = initial[i]
    assert.deepEqual([start.hp, start.mp, h.hp, h.mp], [start.maxHP, start.maxMP, h.maxHP, h.maxMP])
    const stats = (v) => [v.maxHP, v.maxMP, ...v.stats]
    const base = stats(start)
    const inherited =
      r.engine === 'game' && h.id === 'li-xiaoyao' ? [1, -4, 0, 0, 0, -1, 0] : base.map(() => 0)
    assert.equal(inherited.length, base.length)
    const entry = base.map((n, k) => n - inherited[k])
    const growth = stats(h).map((n, k) => n - base[k])
    return [h.id, start.level, start.exp, entry, h.level, h.exp, growth]
  })
  return { kit, learned, party }
}
function scores(ctx, src, e, proof) {
  const { recording, r } = ctx
  const { applied, won } = proof
  const track = src.spec.track
  const music = recording.events
    .filter((q) => q.kind.startsWith('music-'))
    .map((q) => [q.kind, q.track, q.context])
  assert.deepEqual(
    music,
    [
      ...restoreMusicEvents(r, track),
      ['music-stop', track],
      ['music-start', e.music],
      ['music-start', 2],
      ['music-start', track],
    ].map((p) => [...p, 'running']),
  )
  const sound = bindBattleSounds(recording.events)
  const dying = asset(src.enemies.find((a) => a.id === `enemy-${e.id}`).sounds.death)
  const death = (q) => applied.order < q.order && q.order < won.order
  for (const list of [sound.requests, sound.sounds]) {
    assert.deepEqual(
      list.filter(death).map((q) => q.asset),
      [dying],
    )
    const roar = list.filter((q) => q.asset === 236)
    assert.deepEqual(
      roar.map((q) => q.order < proof.entry.order),
      e.team === 224 ? [true] : [],
    )
  }
  return sound.requests.map((q) => q.asset)
}
function inspect(ctx, src) {
  checkLavaWaves(ctx, src.spec)
  const { rows, r } = ctx
  const { spec } = src
  const e = spec.encounter
  const waits = daliRuns(ctx, src)
  const { pages, rewards } = inputs(ctx, src, e)
  const { slots } = singleBossDefinition(ctx, src, e, [`enemy-${e.id}`])
  const proof = verifyBossMenu(ctx, e, slots)
  const { of, menu, applied, summary, won } = proof
  const { frame } = bindBattleMenu(menu, rows)
  assert(frame.effects.battle && !frame.black && !hasInk(frame))
  const party = heroes(JSON.parse(ctx.original), e.party, indices)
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
  const witnesses = [{ id: 'first-command-menu', frame: frame.id }]
  assert.equal(rewards.length, r.settlement.length)
  for (const [i, screen] of r.settlement.entries()) {
    assert(rewards[i].atMs < (r.settlement[i + 1] ?? won).atMs)
    const q = bossRewardPaint(rows, summary, screen, rewards[i], rewards[i - 1])
    witnesses.push({ id: `reward-${i}`, frame: q.id })
  }
  const gains = outcome(ctx, src, e, of, won)
  const cues = scores(ctx, src, e, proof)
  const { panels, ...light } = battleStage(ctx, src, e, pages)
  return result(
    ctx,
    spec,
    pages,
    { ...gains, cues, panels },
    { waits, ...light, battle: { pages: [], draws } },
    witnesses,
  )
}
export function compareDaliBoss(src, game, reforge) {
  return compareSide(game, reforge, src, inspect)
}
