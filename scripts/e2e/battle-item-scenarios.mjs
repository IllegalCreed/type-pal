import { enemyAttackSounds, itemSound, playerAttackSounds } from './battle-scenario-audio.mjs'
import {
  anu,
  anuStrike,
  attackAt,
  bagWith,
  defendAt,
  defense,
  draws,
  enemyDraw,
  enemyPhysicalDraws,
  fairySwordStatus,
  finishEnemy,
  hero,
  itemAt,
  keepState,
  linger,
  mechanismEnemies,
  mechanismMember,
  mechanismScenario,
  queueDraw,
  random,
  spellVariance,
} from './battle-scenario-builder.mjs'

const poisonResistance = (slot) => enemyDraw('poison-resistance', slot)

export function defineThrownSword() {
  const worm = mechanismEnemies.worm
  const { step, complete } = mechanismScenario(
    'player-throw-wood-sword',
    '投掷木剑',
    worm,
    2,
    [mechanismMember(hero, 150, 50, 400, 900, 6), mechanismMember(anu, 150, 900, 400, 150, 6)],
    [{ itemId: '166', count: 1 }],
  )
  const thrown = { turn: 1, actorId: hero, kind: 'throw', itemId: '166', targetId: worm.id }
  const finish = attackAt(1, anu, worm.id)
  step(
    thrown,
    (state) => {
      state.inventory = []
      state.enemies[0].hp -= 219
    },
    { enemyDamage: [219] },
  )
  step(finish, finishEnemy, { rawDamage: 925 })
  const scenario = complete(
    [thrown, finish],
    [
      queueDraw(1, 'enemy', 0, 54),
      queueDraw(1, 'player', 0, 903),
      queueDraw(1, 'player', 1, 150),
      ...draws('throw-weapon-strength'),
      spellVariance(0),
      ...anuStrike,
    ],
    [150, 150],
  )
  scenario.expected.retainedEquipment = [{ slot: 0, equipmentIndex: 3, itemId: 166 }]
  scenario.expected.throwWindupMs = 440
  scenario.expected.throwRecovery = { actionIndex: 0, slot: 0, targetSlot: 0, damage: 219 }
  return {
    ...scenario,
    sounds: [
      [
        ['cast-windup', 9],
        ['spell-effect', 347],
      ],
      playerAttackSounds(40, 4, 216),
    ],
  }
}

const throwAt = (actorId, itemId, targetId) => ({
  turn: 1,
  actorId,
  kind: 'throw',
  itemId,
  targetId,
  ...(targetId === null ? { targetSide: 'enemy' } : {}),
})

const throwSounds = (voice, effect) => [
  ['cast-windup', voice],
  ['spell-effect', effect],
]

const finishSlot =
  (slot) =>
  ({ enemies }) =>
    Object.assign(enemies[slot], { hp: 0, alive: false })

function defineSaltThrow() {
  const arhat = { id: 'arhat-a', object: 443, hp: 420 }
  const { step, complete } = mechanismScenario(
    'item-salt-throw',
    '盐巴投掷只消耗道具',
    { team: 106, units: [arhat, { ...arhat, id: 'arhat-b' }], exp: 40, cash: 92 },
    4,
    [
      mechanismMember(hero, 150, 250, 400, 900, 6),
      { ...mechanismMember(linger, 150, 900, 400, 500, 6), statuses: fairySwordStatus },
      mechanismMember(anu, 150, 1600, 400, 250, 6),
    ],
    bagWith('77', '161'),
  )
  const toss = throwAt(hero, '77', null)
  const first = attackAt(1, linger, arhat.id)
  const second = attackAt(1, anu, 'arhat-b')
  step(toss, (state) => {
    state.inventory = bagWith('161')
  })
  step(first, finishSlot(0), { rawStrikes: [634, 637] })
  step(second, finishSlot(1), { rawDamage: 1135 })
  const strike = draws('strike-bonus', 'strike-critical', 'strike-variance')
  const scenario = complete(
    [toss, first, second],
    [
      queueDraw(1, 'enemy', 0, 45),
      queueDraw(1, 'enemy', 0, 45, true),
      queueDraw(1, 'enemy', 1, 45),
      queueDraw(1, 'enemy', 1, 45, true),
      queueDraw(1, 'player', 0, 903),
      queueDraw(1, 'player', 1, 506),
      queueDraw(1, 'player', 2, 250),
      ...strike,
      ...strike,
      ...draws('attack-growth'),
      ...anuStrike,
    ],
    [150, 150, 150],
  )
  scenario.expected.emptyThrowActionIndex = 0
  return {
    ...scenario,
    observeMagicOverlays: true,
    sounds: [
      [['cast-windup', 9]],
      [['player-windup', 38], ['player-weapon', 2], ...playerAttackSounds(38, 2, 266)],
      playerAttackSounds(40, 4, 266),
    ],
  }
}

