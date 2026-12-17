import { soundAsset } from './battle-scenario-audio.mjs'
import {
  anu,
  attackAt,
  defendAt,
  defense,
  draws,
  enemyPhysicalDraws,
  fairySwordStatus,
  finishEnemy,
  hero,
  heroStrikeDraws,
  keepState,
  linger,
  mechanismEnemies,
  mechanismMember,
  mechanismScenario,
  queueDraw,
} from './battle-scenario-builder.mjs'

function definePlayerCasualties() {
  const enemy = mechanismEnemies.lantern
  const { step, round, complete } = mechanismScenario(
    'lantern-player-casualty',
    '灯笼物攻后濒死、阵亡与队友续战',
    enemy,
    6,
    [mechanismMember(hero, 40, 250, 0, 0), mechanismMember(anu, 150, 900, 400, 1)],
  )
  const guard = { before: false, after: true }
  const firstDefend = { turn: 1, actorId: hero, kind: 'defend', targetId: null }
  const allyDefend = { ...firstDefend, actorId: anu }
  const secondDefend = { ...firstDefend, turn: 2 }
  const allyAttack = { turn: 2, actorId: anu, kind: 'attack', targetId: enemy.id }
  const enemyAttack = {
    turn: 1,
    actorId: enemy.id,
    actorSide: 'enemy',
    kind: 'attack',
    targetId: hero,
  }
  // Equipped defense 9, CLASSIC enemy attack 42, seed 6 adds zero to both damage rolls.
  // The first 35 damage leaves 5 HP below the 8 HP dying threshold. The next hit is clamped to 5.
  step(
    enemyAttack,
    ({ players }) => {
      players[0].hp = 5
    },
    { rawDamage: 35 },
  )
  step(firstDefend, keepState, { guard })
  step(allyDefend, keepState, { guard })
  round(1)
  step(
    { ...enemyAttack, turn: 2 },
    ({ players }) => {
      players[0].hp = 0
    },
    { rawDamage: 5 },
  )
  // The fallen hero's selected defense is skipped. Anu has 950 attack and deals 976 before clamping.
  step(allyAttack, finishEnemy, { rawDamage: 976 })
  const enemyAttackDraws = draws(
    'enemy-target',
    'enemy-block',
    'enemy-attack-bonus',
    'enemy-damage-bonus',
    'enemy-equivalent-item',
  )
  const scenario = complete(
    [firstDefend, allyDefend, secondDefend, allyAttack],
    [
      queueDraw(1, 'enemy', 0, 21),
      queueDraw(1, 'player', 0, 15),
      queueDraw(1, 'player', 1, 5),
      ...enemyAttackDraws,
      queueDraw(2, 'enemy', 0, 21),
      queueDraw(2, 'player', 0, 7),
      queueDraw(2, 'player', 1, 1),
      ...enemyAttackDraws,
      ...draws('strike-bonus', 'strike-critical', 'strike-variance', 'attack-growth'),
    ],
    [20, 150],
  )
  scenario.expected.playerCasualties = [
    { actionIndex: 0, recoveryFrame: 1, soundKind: 'player-dying' },
    { actionIndex: 3, recoveryFrame: 2, soundKind: 'player-death' },
  ]
  return scenario
}

