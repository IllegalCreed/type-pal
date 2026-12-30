import assert from 'node:assert/strict'
import { playStoryBattle } from './story-battle-playback.mjs'

const li = 'li-xiaoyao'
const zhao = 'zhao-linger'
const lin = 'lin-yueru'
// Only observe the actual party that made it through 148. Do not install
// the Q2 high-HP fixture or bypass either ready script on this encounter.
function mingRoster(game) {
  const gs = window.__tpgs
  const players = game ? gs.battleState.players : window.__rfBattle.state.players
  return players.map((p) => {
    if (!game) return { id: p.roleId, skills: p.skills, mp: p.mp }
    const roles = gs.PlayerRolesRuntime
    return {
      id: ['li-xiaoyao', 'zhao-linger', 'lin-yueru'][p.roleId],
      skills: roles.rgwMagic
        .map((row) => row[p.roleId])
        .filter(Boolean)
        .map(String),
      mp: roles.rgwMP[p.roleId],
    }
  })
}

export function mingPlan(roster, before) {
  assert.deepEqual(
    roster.map((p) => p.id),
    [li, zhao, lin],
  )
  const [hero, healer, swordswoman] = roster
  const wine = Math.min(before.inventory['86'] ?? 0, 2)
  const throws = Math.floor(before.money / 5000)
  return ({ turn, selectingPlayerId: actorId, snapshot }) => {
    const player = snapshot.players.find((p) => p.id === actorId)
    assert(player && player.hp > 0 && Number.isInteger(player.mp))
    const base = { turn, actorId, targetId: null }
    const skill = (skillId, targetSide = 'enemy') => ({
      ...base,
      kind: 'cast',
      skillId,
      targetSide,
    })
    // L42317–18 refills MP before the second selection. Reserve enough
    // damage to reach the second ready event, even on a high-level route.
    if (actorId === li && turn <= wine && hero.skills.includes('370') && player.mp > 0)
      return skill('370')
    if (actorId === lin && turn <= throws && swordswoman.skills.includes('394') && player.mp > 0)
      return skill('394')
    if (actorId === zhao) {
      const needsHealing = snapshot.players.some((p) => p.hp > 0 && p.hp < 360)
      if (
        turn >= 3 &&
        turn <= 4 &&
        needsHealing &&
        healer.skills.includes('300') &&
        player.mp >= 40
      )
        return skill('300', 'player')
      return { ...base, kind: 'defend' }
    }
    assert([li, lin].includes(actorId))
    const targets = snapshot.enemies.filter((e) => e.alive)
    assert.deepEqual(
      targets.map((t) => t.id),
      ['enemy-519@1'],
    )
    return { ...base, kind: 'attack', targetSide: 'enemy', targetId: targets[0].id }
  }
}

export async function playMing(ctx, plan, outcome) {
  assert.equal(plan, undefined)
  assert.equal(outcome, 'victory')
  const { page, engine, report } = ctx
  await page.waitForFunction(
    (game) => (game ? window.__tpgs.battleState : window.__rfBattle?.state)?.players.length === 3,
    engine === 'game',
  )
  report.mingRoster = await page.evaluate(mingRoster, engine === 'game')
  const select = mingPlan(report.mingRoster, report.before)
  report.mingSelections = []
  return playStoryBattle(
    ctx,
    (live) => {
      report.mingSelections.push({
        turn: live.turn,
        actor: live.selectingPlayerId,
        party: live.snapshot.players,
      })
      return select(live)
    },
    outcome,
  )
}

// __innVictory is the existing cave gate. It binds a single pending request
// to the native battle instance, owner, first drawn menu, roster and HP.
// No ordinary command or intervening battle dialogue is expected here.
function progress() {
  const { ended, outcome, overflow } = window.__defeat.read()
  if (overflow) throw new Error('pillar encounter observation overflow')
  return { ended, outcome, view: ended ? null : window.__innVictory.read() }
}
export const closeReward = 'confirm the displayed pillar victory settlement'
export async function winPillar({ page, engine, health, press, until, capture }, spec) {
  const { team, hp, foe } = spec.dragon
  const read = () => {
    health()
    return page.evaluate(progress)
  }
  const { view } = await until(
    read,
    (v) => v.view && !v.view.reward,
    'first pillar command menu',
    30000,
  )
  assert.deepEqual(
    [view.scene, view.id, view.position, view.team, view.field, view.roster],
    ['s144', spec.actor, spec.foot.position, team, 32, [[foe, hp]]],
  )
  const requests = await page.evaluate(() => [
    window.__innVictory.request(),
    window.__innVictory.request(),
  ])
  assert.deepEqual(requests, [true, false])
  const settlement = []
  for (;;) {
    const next = await until(
      read,
      (v) => v.ended || (v.view?.reward && v.view.index >= settlement.length),
      'drawn pillar settlement or native return',
      25000,
    )
    if (next.ended) {
      assert.equal(next.outcome, engine === 'game' ? 'won' : 'victory')
      break
    }
    const screen = next.view
    assert.deepEqual([screen.id, screen.index], [spec.actor, settlement.length])
    settlement.push(screen)
    await page.waitForFunction((at) => performance.now() >= at, screen.atMs + (capture ? 650 : 160))
    await press(engine === 'game' ? 'Space' : 'Enter', closeReward)
  }
  assert.equal(settlement[0]?.kind, 'exp-cash')
  return {
    team: `team-${team}`,
    field: 32,
    victory: { mode: 'quick-victory', requests, ...view },
    result: 'victory',
    settlement,
  }
}
