import { ACTOR_STATUS_DEFINITIONS } from './actor-condition.js'
import {
  assertArray,
  assertObject,
  isAllowedString,
  requireFiniteNumber,
  requireNonemptyId,
  requireOnlyKeys,
} from './content-validation-fields.js'
import { EQUIP_SLOT_IDS } from './equipment-effects.js'
import type { CombatStat, EquipEffect } from './item.js'

const COMBAT_STATS = ['attack', 'magicAttack', 'defense', 'speed', 'luck'] satisfies CombatStat[]

function checkBattleSprite(effect: Record<string, unknown>, ctx: string) {
  requireOnlyKeys(effect, ['kind', 'byActor'], ctx)
  const byActor = assertObject(effect.byActor, `${ctx}.byActor`)
  for (const [actorId, battleSprite] of Object.entries(byActor)) {
    if (actorId.length === 0 || actorId !== actorId.trim())
      throw new Error(`${ctx}.byActor: ActorDef.id 必须非空且不得包含首尾空格`)
    if (
      typeof battleSprite !== 'string' ||
      battleSprite.length === 0 ||
      battleSprite !== battleSprite.trim()
    )
      throw new Error(`${ctx}.byActor.${actorId}: 期望非空且无首尾空格的 BattleSpriteDef.id`)
  }
}

const CHECKS = {
  statBonus(effect, ctx) {
    if (!isAllowedString(effect.stat, COMBAT_STATS))
      throw new Error(`${ctx}.stat: 未知战斗属性 ${String(effect.stat)}`)
    requireFiniteNumber(effect.delta, `${ctx}.delta`)
  },
  resistance(effect, ctx) {
    if (!isAllowedString(effect.element, ['poison', 'wind', 'thunder', 'water', 'fire', 'earth']))
      throw new Error(`${ctx}.element: 未知抗性 ${String(effect.element)}`)
    requireFiniteNumber(effect.percent, `${ctx}.percent`)
  },
  maxPool(effect, ctx) {
    if (!isAllowedString(effect.pool, ['hp', 'mp'])) throw new Error(`${ctx}.pool: 期望 hp/mp`)
    requireFiniteNumber(effect.delta, `${ctx}.delta`)
  },
  grantStatus(effect, ctx) {
    if (
      typeof effect.status !== 'string' ||
      !Object.hasOwn(ACTOR_STATUS_DEFINITIONS, effect.status)
    )
      throw new Error(`${ctx}.status: 未知状态 ${String(effect.status)}`)
  },
  grantSkill(effect, ctx) {
    requireNonemptyId(effect.skillId, `${ctx}.skillId`)
  },
  battleSprite: checkBattleSprite,
  attackAll: null,
  regenHp: checkRegen,
  regenMp: checkRegen,
} satisfies Record<
  EquipEffect['kind'],
  ((effect: Record<string, unknown>, ctx: string) => void) | null
>

function checkRegen(effect: Record<string, unknown>, ctx: string) {
  requireFiniteNumber(effect.amount, `${ctx}.amount`)
}

function isEquipKind(kind: unknown): kind is EquipEffect['kind'] {
  return typeof kind === 'string' && Object.hasOwn(CHECKS, kind)
}

export function checkEquipment(value: unknown, path: string): void {
  const equip = assertObject(value, path)
  if (!isAllowedString(equip.slot, EQUIP_SLOT_IDS))
    throw new Error(`${path}.slot: 未知装备槽 ${String(equip.slot)}`)
  const equipableBy = assertArray<unknown>(equip.equipableBy, `${path}.equipableBy`)
  equipableBy.forEach((actorId, actorIndex) => {
    if (typeof actorId !== 'string' || actorId.length === 0)
      throw new Error(`${path}.equipableBy[${actorIndex}]: 期望非空 ActorDef.id`)
  })
  const effects = assertArray<unknown>(equip.effects, `${path}.effects`)
  let battleSpriteEffects = 0
  for (const [i, input] of effects.entries()) {
    const ctx = `${path}.effects[${i}]`
    const effect = assertObject(input, ctx)
    const kind = effect.kind
    if (!isEquipKind(kind)) throw new Error(`${ctx}.kind: 未知装备效果 ${String(kind)}`)
    CHECKS[kind]?.(effect, ctx)
    if (kind === 'battleSprite') battleSpriteEffects++
  }
  if (battleSpriteEffects > 1) throw new Error(`${path}.effects: battleSprite 效果最多一个`)
}