function defineCasualtyDialogue() {
  const enemy = mechanismEnemies.lantern
  const { step, round, complete } = mechanismScenario(
    'casualty-dialogue',
    '赵灵儿濒死对白及李逍遥的援护者阵亡对白',
    enemy,
    6,
    [
      { ...mechanismMember(linger, 24, 0, 0, 0), statuses: fairySwordStatus },
      { ...mechanismMember(hero, 100, 900, 400, 0), maxHP: 150 },
    ],
  )
  const firstDefend = defendAt(1, linger)
  const allyDefend = defendAt(1, hero)
  const secondDefend = defendAt(2, linger)
  const allyAttack = attackAt(2, hero, enemy.id)
  const strike = { ...attackAt(1, enemy.id, linger), actorSide: 'enemy' }
  step(firstDefend, keepState, defense)
  // DEF13 and active defense halve the attacker outcome to 21. The first script roll is 98.
  step(
    strike,
    ({ players }) => {
      players[0].hp = 3
    },
    { rawDamage: 21, guard: { before: true, after: true } },
  )
  step(allyDefend, keepState, defense)
  round(1)
  step(
    { ...strike, turn: 2 },
    ({ players }) => {
      players[0].hp = 0
    },
    { rawDamage: 3 },
  )
  // The real 43448 branch applies the heal only after its two pages have completed.
  step(allyAttack, finishEnemy, {
    rawDamage: 1035,
    prepare: ({ players }) => {
      players[1].hp = 150
    },
  })
  const scenario = complete(
    [firstDefend, allyDefend, secondDefend, allyAttack],
    [
      queueDraw(1, 'enemy', 0, 21),
      queueDraw(1, 'player', 0, 30),
      queueDraw(1, 'player', 1, 15),
      ...draws(...enemyPhysicalDraws, 'battle-script-chance'),
      queueDraw(2, 'enemy', 0, 21),
      queueDraw(2, 'player', 0, 15),
      queueDraw(2, 'player', 1, 3),
      ...draws(
        ...enemyPhysicalDraws,
        'battle-script-chance',
        'battle-script-chance',
        'battle-script-chance',
        ...heroStrikeDraws,
      ),
    ],
    [12, 150],
  )
  const autoPage = (slot, portraitId, holdMs, lines) => ({
    slot,
    lines,
    portraitId,
    advance: 'auto',
    holdMs,
  })
  scenario.expected.casualtyDialogue = [
    {
      actionIndex: 1,
      nextActionIndex: 2,
      pages: [
        autoPage('bottom', 2, 685, ['灵儿～你还好吧？']),
        autoPage('top', 15, 685, ['我．．我没事．', '这点伤．．我还捱得了']),
      ],
    },
    {
      actionIndex: 3,
      nextActionIndex: 4,
      pages: [
        autoPage('bottom', 5, 685, ['　　啊～！']),
        autoPage('narration', null, 1400, ['李逍遥怒火燃烧，体力恢复']),
      ],
    },
  ]
  scenario.expected.casualtyEffects = [
    {
      afterActionIndex: 3,
      targetId: hero,
      before: { hp: 100, attack: 902 },
      after: { hp: 150, attack: 947 },
    },
  ]
  return scenario
}

function defineEnemyMagicCasualty({
  id,
  title,
  hp,
  maxHP,
  remaining,
  recovered,
  damage,
  recoveryFrame,
  soundKind,
}) {
  const enemy = mechanismEnemies.caster
  const { step, complete } = mechanismScenario(id, title, enemy, 6, [
    { ...mechanismMember(hero, hp, 250, 0, 0), maxHP },
    mechanismMember(anu, 150, 2200, 700, 1),
  ])
  const defend = defendAt(1, hero)
  const allyAttack = attackAt(1, anu, enemy.id)
  // CLASSIC player +100 baseline resistance, field7 thunder resistance −2 and spell guard /2.
  step(
    {
      turn: 1,
      actorId: enemy.id,
      actorSide: 'enemy',
      kind: 'cast',
      skillId: '316',
      targetId: hero,
    },
    ({ players }) => {
      players[0].hp = remaining
    },
    { spellGuards: [0] },
  )
  if (remaining > 0) step(defend, keepState, defense)
  step(allyAttack, finishEnemy, { rawDamage: 2225 })
  const scenario = complete(
    [defend, allyAttack],
    [
      queueDraw(1, 'enemy', 0, 91),
      queueDraw(1, 'player', 0, 15),
      queueDraw(1, 'player', 1, 1),
      ...draws(
        'enemy-target',
        'enemy-magic-choice',
        'enemy-magic-block',
        'enemy-magic-damage-float',
        'strike-bonus',
        'strike-critical',
        'strike-variance',
        'attack-growth',
      ),
    ],
    [recovered, 150],
  )
  scenario.expected.magicCasualties = [
    {
      actionIndex: 0,
      targetId: hero,
      damage,
      recoveryFrame,
      soundKind,
    },
  ]
  return scenario
}

