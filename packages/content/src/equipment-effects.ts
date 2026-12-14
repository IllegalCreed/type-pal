import type { ActorDef } from './actor.js'
import type { ElementVec } from './battle-formulas.js'
import type { CharacterInstance } from './character.js'
import type { CombatStat, EquipEffect, ItemData } from './item.js'
import type { StatusId } from './skill.js'

/** 装备槽顺序同时决定多件装备覆写战斗形象时的优先级。 */
export const EQUIP_SLOT_IDS = ['weapon', 'head', 'body', 'cloak', 'feet', 'accessory'] as const
export type EquipSlot = (typeof EQUIP_SLOT_IDS)[number]

function* equippedEffects(
  equipment: CharacterInstance['equipment'],
  items: Readonly<Record<string, Pick<ItemData, 'equip'>>>,
): Iterable<EquipEffect> {
  for (const itemId of Object.values(equipment)) yield* items[itemId]?.equip?.effects ?? []
}

/** 战斗装配和菜单共用角色基础属性与当前装备加成。 */
export function effectiveStat(
  char: CharacterInstance,
  stat: CombatStat,
  items: Readonly<Record<string, Pick<ItemData, 'equip'>>>,
): number {
  let value = char[stat]
  for (const effect of equippedEffects(char.equipment, items)) {
    if (effect.kind === 'statBonus' && effect.stat === stat) value += effect.delta
  }
  return value
}

/**
 * 有效抗性 = Σ 已穿戴装备的 resistance(五灵 + 毒),上限 100(fight.c poisonRes/elemRes 累加封顶)。
 * **live 派生(红线):每次 battle 建态时读装备算,严禁 equip 时烙进可变槽**——卸装即失效,
 * 原版 RemoveEquipmentEffect 语义天然满足。玩家侧喂 calcMagicDamage.elemRes/poisonRes。
 */
export function effectiveResistances(
  char: CharacterInstance,
  items: Record<string, ItemData>,
): { elemRes: ElementVec; poisonRes: number } {
  const elem = { wind: 0, thunder: 0, water: 0, fire: 0, earth: 0 }
  let poison = 0
  for (const effect of equippedEffects(char.equipment, items)) {
    if (effect.kind !== 'resistance') continue
    if (effect.element === 'poison') poison += effect.percent
    else elem[effect.element] += effect.percent
  }
  return {
    elemRes: {
      wind: Math.min(100, elem.wind),
      thunder: Math.min(100, elem.thunder),
      water: Math.min(100, elem.water),
      fire: Math.min(100, elem.fire),
      earth: Math.min(100, elem.earth),
    },
    poisonRes: Math.min(100, poison),
  }
}

/**
 * 有效技能 = 已学技能 ∪ 装备授予技能(grantSkill;土灵珠授山神、圣灵珠授术)。
 * **live 派生(红线):learnedSkills ∪ 装备授予集,严禁 equip 时烙进 learnedSkills 可变槽**
 * —— 卸装即失效(原版 UpdateEquipments memset 重跑 scriptOnEquip 语义)。去重保序(学的在前)。
 */
export function effectiveSkills(
  learned: readonly string[],
  char: CharacterInstance,
  items: Record<string, ItemData>,
): string[] {
  const out = [...learned]
  const seen = new Set(learned)
  for (const effect of equippedEffects(char.equipment, items)) {
    if (effect.kind === 'grantSkill' && !seen.has(effect.skillId)) {
      seen.add(effect.skillId)
      out.push(effect.skillId)
    }
  }
  return out
}

/**
 * 当前战斗形象的唯一派生口：Actor 基础 → 持久 appearance → 固定装备槽顺序 → 战斗 transient。
 * 装备与 transient 都是 live 计算，绝不烙回 ActorDef/CharacterInstance。
 */
export function effectiveBattleSpriteId(
  char: CharacterInstance,
  actor: ActorDef | undefined,
  items: Record<string, ItemData>,
  transient?: string,
): string | undefined {
  let battleSprite = actor?.battler?.battleSprite
  if (char.appearance?.battleSprite) battleSprite = char.appearance.battleSprite
  for (const slot of EQUIP_SLOT_IDS) {
    const itemId = char.equipment[slot]
    if (!itemId) continue
    for (const effect of items[itemId]?.equip?.effects ?? []) {
      if (effect.kind !== 'battleSprite' || !Object.hasOwn(effect.byActor, char.template)) continue
      const mapped = effect.byActor[char.template]
      if (mapped) battleSprite = mapped
    }
  }
  return transient ?? battleSprite
}

/**
 * 装备授予的常驻状态(grantStatus;仙女剑→连击 dualAttack)。返回 StatusId 列表。
 * **live 派生(红线):建态时读装备,严禁 equip 时烙进 status 可变槽**——卸装即失效。
 */
export function effectiveGrantedStatuses(
  char: CharacterInstance,
  items: Record<string, ItemData>,
): StatusId[] {
  const out: StatusId[] = []
  for (const effect of equippedEffects(char.equipment, items)) {
    if (effect.kind === 'grantStatus' && !out.includes(effect.status)) out.push(effect.status)
  }
  return out
}

/** 该角色装备是否授予「攻击全体」(长鞭 attackAll;live 派生红线同上)。 */
export function equipGrantsAttackAll(
  char: CharacterInstance,
  items: Record<string, ItemData>,
): boolean {
  for (const effect of equippedEffects(char.equipment, items))
    if (effect.kind === 'attackAll') return true
  return false
}

/**
 * 战斗的每回合回复从当前装备求和。寿葫芦在原版使用等级 99 的毒槽，这里由装备效果承担。
 */
export function effectiveRegen(
  char: CharacterInstance,
  items: Record<string, ItemData>,
): { hp: number; mp: number } {
  let hp = 0
  let mp = 0
  for (const effect of equippedEffects(char.equipment, items)) {
    if (effect.kind === 'regenHp') hp += effect.amount
    else if (effect.kind === 'regenMp') mp += effect.amount
  }
  return { hp, mp }
}
