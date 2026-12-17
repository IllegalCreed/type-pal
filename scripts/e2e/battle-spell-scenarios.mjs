import { enemyAttackSounds, playerAttackSounds } from './battle-scenario-audio.mjs'
import {
  anu,
  anuStrike,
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
  passAt,
  queueDraw,
  spellVariance,
} from './battle-scenario-builder.mjs'
import { playerElements } from './battle-scenario-effects.mjs'

const ghoul = { id: 'ghoul', object: 407, hp: 450 }

const castAt = (turn, actorId, skillId, targetId) => ({
  turn,
  actorId,
  kind: 'cast',
  skillId,
  targetId,
  ...(targetId === null ? { targetSide: 'enemy' } : {}),
})

const enemyAttackAt = (turn, actorId, targetId) => ({
  ...attackAt(turn, actorId, targetId),
  actorSide: 'enemy',
})

function definePlayerElement([id, title, skill, mp, , , sound, damage], seed = 50) {
  const worm = mechanismEnemies.worm
  const [magic, finish] = [castAt(1, linger, skill, worm.id), attackAt(1, anu, worm.id)]
  const { step, complete } = mechanismScenario(`player-spell-${id}`, title, worm, seed, [
    {
      ...mechanismMember(linger, 150, 0, 0, 900),
      magic: 200,
      skills: [skill],
      statuses: fairySwordStatus,
    },
    mechanismMember(anu, 150, 2200, 700, 150),
  ])
  const orderProbe = seed === 6
  step(
    magic,
    ({ enemies, players }) => {
      players[0].mp -= mp
      enemies[0].hp -= damage
    },
    { enemyDamage: [damage], growth: { maxMP: orderProbe ? 3 : 2, magicAttack: 1 } },
  )
  step(finish, finishEnemy, { rawDamage: orderProbe ? 7309 : 2255 })
  const scenario = complete(
    [magic, finish],
    [
      queueDraw(1, 'enemy', 0, 54),
      queueDraw(1, 'player', 0, 906),
      queueDraw(1, 'player', 1, 150),
      spellVariance(0),
      ...draws('cast-growth'),
      ...anuStrike,
    ],
    [150, 150],
  )
  scenario.expected.playerCastRecovery = 0
  return {
    ...scenario,
    sounds: [
      [
        ['cast-windup', 10],
        ['spell-effect', sound],
      ],
      playerAttackSounds(orderProbe ? 8 : 40, 4, 216),
    ],
  }
}

function definePlayerAreaMagic() {
  const units = Array.from({ length: 3 }, (_, slot) => ({
    ...mechanismEnemies.worm,
    id: `bloodworm-${slot}`,
  }))
  const enemy = { team: 116, units, exp: 42, cash: 27 }
  const [wind, bees] = [castAt(1, linger, '313', null), castAt(1, anu, '353', null)]
  const { step, complete } = mechanismScenario('player-spell-group', '旋风咒与御蜂术', enemy, 2, [
    {
      ...mechanismMember(linger, 150, 0, 0, 900, 7),
      magic: 200,
      skills: ['313'],
      statuses: fairySwordStatus,
    },
    { ...mechanismMember(anu, 150, 2200, 700, 150), skills: ['353'] },
  ])
  const windDamage = [115, 114, 113]
  step(
    wind,
    ({ enemies, players }) => {
      players[0].mp -= 11
      for (const [slot, damage] of windDamage.entries()) enemies[slot].hp -= damage
    },
    { enemyDamage: windDamage, growth: { maxMP: 3, magicAttack: 1 } },
  )
  step(
    bees,
    ({ enemies, players }) => {
      players[1].mp -= 18
      for (const unit of enemies.filter(Boolean)) Object.assign(unit, { hp: 0, alive: false })
    },
    { enemyDamage: [346, 354, 348], growth: { maxMP: 2, magicAttack: 1 } },
  )
  const scenario = complete(
    [wind, bees],
    [
      ...units.map((_, slot) => queueDraw(1, 'enemy', slot, 54)),
      queueDraw(1, 'player', 0, 906),
      queueDraw(1, 'player', 1, 150),
      ...units.map((_, slot) => spellVariance(slot)),
      ...draws('cast-growth'),
      ...units.map((_, slot) => spellVariance(slot)),
      ...draws('cast-growth'),
    ],
    [150, 150],
  )
  scenario.expected.playerCastRecovery = 0
  return {
    ...scenario,
    sounds: [
      [
        ['cast-windup', 10],
        ['spell-effect', 102],
      ],
      [
        ['cast-windup', 12],
        ['spell-effect', 133],
        ...units.map(({ id }) => ['enemy-death', 216, id]),
      ],
    ],
  }
}

