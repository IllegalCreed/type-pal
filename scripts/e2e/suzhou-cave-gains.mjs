import assert from 'node:assert/strict'
import { createSeedableRng } from '../../packages/game/src/core/rng.ts'
import { stock } from './suzhou-battle-contract.mjs'
import { CAVE_FIGHTS } from './suzhou-cave-admission.mjs'

const party = ['li-xiaoyao', 'lin-yueru']
const roles = [0, 2]
const attributes = ['attack', 'magicAttack', 'defense', 'speed', 'luck']
const gameStats = [
  'rgwAttackStrength',
  'rgwMagicStrength',
  'rgwDefense',
  'rgwDexterity',
  'rgwFleeRate',
]
const slots = ['head', 'cloak', 'body', 'weapon', 'feet', 'accessory']

// Carry forward each real save's native stats. The settlement screen
// includes equipment. The battle recorder omits attack and defense.
export function heroes({ gs, world }, members = party, indices = roles) {
  return members.map((id, i) => {
    const role = indices[i]
    if (world) {
      const p = world.party[i]
      assert.deepEqual([p.id, p.template], [id, id])
      const { level, exp, hp, mp, maxHP, maxMP, equipment } = p
      return {
        id,
        level,
        exp,
        hp,
        mp,
        maxHP,
        maxMP,
        equipment,
        stats: attributes.map((k) => p[k]),
        known: world.learnedSkills[id].slice(),
      }
    }
    const p = gs.PlayerRolesRuntime
    const { wLevel: level, wExp: exp } = gs.Exp.rgPrimaryExp[role]
    assert.deepEqual([gs.partyMembers[i], p.rgwLevel[role]], [role, level])
    const equipment = Object.fromEntries(
      slots
        .map((slot, j) => [slot, String(p.rgwEquipment[j][role])])
        .filter(([, item]) => item !== '0'),
    )
    const known = p.rgwMagic
      .map((row) => row[role])
      .filter(Boolean)
      .map(String)
    return {
      id,
      level,
      exp,
      hp: p.rgwHP[role],
      mp: p.rgwMP[role],
      maxHP: p.rgwMaxHP[role],
      maxMP: p.rgwMaxMP[role],
      stats: gameStats.map((k) => p[k][role]),
      equipment,
      known,
    }
  })
}

export function wornStats({ level, hp, mp, maxHP, maxMP, stats, equipment, id }, items) {
  const shown = {
    level,
    hp,
    mp,
    maxHP,
    maxMP,
    ...Object.fromEntries(attributes.map((k, i) => [k, stats[i]])),
  }
  for (const [slot, item] of Object.entries(equipment)) {
    const { equip } = items.find((x) => x.id === item)
    assert.equal(equip.slot, slot)
    assert(equip.equipableBy.includes(id))
    for (const bonus of equip.effects)
      if (bonus.kind === 'statBonus') shown[bonus.stat] += bonus.delta
  }
  return shown
}

export function teach({ actors, expTable, magicTable, skills, locale }, id, i, indices = roles) {
  const actor = actors.find((x) => x.id === id)
  assert.deepEqual(actor.battler.leveling.expTable, expTable)
  const lessons = magicTable
    .map((row) => row[indices[i]])
    .filter((t) => t.magic > 0)
    .map(({ level, magic }) => ({ level, skillId: String(magic) }))
  assert.deepEqual(skills.levelUp[id], lessons)
  return { name: locale[actor.name], lessons }
}

function levelPage(game, name, id, i, before, after, indices) {
  if (!game)
    return {
      kind: 'level-up',
      name,
      report: { characterId: id, from: before.level, to: after.level, before, after },
    }
  const value = (k) => ({ old: before[k], cur: after[k] })
  const points = (k, max) => ({ ...value(k), oldMax: before[max], curMax: after[max] })
  return {
    kind: 'level-up',
    data: {
      roleId: indices[i],
      name,
      level: value('level'),
      hp: points('hp', 'maxHP'),
      mp: points('mp', 'maxMP'),
      attack: value('attack'),
      magic: value('magicAttack'),
      defense: value('defense'),
      dexterity: value('speed'),
      flee: value('luck'),
    },
  }
}

