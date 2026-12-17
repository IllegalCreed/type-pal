import assert from 'node:assert/strict'

const hero = 'li-xiaoyao'
const linger = 'zhao-linger'
const anu = 'anu'
const foe = (slot = 0) => `foe-${slot}`
const defend = (turn, actorId) => ({ turn, actorId, kind: 'defend', targetId: null })
const attack = (turn, actorId, targetId = foe()) => ({ turn, actorId, kind: 'attack', targetId })
const groupAttack = (turn, actorId) => ({ ...attack(turn, actorId, null), targetSide: 'enemy' })
const cast = (turn, actorId, skillId, targetId) => ({
  turn,
  actorId,
  kind: 'cast',
  skillId,
  targetId,
})
const use = (turn, actorId, itemId, targetId) => ({ turn, actorId, kind: 'item', itemId, targetId })
const toss = (turn, actorId, itemId, targetId) => ({
  turn,
  actorId,
  kind: 'throw',
  itemId,
  targetId,
})
const member = (id, speed, attack, skills = [], options = {}) => ({
  id,
  speed,
  attack,
  skills,
  level: 6,
  hp: 220,
  maxHP: 240,
  defense: 400,
  ...options,
})
const caseOf = (id, team, seed, party, commands, family) => ({
  id,
  team,
  seed,
  party,
  commands,
  family,
})

const silenceCases = [
  ['queued-offense-silenced', '312', foe(), defend(1, anu), 3, 20],
  ['queued-support-silenced', '309', linger, defend(1, anu), 3, 20],
  ['queued-spell-cleansed', '312', foe(), use(1, anu, '65', linger), 3, 20],
  ['equivalent-status-resisted', '312', foe(), use(1, anu, '84', linger), 79, 80],
].map(([id, skillId, target, allyCommand, seed, speed]) =>
  caseOf(
    id,
    220,
    seed,
    [member(linger, 10, 90, [skillId]), member(anu, speed, 6500)],
    [cast(1, linger, skillId, target), allyCommand, attack(2, linger), attack(2, anu)],
    'silence',
  ),
)

const bravery = caseOf(
  'bravery-expires',
  152,
  4,
  [member(hero, 100, 1500, ['311'], { level: 8 }), member(anu, 50, 130)],
  Array.from({ length: 9 }, (_, i) => i + 1).flatMap((turn) => [
    turn === 1
      ? cast(turn, hero, '311', anu)
      : turn === 9
        ? attack(turn, hero)
        : defend(turn, hero),
    [1, 7, 8].includes(turn) ? attack(turn, anu) : defend(turn, anu),
  ]),
  'buff',
)
const hasteAndDual = caseOf(
  'haste-and-dual-expire',
  300,
  4,
  [member(hero, 130, 1500, ['390', '393']), member(anu, 20, 50)],
  Array.from({ length: 11 }, (_, i) => i + 1).flatMap((turn) => [
    turn === 1
      ? cast(turn, hero, '393', anu)
      : turn === 2
        ? cast(turn, hero, '390', anu)
        : turn === 11
          ? attack(turn, hero)
          : defend(turn, hero),
    [1, 2, 6, 7, 9, 10].includes(turn) ? attack(turn, anu) : defend(turn, anu),
  ]),
  'buff',
)
const dualAll = caseOf(
  'equipped-dual-all',
  157,
  4,
  [
    member(hero, 200, 1200, [], { hp: 180, maxHP: 180, weapon: null }),
    member(anu, 500, 62, [], { hp: 180, maxHP: 180, weapon: '187' }),
  ],
  [attack(1, hero), groupAttack(1, anu), attack(2, hero, foe(1)), defend(2, anu)],
  'buff',
)
const trance = caseOf(
  'trance-attack-and-speed',
  258,
  4,
  [member(hero, 200, 1600), member(linger, 80, 92, ['295'], { level: 20 })],
  [
    defend(1, hero),
    cast(1, linger, '295', linger),
    defend(2, hero),
    attack(2, linger),
    attack(3, hero),
    defend(3, linger),
  ],
  'buff',
)
const tranceRevival = caseOf(
  'trance-after-revival',
  258,
  4,
  [member(linger, 160, 92, ['295'], { level: 20, hp: 30, defense: 0 }), member(anu, 145, 1600)],
  [
    cast(1, linger, '295', linger),
    defend(1, anu),
    use(2, anu, '95', linger),
    attack(3, linger),
    attack(3, anu),
  ],
  'revival',
)

