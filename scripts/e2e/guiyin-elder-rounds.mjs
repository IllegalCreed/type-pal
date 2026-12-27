import assert from 'node:assert/strict'
import { assertBossDraws } from './boss-entrances/trace.mjs'
import { ABBOT_PARTY } from './jade-abbot-route.mjs'
import { wornStats } from './suzhou-cave-gains.mjs'

const defend = 'select the planned action through the native menu'
const next = 'confirm a fully presented battle page'

// Re-evaluate this route's two normal-speed queues. PAL samples both
// moves of a spear guard before looking at the following enemy.
function queue(party, enemies, roll) {
  const jitter = (d) => Math.trunc(d * (0.9 + 0.2 * roll()))
  const actors = enemies.flatMap(({ level, dexterity, dualMove }, slot) => {
    const speed = (level + 6) * 3 + dexterity
    const times = [jitter(speed)]
    if (dualMove) times.push(jitter(speed))
    return times
      .sort((a, b) => b - a)
      .map((dex, i) => ({ slot, enemy: true, dex, second: i === 1 }))
  })
  for (const [slot, p] of party.entries()) {
    assert(p.hp >= Math.min(100, Math.floor(p.maxHP / 5)))
    actors.push({ slot, enemy: false, dex: jitter(p.speed * 5), second: false })
  }
  // No ties in this seeded fight. Don't silently substitute a different
  // tie-break policy if either party or the generation order changes.
  assert.equal(new Set(actors.map((e) => e.dex)).size, actors.length)
  return actors.sort((a, b) => b.dex - a.dex)
}

// The 385 script burns all three slots in neutral field 57. All players
// have already defended. Their fire resistance stays in the neutral band.
function flame(enemy, party, roll, power) {
  assert(Math.floor(roll() * 10) < enemy.magicRate)
  const guard = party.map(() => Math.floor(roll() * 3) === 0)
  const strength = enemy.magicStrength + (enemy.level + 6) * 6
  for (const [i, p] of party.entries()) {
    const attack = Math.trunc(strength * (1 + roll() * 0.1))
    assert(attack > p.defense)
    const base = Math.trunc(attack * 2 - p.defense * 1.6 + 0.5)
    const hit = Math.trunc((power + Math.trunc(base / 4)) / (2 + Number(guard[i])))
    p.hp = Math.max(0, p.hp - hit)
  }
}

function strike(enemy, p, roll) {
  if (Math.floor(roll() * 17) >= 10) return true
  const strength = enemy.attackStrength + (enemy.level + 6) * 6 + Math.floor(roll() * 3)
  const defense = 2 * p.defense
  assert(strength <= defense && strength > 0.6 * defense)
  const base = Math.trunc(strength - 0.6 * defense + 0.5)
  const hit = Math.trunc(base / 2) + Math.floor(roll() * 2)
  assert(Math.floor(roll() * 10) + 1 > enemy.attackEquivItemRate)
  p.hp = Math.max(0, p.hp - hit)
  return false
}

function controls(ctx, of, menu) {
  const { r, steps } = ctx
  const game = r.engine === 'game'
  const all = [...steps.delivered].filter(([a]) => a.phase === 'story-battle')
  assert.deepEqual(
    all.map(([a]) => [a.key, a.reason]),
    [...Array(8).fill([game ? 'Space' : 'Enter', next]), ...Array(6).fill(['KeyD', defend])],
  )
  const commands = of('command')
  const expected = Array.from({ length: 6 }, (_, i) => ({
    turn: 1 + Math.floor(i / 3),
    actorId: ABBOT_PARTY[i % 3],
    kind: 'defend',
    targetId: null,
  }))
  assert.deepEqual(r.battlePlan, expected)
  assert.equal(commands.length, expected.length)
  for (const [i, c] of commands.entries()) {
    const [a, down] = all[8 + i]
    assert.equal(a.key, 'KeyD')
    assert.deepEqual(
      [c.turn, c.slot, c.action],
      [expected[i].turn, i % 3, game ? { type: 'defend', target: -1 } : { kind: 'defend' }],
    )
    assert((commands[i - 1] ?? menu).atMs <= down.atMs && down.atMs <= c.atMs)
    if (i === 3) assert(of('action')[7].atMs < down.atMs)
  }
  return expected
}

