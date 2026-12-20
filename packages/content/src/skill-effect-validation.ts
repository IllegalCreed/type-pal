import { ACTOR_STATUS_DEFINITIONS } from './actor-condition.js'
import {
  assertArray,
  isAllowedString,
  requireFiniteNumber,
  requireNonemptyId,
  requireNonnegativeInteger,
  requireOnlyKeys,
  requireSafeInteger,
  validateOptionalAssetId,
} from './content-validation-fields.js'
import type { SkillEffect } from './skill.js'

function checkStatus(value: unknown, where: string) {
  if (typeof value !== 'string' || !Object.hasOwn(ACTOR_STATUS_DEFINITIONS, value))
    throw new Error(`${where}: 未知状态 ${String(value)}`)
}

function checkRestoration(effect: Record<string, unknown>, ctx: string) {
  requireFiniteNumber(effect.amount, `${ctx}.amount`)
}

function checkBattleSprite(effect: Record<string, unknown>, ctx: string) {
  if (typeof effect.battleSprite !== 'string' || effect.battleSprite.length === 0)
    throw new Error(`${ctx}.battleSprite: 期望非空 BattleSpriteDef.id`)
}

type CheckEffect = (effect: Record<string, unknown>, ctx: string) => void
// A null entry is an effect with no payload, such as a guaranteed escape.
const CHECKS = {
  damage(effect, ctx) {
    requireFiniteNumber(effect.power, `${ctx}.power`)
    requireNonnegativeInteger(effect.elemental, `${ctx}.elemental`)
  },
  healHp: checkRestoration,
  healMp: checkRestoration,
  revive(effect, ctx) {
    requireFiniteNumber(effect.hpPercent, `${ctx}.hpPercent`)
  },
  applyStatus(effect, ctx) {
    checkStatus(effect.status, `${ctx}.status`)
    requireNonnegativeInteger(effect.turns, `${ctx}.turns`)
  },
  removeStatus(effect, ctx) {
    const statuses = assertArray<unknown>(effect.statuses, `${ctx}.statuses`)
    for (const [i, status] of statuses.entries()) checkStatus(status, `${ctx}.statuses[${i}]`)
  },
  applyPoison(effect, ctx) {
    requireNonemptyId(effect.poisonId, `${ctx}.poisonId`)
  },
  curePoison(effect, ctx) {
    // Both spell callers use the common tier when no poison or tier was specified.
    if (effect.poisonId !== undefined) requireNonemptyId(effect.poisonId, `${ctx}.poisonId`)
    if (
      effect.curesTier !== undefined &&
      !isAllowedString(effect.curesTier, ['common', 'severe', 'incurable'])
    )
      throw new Error(`${ctx}.curesTier: 期望 common/severe/incurable`)
  },
  buffStat(effect, ctx) {
    if (!isAllowedString(effect.stat, ['attack', 'defense', 'magic', 'dexterity']))
      throw new Error(`${ctx}.stat: 未知增益属性 ${String(effect.stat)}`)
    requireFiniteNumber(effect.percent, `${ctx}.percent`)
    if (effect.duration !== 'battle') requireFiniteNumber(effect.duration, `${ctx}.duration`)
  },
  gate(effect, ctx) {
    for (const key of ['chance', 'hpAtMostPercent'])
      if (effect[key] !== undefined) requireFiniteNumber(effect[key], `${ctx}.${key}`)
    if (effect.magicResist !== undefined && typeof effect.magicResist !== 'boolean')
      throw new Error(`${ctx}.magicResist: 期望 boolean`)
  },
  instantKill: null,
  resourceDelta(effect, ctx) {
    requireOnlyKeys(effect, ['kind', 'resource', 'delta'], ctx)
    if (effect.resource !== 'hp' && effect.resource !== 'mp')
      throw new Error(`${ctx}.resource: 只支持 hp/mp`)
    requireFiniteNumber(effect.delta, `${ctx}.delta`)
  },
  steal(effect, ctx) {
    requireFiniteNumber(effect.rate, `${ctx}.rate`)
  },
  collectTreasure: null,
  summon(effect, ctx) {
    if ('godId' in effect) throw new Error(`${ctx}.godId: 已退役；请使用 battleSprite`)
    checkBattleSprite(effect, ctx)
    for (const key of ['xOffset', 'yOffset'] as const)
      if (effect[key] !== undefined) requireSafeInteger(effect[key], `${ctx}.${key}`)
    for (const key of ['speed', 'tint'])
      if (effect[key] !== undefined) requireFiniteNumber(effect[key], `${ctx}.${key}`)
    validateOptionalAssetId(effect, 'sound', ctx)
  },
  trance(effect, ctx) {
    if ('sprite' in effect) throw new Error(`${ctx}.sprite: 已退役；请使用 battleSprite`)
    checkBattleSprite(effect, ctx)
  },
  fleeBattle: null,
  moneyDamage(effect, ctx) {
    requireNonnegativeInteger(effect.maxSpend, `${ctx}.maxSpend`)
    requireFiniteNumber(effect.num, `${ctx}.num`)
    requireFiniteNumber(effect.den, `${ctx}.den`, { positive: true })
    requireNonnegativeInteger(effect.elemental, `${ctx}.elemental`)
  },
} satisfies Record<SkillEffect['kind'], CheckEffect | null>

function isSkillEffectKind(kind: string): kind is SkillEffect['kind'] {
  return Object.hasOwn(CHECKS, kind)
}

export function validateSkillEffect(effect: Record<string, unknown>, ctx: string): void {
  if (typeof effect.kind !== 'string') throw new Error(`${ctx}.kind: 期望 string`)
  if (!isSkillEffectKind(effect.kind)) throw new Error(`${ctx}.kind: 未知技能效果 ${effect.kind}`)
  CHECKS[effect.kind]?.(effect, ctx)
}
