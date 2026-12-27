import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { asset } from './story-world-frames.mjs'
import { applyExp, teach, wornStats } from './suzhou-cave-gains.mjs'
import { recovery, snapshot } from './suzhou-guardian-rewards.mjs'
import { thiefCases } from './yangzhou-thief-driver.mjs'

const cast = (id) => ({ kind: 'cast', skillId: String(id) })
const fallback = (action) => ({ action, chancePercent: 100 })
const restore = (action) => ({ kind: 'setFallback', fallback: fallback(action) })
const chime = { kind: 'playSound', asset: 'sound.pal.193' }
const branch = (id) => `state-L_${id}`
const advance = (id) => ({ kind: 'advance', state: branch(id) })
const revisit = { kind: 'stay' }
export const thiefFiles = ['object-magics', 'magic', 'fire-sprites', 'battle-fields'].map(
  (k) => `data/extracted/data/${k}.json`,
)

// Check the executed branch only. The inn must remain independently playable
// before the separate rooftop recording is made and vice versa.
function inspectHook(commands, enemy, lane, scene) {
  const inn = lane === 'inn'
  const group = sourceDialogueGroups(commands, [
    { scene, first: inn ? 41416 : 41421, last: inn ? 41418 : 41423 },
  ])
  assert.equal(group.length, 1)
  const { speaker, slot, portrait, rows } = group[0]
  assert.deepEqual(
    [slot, speaker, portrait, rows.map((r) => r.ip)],
    ['top', inn ? null : '女飞贼', 41, inn ? [41417, 41418] : [41423]],
  )
  const hook = enemy.ai.hooks.turnStart
  const states = hook.states
  assert.deepEqual(states[hook.initial], {
    body: [],
    next: {
      kind: 'branch',
      cond: { kind: 'playerInParty', role: 'lin-yueru' },
      then: { kind: 'continue', state: branch(41421) },
      else: { kind: 'continue', state: branch(41414) },
    },
  })
  assert.deepEqual(enemy.ai.fallback, fallback(cast(343)))
  assert.equal(commands[41413].opcode, 121)
  assert.deepEqual(commands[41413].operands, [38, 41421, 0])
  const raw = (ip, op, a = 0) =>
    assert.deepEqual([commands[ip].opcode, ...commands[ip].operands], [op, a, 0, 0])
  const end = (ip) => assert.deepEqual([commands[ip].op, commands[ip].advance], ['end', true])
  const spoken = (ip, items) => {
    const body = states[branch(ip)].body
    assert.deepEqual(
      body.map((q) => q.kind),
      items,
    )
    const { cue } = body.find((q) => q.kind === 'dialog')
    assert.deepEqual(
      [
        cue.slot ?? 'bottom',
        cue.identity.speaker ?? null,
        asset(cue.identity.portrait?.asset),
        cue.identity.portrait?.side,
        cue.rows.map((r) => r.text),
      ],
      ['top', speaker ? `spk.${speaker}` : null, 41, 'left', rows.map((r) => r.id)],
      'Battle dialogue must preserve the title, portrait and original page',
    )
    return body
  }
  if (inn) {
    end(41414)
    raw(41415, 71, 193)
    raw(41419, 105)
    assert.deepEqual(states[branch(41414)], { body: [], next: advance(41415) })
    const [play, , flight] = spoken(41415, ['playSound', 'dialog', 'fleeBattle'])
    assert.deepEqual(
      [play, flight, states[branch(41415)].next],
      [chime, { kind: 'fleeBattle' }, revisit],
    )
  } else {
    raw(41424, 103, 381)
    raw(41426, 71, 193)
    raw(41427, 103, 65535)
    raw(41429, 103, 343)
    for (const ip of [41425, 41428, 41430]) end(ip)
    const [, set] = spoken(41421, ['dialog', 'setFallback'])
    assert.deepEqual([set, states[branch(41421)].next], [restore(cast(381)), advance(41426)])
    assert.deepEqual(states[branch(41426)], {
      body: [chime, restore({ kind: 'pass' })],
      next: advance(41429),
    })
    assert.deepEqual(states[branch(41429)], { body: [restore(cast(343))], next: advance(41431) })
    assert.deepEqual(states[branch(41431)], { body: [], next: revisit })
  }
  return group
}

