import {
  type ActorDef,
  buildWorld,
  type ItemData,
  type ItemDataMap,
  type StartWorld,
  type WorldItemUseOutcome,
  type WorldState,
} from '@type-pal/content'

const actorA: ActorDef = {
  id: 'hero-a',
  name: 'name.hero-a',
  spriteId: 'sprite.hero-a',
  battler: {
    baseStats: {
      level: 1,
      hp: 100,
      maxHP: 100,
      mp: 50,
      maxMP: 50,
      attack: 10,
      defense: 10,
      magicAttack: 10,
      speed: 10,
      luck: 5,
    },
    initialEquipment: { weapon: 'w-old' },
    initialMagic: [],
    battleSprite: 'bs-a',
  },
}

const actorB: ActorDef = {
  id: 'hero-b',
  name: 'name.hero-b',
  spriteId: 'sprite.hero-b',
  battler: {
    baseStats: {
      level: 1,
      hp: 80,
      maxHP: 80,
      mp: 40,
      maxMP: 40,
      attack: 8,
      defense: 8,
      magicAttack: 8,
      speed: 8,
      luck: 5,
    },
    initialEquipment: {},
    initialMagic: [],
    battleSprite: 'bs-b',
  },
}

const equippable = (id: string, slot: 'weapon' | 'accessory', equipableBy: string[]): ItemData => ({
  id,
  name: `item.${id}`,
  desc: [],
  buyPrice: 0,
  sellPrice: 0,
  sellable: true,
  equip: { slot, equipableBy, effects: [] },
})

const usable = (id: string): ItemData => ({
  id,
  name: `item.${id}`,
  desc: [],
  buyPrice: 0,
  sellPrice: 0,
  sellable: true,
  use: { target: 'oneAlly', consuming: true, effects: [{ kind: 'healHp', amount: 10 }] },
})

/** 背包：5 件可装备（hero-a 4 + hero-b 1）+ 5 件可用 + 1 件不可用。 */
export const inventoryMenuItems = (): ItemDataMap => ({
  'w-1': equippable('w-1', 'weapon', ['hero-a']),
  'w-2': equippable('w-2', 'weapon', ['hero-a']),
  'w-3': equippable('w-3', 'weapon', ['hero-a']),
  'a-1': equippable('a-1', 'accessory', ['hero-a']),
  'b-1': equippable('b-1', 'weapon', ['hero-b']),
  'u-1': usable('u-1'),
  'u-2': usable('u-2'),
  'u-3': usable('u-3'),
  'u-4': usable('u-4'),
  'u-5': usable('u-5'),
  'sc-1': {
    id: 'sc-1',
    name: 'item.sc-1',
    desc: [],
    buyPrice: 0,
    sellPrice: 0,
    sellable: false,
    use: {
      target: 'scene',
      consuming: false,
      effects: [{ kind: 'runScript', script: { chunk: 'shared/0', id: 'guard-scene' } }],
    },
  },
  'plain-1': {
    id: 'plain-1',
    name: 'item.plain-1',
    desc: [],
    buyPrice: 0,
    sellPrice: 0,
    sellable: true,
  },
})

export const inventoryMenuWorld = (): WorldState => {
  const start: StartWorld = {
    party: ['hero-a', 'hero-b'],
    money: 0,
    inventory: [
      { itemId: 'w-1', count: 1 },
      { itemId: 'w-2', count: 1 },
      { itemId: 'w-3', count: 1 },
      { itemId: 'a-1', count: 1 },
      { itemId: 'b-1', count: 1 },
      { itemId: 'u-1', count: 3 },
      { itemId: 'u-2', count: 1 },
      { itemId: 'u-3', count: 1 },
      { itemId: 'u-4', count: 1 },
      { itemId: 'u-5', count: 1 },
      { itemId: 'sc-1', count: 1 },
      { itemId: 'plain-1', count: 1 },
    ],
    seedStats: { 'hero-a': { hp: 50, mp: 20 }, 'hero-b': { hp: 40, mp: 10 } },
  }
  return buildWorld(start, { 'hero-a': actorA, 'hero-b': actorB })
}

/** 构造合法 use 结果（成功 keep/close 或失败）。 */
export const completedUseOutcome = (world: WorldState): WorldItemUseOutcome => ({
  status: 'success',
  world,
  consumed: false,
  changed: false,
  effectResults: [],
  presentations: [],
  menu: 'keep',
})