function defineCooperativeMagic() {
  const worm = mechanismEnemies.worm
  const { step, round, complete } = mechanismScenario(
    'player-cooperative-magic',
    '爆炸合击',
    worm,
    6,
    [
      { ...mechanismMember(linger, 150, 0, 400, 900, 6), magic: 200, statuses: fairySwordStatus },
      mechanismMember(anu, 150, 250, 400, 150, 6),
    ],
  )
  const coop = { turn: 1, actorId: linger, kind: 'coop', skillId: '381', targetId: worm.id }
  const defend = defendAt(2, linger)
  const finish = attackAt(2, anu, worm.id)
  step(
    coop,
    ({ enemies, players }) => {
      for (const player of players) player.hp -= 10
      enemies[0].hp -= 161
    },
    { enemyDamage: [161], suppressPlayerDamageNumbers: true },
  )
  step(passAt(1, anu))
  step(
    enemyAttackAt(1, worm.id, anu),
    ({ players }) => {
      players[1].hp--
    },
    { rawDamage: 1 },
  )
  round(1)
  step(defend, keepState, defense)
  step(finish, finishEnemy, { rawDamage: 744 })
  return {
    ...complete(
      [coop, defend, finish],
      [
        queueDraw(1, 'enemy', 0, 54),
        queueDraw(1, 'player', 0, 9060),
        queueDraw(1, 'player', 1, 150),
        spellVariance(0),
        ...draws(...enemyPhysicalDraws),
        queueDraw(2, 'enemy', 0, 54),
        queueDraw(2, 'player', 0, 4530),
        queueDraw(2, 'player', 1, 150),
        ...anuStrike,
      ],
      [145, 144],
    ),
    sounds: [
      [
        ['cast-windup', 29],
        ['spell-effect', 117],
      ],
      [],
      enemyAttackSounds(357, 92),
      [],
      playerAttackSounds(8, 4, 216),
    ],
  }
}