function defineGroupItemThrow() {
  const lantern = mechanismEnemies.lantern
  const units = [lantern, { ...lantern, id: 'lantern-b' }, { ...lantern, id: 'lantern-c' }]
  const { step, complete } = mechanismScenario(
    'item-group-mp-and-wind-talisman',
    '灵蛊全队回气，风灵符群体投掷',
    { team: 3, units, exp: 3, cash: 9 },
    random.seed,
    [
      { ...mechanismMember(hero, 150, 250, 100, 900, 1), hp: 50, mp: 41 },
      { ...mechanismMember(anu, 150, 250, 100, 500, 1), mp: 54 },
    ],
    bagWith('99', '104', '145', '67'),
  )
  const use = itemAt(1, hero, '145', null)
  const thrown = throwAt(anu, '67', null)
  step(use, (state) => {
    for (const player of state.players) player.mp = 100
    state.inventory = bagWith('99', '104', '67')
  })
  // Raw wind 85, lantern wind resistance 2 and field 7 wind -3 give 95 per target.
  step(
    thrown,
    (state) => {
      for (const slot of units.keys()) finishSlot(slot)(state)
      state.inventory = bagWith('99', '104')
    },
    { enemyDamage: [95, 95, 95] },
  )
  const scenario = complete(
    [use, thrown],
    [
      ...units.map((_, slot) => queueDraw(1, 'enemy', slot, 21)),
      queueDraw(1, 'player', 0, 2709),
      queueDraw(1, 'player', 1, 500),
      ...units.map((_, slot) => spellVariance(slot)),
    ],
    [100, 150],
  )
  scenario.expected.itemFeedback = {
    actionIndex: 0,
    numbers: [
      { slot: 0, value: 59, tone: 'cyan' },
      { slot: 1, value: 46, tone: 'cyan' },
    ],
    glowSlots: [0, 1],
  }
  return {
    ...scenario,
    sounds: [
      itemSound,
      [...throwSounds(12, 103), ...units.map(({ id }) => ['enemy-death', 32, id])],
    ],
  }
}

