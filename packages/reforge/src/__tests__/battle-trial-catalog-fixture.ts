import {
  type ActorDef,
  type EnemyDef,
  type ItemData,
  type ItemDataMap,
  type SkillData,
  validateActors,
  validateAssetCatalog,
  validateBattleFields,
  validateEnemies,
  validateEnemyTeams,
  validateItems,
  validateSkills,
} from '@type-pal/content'
import {
  type BattleTrialConfig,
  parseBattleTrialConfig,
  type TrialMember,
} from '../battle-trial-config.js'
import type { TrialCatalog } from '../battle-trial-prepare.js'

export function trialActor(maxHP = 100, maxMP = 50, initialMagic = ['fire']): ActorDef {
  return {
    id: 'hero',
    name: 'name.hero',
    spriteId: 'sprite.hero',
    battler: {
      baseStats: {
        level: 1,
        hp: maxHP,
        maxHP,
        mp: maxMP,
        maxMP,
        attack: 10,
        defense: 5,
        magicAttack: 8,
        speed: 3,
        luck: 2,
      },
      initialEquipment: {},
      initialMagic,
      battleSprite: 'battle.hero',
    },
  }
}
export function trialMember(overrides: Partial<TrialMember> = {}): TrialMember {
  return {
    actorId: 'hero',
    stats: {},
    equipment: {},
    skills: { kind: 'inherit' },
    hp: { kind: 'full' },
    mp: { kind: 'full' },
    ...overrides,
  }
}
export function trialConfig(
  members = [trialMember()],
  extra: Partial<Omit<BattleTrialConfig, 'party'>> = {},
) {
  return parseBattleTrialConfig({
    party: { members },
    enemies: { kind: 'team', teamId: 'wolves' },
    bag: { items: [] },
    fieldId: 0,
    music: { kind: 'default' },
    money: 0,
    auto: false,
    boss: false,
    ...extra,
  })
}
export function trialCatalogFixture(): TrialCatalog & { items: ItemDataMap } {
  const skill = (id: string): SkillData => ({
    id,
    name: `skill.${id}`,
    desc: '',
    cost: { mp: 2 },
    usableOutsideBattle: false,
    target: 'oneEnemy',
    effects: [{ kind: 'damage', power: 10, elemental: 0 }],
    animation: { effectSprite: 0 },
  })
  const item = (
    id: string,
    effects: NonNullable<ItemData['equip']>['effects'],
    equipableBy = ['hero'],
  ): ItemData => ({
    id,
    name: `item.${id}`,
    desc: [],
    buyPrice: 1,
    sellPrice: 0,
    sellable: true,
    equip: { slot: 'weapon', equipableBy, effects },
  })
  const enemy: EnemyDef = {
    id: 'slime',
    name: 'enemy.slime',
    battleSprite: 'battle.slime',
    yPosOffset: 0,
    stats: {
      health: 20,
      level: 1,
      exp: 1,
      cash: 1,
      attackStrength: 2,
      magicStrength: 0,
      defense: 0,
      dexterity: 1,
      fleeRate: 0,
      physicalResistance: 0,
      poisonResistance: 0,
      elemResistance: { wind: 0, thunder: 0, water: 0, fire: 0, earth: 0 },
      dualMove: false,
      collectValue: 0,
    },
    ai: { resistanceToSorcery: 0 },
    sounds: {},
  }
  const value: TrialCatalog & { items: ItemDataMap } = {
    actorsById: { hero: trialActor(), other: { ...trialActor(), id: 'other', name: 'name.other' } },
    skills: { fire: skill('fire'), ice: skill('ice') },
    items: {
      sword: item('sword', []),
      cursed: item('cursed', [], ['other']),
      maxpool: item('maxpool', [{ kind: 'maxPool', pool: 'hp', delta: 10 }]),
      ghostSkill: item('ghostSkill', [{ kind: 'grantSkill', skillId: 'fire' }]),
    },
    enemiesById: { slime: enemy },
    enemyTeamsById: {
      wolves: { id: 'wolves', slots: ['slime', null, null, null, null] },
      empty: { id: 'empty', slots: [null, null, null, null, null] },
    },
    battleFields: [
      { id: 0, screenWave: 0, magicEffect: { wind: 0, thunder: 0, water: 0, fire: 0, earth: 0 } },
    ],
    assetCatalog: { version: 1, assets: {} },
  }
  validateActors(Object.values(value.actorsById))
  validateSkills({ skills: Object.values(value.skills), levelUp: {} })
  validateEnemies(Object.values(value.enemiesById))
  validateEnemyTeams(Object.values(value.enemyTeamsById), new Set(Object.keys(value.enemiesById)))
  validateItems(Object.values(value.items))
  validateBattleFields(value.battleFields)
  validateAssetCatalog(value.assetCatalog)
  // 全空槽符合目录格式。选中后由试打诊断拒绝开战，资源可用性另走加载夹具。
  return value
}
