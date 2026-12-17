import { enemyAttackSounds, itemSound, playerAttackSounds } from './battle-scenario-audio.mjs'
import {
  anu,
  attackAt,
  bagWith,
  defendAt,
  defense,
  draws,
  finishEnemy,
  hero,
  heroStrikeDraws,
  itemAt,
  keepState,
  mechanismEnemies,
  mechanismMember,
  mechanismScenario,
  passAt,
  queueDraw,
} from './battle-scenario-builder.mjs'
import { enemyCastSources } from './battle-scenario-effects.mjs'

function defineDualSickleWeasel() {
  const enemy = mechanismEnemies.weasel
  const { step, round, complete } = mechanismScenario(
    'dual-sickle-weasel',
    '镰刀鼬双动，先弦月斩再普攻',
    enemy,
    64,
    [mechanismMember(hero, 400, 900, 100, 150)],
  )
  const defend = defendAt(1, hero)
  const attack = attackAt(2, hero, enemy.id)
  step(defend, keepState, defense)
  const enemyAction = { turn: 1, actorId: enemy.id, actorSide: 'enemy', targetId: hero }
  // CLASSIC selects a singleton without a draw. Seed64 then yields magic 94 and physical 44.
  step({ ...enemyAction, kind: 'cast', skillId: '339' }, ({ players }) => {
    players[0].hp = 306
  })
  step(
    { ...enemyAction, kind: 'attack' },
    ({ players }) => {
      players[0].hp = 262
    },
    { rawDamage: 44, guard: { before: true, after: true } },
  )
  round(1)
  step(attack, finishEnemy, { rawDamage: 865 })
  return complete(
    [defend, attack],
    [
      queueDraw(1, 'enemy', 0, 122),
      queueDraw(1, 'enemy', 0, 122, true),
      queueDraw(1, 'player', 0, 765),
      ...draws('enemy-magic-choice', 'enemy-magic-block', 'enemy-magic-damage-float'),
      ...draws(
        'enemy-magic-choice',
        'enemy-block',
        'enemy-attack-bonus',
        'enemy-damage-bonus',
        'enemy-equivalent-item',
      ),
      queueDraw(2, 'enemy', 0, 122),
      queueDraw(2, 'enemy', 0, 122, true),
      queueDraw(2, 'player', 0, 153),
      ...draws(
        'strike-bonus',
        'strike-critical',
        'strike-hero-critical',
        'strike-variance',
        'attack-growth',
      ),
    ],
    [332],
  )
}

// Reuse the same party and opening guard across casters. Targets and damage vary.
function startEnemyCastTrial(id, title, enemy) {
  const { step, complete } = mechanismScenario(id, title, enemy, 4, [
    mechanismMember(hero, 800, 120, 400, 120, 9),
    mechanismMember(anu, 800, 6000, 400, 40, 9),
  ])
  const defend = defendAt(1, hero)
  step(defend, keepState, defense)
  return { step, complete, defend, attack: attackAt(1, anu, enemy.id) }
}

function defineEnemyAreaMagic(key, title, speed, damage, strike) {
  const enemy = mechanismEnemies[key]
  const source = enemyCastSources[enemy.object]
  const { step, complete, defend, attack } = startEnemyCastTrial(`enemy-magic-${key}`, title, enemy)
  step(
    {
      turn: 1,
      actorId: enemy.id,
      actorSide: 'enemy',
      kind: 'cast',
      skillId: source.skillId,
      targetId: null,
      targetSide: 'player',
    },
    ({ players }) => {
      for (const player of players) player.hp -= damage[player.slot]
    },
    { spellGuards: [1] },
  )
  step(attack, finishEnemy, { rawDamage: strike })
  return complete(
    [defend, attack],
    [
      queueDraw(1, 'enemy', 0, speed),
      queueDraw(1, 'player', 0, 615),
      queueDraw(1, 'player', 1, 40),
      ...draws(
        'enemy-target',
        'enemy-magic-choice',
        'enemy-magic-block',
        'enemy-magic-block',
        'enemy-magic-damage-float',
        'enemy-magic-damage-float',
        'strike-bonus',
        'strike-critical',
        'strike-variance',
        'attack-growth',
      ),
    ],
    damage.map((amount) => 800 - amount + Math.floor(amount / 2)),
  )
}