// One fresh combat RNG per encounter. Each promotion consumes six draws,
// then each eligible defeated slot consumes one more on the same stream.
export function applyExp(
  hero,
  i,
  { name, lessons },
  amount,
  { items, skills, expTable },
  roll,
  game,
  learned,
  indices = roles,
) {
  hero.exp += amount
  const before = wornStats(hero, items)
  while (hero.exp >= expTable[hero.level]) {
    assert(expTable[hero.level] > 0)
    hero.exp -= expTable[hero.level++]
    hero.maxHP += 10 + Math.floor(roll() * 8)
    hero.maxMP += 8 + Math.floor(roll() * 6)
    hero.hp = hero.maxHP
    hero.mp = hero.maxMP
    for (const [j, base] of [4, 4, 2, 2, 2].entries())
      hero.stats[j] += base + (j < 4 ? Math.floor(roll() * 2) : 0)
  }
  const pages = []
  const { id, known } = hero
  if (hero.level > before.level)
    pages.push(levelPage(game, name, id, i, before, wornStats(hero, items), indices))
  for (const { level, skillId } of lessons) {
    if (level > hero.level || known.includes(skillId)) continue
    known.push(skillId)
    learned.push([id, skillId])
    const magicName = skills.skills.find((m) => m.id === skillId).name
    pages.push(
      game
        ? {
            kind: 'learn-magic',
            data: { name, magicName, roleId: indices[i], magicId: Number(skillId) },
          }
        : { kind: 'learn-magic', name, magicName },
    )
  }
  return pages
}

const dropIp = { 400: 41017, 404: 41022, 403: 41027 }
function dropRule({ commands, enemies, locale }, number) {
  const { onDefeated } = enemies.find((e) => e.id === `enemy-${number}`)
  const ip = dropIp[number]
  if (!ip) {
    assert(!onDefeated?.length)
    return
  }
  const [check, give, style, note, end] = commands.slice(ip, ip + 5)
  const [threshold, to, extra] = check.operands
  assert.deepEqual(
    [check.opcode, to, extra, give.op, give.count, style.op, note.op, end.op],
    [6, 0, 0, 'giveItem', 0, 'setDialogStyleNarration', 'showDialog', 'end'],
  )
  const itemId = String(give.itemId),
    text = `dlg.${note.messageIndex}`
  const cue = { identity: { kind: 'narration' }, slot: 'narration', rows: [{ text }] }
  assert.equal(locale[text], note.text)
  assert.deepEqual(onDefeated, [
    {
      kind: 'branch',
      cond: { kind: 'chance', percent: threshold - 1 },
      then: [
        { kind: 'giveItem', itemId },
        { kind: 'dialog', cue },
      ],
    },
  ])
  return { threshold, itemId, text, body: note.text }
}

export function drops(scene, roster, source, roll, take, inventory, notes, game) {
  // Original instrumentation uses the full roster slot. The Reforge
  // hook numbers only scripted definitions (e644 has one in slot 1).
  let ordinal = 0
  for (const [slot, [number]] of roster.entries()) {
    const rule = dropRule(source, number)
    if (!rule) continue
    const caller = game ? slot : ordinal++
    const slotEvent = (kind) => {
      const e = take(kind)
      assert.deepEqual([e.slot, e.id], [caller, `enemy-${number}`])
      return e
    }
    slotEvent('defeated-script-start')
    const sample = roll()
    assert.equal(slotEvent('drop-sample').value, sample)
    const end = slotEvent('defeated-script-end')
    const { threshold, itemId, text, body } = rule
    if (Math.floor(sample * 100) + 1 < threshold) {
      notes.push({ scene, text, body })
      const item = inventory.find((entry) => entry.itemId === itemId)
      if (item) item.count++
      else inventory.push({ itemId, count: 1 })
    }
    assert.deepEqual(stock({ world: end }), stock({ world: { inventory } }))
  }
}

function cash({ world, gs }) {
  return world ? world.money : gs.dwCash
}

