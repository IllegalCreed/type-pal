import { poisonCombinations } from './battle-poison-scenarios.mjs'

const snakeEggPoison = 551
const crane = 556
const bile = 557
const begonia = 558
const corpse = 555
const byItem = new Map(poisonCombinations.map((row) => [row.item, row]))
const poisonOf = (item) => byItem.get(item).poison
const poisons = (...ids) => ids.sort((a, b) => a - b)
const player = (index, slot, hp, active, roll, damage) => ({
  index,
  side: 'player',
  slot,
  hp,
  poisons: active,
  roll,
  damage,
})
const enemy = (index, hp, active, roll, damage) => ({
  index,
  side: 'enemy',
  slot: 0,
  hp,
  poisons: active,
  roll,
  damage,
})
const currentHp = (index, before, after) =>
  enemy(index, [before, after], [[], []], [], before - after)
const throwRolls = ['spell-damage-variance', 'poison-resistance']
const casterRoll = ['player-poison-resistance']
const immediatePoisonDamage = (id, side) => (id === corpse ? 0 : side === 'player' ? 50 : 100)
// Each index names a planned command. HP and poison pairs describe its immediate
// before/after observations. Delayed three-corpse ticks are checked at round boundaries.
const fixtures = {
  'garlic-resistance': [player(1, 1, [171, 171], [[], []], casterRoll)],
  'dragon-ally-only': [
    player(0, 1, [171, 121], [[], [crane]], casterRoll, 50),
    player(1, 2, [171, 164], [[], [snakeEggPoison]], casterRoll, 7),
    player(2, 1, [121, 121], [[crane], []], []),
  ],
  'dragon-mixed-levels': [
    player(0, 2, [171, 121], [[], [crane]], casterRoll, 50),
    player(1, 2, [121, 114], [[crane], poisons(snakeEggPoison, crane)], casterRoll, 7),
    player(2, 2, [114, 114], [poisons(snakeEggPoison, crane), []], []),
  ],
  'dragon-red-only': [
    player(0, 1, [171, 164], [[], [snakeEggPoison]], casterRoll, 7),
    player(1, 1, [164, 164], [[snakeEggPoison], []], []),
  ],
  'dragon-clean-target': [player(0, 1, [171, 0], [[], []], [], 171)],
  'shadowless-self': [
    player(0, 0, [21, 10], [[], []], [], 11),
    player(1, 1, [20, 10], [[], []], [], 10),
  ],
  'shadowless-cap': [currentHp(0, 2250, 1250), currentHp(1, 1250, 624)],
  'shadowless-20': [currentHp(1, 20, 9)],
  'shadowless-1997': [currentHp(1, 1997, 998)],
  'shadowless-1998': [currentHp(3, 1998, 998)],
  'shadowless-2000': [currentHp(1, 2000, 1000)],
  'use-reverse-counter': [
    player(0, 1, [171, 121], [[], [crane]], casterRoll, 50),
    player(1, 1, [121, 71], [[crane], poisons(crane, begonia)], casterRoll, 50),
  ],
  'throw-counter-does-not-cure': [
    enemy(0, [330, 230], [[], [begonia]], throwRolls, 100),
    enemy(1, [230, 130], [[begonia], poisons(crane, begonia)], throwRolls, 100),
  ],
  'throw-lethal-after-resist': [
    enemy(0, [3000, 2900], [[], [bile]], throwRolls, 100),
    enemy(1, [2900, 0], [[bile], [bile]], throwRolls, 2900),
  ],
  'use-counter-before-lethal': [
    player(0, 2, [171, 121], [[], [begonia]], casterRoll, 50),
    player(1, 2, [121, 71], [[begonia], poisons(begonia, bile)], casterRoll, 50),
    player(2, 2, [71, 71], [poisons(begonia, bile), [bile]], []),
  ],
  'use-duplicate-poison': [
    player(0, 1, [171, 164], [[], [snakeEggPoison]], casterRoll, 7),
    player(1, 1, [164, 164], [[snakeEggPoison], [snakeEggPoison]], casterRoll),
  ],
  'three-corpse-ally-rounds': [player(0, 1, [171, 171], [[], [corpse]], casterRoll)],
  'three-corpse-enemy-round': [
    enemy(0, [330, 330], [[], [corpse]], throwRolls),
    enemy(1, [330, 330], [[corpse], [corpse]], throwRolls),
  ],
}

export function expectedPoisonActions(label) {
  if (Object.hasOwn(fixtures, label)) return fixtures[label]
  const kind = label.replace(/-\d+$/, '')
  const item = Number(label.split('-').at(-1))
  const { poison, counters, lethal } = byItem.get(item)
  const isThrow = kind === 'throw-lethal'
  // The second item cures its counter before checking lethality. A thrown item
  // instead applies poison first and tests for its lethal partner afterwards.
  const firstPoison = poisonOf(kind === 'use-counters' ? counters : lethal)
  const hp = isThrow ? 330 : 171
  const entryDamage = immediatePoisonDamage(firstPoison, isThrow ? 'enemy' : 'player')
  const rest = hp - entryDamage
  if (isThrow)
    return [
      enemy(0, [hp, rest], [[], [firstPoison]], throwRolls, entryDamage || undefined),
      enemy(1, [rest, 0], [[firstPoison], poisons(poison, firstPoison)], throwRolls, rest),
    ]
  return [
    player(0, 1, [hp, rest], [[], [firstPoison]], casterRoll, entryDamage || undefined),
    player(
      1,
      1,
      [rest, kind === 'use-counters' ? rest : 0],
      [[firstPoison], kind === 'use-counters' ? [] : [firstPoison]],
      [],
      kind === 'use-counters' ? undefined : rest,
    ),
  ]
}
