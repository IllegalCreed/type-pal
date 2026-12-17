import assert from 'node:assert/strict'
import { actors } from './battle-equipment-catalogue.mjs'

// Predict each side from its data. Do not reuse either runtime's effect calculation.
const statNames = ['attack', 'magicAttack', 'defense', 'speed', 'luck']
const resistanceNames = ['poison', 'wind', 'thunder', 'water', 'fire', 'earth']
const skillBeads = new Map([
  ['260', '351'],
  ['263', '315'],
  ['264', '320'],
  ['265', '325'],
  ['266', '389'],
  ['267', '336'],
  ['274', '383'],
])
const spriteNumber = (id) => Number(id.split('-').at(-1))
export const sortedStock = (entries) =>
  [...entries].filter(([, count]) => count > 0).sort(([a], [b]) => a.localeCompare(b))
const signedWord = (word) => (word >= 0x8000 ? word - 0x10000 : word)
const legacyRegen = new Set([563, 564])

function baseRole(inputs, id, engine) {
  const raw = inputs.gameRoles.roles[id]
  const { battler } = inputs.palActors.find((actor) => actor.id === actors[id])
  if (engine === 'game')
    return {
      id,
      stats: [raw.attackStrength, raw.magicStrength, raw.defense, raw.dexterity, raw.fleeRate],
      res: [
        raw.poisonResistance,
        ...resistanceNames.slice(1).map((element) => raw.elemResistance[element]),
      ],
      hp: raw.hp,
      mp: raw.mp,
      attackAll: Boolean(raw.attackAll),
      sprite: raw.spriteNumInBattle,
      cooperative: String(raw.cooperativeMagic || ''),
      skills: raw.magic.filter(Boolean).map(String).sort(),
      dual: false,
      regen: [],
    }
  const { baseStats } = battler
  return {
    id,
    stats: statNames.map((name) => baseStats[name]),
    res: [0, 0, 0, 0, 0, 0],
    hp: baseStats.hp,
    mp: baseStats.mp,
    attackAll: false,
    sprite: spriteNumber(battler.battleSprite),
    cooperative: battler.cooperativeMagicSkillId ?? '',
    skills: [...(battler.initialMagic ?? [])].sort(),
    dual: false,
    regen: [0, 0],
  }
}

function applyRaw(role, entry, slot) {
  for (const effect of entry.effects) {
    const [op, a, b, c] = effect
    if (op === 0x17) {
      assert.equal(a, slot + 11)
      if (b >= 17 && b <= 21) role.stats[b - 17] += signedWord(c)
      else if (b >= 22 && b <= 27) role.res[b - 22] += signedWord(c)
      else assert.fail(`unknown equipment attribute ${b}`)
    } else if (op === 0x1a) {
      assert.equal(c, 0)
      if (a === 1) role.sprite = b
      else if (a === 4) role.attackAll = b !== 0
      else if (a === 65) {
        assert.equal(String(b), skillBeads.get(entry.id))
        role.cooperative = String(b)
      } else assert.fail(`unknown equipment override ${a}`)
    } else if (op === 0x2d) {
      assert.deepEqual([a, b, c], [8, 32760, 0])
      role.dual = true
    } else if (op === 0x29) {
      assert(a === 0 && c === 0 && legacyRegen.has(b))
      role.regen.push(b)
    } else assert.fail(`unknown equipment opcode ${op} on ${entry.id}`)
  }
}

function applyAuthored(role, entry) {
  for (const effect of entry.authored) {
    switch (effect.kind) {
      case 'statBonus':
        assert(statNames.includes(effect.stat))
        role.stats[statNames.indexOf(effect.stat)] += effect.delta
        break
      case 'resistance':
        assert(resistanceNames.includes(effect.element))
        role.res[resistanceNames.indexOf(effect.element)] += effect.percent
        break
      case 'attackAll':
        role.attackAll = true
        break
      case 'battleSprite':
        role.sprite = spriteNumber(effect.byActor[actors[role.id]])
        break
      case 'grantStatus':
        assert.equal(effect.status, 'dualAttack')
        role.dual = true
        break
      case 'grantSkill':
        // The authored beads grant castable skills. The raw row 65 instead
        // changes the cooperative spell, and leaves Game's learned list alone.
        assert.equal(effect.skillId, skillBeads.get(entry.id))
        assert(
          !role.skills.includes(effect.skillId),
          'choose a wearer who does not know this grant',
        )
        role.skills.push(effect.skillId)
        break
      case 'regenHp':
        role.regen[0] += effect.amount
        break
      case 'regenMp':
        role.regen[1] += effect.amount
        break
      default:
        assert.fail(`unknown author equipment effect ${effect.kind}`)
    }
  }
}

export function expectedParty(inputs, catalogue, engine, party, equipment) {
  return party.map((id, position) => {
    const role = { ...baseRole(inputs, id, engine), equipment: [...equipment[position]] }
    for (const [slot, item] of role.equipment.entries()) {
      if (!item) continue
      const entry = catalogue.get(item)
      if (engine === 'game') applyRaw(role, entry, slot)
      else applyAuthored(role, entry)
    }
    role.res = role.res.map((value) => Math.min(100, value))
    role.skills.sort()
    // Game exposes poison IDs. Reforge reports amounts in fixed HP, MP order.
    if (engine === 'game') role.regen.sort((a, b) => a - b)
    return role
  })
}

export function pairedCore(observation, engine, inputs) {
  return {
    scene: observation.scene,
    grid: observation.grid,
    facing: observation.facing,
    music: observation.music,
    stock: sortedStock(observation.stock),
    party: observation.party.map(({ cooperative, skills, regen, ...role }) => ({
      ...role,
      regen:
        engine === 'game'
          ? [...legacyRegen].map((symbol) => (regen.includes(symbol) ? 20 : 0))
          : regen,
      // Skills and cooperative magic are compared against separate, source-derived
      // oracles. Both retain their actual values in the native run evidence.
      baseSkills: baseRole(inputs, role.id, engine).skills,
    })),
  }
}

export const authoredBeadSemantics = [...skillBeads].map(([item, skill]) => ({
  item,
  skill,
  game: 'cooperative-magic-override',
  reforge: 'granted-castable-skill',
}))