function defineMixedThrow() {
  const units = [
    { id: 'white-impermanence', object: 452, hp: 300 },
    { id: 'zombie-soldier', object: 504, hp: 330 },
  ]
  const { step, complete } = mechanismScenario(
    'item-throw-poison-sand',
    '毒龙砂的毒伤、施毒与固定伤害',
    { team: 80, units, exp: 23, cash: 8 },
    random.seed,
    [
      mechanismMember(hero, 150, 50, 400, 900, 6),
      mechanismMember('wu-hou', 150, 900, 400, 500, 6),
      mechanismMember(anu, 150, 900, 400, 150, 6),
    ],
    bagWith('157'),
  )
  const [white, zombie] = units
  const thrown = throwAt(hero, '157', null)
  const finishWhite = attackAt(1, 'wu-hou', white.id)
  const finishZombie = attackAt(1, anu, zombie.id)
  // 0x42: poison resist 10/9 -> 0/41; 0x28: sorcery 10/0 -> resist/20 entry damage.
  // 0x21 deals another 55 to each slot, giving one displayed total per target.
  step(
    thrown,
    (state) => {
      state.inventory = []
      state.enemies[0].hp = 245
      state.enemies[1].hp = 214
      state.enemies[1].poisons = [553]
    },
    { enemyDamage: [55, 116] },
  )
  step(finishWhite, finishSlot(0), { rawDamage: 2133 })
  step(finishZombie, finishSlot(1), { rawDamage: 938 })
  const scenario = complete(
    [thrown, finishWhite, finishZombie],
    [
      queueDraw(1, 'enemy', 0, 42),
      queueDraw(1, 'enemy', 1, 42),
      queueDraw(1, 'player', 0, 903),
      queueDraw(1, 'player', 1, 509),
      queueDraw(1, 'player', 2, 150),
      spellVariance(0),
      spellVariance(1),
      poisonResistance(0),
      poisonResistance(1),
      ...anuStrike,
      ...anuStrike,
    ],
    [150, 150, 150],
  )
  return {
    ...scenario,
    sounds: [throwSounds(9, 313), playerAttackSounds(38, 2, 254), playerAttackSounds(40, 4, 184)],
  }
}

function defineSingleItemThrow({ id, title, itemId, damage, poisonId, healing = 0 }) {
  const worm = mechanismEnemies.worm
  const { step, complete } = mechanismScenario(
    id,
    title,
    worm,
    2,
    [
      { ...mechanismMember(hero, 150, 50, 400, 900, 6), hp: healing ? 10 : 150 },
      mechanismMember(anu, 150, 900, 400, 150, 6),
    ],
    bagWith(itemId),
  )
  const thrown = throwAt(hero, itemId, worm.id)
  const finish = attackAt(1, anu, worm.id)
  step(
    thrown,
    (state) => {
      state.inventory = []
      state.enemies[0].hp -= damage
      if (poisonId !== undefined) state.enemies[0].poisons = [poisonId]
      state.players[0].hp += healing
    },
    { enemyDamage: [damage] },
  )
  step(finish, finishEnemy, { rawDamage: poisonId === undefined ? 941 : 925 })
  const scenario = complete(
    [thrown, finish],
    [
      queueDraw(1, 'enemy', 0, 54),
      queueDraw(1, 'player', 0, healing ? 451 : 903),
      queueDraw(1, 'player', 1, 150),
      spellVariance(0),
      ...(poisonId === undefined ? [] : [poisonResistance(0)]),
      ...anuStrike,
    ],
    [150, 150],
  )
  scenario.expected.throwRecovery = { actionIndex: 0, slot: 0, targetSlot: 0, damage }
  if (healing) {
    Object.assign(scenario.expected.throwRecovery, {
      casterHeal: healing,
      restFrame: 0,
      entryFrame: 1,
    })
  }
  scenario.expected.throwWindupMs = 440
  return {
    ...scenario,
    sounds: [throwSounds(9, 157), playerAttackSounds(40, 4, 216)],
  }
}

function defineSingleMpItem() {
  const { lantern } = mechanismEnemies
  const { step, complete } = mechanismScenario(
    'item-single-mp',
    '鼠儿果单体回气',
    lantern,
    4,
    [
      { ...mechanismMember(hero, 150, 50, 400, 200, 6), mp: 50 },
      mechanismMember(anu, 150, 900, 400, 150, 6),
    ],
    bagWith('99', '104'),
  )
  const use = itemAt(1, hero, '104', hero)
  const finish = attackAt(1, anu, lantern.id)
  step(use, (state) => {
    state.players[0].mp = 86
    state.inventory = bagWith('99')
  })
  step(finish, finishEnemy, { rawDamage: 986 })
  const scenario = complete(
    [use, finish],
    [
      queueDraw(1, 'enemy', 0, 21),
      queueDraw(1, 'player', 0, 609),
      queueDraw(1, 'player', 1, 150),
      ...anuStrike,
    ],
    [150, 150],
  )
  scenario.expected.itemFeedback = {
    actionIndex: 0,
    numbers: [{ slot: 0, value: 36, tone: 'cyan' }],
    glowSlots: [0],
  }
  return { ...scenario, sounds: [itemSound, playerAttackSounds(40, 4, 32)] }
}