function defineCooperativeFallback() {
  const tree = mechanismEnemies.tree
  const { step, round, complete } = mechanismScenario(
    'player-cooperative-fallback',
    '队友被催眠，合击降级为仙女剑双击',
    tree,
    25,
    [
      { ...mechanismMember(linger, 150, 250, 400, 0, 6), magic: 80, statuses: fairySwordStatus },
      mechanismMember(hero, 150, 900, 400, 0, 6),
    ],
  )
  const coop = { turn: 1, actorId: linger, kind: 'coop', skillId: '381', targetId: tree.id }
  const finish = attackAt(2, linger, tree.id)
  step({ ...castAt(1, tree.id, '303', hero), actorSide: 'enemy' }, ({ players }) => {
    players[1].hp--
    players[1].statuses.sleep = 3
  })
  step(
    attackAt(1, linger, tree.id),
    ({ enemies }) => {
      enemies[0].hp = 222
    },
    { cooperativeFallback: true, rawStrikes: [141, 437], growth: { attack: 1, maxHP: 2 } },
  )
  step(passAt(1, hero))
  round(1, ({ players }) => {
    players[1].statuses.sleep = 2
  })
  step(
    enemyAttackAt(2, tree.id, linger),
    ({ players }) => {
      players[0].hp--
    },
    { rawDamage: 1 },
  )
  step(finish, finishEnemy, { rawStrikes: [138, 146], growth: { attack: 1, maxHP: 2 } })
  const strike = draws('strike-bonus', 'strike-critical', 'strike-variance')
  const scenario = complete(
    [coop, finish],
    [
      queueDraw(1, 'enemy', 0, 114),
      queueDraw(1, 'player', 0, 60),
      queueDraw(1, 'player', 1, 3),
      ...draws('enemy-target', 'enemy-magic-choice', 'enemy-magic-block', 'battle-script-chance'),
      ...strike,
      ...strike,
      ...draws('attack-growth'),
      queueDraw(2, 'enemy', 0, 114),
      queueDraw(2, 'player', 0, 6),
      ...draws(
        'enemy-target',
        'enemy-magic-choice',
        'enemy-block',
        'enemy-attack-bonus',
        'enemy-damage-bonus',
        'enemy-equivalent-item',
      ),
      ...strike,
      ...strike,
      ...draws('attack-growth'),
    ],
    [149, 149],
  )
  scenario.expected.retainedEquipment = [{ slot: 0, equipmentIndex: 3, itemId: 170 }]
  return {
    ...scenario,
    sounds: [
      [['spell-effect', 169]],
      [
        ['player-windup', 38],
        ['player-weapon', 2],
        ['player-windup', 6],
        ['player-weapon', 2],
      ],
      [],
      enemyAttackSounds(265, 92),
      [['player-windup', 38], ['player-weapon', 2], ...playerAttackSounds(38, 2, 185)],
    ],
  }
}