function defineEnemyPoisonMagic() {
  const enemy = mechanismEnemies.poisonCaster
  const { step, complete, defend, attack } = startEnemyCastTrial(
    'enemy-magic-poison',
    '小巫师咒蛇先发瘴毒再结算法术伤害',
    enemy,
  )
  // Seed 4 gives target 0, cast 2, no auto-defend and successful 0x29.
  // The poison entry deducts 20, then 166 + floor((342 - 409×0.6 + 0.5)/4)
  // goes through the baseline 100 poison resistance and active defense, for 95.
  step(
    {
      turn: 1,
      actorId: enemy.id,
      actorSide: 'enemy',
      kind: 'cast',
      skillId: '376',
      targetId: hero,
    },
    ({ players }) => {
      players[0].hp = 685
      players[0].poisons = [553]
    },
  )
  step(attack, finishEnemy, { rawDamage: 6450 })
  return complete(
    [defend, attack],
    [
      queueDraw(1, 'enemy', 0, 156),
      queueDraw(1, 'player', 0, 615),
      queueDraw(1, 'player', 1, 40),
      ...draws(
        'enemy-target',
        'enemy-magic-choice',
        'enemy-magic-block',
        'player-poison-resistance',
        'enemy-magic-damage-float',
        'strike-bonus',
        'strike-critical',
        'strike-variance',
        'attack-growth',
      ),
    ],
    [742, 800],
  )
}

function defineEnemySleep({ cleansed }) {
  const enemy = mechanismEnemies.tree
  const { step, round, complete } = mechanismScenario(
    cleansed ? 'sleep-cleanse' : 'enemy-sleep',
    cleansed ? '灵心符解除回梦后的睡眠' : '半人树妖回梦，睡眠衰减与跳过行动',
    enemy,
    4,
    [mechanismMember(hero, 150, 250, 400, 900, 6), mechanismMember(anu, 150, 900, 400, 500, 6)],
    cleansed ? bagWith('65') : [],
  )
  const defendHero = defendAt(1, hero)
  const defendAnu = defendAt(1, anu)
  const nextAction = cleansed ? itemAt(2, anu, '65', hero) : defendAt(2, anu)
  const attack = attackAt(3, anu, enemy.id)
  const lastDefend = defendAt(3, hero)
  step(defendHero, keepState, defense)
  step(defendAnu, keepState, defense)
  const enemyAction = { actorId: enemy.id, actorSide: 'enemy' }
  // Seed4 rolls 8 against the enemy script's strict <70. Its real effect is sleep3 plus HP−1.
  step({ ...enemyAction, turn: 1, kind: 'cast', skillId: '303', targetId: hero }, ({ players }) => {
    players[0].hp = 149
    players[0].statuses.sleep = 3
  })
  round(1, ({ players }) => {
    players[0].statuses.sleep = 2
  })
  if (cleansed) {
    step(nextAction, (state) => {
      delete state.players[0].statuses.sleep
      state.inventory = []
    })
  } else step(nextAction, keepState, defense)
  step(
    { ...enemyAction, turn: 2, kind: 'attack', targetId: anu },
    ({ players }) => {
      players[1].hp = 149
    },
    { rawDamage: 1, guard: { before: !cleansed, after: !cleansed } },
  )
  if (cleansed) {
    // No second-round command is offered to the sleeping player. Once cleansed,
    // their already queued action resolves as an ordinary attack.
    step(
      attackAt(2, hero, enemy.id),
      ({ enemies }) => {
        enemies[0].hp -= 144
      },
      { rawDamage: 144, autoAttackAfterCleanse: true },
    )
    round(2)
    step(lastDefend, keepState, defense)
  } else {
    step(passAt(2, hero))
    round(2, ({ players }) => {
      players[0].statuses.sleep = 1
    })
  }
  step(attack, finishEnemy, { rawDamage: cleansed ? 908 : 925 })
  const scenario = complete(
    [defendHero, defendAnu, nextAction, ...(cleansed ? [lastDefend] : []), attack],
    [
      queueDraw(1, 'enemy', 0, 114),
      queueDraw(1, 'player', 0, 4515),
      queueDraw(1, 'player', 1, 2500),
      ...draws('enemy-target', 'enemy-magic-choice', 'enemy-magic-block', 'battle-script-chance'),
      queueDraw(2, 'enemy', 0, 114),
      queueDraw(2, 'player', 1, cleansed ? 1500 : 2500),
      ...draws(
        'enemy-target',
        'enemy-magic-choice',
        'enemy-block',
        'enemy-attack-bonus',
        'enemy-damage-bonus',
        'enemy-equivalent-item',
      ),
      ...(cleansed ? draws(...heroStrikeDraws) : []),
      queueDraw(3, 'enemy', 0, 114),
      ...(cleansed ? [queueDraw(3, 'player', 0, 4515)] : []),
      queueDraw(3, 'player', 1, 500),
      ...draws('strike-bonus', 'strike-critical', 'strike-variance', 'attack-growth'),
    ],
    [cleansed ? 150 : 149, 149],
  )
  if (!cleansed) return scenario
  return {
    ...scenario,
    sounds: [
      [],
      [],
      [['spell-effect', 169]],
      itemSound,
      enemyAttackSounds(265, 92),
      [
        ['player-windup', 37],
        ['player-weapon', 1],
      ],
      [],
      playerAttackSounds(40, 4, 185),
    ],
  }
}