export function caveGains(
  start,
  { r, recording, save, story, fresh },
  source,
  spec = { roles: party, gameParty: roles, encounters: CAVE_FIGHTS },
) {
  const game = r.engine === 'game'
  const { roles: members, gameParty: indices, encounters } = spec
  const team = heroes(start, members, indices)
  const programs = members.map((id, i) => teach(source, id, i, indices))
  const learned = [],
    inventory = stock(start),
    notes = []
  let money = cash(start)
  assert.equal(recording.seed, 4)
  const relevant = new Set([
    'cave-victory-request',
    'battle-finished',
    'defeated-script-start',
    'drop-sample',
    'defeated-script-end',
    'rng',
  ])
  const events = recording.events.filter((e) => relevant.has(e.kind))
  let index = 0
  const take = (kind) => {
    const event = events[index++]
    assert.equal(event?.kind, kind, `settlement event ${index}`)
    return event
  }
  assert(r.encounters.length)
  for (const { id, scene, team: teamId, roster, screens, cash: prior } of r.encounters) {
    const [where, , , admitted, foes, reward, exp] = encounters.find((f) => `e${f[1]}` === id)
    const request = take('cave-victory-request')
    assert.deepEqual(
      [request.scene, request.id, scene, teamId, roster, prior, request.cash],
      [scene, id, `s${String(where).padStart(3, '0')}`, admitted, foes, money, money],
    )
    money += reward
    const rng = createSeedableRng(recording.seed)
    const roll = () => {
      const x = rng.next()
      assert.equal(take('rng').value, x)
      return x
    }
    const page = game
      ? { kind: 'exp-cash', expGained: exp, cashGained: reward, isBoss: false }
      : { kind: 'exp-cash', exp, cash: reward }
    const upgrades = team.flatMap((hero, i) =>
      applyExp(hero, i, programs[i], exp, source, roll, game, learned, indices),
    )
    assert.deepEqual(
      screens.map((s) => s.screen),
      [page, ...upgrades],
      `${id} settlement`,
    )
    // Reforge commits the win before running the defeated scripts.
    // Game records the final result only once those have returned.
    const collect = () => drops(scene, roster, source, roll, take, inventory, notes, game)
    // Game observes battle-finished after defeated scripts and recovery.
    // Reforge publishes the battle outcome before either has run.
    const finish = () => {
      collect()
      for (const hero of team) {
        hero.hp += Math.floor((hero.maxHP - hero.hp) / 2)
        hero.mp += Math.floor((hero.maxMP - hero.mp) / 2)
      }
    }
    if (game) finish()
    const won = take('battle-finished')
    assert.deepEqual(
      [won.result, won.cash, won.inventory],
      [game ? 'won' : 'victory', money, stock({ world: { inventory } })],
    )
    assert.deepEqual(
      won.party,
      team.map(({ id, hp, mp, maxHP, maxMP, level, exp, equipment }) => ({
        id,
        hp,
        mp,
        maxHP,
        maxMP,
        level,
        exp,
        weapon: equipment.weapon,
      })),
    )
    if (!game) finish()
  }
  assert.equal(index, events.length)
  assert.deepEqual([story.final.money, cash(save)], [money, money])
  if (fresh) assert.equal(fresh.final.money, money)
  if (spec.accessoryExchange) {
    // The final save may include a later menu operation. Account for the exact
    // equipped item and the returned stock without mutating the entry save.
    const { role, previous, next } = spec.accessoryExchange
    const member = team.find((p) => p.id === role)
    const item = inventory.find((p) => p.itemId === next)
    assert.equal(member.equipment.accessory, previous)
    assert.equal(item.count, 1)
    assert(!inventory.some((p) => p.itemId === previous))
    item.itemId = previous
    member.equipment = { ...member.equipment, accessory: next }
  }
  // L15793 follows the last e1844 approach battle. Settlement has already
  // been checked with the pre-search inventory in every native receipt.
  if (spec.merchantSearch) {
    assert.equal(r.fragment, '086')
    assert.deepEqual([source.commands[15793].op, source.commands[15793].itemId], ['giveItem', 271])
    assert(!inventory.some((p) => p.itemId === '271'))
    inventory.push({ itemId: '271', count: 1 })
  }
  assert.deepEqual(heroes(save, members, indices), team)
  assert.deepEqual(stock(save), stock({ world: { inventory } }))
  return {
    party: members,
    cash: money,
    experience: team.map(({ id, level, exp }) => [id, level, exp]),
    learned,
    notes,
  }
}