function checkSpell(source, id, tables) {
  const [objects, spells, fire] = tables
  const obj = objects[Number(id)]
  const raw = spells[obj.magicNumber]
  const authored = source.skills.skills.find((q) => q.id === id)
  const n = Number(id)
  const [index, sprite, power, elemental, x, y, speed, sound] =
    n === 381 ? [79, 12, 100, 4, -2, -10, 1, 117] : [49, 24, 33, 0, -12, 0, 0, 158]
  assert.deepEqual(
    [obj.id, obj.magicNumber, obj.scriptOnUse, obj.scriptOnSuccess],
    [n, index, 0, 0],
  )
  assert.deepEqual(
    [
      raw.effect,
      raw.baseDamage,
      raw.elemental,
      raw.xOffset - 65536,
      raw.yOffset ? raw.yOffset - 65536 : 0,
      raw.speed,
      raw.sound,
      raw.type,
    ],
    [sprite, power, elemental, x, y, speed, sound, 'normal'],
  )
  const anim = authored.animation
  assert.deepEqual(
    [authored.target, authored.effects],
    ['oneEnemy', [{ kind: 'damage', power, elemental }]],
  )
  assert.deepEqual(
    [
      anim.effectSprite,
      anim.xOffset,
      anim.yOffset,
      anim.speed,
      asset(anim.sound),
      anim.placement,
      anim.shake,
      anim.wave,
    ],
    [sprite, x, y, speed, sound, 'normal', 0, 0],
  )
  const chunk = fire.chunks[sprite]
  const frames = n === 381 ? 15 : 7
  const size = n === 381 ? [95, 88] : [68, 74]
  assert.deepEqual([chunk.frameCount, chunk.frames.length], [frames, frames])
  for (const f of chunk.frames) assert.deepEqual([f.width, f.height], size)
  return { id, sprite, power, elemental, x, y, speed, sound, frames, size }
}

export function thiefSource(source, lane, r) {
  const spec = thiefCases[lane]
  const { commands, raw, teams, enemies, scenes, definitions } = source
  const tables = thiefFiles.map((p) => {
    const bytes = readFileSync(resolve(repoRoot, p))
    if (r) {
      assert(r.dependencies.definition.declared.includes(p), p)
      assert.equal(r.hashes[p], sha256(bytes), p)
    }
    return JSON.parse(bytes)
  })
  const { scene, owner, trigger, call, loss, field, music } = spec
  assert.deepEqual(commands[call].operands, [29, loss, 0])
  assert.equal(commands[call].opcode, 7)
  const native = scenes[scene].eventObjects.find((q) => q.id === Number(owner.slice(1)))
  assert.deepEqual(
    [native.triggerLabel, native.spriteNum, native.triggerMode],
    [`L_${trigger}`, 350, lane === 'inn' ? 6 : 7],
  )
  const entity = definitions[scene].entities.find((q) => q.id === owner)
  const body = entity.behaviors.trigger.default.flow.stages[0].body
  const index = body.findIndex((q) => q.kind === 'startBattle')
  const leaf = body[index]
  assert.deepEqual(
    [
      leaf.enemyTeamId,
      leaf.boss,
      leaf.fieldId ?? definitions[scene].battleFieldId,
      asset(leaf.music ?? definitions[scene].battleMusic),
    ],
    ['team-29', true, field, music],
  )
  assert.deepEqual(raw.teams[29].enemyObjectIndexes, [478, 65535, 65535, 65535, 65535])
  assert.deepEqual(teams.find((q) => q.id === 'team-29').slots, ['enemy-478'])
  const object = raw.objects.find((q) => q.objectIndex === 478)
  assert.deepEqual(
    [object.enemyId, object.scriptOnTurnStart, object.scriptOnReady, object.scriptOnBattleEnd],
    [81, 41413, 0, 0],
  )
  const enemy = raw.enemies.find((q) => q.id === 81)
  const def = enemies.find((q) => q.id === 'enemy-478')
  assert.deepEqual(
    [
      enemy.health,
      enemy.level,
      enemy.magic,
      enemy.magicRate,
      enemy.dualMove,
      enemy.magicStrength,
      enemy.dexterity,
      enemy.exp,
      enemy.cash,
      enemy.magicSound,
      enemy.deathSound,
    ],
    [1250, 15, 343, 10, 0, 32, 164, 1100, 3350, 477, 264],
  )
  for (const k of ['health', 'level', 'magicStrength', 'dexterity', 'exp', 'cash'])
    assert.equal(def.stats[k], enemy[k])
  assert.deepEqual(
    [def.stats.dualMove, def.battleSprite, asset(def.sounds.magic), asset(def.sounds.death)],
    [false, 'enemy-battle-81', 477, 264],
  )
  assert.equal(tables[3][field].magicEffect.fire, 0)
  const skills = Object.fromEntries(
    spec.spells.filter(Boolean).map((id) => [id, checkSpell(source, id, tables)]),
  )
  return { spec, index, enemy, skills, groups: inspectHook(commands, def, lane, scene) }
}

