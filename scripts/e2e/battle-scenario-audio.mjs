import assert from 'node:assert/strict'

export const soundAsset = (id) => `sound.pal.${String(id).padStart(3, '0')}`

export const rawSoundPath = (id) => `data/extracted/sounds/${id}.wav`

export const projectSoundPath = (id) => `assets/migrated/sounds/${String(id).padStart(3, '0')}.wav`

export const soundFrames = {
  1: 4869,
  2: 5075,
  4: 11775,
  5: 11232,
  6: 10302,
  8: 6045,
  9: 6982,
  10: 10366,
  12: 16418,
  15: 12200,
  19: 7695,
  20: 9760,
  23: 13351,
  24: 20249,
  28: 13408,
  29: 13491,
  32: 20700,
  37: 4102,
  38: 12378,
  40: 5869,
  50: 14593,
  92: 6983,
  94: 3121,
  101: 29710,
  102: 71700,
  103: 106622,
  106: 19357,
  109: 68831,
  115: 36916,
  117: 35090,
  118: 24782,
  126: 10165,
  133: 55213,
  138: 41746,
  141: 37872,
  153: 37398,
  157: 11512,
  169: 36112,
  173: 55659,
  179: 59692,
  182: 40055,
  184: 37194,
  185: 6605,
  190: 10918,
  191: 26810,
  216: 27640,
  241: 4574,
  247: 35018,
  254: 36208,
  265: 9627,
  266: 22077,
  313: 31633,
  316: 42199,
  347: 18610,
  352: 9077,
  357: 8958,
  358: 16118,
  368: 6370,
  369: 3514,
  372: 7902,
  374: 11016,
  401: 52683,
}

export const playerAttackSounds = (voice, weapon, death) => [
  ['player-windup', voice],
  ['player-weapon', weapon],
  ['enemy-death', death],
]

export const enemyAttackSounds = (attack, call) => [
  ['enemy-windup', attack],
  ['enemy-impact', call],
]

export const itemSound = [['item', 28]]

// SDLPal fight.c:2058–2124,2292–2300,2377–2392,2926–2929,4695,4931–5085,756.
// Each row belongs to the corresponding executed action, including silent defend/pass actions.
const audioCues = {
  'solo-lantern': [playerAttackSounds(37, 1, 32)],
  'party-lanterns': [
    playerAttackSounds(37, 1, 32),
    playerAttackSounds(38, 2, 32),
    playerAttackSounds(8, 4, 32),
  ],
  'herb-settlement': [itemSound, playerAttackSounds(40, 4, 32)],
  'two-round-commands': [
    [],
    itemSound,
    enemyAttackSounds(50, 352),
    [
      ['cast-windup', 9],
      ['spell-effect', 138],
    ],
    playerAttackSounds(38, 2, 32),
  ],
  'dual-sickle-weasel': [
    [],
    [
      ['cast-windup', 369],
      ['spell-effect', 126],
    ],
    enemyAttackSounds(368, 94),
    playerAttackSounds(37, 1, 247),
  ],
  'enemy-magic-all': [
    [],
    [
      ['cast-windup', 241],
      ['spell-effect', 102],
    ],
    playerAttackSounds(40, 4, 191),
  ],
  'enemy-magic-whole': [
    [],
    [
      ['cast-windup', 372],
      ['spell-effect', 153],
    ],
    playerAttackSounds(40, 4, 179),
  ],
  'enemy-magic-field': [[], [['cast-windup', 401]], playerAttackSounds(40, 4, 182)],
  'enemy-magic-poison': [[], [['spell-effect', 173]], playerAttackSounds(40, 4, 190)],
  'enemy-sleep': [
    [],
    [],
    [['spell-effect', 169]],
    [],
    enemyAttackSounds(265, 92),
    [],
    playerAttackSounds(40, 4, 185),
  ],
  'equivalent-poison': [
    [],
    enemyAttackSounds(357, 92),
    itemSound,
    enemyAttackSounds(357, 92),
    playerAttackSounds(37, 1, 216),
  ],
  'automatic-block': [enemyAttackSounds(357, 15), playerAttackSounds(37, 1, 216)],
  'lantern-player-casualty': [
    [...enemyAttackSounds(50, 352), ['player-dying', 19]],
    [],
    [],
    [...enemyAttackSounds(50, 352), ['player-death', 23]],
    playerAttackSounds(40, 4, 32),
  ],
  'casualty-dialogue': [
    [],
    [...enemyAttackSounds(50, 352), ['player-dying', 20]],
    [],
    [...enemyAttackSounds(50, 352), ['player-death', 24]],
    playerAttackSounds(37, 1, 32),
  ],
  'thunder-dying': [
    [
      ['cast-windup', 374],
      ['spell-effect', 106],
      ['player-dying', 19],
    ],
    [],
    playerAttackSounds(40, 4, 182),
  ],
  'thunder-death': [
    [
      ['cast-windup', 374],
      ['spell-effect', 106],
      ['player-death', 23],
    ],
    playerAttackSounds(40, 4, 182),
  ],
  'round-end-poison-casualties': [
    [],
    [],
    enemyAttackSounds(357, 92),
    [],
    [],
    enemyAttackSounds(357, 92),
    playerAttackSounds(37, 1, 216),
  ],
}

export function attachAudioOracle(scenario) {
  const { sounds, ...configured } = scenario
  const byAction = sounds ?? audioCues[scenario.id]
  assert.equal(byAction?.length, scenario.expected.actions.length, `audio actions: ${scenario.id}`)
  scenario.expected.audioCues = byAction.flatMap((cues, actionIndex) =>
    cues.map(([kind, id, targetId]) => ({
      actionIndex,
      kind,
      assetId: soundAsset(id),
      ...(targetId ? { targetId } : {}),
    })),
  )
  scenario.expected.audioSourceFrames = Object.fromEntries(
    byAction.flatMap((cues) => cues.map(([, id]) => [soundAsset(id), soundFrames[id]])),
  )
  return configured
}