function definePlayerSleep({ resisted }) {
  const { lantern } = mechanismEnemies
  const enemy = { team: 62, units: [ghoul, lantern], exp: 11, cash: 13 }
  const { step, round, complete } = mechanismScenario(
    resisted ? 'player-sleep-resisted' : 'player-sleep-hit',
    resisted ? '回梦被灯笼抵抗' : '回梦命中开膛鬼',
    enemy,
    4,
    [
      {
        ...mechanismMember(linger, 150, 0, 400, 900, 6),
        magic: 80,
        skills: ['303'],
        statuses: fairySwordStatus,
      },
      mechanismMember(hero, 150, 600, 400, 500, 6),
    ],
  )
  const targetSlot = resisted ? 1 : 0
  const [target, cancelled] = [enemy.units[targetSlot], enemy.units[1 - targetSlot]]
  const magic = { ...castAt(1, linger, '303', target.id), cancelTargetId: cancelled.id }
  const guard = defendAt(1, hero)
  const guard2 = defendAt(2, linger)
  const hitGhoul = attackAt(2, hero, ghoul.id)
  const guard3 = defendAt(3, linger)
  const hitLantern = attackAt(3, hero, lantern.id)
  const blocked = { blocked: true, effectiveHpLoss: 0 }
  step(guard, keepState, defense)
  step(
    magic,
    ({ enemies, players }) => {
      players[0].mp -= 20
      if (!resisted) enemies[0].statuses.sleep = 4
    },
    { growth: { maxMP: 2, magicAttack: 1 } },
  )
  if (resisted) step(enemyAttackAt(1, ghoul.id, hero), keepState, blocked)
  else step({ ...passAt(1, ghoul.id), actorSide: 'enemy' })
  step(enemyAttackAt(1, lantern.id, hero), keepState, blocked)
  const tickSleep = ({ enemies }) => {
    if (!resisted) enemies[0].statuses.sleep--
  }
  round(1, tickSleep)
  step(guard2, keepState, defense)
  step(hitGhoul, finishEnemy, { rawDamage: resisted ? 631 : 613 })
  if (resisted)
    step(
      enemyAttackAt(2, lantern.id, hero),
      ({ players }) => {
        players[1].hp--
      },
      { rawDamage: 1 },
    )
  else step(enemyAttackAt(2, lantern.id, hero), keepState, blocked)
  round(2, tickSleep)
  step(guard3, keepState, defense)
  step(hitLantern, ({ enemies }) => Object.assign(enemies[1], { hp: 0, alive: false }), {
    rawDamage: resisted ? 1857 : 604,
  })
  const scenario = complete(
    [magic, guard, guard2, hitGhoul, guard3, hitLantern],
    [
      queueDraw(1, 'enemy', 0, 57),
      queueDraw(1, 'enemy', 1, 21),
      queueDraw(1, 'player', 0, 906),
      queueDraw(1, 'player', 1, 2515),
      { purpose: 'battle-script-chance', value: 0.23399724275805056 },
      { purpose: 'status-resistance', target: { turn: 1, side: 'enemy', slot: targetSlot } },
      ...draws(
        'cast-growth',
        'enemy-target',
        ...(resisted ? ['enemy-block'] : []),
        'enemy-target',
        'enemy-block',
      ),
      queueDraw(2, 'enemy', 0, 57),
      queueDraw(2, 'enemy', 1, 21),
      queueDraw(2, 'player', 0, 4530),
      queueDraw(2, 'player', 1, 503),
      ...draws(...heroStrikeDraws),
      ...draws(...(resisted ? enemyPhysicalDraws : ['enemy-target', 'enemy-block'])),
      queueDraw(3, 'enemy', 1, 21),
      queueDraw(3, 'player', 0, 4530),
      queueDraw(3, 'player', 1, 503),
      ...draws(...heroStrikeDraws),
    ],
    [150, resisted ? 149 : 150],
  )
  scenario.expected.statusNotice = { actionIndex: 1, text: '攻击无效', visible: resisted }
  scenario.expected.playerCastRecovery = 1
  return {
    ...scenario,
    sounds: [
      [],
      [
        ['cast-windup', 10],
        ['spell-effect', 169],
      ],
      resisted ? enemyAttackSounds(358, 15) : [],
      enemyAttackSounds(50, 15),
      [],
      playerAttackSounds(37, 1, 185),
      enemyAttackSounds(50, resisted ? 352 : 15),
      [],
      playerAttackSounds(resisted ? 5 : 37, 1, 32),
    ],
  }
}

// Same field, seed and turn order for the healing, guard and unguarded trials.
// Return fresh draws because settlement may append hidden growth rolls.
function lanternSupportDraws() {
  return [
    queueDraw(1, 'enemy', 0, 21),
    queueDraw(1, 'player', 0, 318),
    queueDraw(1, 'player', 1, 55),
    ...draws('cast-growth', ...enemyPhysicalDraws),
    queueDraw(2, 'enemy', 0, 21),
    queueDraw(2, 'player', 0, 530),
    queueDraw(2, 'player', 1, 11),
    ...draws(...enemyPhysicalDraws, ...heroStrikeDraws),
  ]
}