function defineEquivalentPoison() {
  const enemy = mechanismEnemies.worm
  const { step, round, complete } = mechanismScenario(
    'equivalent-poison',
    '血口虫附带赤毒，回合扣血与雄黄解毒',
    enemy,
    72,
    [mechanismMember(hero, 150, 450, 250, 900)],
    [{ itemId: '87', count: 2 }],
  )
  const defend = defendAt(1, hero)
  const antidote = itemAt(2, hero, '87', hero)
  const attack = attackAt(3, hero, enemy.id)
  const enemyAttack = { actorId: enemy.id, actorSide: 'enemy', kind: 'attack', targetId: hero }
  const physicalDraws = draws(
    'enemy-block',
    'enemy-attack-bonus',
    'enemy-damage-bonus',
    'enemy-equivalent-item',
  )
  step(defend, keepState, defense)
  step(
    { ...enemyAttack, turn: 1 },
    ({ players }) => {
      players[0].hp = 142
      players[0].poisons = [551]
    },
    { rawDamage: 1, effectiveHpLoss: 8, guard: { before: true, after: true } },
  )
  round(1, ({ players }) => {
    players[0].hp = 135
  })
  step(antidote, ({ players, inventory }) => {
    delete players[0].poisons
    inventory[0].count = 1
  })
  step(
    { ...enemyAttack, turn: 2 },
    ({ players }) => {
      players[0].hp = 134
    },
    { rawDamage: 1 },
  )
  round(2)
  step(attack, finishEnemy, { rawDamage: 407 })
  // The first hit rolls equivalent rate 4, then resistance 83 and 92. The second rolls rate 7.
  const scenario = complete(
    [defend, antidote, attack],
    [
      queueDraw(1, 'enemy', 0, 54),
      queueDraw(1, 'player', 0, 4515),
      ...physicalDraws,
      ...draws('enemy-equivalent-poison-resist', 'player-poison-resistance'),
      queueDraw(2, 'enemy', 0, 54),
      queueDraw(2, 'player', 0, 2709),
      ...physicalDraws,
      queueDraw(3, 'enemy', 0, 54),
      queueDraw(3, 'player', 0, 903),
      ...draws(
        'strike-bonus',
        'strike-critical',
        'strike-hero-critical',
        'strike-variance',
        'attack-growth',
      ),
    ],
    [142],
  )
  // Original UI frame 48 and palette 0. The opaque palette-zero pixel differs from both holes.
  scenario.portraitProbe = {
    slot: 0,
    points: [
      { x: 12, y: 14 },
      { x: 20, y: 14 },
      { x: 24, y: 14 },
      { x: 16, y: 8 },
      { x: 0, y: 0 },
      { x: 33, y: 18 },
    ],
  }
  const normal = [[203, 146, 121], [174, 101, 77], [113, 52, 32], [0, 0, 0], null, null]
  scenario.expected.portraitSize = [36, 35]
  scenario.expected.portraitSamples = [
    { turn: 1, hp: 150, rgbs: normal },
    { turn: 2, hp: 135, rgbs: [[178, 56, 44], [121, 16, 12], [69, 0, 0], [52, 0, 0], null, null] },
    { turn: 3, hp: 134, rgbs: normal },
  ]
  scenario.expected.defendRecovery = {
    actionIndex: 1,
    hitFrame: 4,
    guardFrame: 3,
    idleFrame: 0,
    // CLASSIC dispatches one action per 40 ms tick (battle.h:28-29, fight.c:1710-1769).
    // Allow render sampling around each queue tick and one tick around the 320 ms attack.
    cadenceMs: { commandToGuard: [20, 65], guardToEnemy: [20, 65], enemyToDamage: [280, 360] },
  }
  return scenario
}

