import assert from 'node:assert/strict'

// SSS object IDs resolve to signed offsets and FIRE chunks in the original MAGIC table.
export const spellPaintSources = {
  296: { effect: 27, x: -10, y: -6, layerOffset: 99, fireFrames: 20 },
  300: {
    effect: 28,
    x: -6,
    y: -18,
    layerOffset: 99,
    fireFrames: 24,
    type: 'applyToParty',
  },
  303: { effect: 40, x: 0, y: 4, layerOffset: 99, fireFrames: 17 },
  312: { effect: 0, x: 0, y: 4, layerOffset: 1, fireFrames: 8 },
  313: {
    effect: 36,
    x: 0,
    y: 30,
    layerOffset: 99,
    fireFrames: 20,
    type: 'attackAll',
    points: [
      { x: 70, y: 140 },
      { x: 100, y: 110 },
      { x: 160, y: 100 },
    ],
  },
  316: { effect: 1, x: 0, y: 0, layerOffset: 1, fireFrames: 7 },
  321: { effect: 2, x: -10, y: 12, layerOffset: 13, fireFrames: 16 },
  327: { effect: 7, x: 0, y: 0, layerOffset: 1, fireFrames: 16 },
  332: { effect: 4, x: 0, y: 0, layerOffset: 99, fireFrames: 5 },
  344: { effect: 31, x: 32, y: 20, layerOffset: 0, fireFrames: 8 },
  353: {
    effect: 16,
    x: 0,
    y: 0,
    layerOffset: 99,
    fireFrames: 8,
    type: 'attackField',
    points: [{ x: 160, y: 200 }],
  },
  381: { effect: 12, x: -2, y: -10, layerOffset: 99, fireFrames: 15 },
}

const allEnemyFirePoints = [
  { x: 70, y: 140 },
  { x: 100, y: 110 },
  { x: 160, y: 100 },
]

export const throwPaintSources = {
  24: { effect: 24, x: -12, y: 0, layerOffset: 1, fireFrames: 7 },
  364: { effect: 0, x: 0, y: 0, layerOffset: 99, fireFrames: 8, points: allEnemyFirePoints },
  373: { effect: 25, x: -4, y: -20, layerOffset: 99, fireFrames: 20, points: allEnemyFirePoints },
}

export const throwMagicObjects = {
  67: '364',
  116: '24',
  137: '24',
  157: '373',
  158: '24',
  166: '344',
}

// Original ABC poses and MAGIC timing for the enemy casts exercised through the browser.
// Tuples hold [idle, magic, attack, wait] and [FIRE, count, speed, delay, repeats].
export const enemyCastSources = {
  414: {
    skillId: '339',
    abc: 17,
    poses: [1, 1, 2, 2],
    fire: [10, 10, 0, 0, 0],
    sounds: [369, 126],
    offset: [-12, 20, 0],
  },
  416: {
    skillId: '358',
    abc: 19,
    poses: [1, 1, 1, 2],
    fire: [23, 22, 1, 14, 0],
    sounds: [372, 153],
    offset: [-24, 32, 99],
    type: 'attackWhole',
  },
  418: {
    skillId: '316',
    abc: 21,
    poses: [4, 0, 2, 2],
    fire: [1, 7, 2, 0, 0],
    sounds: [374, 106],
    offset: [0, 0, 1],
  },
  437: {
    skillId: '359',
    abc: 40,
    poses: [2, 1, 2, 3],
    fire: [26, 31, 0, 0, 0],
    sounds: [-401, 156],
    offset: [0, 0, 99],
    type: 'attackField',
  },
  459: {
    skillId: '376',
    abc: 62,
    poses: [1, 0, 1, 2],
    fire: [42, 38, 0, 23, 0],
    sounds: [0, 173],
    offset: [-102, -32, 99],
  },
  507: {
    skillId: '303',
    abc: 108,
    poses: [1, 0, 1, 2],
    fire: [40, 17, 2, 0, 0],
    sounds: [0, 169],
    offset: [0, 4, 99],
  },
  512: {
    skillId: '313',
    abc: 113,
    poses: [1, 8, 1, 1],
    fire: [36, 20, 0, 0, 1],
    sounds: [241, 102],
    offset: [0, 30, 99],
    type: 'attackAll',
  },
}

const enemyCastFirePoints = {
  attackAll: [
    { x: 180, y: 180 },
    { x: 234, y: 170 },
    { x: 270, y: 146 },
  ],
  attackWhole: [{ x: 240, y: 150 }],
  attackField: [{ x: 160, y: 200 }],
}

// CLASSIC fight.c:174–241,4284–4330. Worm effective DEF 10+(12+6)*4=82.
// Field7 modifiers and seed50's first damage roll isolate the elemental calculation.
export const playerElements = [
  ['wind', '风咒', '312', 5, 45, 1, 101, 81],
  ['thunder', '雷咒', '316', 7, 60, 2, 106, 104],
  ['water', '冰咒', '321', 5, 45, 3, 109, 116],
  ['fire', '炎咒', '327', 8, 70, 4, 115, 155],
  ['earth', '土咒', '332', 6, 52, 5, 118, 172],
]

function enemyCastPaint(scenario, action, actionIndex, skillId) {
  const { start } = scenario.expected
  const caster =
    action.actorSide === 'enemy' && start.enemies.find((enemy) => enemy?.id === action.actorId)
  const enemySource = caster && enemyCastSources[caster.templateId.slice('enemy-'.length)]
  if (!enemySource || enemySource.skillId !== skillId) return
  const {
    poses,
    fire,
    offset: [x, y, layerOffset],
    type,
  } = enemySource
  const [effect, fireFrames] = fire
  const player = start.players.find(({ id }) => id === action.targetId)
  scenario.expected.enemyCasts ??= []
  scenario.expected.enemyCasts.push({ actionIndex, slot: caster.slot, poses, fire })
  return {
    actionIndex,
    skillId,
    effect,
    fireFrames,
    x,
    y,
    layerOffset,
    targetSide: 'player',
    ...(type ? { points: enemyCastFirePoints[type] } : { targetSlot: player.slot }),
  }
}

export function attachSpellPaintOracle(scenario) {
  const { actions, start } = scenario.expected
  const probes = actions.flatMap((action, actionIndex) => {
    const skillId = action.kind === 'throw' ? throwMagicObjects[action.itemId] : action.skillId
    const cast = enemyCastPaint(scenario, action, actionIndex, skillId)
    if (cast) return [cast]
    const source = throwPaintSources[skillId] ?? spellPaintSources[skillId]
    if (!source) return []
    const player = start.players.find(({ id }) => id === action.targetId)
    const target = player ?? start.enemies.find((enemy) => enemy?.id === action.targetId)
    const partyTarget = source.type === 'applyToParty'
    assert(
      target || source.points || partyTarget,
      `missing paint target: ${scenario.id}/${skillId}`,
    )
    return [
      {
        actionIndex,
        skillId,
        ...source,
        targetSide: player || partyTarget ? 'player' : 'enemy',
        ...(target ? { targetSlot: target.slot } : {}),
      },
    ]
  })
  if (!probes.length) return scenario
  scenario.expected.spellPaintOrder = probes
  return { ...scenario, observeMagicOverlays: true }
}
