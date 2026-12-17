export const roles = {
  'li-xiaoyao': 0,
  'zhao-linger': 1,
  'wu-hou': 3,
  anu: 4,
}

export const random = { algorithm: 'mulberry32', seed: 1729 }

export const copy = (value) => structuredClone(value)

export function defineSetup({
  id,
  title,
  members,
  enemies,
  team,
  enemyHP,
  seed = random.seed,
  inventory = [],
}) {
  const party = members.map(({ id: actorId, hp, speed }) => ({
    id: actorId,
    actorId,
    gameRole: roles[actorId],
    hp,
    speed,
  }))
  const initial = {
    players: members.map(({ id, hp, maxHP, level, mp = 100, statuses = {} }, slot) => ({
      id,
      slot,
      hp,
      maxHP,
      mp,
      maxMP: 100,
      level,
      exp: 0,
      statuses: copy(statuses),
    })),
    enemies: Array.from({ length: 5 }, (_, slot) =>
      enemies[slot]
        ? {
            ...enemies[slot],
            hp: enemies[slot].hp ?? enemyHP,
            maxHP: enemies[slot].hp ?? enemyHP,
            alive: true,
            statuses: {},
          }
        : null,
    ),
    inventory: copy(inventory),
    money: 0,
  }
  return {
    id,
    title,
    random: { ...random, seed },
    party,
    enemies,
    game: {
      fixture: {
        id: `q2-${id}`,
        label: title,
        partyMembers: party.map((player) => player.gameRole),
        playerOverrides: Object.fromEntries(
          members.map(
            // applyFixture also resets all seven hidden pools for a player level override.
            // Keep the original template levels and set combat level via primary XP below.
            ({ id, hp, maxHP, attack, defense, speed, magic = 50, mp = 100, skills }) => [
              roles[id],
              {
                hp,
                maxHP,
                mp,
                maxMP: 100,
                attackStrength: attack,
                defense,
                magicStrength: magic,
                dexterity: speed,
                fleeRate: 30,
                ...(skills ? { magic: skills.map(Number) } : {}),
              },
            ],
          ),
        ),
        expOverrides: Object.fromEntries(
          members.map(({ id, level }) => [roles[id], { wExp: 0, wLevel: level }]),
        ),
        inventory: inventory.map((item) => ({ itemId: Number(item.itemId), count: item.count })),
        enemyTeamId: team,
        battleFieldId: 7,
      },
    },
    reforge: {
      config: {
        party: {
          members: members.map(
            ({
              id: actorId,
              hp,
              maxHP,
              level,
              attack,
              defense,
              speed,
              magic = 50,
              mp,
              skills = [],
            }) => ({
              actorId,
              stats: {
                level,
                maxHP,
                maxMP: 100,
                attack,
                defense,
                magicAttack: magic,
                speed,
                luck: 30,
              },
              equipment: {},
              skills: { kind: 'replace', ids: skills },
              hp: { kind: 'value', value: hp },
              mp: mp === undefined ? { kind: 'full' } : { kind: 'value', value: mp },
            }),
          ),
        },
        enemies: { kind: 'team', teamId: `team-${team}` },
        bag: {
          items: inventory.map((item) => ({ itemId: item.itemId, quantity: item.count })),
        },
        fieldId: 7,
        music: { kind: 'default' },
        money: 0,
        auto: false,
        boss: false,
      },
    },
    expected: { start: initial },
  }
}

export const mechanismEnemies = {
  lantern: { id: 'lantern-a', team: 1, object: 399, raw: 2, hp: 30, exp: 1, cash: 3 },
  weasel: { id: 'sickle-weasel', team: 294, object: 414, raw: 17, hp: 710, exp: 110, cash: 220 },
  tree: { id: 'half-tree-demon', team: 204, object: 507, raw: 108, hp: 800, exp: 135, cash: 60 },
  worm: { id: 'bloodworm', team: 115, object: 406, raw: 9, hp: 310, exp: 14, cash: 9 },
  caster: { id: 'thunder-caster', team: 186, object: 418, raw: 21, hp: 450, exp: 50, cash: 70 },
  whole: { id: 'thorn-ghost', team: 187, object: 416, raw: 19, hp: 1080, exp: 128, cash: 310 },
  field: { id: 'conch-woman', team: 247, object: 437, raw: 40, hp: 1930, exp: 450, cash: 0 },
  all: { id: 'taoist', team: 220, object: 512, raw: 113, hp: 1400, exp: 350, cash: 250 },
  poisonCaster: { id: 'witch', team: 242, object: 459, raw: 62, hp: 2460, exp: 330, cash: 210 },
}

export const hero = 'li-xiaoyao'

export const anu = 'anu'

export const linger = 'zhao-linger'

export const fairySwordStatus = { dualAttack: 32760 }

export const mechanismMember = (id, hp, attack, defense, speed, level = 5) => ({
  id,
  hp,
  maxHP: hp,
  level,
  attack,
  defense,
  speed,
})

export const queueDraw = (turn, side, slot, speed, extra = false) => ({
  purpose: 'queue-dexterity',
  queue: { turn, side, slot, speed, extra },
})