function defineRevivalItem() {
  const { lantern } = mechanismEnemies
  const { step, round, complete } = mechanismScenario(
    'item-revival-after-knockout',
    '还魂香复活被灯笼击倒的队员',
    lantern,
    4,
    [
      { ...mechanismMember(hero, 150, 250, 0, 0, 6), hp: 30 },
      { ...mechanismMember(linger, 150, 50, 400, 40, 6), statuses: fairySwordStatus },
      mechanismMember(anu, 150, 900, 400, 40, 6),
    ],
    bagWith('95'),
  )
  const guards = [hero, linger, anu].map((id) => defendAt(1, id))
  const revive = itemAt(2, linger, '95', hero)
  const finish = attackAt(2, anu, lantern.id)
  step(guards[1], keepState, defense)
  step(guards[2], keepState, defense)
  step(
    { turn: 1, actorId: lantern.id, actorSide: 'enemy', kind: 'attack', targetId: hero },
    ({ players }) => {
      players[0].hp = 0
    },
    { rawDamage: 30, guard: { before: false, after: false } },
  )
  round(1)
  // 0x22 uses floor(max HP / 10); Game begins this case with the eventual target alive.
  step(revive, (state) => {
    state.players[0].hp = 15
    state.inventory = []
  })
  step(finish, finishEnemy, { rawDamage: 990 })
  const scenario = complete(
    [...guards, revive, finish],
    [
      queueDraw(1, 'enemy', 0, 21),
      queueDraw(1, 'player', 0, 15),
      queueDraw(1, 'player', 1, 230),
      queueDraw(1, 'player', 2, 200),
      ...enemyPhysicalDraws.map((purpose) => ({ purpose })),
      queueDraw(2, 'enemy', 0, 21),
      queueDraw(2, 'player', 1, 138),
      queueDraw(2, 'player', 2, 40),
      ...anuStrike,
    ],
    [82, 150, 150],
  )
  scenario.expected.playerCasualties = [
    { actionIndex: 2, recoveryFrame: 2, soundKind: 'player-death', survivorTurn: 2 },
  ]
  scenario.expected.itemFeedback = {
    actionIndex: 3,
    numbers: [{ slot: 0, value: 15, tone: 'yellow', restFrame: 1 }],
    glowSlots: [0],
  }
  return {
    ...scenario,
    sounds: [
      [],
      [],
      [...enemyAttackSounds(50, 352), ['player-death', 23]],
      itemSound,
      playerAttackSounds(40, 4, 32),
    ],
  }
}

const singleThrows = [
  {
    id: 'item-throw-corpse-meat',
    title: '尸腐肉投掷与即时毒伤',
    itemId: '116',
    damage: 12,
    poisonId: 552,
  },
  { id: 'item-throw-current-hp', title: '无影毒按当前血量扣血', itemId: '137', damage: 156 },
  {
    id: 'item-throw-drain',
    title: '吸星锁伤害与回血同帧',
    itemId: '158',
    damage: 180,
    healing: 140,
  },
]

export function itemScenarios() {
  return [
    defineGroupItemThrow(),
    defineSaltThrow(),
    defineMixedThrow(),
    ...singleThrows.map(defineSingleItemThrow),
    defineSingleMpItem(),
    defineRevivalItem(),
  ]
}