function definePoisonCasualties() {
  const enemy = mechanismEnemies.worm
  const { step, round, complete } = mechanismScenario(
    'round-end-poison-casualties',
    '赤毒回合末濒死、阵亡和继续战斗',
    enemy,
    50,
    [
      { ...mechanismMember(linger, 19, 0, 250, 900), maxHP: 50, statuses: fairySwordStatus },
      mechanismMember(hero, 150, 900, 400, 500),
    ],
  )
  const first = [defendAt(1, linger), defendAt(1, hero)]
  const second = [defendAt(2, linger), defendAt(2, hero)]
  const third = attackAt(3, hero, enemy.id)
  const strike = { ...attackAt(1, enemy.id, linger), actorSide: 'enemy' }
  const poisonHit = { rawDamage: 1, effectiveHpLoss: 8, guard: { before: true, after: true } }
  step(first[0], keepState, defense)
  step(first[1], keepState, defense)
  step(strike, ({ players }) => Object.assign(players[0], { hp: 11, poisons: [551] }), poisonHit)
  round(1, ({ players }) => {
    players[0].hp = 4
  })
  step(second[1], keepState, defense)
  step(second[0], keepState, defense)
  step(
    { ...strike, turn: 2, targetId: hero },
    ({ players }) => {
      Object.assign(players[1], { hp: 142, poisons: [551] })
    },
    poisonHit,
  )
  round(2, ({ players }) => {
    players[0].hp = 0
    players[1].hp = 135
  })
  step(third, finishEnemy, { rawDamage: 887 })
  const poisonDraws = [
    ...enemyPhysicalDraws,
    'enemy-equivalent-poison-resist',
    'player-poison-resistance',
  ]
  const scenario = complete(
    [...first, ...second, third],
    [
      queueDraw(1, 'enemy', 0, 54),
      queueDraw(1, 'player', 0, 4530),
      queueDraw(1, 'player', 1, 2515),
      ...draws(...poisonDraws),
      queueDraw(2, 'enemy', 0, 54),
      queueDraw(2, 'player', 0, 2265),
      queueDraw(2, 'player', 1, 2515),
      ...draws(...poisonDraws),
      queueDraw(3, 'enemy', 0, 54),
      queueDraw(3, 'player', 1, 503),
      ...draws(...heroStrikeDraws),
    ],
    [25, 142],
  )
  const forbiddenSounds = [20, 24].map(soundAsset)
  scenario.expected.poisonCasualties = [
    { turn: 1, targetId: linger, damage: 7, holdFrame: 3, recoveryFrame: 1, forbiddenSounds },
    { turn: 2, targetId: linger, damage: 4, holdFrame: 1, recoveryFrame: 2, forbiddenSounds },
  ]
  return scenario
}

export function casualtyScenarios() {
  return [
    definePlayerCasualties(),
    defineCasualtyDialogue(),
    defineEnemyMagicCasualty({
      id: 'thunder-dying',
      title: '雷咒后濒死与队友续战',
      hp: 85,
      maxHP: 150,
      remaining: 27,
      recovered: 88,
      damage: 58,
      recoveryFrame: 1,
      soundKind: 'player-dying',
    }),
    defineEnemyMagicCasualty({
      id: 'thunder-death',
      title: '雷咒后阵亡与队友续战',
      hp: 24,
      maxHP: 60,
      remaining: 0,
      recovered: 30,
      damage: 24,
      recoveryFrame: 2,
      soundKind: 'player-death',
    }),
    definePoisonCasualties(),
  ]
}