export const draws = (...purposes) => purposes.map((purpose) => ({ purpose }))

export const finishEnemy = ({ enemies }) => Object.assign(enemies[0], { hp: 0, alive: false })

export const keepState = () => {}

// PAL_BattleWon / CHECK_HIDDEN_EXP uses the actor's initial pool levels (global.c).
// Only Xiaoyao crosses thresholds in these trials. Counts are in native pool order.
// Weasel: floor(110 × 3/6) × 2 = 110 health XP crosses 15 and 40. Seed 64 gives
// +1 and +2 before half recovery, so 262 + floor((403 - 262) / 2) = 332 HP.
const hiddenGrowth = new Map([
  ['dual-sickle-weasel', { maxHP: 3, draws: { maxHP: 2, attack: 1, defense: 2 } }],
  ['enemy-magic-all', { maxHP: 0, draws: { defense: 5 } }],
  ['enemy-magic-whole', { maxHP: 0, draws: { defense: 3 } }],
  ['enemy-magic-field', { maxHP: 0, draws: { defense: 5 } }],
  ['enemy-magic-poison', { maxHP: 0, draws: { defense: 5 } }],
  ['enemy-sleep', { maxHP: 0, draws: { defense: 3 } }],
  ['sleep-cleanse', { maxHP: 2, draws: { maxHP: 2, attack: 1, defense: 2 } }],
  ['automatic-block', { maxHP: 2, draws: { maxHP: 1 } }],
  ['thunder-dying', { maxHP: 0, draws: { defense: 2 } }],
])

/** Build expected snapshots from authored test assertions only, without a runtime or recorder. */
export function mechanismScenario(id, title, enemy, seed, members, inventory) {
  const enemies = (enemy.units ?? [enemy]).map(({ id, object, hp }, slot) => ({
    id,
    slot,
    templateId: `enemy-${object}`,
    ...(enemy.units ? { hp } : {}),
  }))
  const scenario = defineSetup({
    id,
    title,
    seed,
    members,
    inventory,
    team: enemy.team,
    enemyHP: enemy.hp,
    enemies,
  })
  const state = copy(scenario.expected.start)
  const actions = []
  const rounds = []
  const step = (command, apply = keepState, { prepare = keepState, ...facts } = {}) => {
    prepare(state)
    const before = copy(state)
    apply(state)
    actions.push({ ...command, ...facts, before, after: copy(state) })
  }
  const round = (turn, apply = keepState) => {
    const before = copy(state)
    apply(state)
    rounds.push({ turn, before, after: copy(state) })
  }
  const complete = (commands, ruleDraws, recoveredHP) => {
    state.money = enemy.cash
    const growth = hiddenGrowth.get(id)
    if (growth) {
      const xiaoyao = state.players.find((player) => player.id === hero)
      xiaoyao.maxHP += growth.maxHP
      for (const [stat, count] of Object.entries(growth.draws))
        for (let i = 0; i < count; i++) ruleDraws.push({ purpose: `hidden-growth-${stat}` })
    }
    for (const [slot, player] of state.players.entries()) {
      if (player.hp > 0) player.exp = enemy.exp
      player.hp = recoveredHP[slot]
      player.mp += Math.floor((player.maxMP - player.mp) / 2)
      player.statuses = Object.fromEntries(
        Object.entries(scenario.expected.start.players[slot].statuses).filter(
          ([, turns]) => turns > 999,
        ),
      )
      delete player.poisons
    }
    Object.assign(scenario.expected, {
      commands,
      actions,
      rounds,
      ruleDraws,
      terminal: { result: 'victory', settlementCount: 1, after: copy(state) },
    })
    return scenario
  }
  return { step, round, complete }
}

export const defendAt = (turn, actorId) => ({ turn, actorId, kind: 'defend', targetId: null })

export const attackAt = (turn, actorId, targetId) => ({ turn, actorId, kind: 'attack', targetId })

export const enemyPhysicalDraws = [
  'enemy-target',
  'enemy-block',
  'enemy-attack-bonus',
  'enemy-damage-bonus',
  'enemy-equivalent-item',
]

export const heroStrikeDraws = [
  'strike-bonus',
  'strike-critical',
  'strike-hero-critical',
  'strike-variance',
  'attack-growth',
]

export const defense = { guard: { before: false, after: true } }

export const enemyDraw = (purpose, slot) => ({
  purpose,
  target: { turn: 1, side: 'enemy', slot },
})

export const spellVariance = (slot) => enemyDraw('spell-damage-variance', slot)

export const anuStrike = draws(
  'strike-bonus',
  'strike-critical',
  'strike-variance',
  'attack-growth',
)

export const passAt = (turn, actorId) => ({ turn, actorId, kind: 'pass', targetId: null })

export const itemAt = (turn, actorId, itemId, targetId) => ({
  turn,
  actorId,
  kind: 'item',
  itemId,
  targetId,
  ...(targetId === null ? { targetSide: 'player' } : {}),
})

export const bagWith = (...ids) => ids.map((itemId) => ({ itemId, count: 1 }))