function defineAutomaticBlock() {
  const enemy = mechanismEnemies.worm
  const { step, complete } = mechanismScenario(
    'automatic-block',
    '血口虫先出手，李逍遥自动格挡',
    enemy,
    11,
    [mechanismMember(hero, 150, 450, 250, 1)],
  )
  const attack = attackAt(1, hero, enemy.id)
  step(
    { turn: 1, actorId: enemy.id, actorSide: 'enemy', kind: 'attack', targetId: hero },
    keepState,
    { rawDamage: 0, blocked: true, guard: { before: false, after: false } },
  )
  // The equipped attack is 452 against defense 82 and resistance 2. Seed 11 gives 391 damage.
  step(attack, finishEnemy, { rawDamage: 391 })
  const scenario = complete(
    [attack],
    [
      queueDraw(1, 'enemy', 0, 54),
      queueDraw(1, 'player', 0, 4),
      // The third mulberry32 draw lands exactly on the CLASSIC block threshold of 10.
      { purpose: 'enemy-block', value: 0.6081185641232878 },
      ...draws(
        'strike-bonus',
        'strike-critical',
        'strike-hero-critical',
        'strike-variance',
        'attack-growth',
      ),
    ],
    [151],
  )
  scenario.expected.automaticBlock = { actionIndex: 0, guardFrame: 3, idleFrame: 0 }
  return scenario
}

export function enemyScenarios() {
  return [
    defineDualSickleWeasel(),
    // Seed 4 rolls target 0, cast 2, then group auto-defend only on slot 1.
    defineEnemyAreaMagic('all', '黑衣道众旋风咒三点与 FIRE 循环', 108, [30, 30], 6210),
    defineEnemyAreaMagic('whole', '芒刺鬼血魔神功延迟切姿', 102, [71, 70], 6206),
    defineEnemyAreaMagic('field', '海螺女狂风术前摇与效果静音', 123, [101, 99], 2478),
    defineEnemyPoisonMagic(),
    defineEnemySleep({ cleansed: false }),
    defineEnemySleep({ cleansed: true }),
    defineEquivalentPoison(),
    defineAutomaticBlock(),
  ]
}
