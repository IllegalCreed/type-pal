import {
  type ActorDef,
  buildWorld,
  type ItemDataMap,
  type SkillDataMap,
  type StartWorld,
  type WorldState,
} from '@type-pal/content'

// 单人初始世界。装备和已学法术也必须能在同一份目录解析。
const hero: ActorDef = {
  id: 'li-xiaoyao',
  name: 'name.li-xiaoyao',
  spriteId: 'li-xiaoyao',
  battler: {
    baseStats: {
      level: 1,
      hp: 150,
      maxHP: 150,
      mp: 100,
      maxMP: 100,
      attack: 33,
      defense: 32,
      magicAttack: 20,
      speed: 28,
      luck: 32,
    },
    initialEquipment: { weapon: '166', accessory: '249' },
    initialMagic: ['296', '298', '299'],
    battleSprite: 'battle-sprite.li-xiaoyao',
  },
}

export const makeTestItems = (): ItemDataMap => ({
  '166': {
    id: '166',
    name: '木剑',
    desc: [],
    buyPrice: 0,
    sellPrice: 0,
    sellable: true,
    equip: { slot: 'weapon', equipableBy: ['li-xiaoyao'], effects: [] },
  },
  '249': {
    id: '249',
    name: '护腕',
    desc: [],
    buyPrice: 0,
    sellPrice: 0,
    sellable: true,
    equip: { slot: 'accessory', equipableBy: ['li-xiaoyao'], effects: [] },
  },
  '267': {
    id: '267',
    name: '土灵珠',
    desc: [],
    buyPrice: 0,
    sellPrice: 0,
    sellable: false,
    equip: {
      slot: 'accessory',
      equipableBy: ['li-xiaoyao'],
      effects: [{ kind: 'resistance', element: 'earth', percent: 50 }],
    },
    use: {
      target: 'scene',
      consuming: false,
      effects: [{ kind: 'runScript', script: { chunk: 'shared/0', id: 'x' } }],
    },
  },
  '61': {
    id: '61',
    name: '观音符',
    desc: [],
    buyPrice: 0,
    sellPrice: 0,
    sellable: true,
    use: { target: 'oneAlly', consuming: true, effects: [{ kind: 'healHp', amount: 150 }] },
  },
  '78': {
    id: '78',
    name: '茶叶蛋',
    desc: [],
    buyPrice: 0,
    sellPrice: 0,
    sellable: true,
    use: {
      target: 'oneAlly',
      consuming: true,
      effects: [
        { kind: 'healHp', amount: 15 },
        { kind: 'healMp', amount: 15 },
      ],
    },
  },
})

export const makeTestSkills = (): SkillDataMap => ({
  '296': {
    id: '296',
    name: '气疗术',
    desc: '',
    cost: { mp: 6 },
    usableOutsideBattle: true,
    target: 'oneAlly',
    effects: [{ kind: 'healHp', amount: 75 }],
    animation: { effectSprite: 27 },
  },
  '298': {
    id: '298',
    name: '凝神归元',
    desc: '',
    cost: { mp: 18 },
    usableOutsideBattle: true,
    target: 'oneAlly',
    effects: [{ kind: 'healHp', amount: 220 }],
    animation: { effectSprite: 29 },
  },
  '299': {
    id: '299',
    name: '元灵归心术',
    desc: '',
    cost: { mp: 40 },
    usableOutsideBattle: true,
    target: 'oneAlly',
    effects: [{ kind: 'healHp', amount: 500 }],
    animation: { effectSprite: 29 },
  },
})

const startWorld: StartWorld = {
  party: ['li-xiaoyao'],
  money: 0,
  inventory: [
    { itemId: '267', count: 1 },
    { itemId: '61', count: 2 },
    { itemId: '78', count: 1 },
  ],
  seedStats: { 'li-xiaoyao': { hp: 100, mp: 30 } },
}

export function makeTestWorld(): WorldState {
  return buildWorld(startWorld, { 'li-xiaoyao': hero })
}
