import assert from 'node:assert/strict'
import { buildBattleTrial } from './battle-trial-setup.mjs'

const hero = 'li-xiaoyao'
const linger = 'zhao-linger'
const anu = 'anu'
const foe = (slot = 0) => `foe-${slot}`
const use = (actorId, itemId, targetId, turn = 1) => ({
  turn,
  actorId,
  kind: 'item',
  itemId: String(itemId),
  targetId,
})
const toss = (actorId, itemId, targetId = foe(), turn = 1) => ({
  turn,
  actorId,
  kind: 'throw',
  itemId: String(itemId),
  targetId,
})
const hit = (actorId = anu, targetId = foe(), turn = 1) => ({
  turn,
  actorId,
  kind: 'attack',
  targetId,
})
const defend = (actorId, turn = 1) => ({ turn, actorId, kind: 'defend', targetId: null })
export const poisonCombinations = [
  {
    item: 122,
    name: '鹤顶红',
    poison: 556,
    counters: 124,
    lethal: 123,
    onUse: 39443,
    onThrow: 39484,
  },
  {
    item: 123,
    name: '孔雀胆',
    poison: 557,
    counters: 139,
    lethal: 122,
    onUse: 39459,
    onThrow: 39494,
  },
  {
    item: 124,
    name: '血海棠',
    poison: 558,
    counters: 125,
    lethal: 138,
    onUse: 39435,
    onThrow: 39479,
  },
  {
    item: 125,
    name: '断肠草',
    poison: 559,
    counters: 138,
    lethal: 139,
    onUse: 39427,
    onThrow: 39474,
  },
  {
    item: 138,
    name: '三尸蛊',
    poison: 555,
    counters: 123,
    lethal: 124,
    onUse: 39419,
    onThrow: 39469,
  },
  {
    item: 139,
    name: '金蚕蛊',
    poison: 560,
    counters: 122,
    lethal: 125,
    onUse: 39451,
    onThrow: 39489,
  },
]
const open = (
  label,
  commands,
  { team = 69, seed = 4, hp = [171, 171, 171], attack = [100, 120, 2400], focus = [] } = {},
) => ({
  label,
  team,
  seed,
  hp,
  attack,
  focus,
  commands,
})
const finishNextRound = [hit(hero, foe(), 2), hit(linger, foe(), 2), hit(anu, foe(), 2)]
const priority = [
  open('garlic-resistance', [use(hero, 84, linger), use(linger, 117, linger), hit()], {
    focus: [1],
  }),
  open(
    'dragon-ally-only',
    [use(hero, 122, linger), use(linger, 117, anu), use(anu, 278, linger), ...finishNextRound],
    { focus: [0, 1, 2] },
  ),
  open(
    'dragon-mixed-levels',
    [use(hero, 122, anu), use(linger, 117, anu), use(anu, 278, anu), ...finishNextRound],
    { focus: [0, 1, 2] },
  ),
  open('dragon-red-only', [use(hero, 117, linger), use(linger, 278, linger), hit()], {
    focus: [0, 1],
  }),
  open('dragon-clean-target', [use(hero, 278, linger), defend(linger), hit()], { focus: [0] }),
  open('shadowless-self', [use(hero, 137, hero), use(linger, 137, linger), hit()], {
    hp: [21, 20, 171],
    focus: [0, 1],
  }),
  open('shadowless-cap', [toss(hero, 137), toss(linger, 137), hit()], { team: 274, focus: [0, 1] }),
]
const bounds = [
  open(
    'shadowless-20',
    [toss(hero, 161), toss(linger, 137), hit(anu, foe(1)), ...finishNextRound],
    { team: 106, focus: [1] },
  ),
  open('shadowless-1997', [toss(hero, 128), toss(linger, 137), hit()], { team: 138, focus: [1] }),
  open(
    'shadowless-1998',
    [
      toss(hero, 155),
      toss(linger, 126),
      toss(anu, 127),
      toss(hero, 137, foe(), 2),
      ...finishNextRound.slice(1),
    ],
    { team: 274, focus: [3] },
  ),
  open('shadowless-2000', [toss(hero, 155), toss(linger, 137), hit()], { team: 274, focus: [1] }),
]
const usePair = (start, next) => [use(hero, start, linger), use(linger, next, linger), hit()]
const throwPair = (start, next) => [toss(hero, start), toss(linger, next), hit()]
const pairs = poisonCombinations.flatMap(({ item, counters, lethal }) => [
  open(`use-counters-${item}`, usePair(counters, item), { focus: [0, 1] }),
  open(`use-lethal-${item}`, usePair(lethal, item), { focus: [0, 1] }),
  open(`throw-lethal-${item}`, throwPair(lethal, item), { focus: [0, 1] }),
])
const controls = [
  open('use-reverse-counter', usePair(122, 124), { focus: [0, 1] }),
  open('throw-counter-does-not-cure', throwPair(124, 122), { focus: [0, 1] }),
  // Phoenix has sorcery resistance 4. Seed 2 supplies rolls 6 and 3 after the four queue draws.
  open('throw-lethal-after-resist', throwPair(123, 122), { team: 203, seed: 2, focus: [0, 1] }),
  // Crane red first clears begonia and ends its script before the lethal check for peacock bile.
  open(
    'use-counter-before-lethal',
    [use(hero, 124, anu), use(linger, 123, anu), use(anu, 122, anu), ...finishNextRound],
    { focus: [0, 1, 2] },
  ),
  open('use-duplicate-poison', usePair(117, 117), { focus: [0, 1] }),
  open(
    'three-corpse-ally-rounds',
    [
      use(hero, 138, linger),
      defend(linger),
      defend(anu),
      defend(hero, 2),
      defend(linger, 2),
      defend(anu, 2),
      hit(hero, foe(), 3),
      hit(linger, foe(), 3),
      hit(anu, foe(), 3),
    ],
    { focus: [0] },
  ),
  open(
    'three-corpse-enemy-round',
    [toss(hero, 138), toss(linger, 138), defend(anu), ...finishNextRound],
    { focus: [0, 1] },
  ),
]
const groups = { priority, bounds, pairs, controls }
export function poisonCases(selection = 'all') {
  const cases = Object.values(groups).flat()
  let selected = cases
  if (Object.hasOwn(groups, selection)) selected = groups[selection]
  else if (selection !== 'all') {
    const labels = selection.split(',')
    selected = cases.filter(({ label }) => labels.includes(label))
    assert.equal(selected.length, labels.length, 'unknown or duplicate poison scenario')
  }
  return selected.map((scenario) => structuredClone(scenario))
}

/** Use the exact teams checked against both catalogues before launching or rejudging. */
export function makeSpec({ label, team, seed, hp, attack, commands }, premises) {
  const party = [hero, linger, anu].map((id, index) => ({
    id,
    hp: hp[index],
    speed: [900, 500, 250][index],
    attack: attack[index],
    level: 6,
    maxHP: 180,
    defense: 400,
    skills: [],
  }))
  const checkedTeam = premises.teams.find(({ id }) => id === team)
  assert(checkedTeam, `unverified poison team ${team}`)
  const enemies = checkedTeam.objects.map((objectIndex, slot) => ({
    id: foe(slot),
    slot,
    templateId: `enemy-${objectIndex}`,
  }))
  return buildBattleTrial({ id: `poison-${label}`, label, seed, team, party, commands, enemies })
}