// A single enemy builds the seeded queue before deciding whom to target.
// Only the roof has more than one legal target. A pass consumes the two AI
// draws but does no damage. Neither of these spells grants hidden MP counts.
export function thiefRounds(source, { enemy, spec, skills }, team, roll) {
  const party = team.map((q) => wornStats(q, source.items))
  const moves = []
  const vitals = () => party.map((p, i) => [team[i].id, p.hp, p.mp])
  for (const [i, spell] of spec.spells.entries()) {
    const turn = i + 1
    const jitter = (n) => Math.trunc(n * (0.9 + 0.2 * roll()))
    const queue = [{ side: 'enemy', slot: 0, dex: jitter((enemy.level + 6) * 3 + enemy.dexterity) }]
    for (const [slot, p] of party.entries()) {
      assert(p.hp >= Math.min(100, Math.floor(p.maxHP / 5)))
      queue.push({ side: 'player', slot, dex: jitter(5 * p.speed) })
    }
    assert.equal(new Set(queue.map((q) => q.dex)).size, queue.length)
    const guards = new Set()
    for (const actor of queue.sort((a, b) => b.dex - a.dex)) {
      const before = vitals()
      const attack = actor.side === 'enemy'
      let target = null,
        damage = 0,
        automatic = false
      if (attack) {
        const index = party.length === 1 ? 0 : Math.floor(roll() * party.length)
        assert(Math.floor(10 * roll()) < enemy.magicRate)
        if (spell) {
          target = index
          const p = party[target]
          automatic = Math.floor(roll() * 3) === 0
          const strength = enemy.magicStrength + (enemy.level + 6) * 6
          const magic = Math.trunc(strength * (1 + 0.1 * roll()))
          assert(magic > p.defense)
          const base = Math.trunc(magic * 2 - p.defense * 1.6 + 0.5)
          damage = Math.trunc(
            (skills[spell].power + Math.trunc(base / 4)) /
              ((guards.has(target) ? 2 : 1) + Number(automatic)),
          )
          p.hp -= damage
          assert(p.hp > 0)
        }
      } else guards.add(actor.slot)
      moves.push({
        ...actor,
        turn,
        kind: attack ? (spell ? 'cast' : 'pass') : 'defend',
        spell: attack ? spell : null,
        target,
        damage,
        automatic,
        before,
        after: vitals(),
      })
    }
  }
  for (const [i, p] of team.entries()) p.hp = party[i].hp
  return moves
}

// The only accumulated hidden action is defend (+2 each time).
export function thiefRewards(source, team, initial, enemy, roll) {
  const game = !!initial.gs,
    roles = [2, 0]
  const pages = [
    game
      ? { kind: 'exp-cash', expGained: enemy.exp, cashGained: enemy.cash, isBoss: true }
      : { kind: 'exp-cash', exp: enemy.exp, cash: enemy.cash },
  ]
  const learned = [],
    hidden = []
  for (const [i, p] of team.entries()) {
    const lesson = teach(source, p.id, i, roles)
    const earned = applyExp(p, i, lesson, enemy.exp, source, roll, game, learned, roles)
    if (earned[0]?.kind === 'level-up') pages.push(earned.shift())
    const old = game
      ? initial.gs.Exp.rgDefenseExp[roles[i]]
      : initial.world.party.find((actor) => actor.id === p.id).hiddenExp?.defense
    let level = game
      ? old.wLevel
      : (old?.level ?? source.actors.find((q) => q.id === p.id).battler.baseStats.level)
    let exp = (game ? old.wExp : (old?.exp ?? 0)) + 2 * enemy.exp,
      delta = 0
    while (exp >= source.expTable[level]) {
      assert(source.expTable[level] > 0)
      exp -= source.expTable[level++]
      delta += 1 + Math.floor(roll() * 2)
    }
    const name = lesson.name
    if (delta) {
      p.stats[2] += delta
      pages.push(
        game
          ? { kind: 'hidden-exp-up', data: { roleId: roles[i], name, statLabelWord: 53, delta } }
          : { kind: 'hidden-up', name, statLabel: '防御', delta },
      )
    }
    pages.push(...earned)
    recovery(p)
    hidden.push({ id: p.id, level, exp, delta })
  }
  return { pages, learned, hidden, party: team.map(snapshot) }
}
