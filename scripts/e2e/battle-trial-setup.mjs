import assert from 'node:assert/strict'

const roles = { 'li-xiaoyao': 0, 'zhao-linger': 1, anu: 4 }

function gameStats({ hp, maxHP, attack, defense, speed, skills, weapon }) {
  return {
    hp,
    maxHP,
    mp: 100,
    maxMP: 100,
    attackStrength: attack,
    defense,
    magicStrength: 50,
    dexterity: speed,
    fleeRate: 30,
    magic: skills.map(Number),
    ...(weapon === undefined ? {} : { equipment: [0, 0, 0, Number(weapon), 0, 0] }),
  }
}

function trialMember({ id, hp, maxHP, attack, defense, speed, level, skills, weapon }) {
  return {
    actorId: id,
    stats: { level, maxHP, maxMP: 100, attack, defense, magicAttack: 50, speed, luck: 30 },
    // Omission inherits the actor's gear. Explicit null clears even the weapon.
    equipment:
      weapon === undefined
        ? {}
        : { head: null, cloak: null, body: null, weapon, feet: null, accessory: null },
    skills: { kind: 'replace', ids: [...skills] },
    hp: { kind: 'value', value: hp },
    mp: { kind: 'full' },
  }
}

/** Full MP and one item per use or throw are shared by the status, opponent and poison plans. */
export function buildBattleTrial({ id, label, seed, team, party, commands, enemies }) {
  const stock = new Map()
  for (const { itemId } of commands) if (itemId) stock.set(itemId, (stock.get(itemId) ?? 0) + 1)
  const roster = party.map(({ id: actorId, hp, speed }) => {
    assert(Object.hasOwn(roles, actorId), `unmapped trial actor: ${actorId}`)
    return { id: actorId, actorId, gameRole: roles[actorId], hp, speed }
  })
  return {
    id,
    seed,
    party: roster,
    enemies,
    game: {
      fixture: {
        id: `q2-${id}`,
        label,
        partyMembers: roster.map(({ gameRole }) => gameRole),
        // applyFixture resets all seven growth pools when playerOverrides includes level.
        // Set the main level through primary experience, preserving the actor template pools.
        playerOverrides: Object.fromEntries(
          party.map((member) => [roles[member.id], gameStats(member)]),
        ),
        expOverrides: Object.fromEntries(
          party.map((member) => [roles[member.id], { wExp: 0, wLevel: member.level }]),
        ),
        inventory: [...stock].map(([itemId, count]) => ({ itemId: Number(itemId), count })),
        enemyTeamId: team,
        battleFieldId: 7,
      },
    },
    reforge: {
      config: {
        party: { members: party.map(trialMember) },
        enemies: { kind: 'team', teamId: `team-${team}` },
        bag: { items: [...stock].map(([itemId, quantity]) => ({ itemId, quantity })) },
        fieldId: 7,
        music: { kind: 'default' },
        money: 0,
        auto: false,
        boss: false,
      },
    },
  }
}