function definePlayerProtection(skill) {
  const { lantern } = mechanismEnemies
  const protectedBySpell = skill === '309'
  const { step, round, complete } = mechanismScenario(
    protectedBySpell ? 'player-protect' : 'player-protect-control',
    protectedBySpell ? '金刚咒护体减伤' : '净衣咒无护体对照',
    lantern,
    3,
    [
      {
        ...mechanismMember(linger, 150, 0, 400, 100, 6),
        magic: 80,
        skills: [skill],
        statuses: fairySwordStatus,
      },
      mechanismMember(hero, 150, 250, 0, 8, 6),
    ],
  )
  const magic = castAt(1, linger, skill, hero)
  const guard = defendAt(1, hero)
  const guard2 = defendAt(2, linger)
  const finish = attackAt(2, hero, lantern.id)
  const [first, second] = protectedBySpell ? [14, 19] : [28, 38]
  step(
    magic,
    ({ players }) => {
      players[0].mp -= protectedBySpell ? 11 : 7
      if (protectedBySpell) players[1].statuses.protect = 7
    },
    { growth: { maxMP: 2, magicAttack: 1 } },
  )
  step(guard, keepState, defense)
  step(
    enemyAttackAt(1, lantern.id, hero),
    ({ players }) => {
      players[1].hp -= first
    },
    { rawDamage: first },
  )
  round(1, ({ players }) => {
    if (protectedBySpell) players[1].statuses.protect = 6
  })
  step(guard2, keepState, defense)
  step(
    enemyAttackAt(2, lantern.id, hero),
    ({ players }) => {
      players[1].hp -= second
    },
    { rawDamage: second },
  )
  step(finish, finishEnemy, { rawDamage: 246 })
  const scenario = complete([magic, guard, guard2, finish], lanternSupportDraws(), [
    150,
    protectedBySpell ? 133 : 117,
  ])
  // The two skills use the same single-ally FIRE chunk and authored offsets.
  scenario.expected.allySpellPresentation = {
    actionIndex: 0,
    targetSlot: 1,
    offset: { x: -6, y: -18 },
    fireFrames: 24,
  }
  return {
    ...scenario,
    observeMagicOverlays: true,
    sounds: [
      [
        ['cast-windup', 10],
        ['spell-effect', 141],
      ],
      [],
      enemyAttackSounds(50, 352),
      [],
      enemyAttackSounds(50, 352),
      playerAttackSounds(37, 1, 32),
    ],
  }
}

function definePartyHealing() {
  const { lantern } = mechanismEnemies
  const { step, round, complete } = mechanismScenario(
    'player-party-healing',
    '五气朝元跟随全队实时脚点与绘制层序',
    lantern,
    3,
    [
      {
        ...mechanismMember(linger, 260, 0, 400, 100, 8),
        hp: 190,
        magic: 80,
        skills: ['300'],
        statuses: fairySwordStatus,
      },
      { ...mechanismMember(hero, 260, 250, 0, 8, 6), hp: 180 },
    ],
  )
  const spell = { ...castAt(1, linger, '300', null), targetSide: 'player' }
  const guard = defendAt(1, hero)
  const nextGuard = defendAt(2, linger)
  const finish = attackAt(2, hero, lantern.id)
  step(
    spell,
    ({ players }) => {
      players[0].mp -= 40
      for (const player of players) player.hp = 260
    },
    { growth: { maxMP: 2, magicAttack: 1 } },
  )
  step(guard, keepState, defense)
  const hit = (turn, damage) =>
    step(
      enemyAttackAt(turn, lantern.id, hero),
      ({ players }) => {
        players[1].hp -= damage
      },
      { rawDamage: damage },
    )
  hit(1, 28)
  round(1)
  step(nextGuard, keepState, defense)
  hit(2, 38)
  step(finish, finishEnemy, { rawDamage: 246 })
  const scenario = complete([spell, guard, nextGuard, finish], lanternSupportDraws(), [260, 227])
  return {
    ...scenario,
    sounds: [
      [
        ['cast-windup', 10],
        ['spell-effect', 316],
      ],
      [],
      enemyAttackSounds(50, 352),
      [],
      enemyAttackSounds(50, 352),
      playerAttackSounds(37, 1, 32),
    ],
  }
}

export function offensiveSpellScenarios() {
  return [
    ...playerElements.map((entry) => definePlayerElement(entry)),
    definePlayerElement(['random-order', '风咒随机抽样', ...playerElements[0].slice(2, -1), 82], 6),
    definePlayerAreaMagic(),
    defineCooperativeMagic(),
    defineCooperativeFallback(),
  ]
}

export function supportSpellScenarios() {
  return [
    definePlayerSleep({ resisted: false }),
    definePlayerSleep({ resisted: true }),
    definePlayerProtection('309'),
    definePlayerProtection('306'),
    definePartyHealing(),
  ]
}