export function elderRounds(ctx, source, team, roster, enemies, menu, of) {
  const { r, recording } = ctx
  const game = r.engine === 'game'
  const plan = controls(ctx, of, menu)
  assertBossDraws(recording.events, game, 4)
  const party = team.map((p) => wornStats(p, source.items))
  const skill = source.skills.skills.find((s) => s.id === '385')
  assert.deepEqual(skill.effects, [{ kind: 'damage', power: 255, elemental: 4 }])
  const rng = of('rng'),
    actions = of('action'),
    commands = of('command')
  assert.deepEqual([rng.length, actions.length], [49, 12])
  let cursor = 0
  const roll = () => rng[cursor++].value
  const moves = []
  for (const turn of [1, 2]) {
    const previous = commands[turn * 3 - 1]
    const defenders = new Set()
    assert(previous.order < rng[cursor].order)
    for (const { slot, enemy, dex, second } of queue(party, enemies, roll)) {
      const i = moves.length,
        event = actions[i],
        act = event.action
      const expected = () => party.map(({ hp, mp }, j) => [team[j].id, hp, mp])
      const stats = (q) => q.map(({ id, hp, mp }) => [id, hp, mp])
      if (game) {
        assert.deepEqual(
          [event.actor.idx, event.actor.isEnemy, event.actor.dex, event.actor.fIsSecond],
          [slot, enemy, dex, second],
        )
        assert.deepEqual(stats(event.before), expected())
        assert.deepEqual(
          event.before.map((p) => p.defending),
          team.map((_, j) => defenders.has(j)),
        )
      }
      const from = cursor
      const target = enemy ? Math.floor(roll() * 3) : null
      let blocked = false
      const kind = enemy ? (slot === 1 ? 'cast' : 'attack') : 'defend'
      if (enemy) {
        assert.equal(target, 1)
        if (slot === 1) flame(enemies[slot], party, roll, skill.effects[0].power)
        else blocked = strike(enemies[slot], party[target], roll)
      }
      const action = game ? (act.type === 'magic' ? 'cast' : act.type) : act.kind
      const index = game ? event.actor.idx : act.idx
      const side = game ? (event.actor.isEnemy ? 'enemy' : 'player') : act.side
      const to = game ? (act.target === -1 ? null : act.target) : (act.targetPlayerIdx ?? null)
      assert.deepEqual(
        [event.turn, index, side, action, to],
        [turn, slot, enemy ? 'enemy' : 'player', kind, target],
      )
      if (kind === 'cast') assert.equal(game ? act.actionId : Number(act.skillId), 385)
      if (!game && kind === 'attack') assert.equal(Boolean(act.blocked), blocked)
      const hp = party.map((q) => q.hp)
      if (!enemy) defenders.add(slot)
      if (game)
        assert.deepEqual(
          event.party.map((p) => [p.defending, p.frame]),
          hp.map((life, j) => [defenders.has(j), life === 0 ? 2 : defenders.has(j) ? 3 : 0]),
        )
      assert.deepEqual(stats(event.party), expected(), `elder HP and MP at action ${i}`)
      assert.deepEqual(event.slots, game ? roster : [...roster, null, null])
      const start = Math.max(previous.order, actions[i - 1]?.order ?? -1)
      assert(event.order > start && rng[cursor - 1].order < event.order)
      if (enemy) assert(rng[from].order > start)
      moves.push({ turn, side, slot, dex, kind, target, blocked, hp })
      if (hp.every((x) => x === 0)) break
    }
  }
  assert.equal(cursor, rng.length)
  assert.equal(moves.length, actions.length)
  assert.deepEqual(moves.at(-1).hp, [0, 0, 0])
  // Preserve native speeds and totals in the side receipt. The paired result
  // compares move order and damage up to the final all-zero clamp.
  const paired = moves.map(({ turn, side, slot, kind, target, blocked, hp }, i) => ({
    turn,
    side,
    slot,
    kind,
    target,
    blocked,
    damage: hp.map((life, j) => (life === 0 ? 'down' : (moves[i - 1]?.hp[j] ?? team[j].hp) - life)),
  }))
  return { moves, shared: { plan, moves: paired, draws: cursor } }
}

export function elderTrigger(scene, game, of, start) {
  const stage = scene.entities.find((q) => q.id === 'e1342').behaviors.trigger.default.flow
    .stages[0]
  assert.equal(stage.body.filter((q) => q.kind === 'startBattle').length, 1)
  const at = stage.body.findIndex((q) => q.kind === 'startBattle')
  const flow = [
    { kind: 'setPartyFacing', facing: 'left' },
    { kind: 'wait', ms: 600 },
    {
      boss: true,
      fieldId: 57,
      kind: 'startBattle',
      music: 'music.pal.040',
      enemyTeamId: 'team-34',
    },
    { kind: 'playMusic', asset: 'music.pal.033' },
  ]
  assert.deepEqual(stage.body.slice(at - 2, at + 2), flow)
  const ops = of('script-op')
  const i = ops.indexOf(start)
  if (game) {
    assert.deepEqual(
      ops.slice(i - 2, i + 2).map((q) => q.ip),
      [12674, 12675, 12676, 12677],
    )
  } else {
    assert.deepEqual(
      ops.slice(i - 2, i + 2).map((q) => [q.scene, q.path, q.op]),
      flow.map(({ kind }, j) => ['s067', ['initial', at - 2 + j], kind]),
    )
  }
  return at
}