const dualAllLethal = {
  ...dualAll,
  id: 'equipped-dual-all-lethal',
  seed: 5,
  party: [dualAll.party[0], { ...dualAll.party[1], attack: 402 }],
  commands: [defend(1, hero), groupAttack(1, anu), attack(2, hero), defend(2, anu)],
}
const puppetParty = [
  member(hero, 0, 0, [], { hp: 30, maxHP: 150, defense: 0 }),
  member(linger, 40, 0, [], { hp: 150, maxHP: 150 }),
  member(anu, 40, 900, [], { hp: 150, maxHP: 150 }),
]
const puppet = caseOf(
  'puppet-and-revival',
  1,
  4,
  puppetParty,
  [
    ...[hero, linger, anu].map((id) => defend(1, id)),
    use(2, linger, '152', hero),
    defend(2, anu),
    use(3, linger, '95', hero),
    attack(3, anu),
  ],
  'puppet',
)
const puppetAllDead = caseOf(
  'puppet-all-dead',
  1,
  4,
  [
    { ...puppetParty[0], attack: 250 },
    { ...puppetParty[1], hp: 20, defense: 0 },
  ],
  [defend(1, hero), defend(1, linger), use(2, linger, '152', hero)],
  'puppet',
)
const buffedPuppet = caseOf(
  'puppet-with-active-buffs',
  300,
  86,
  [
    member(hero, 120, 40, ['311', '390'], {
      level: 8,
      hp: 180,
      maxHP: 180,
      defense: 9,
      weapon: '166',
    }),
    member(anu, 125, 1600),
  ],
  [
    cast(1, hero, '311', hero),
    defend(1, anu),
    cast(2, hero, '390', hero),
    defend(2, anu),
    use(3, anu, '152', hero),
    use(4, anu, '95', hero),
    attack(5, hero),
    attack(5, anu),
  ],
  'revival',
)
const expiringPuppet = {
  ...buffedPuppet,
  id: 'puppet-buffs-expire',
  seed: 62,
  commands: [
    ...buffedPuppet.commands.slice(0, 5),
    ...Array.from({ length: 9 }, (_, index) => defend(index + 4, anu)),
    attack(13, anu),
  ],
}
const partyConfused = caseOf(
  'confused-party-and-cleanse',
  1,
  2,
  [member(hero, 45, 0), member(linger, 220, 0), member(anu, 1, 900)].map((entry) => ({
    ...entry,
    hp: 150,
    maxHP: 150,
  })),
  [
    defend(1, hero),
    use(1, linger, '128', hero),
    defend(1, anu),
    use(2, linger, '65', hero),
    attack(2, anu),
  ],
  'confusion',
)
const enemyConfused = caseOf(
  'confused-enemy-strikes-ally',
  4,
  12,
  [member(hero, 300, 900), member(anu, 1, 0)].map((entry) => ({ ...entry, hp: 150, maxHP: 150 })),
  [toss(1, hero, '128', foe()), defend(1, anu), attack(2, hero), defend(2, anu)],
  'confusion',
)
const enemyConfusedSelf = {
  ...enemyConfused,
  id: 'confused-enemy-draws-self',
  seed: 2,
  party: [enemyConfused.party[0], { ...enemyConfused.party[1], attack: 900 }],
  commands: [toss(1, hero, '128', foe()), defend(1, anu), attack(2, hero), attack(2, anu, foe(1))],
}
const enemyConfusedResist = caseOf(
  'confusion-resisted',
  1,
  4,
  enemyConfused.party,
  [toss(1, hero, '128', foe()), defend(1, anu), attack(2, hero), defend(2, anu)],
  'confusion',
)
const enemyCastsConfusion = caseOf(
  'enemy-ghost-curse',
  90,
  4,
  [
    member(hero, 20, 0, [], { hp: 800, maxHP: 800 }),
    member(anu, 5, 900, [], { hp: 800, maxHP: 800 }),
  ],
  [defend(1, hero), defend(1, anu), attack(2, anu)],
  'confusion',
)
const spiderCases = [false, true].map((garlic) =>
  caseOf(
    garlic ? 'spider-sleep-resisted' : 'spider-sleep-and-expiry',
    144,
    24,
    [member(linger, 1, 300)],
    [garlic ? use(1, linger, '84', linger) : defend(1, linger), attack(garlic ? 2 : 4, linger)],
    'silence',
  ),
)
const overlappingParty = [
  member(linger, 10, 0, ['312']),
  member(hero, 150, 1500),
  member(anu, 90, 0),
]
const selectiveCleanse = {
  ...caseOf(
    'selective-cleanse',
    69,
    4,
    overlappingParty,
    [
      cast(1, linger, '312', foe()),
      use(1, hero, '85', linger),
      use(1, anu, '127', linger),
      use(2, hero, '127', linger),
      use(2, anu, '255', linger),
      ...[linger, hero, anu].map((id) => defend(3, id)),
      cast(4, linger, '312', foe()),
      defend(4, hero),
      defend(4, anu),
      defend(5, linger),
      attack(5, hero),
      defend(5, anu),
    ],
    'overlap',
  ),
  silenceMenuProbe: { turn: 3, actorId: linger },
}
const enemyStatusReapply = caseOf(
  'enemy-sleep-reapply',
  69,
  4,
  overlappingParty.slice(1),
  [
    toss(1, hero, '135', foe()),
    toss(1, anu, '127', foe()),
    ...[2, 3].flatMap((turn) => [defend(turn, hero), defend(turn, anu)]),
    attack(4, hero),
    defend(4, anu),
  ],
  'overlap',
)
const specialMagic = [
  caseOf(
    'wind-god-summon',
    12,
    1,
    [member(anu, 90, 200, ['315'], { level: 28, weapon: null })],
    [{ ...cast(1, anu, '315', null), targetSide: 'enemy' }],
    'special-magic',
  ),
  caseOf(
    'steal-item',
    11,
    4,
    [member(hero, 90, 200, ['377'], { weapon: null })],
    [cast(1, hero, '377', foe()), cast(2, hero, '377', foe()), attack(3, hero)],
    'special-magic',
  ),
]
const cases = [
  ...specialMagic,
  bravery,
  hasteAndDual,
  dualAll,
  dualAllLethal,
  trance,
  tranceRevival,
  puppet,
  puppetAllDead,
  buffedPuppet,
  expiringPuppet,
  partyConfused,
  enemyConfused,
  enemyConfusedSelf,
  enemyConfusedResist,
  enemyCastsConfusion,
  ...silenceCases,
  ...spiderCases,
  selectiveCleanse,
  enemyStatusReapply,
]

export function battleStatusCases(selector = 'all') {
  const names = selector.split(',')
  assert(
    names.every(
      (name) => name === 'all' || cases.some((entry) => entry.id === name || entry.family === name),
    ),
    `unknown battle status group: ${selector}`,
  )
  return cases
    .filter(({ id, family }) =>
      names.some((name) => name === 'all' || name === id || name === family),
    )
    .map((scenario) => structuredClone(scenario))
}
