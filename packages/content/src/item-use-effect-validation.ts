import { ACTOR_STATUS_DEFINITIONS, CARRIED_STATUS_TURN_RANGE } from './actor-condition.js'
import { AUTHOR_ITEM_USE_EFFECT_KINDS } from './author-item-core.js'
import {
  type CommandValidationOptions,
  checkBaseAuthorCommands,
  checkEntityAddress,
} from './author-script-core.js'
import {
  assertArray,
  assertObject,
  isAllowedString,
  requireFiniteNumber,
  requireOnlyKeys,
} from './content-validation-fields.js'
import { checkLevelGrowthCount } from './growth-limit.js'
import { ITEM_USE_EFFECT_KINDS, type ItemUseEffect } from './item.js'
import { checkScriptRef } from './script-library.js'

function assertNever(value: never, ctx: string): never {
  throw new Error(`${ctx}: 未处理的判别值 ${String(value)}`)
}

function validateOptionalUnavailableMessage(effect: Record<string, unknown>, ctx: string): void {
  if (
    effect.unavailableMessage !== undefined &&
    (typeof effect.unavailableMessage !== 'string' || effect.unavailableMessage.length === 0)
  )
    throw new Error(`${ctx}.unavailableMessage: 期望非空 string`)
}

function validateRemovedStatuses(effect: Record<string, unknown>, ctx: string): void {
  const statuses = assertArray<unknown>(effect.statuses, `${ctx}.statuses`)
  if (statuses.length === 0) throw new Error(`${ctx}.statuses: 不得为空`)
  const seen = new Set<string>()
  statuses.forEach((status, index) => {
    if (typeof status !== 'string' || !Object.hasOwn(ACTOR_STATUS_DEFINITIONS, status))
      throw new Error(`${ctx}.statuses[${index}]: 未知状态 ${String(status)}`)
    if (seen.has(status)) throw new Error(`${ctx}.statuses[${index}]: 状态 ${status} 重复`)
    seen.add(status)
  })
}

function validatePoisonCure(effect: Record<string, unknown>, ctx: string): void {
  if (
    effect.curesTier !== undefined &&
    !isAllowedString(effect.curesTier, ['common', 'severe', 'incurable'])
  )
    throw new Error(`${ctx}.curesTier: 期望 common/severe/incurable`)
  if (
    effect.poisonId !== undefined &&
    (typeof effect.poisonId !== 'string' || effect.poisonId.length === 0)
  )
    throw new Error(`${ctx}.poisonId: 期望非空稳定 id`)
  if (effect.curesTier === undefined && effect.poisonId === undefined)
    throw new Error(`${ctx}: curesTier/poisonId 至少需要一个`)
}

function validateItemAmount(entry: Record<string, unknown>, path: string): void {
  if (typeof entry.itemId !== 'string' || entry.itemId.length === 0)
    throw new Error(`${path}.itemId: 期望非空 string`)
  requireFiniteNumber(entry.count, `${path}.count`, { positive: true, integer: true })
}

function validateRecipes(effect: Record<string, unknown>, ctx: string): void {
  validateOptionalUnavailableMessage(effect, ctx)
  const recipes = assertArray<Record<string, unknown>>(effect.recipes, `${ctx}.recipes`)
  if (recipes.length === 0) throw new Error(`${ctx}.recipes: 至少需要一条配方`)
  for (const [recipeIndex, recipe] of recipes.entries()) {
    for (const field of ['ingredients', 'products'] as const) {
      const entries = assertArray<Record<string, unknown>>(
        recipe[field],
        `${ctx}.recipes[${recipeIndex}].${field}`,
      )
      if (entries.length === 0) throw new Error(`${ctx}.recipes[${recipeIndex}].${field}: 不得为空`)
      for (const [entryIndex, entry] of entries.entries()) {
        const path = `${ctx}.recipes[${recipeIndex}].${field}[${entryIndex}]`
        validateItemAmount(entry, path)
      }
    }
  }
}

function validateResourceDraw(effect: Record<string, unknown>, ctx: string): void {
  validateOptionalUnavailableMessage(effect, ctx)
  if (typeof effect.resource !== 'string' || effect.resource.trim().length === 0)
    throw new Error(`${ctx}.resource: 期望非空稳定 id`)
  if (effect.resource !== effect.resource.trim())
    throw new Error(`${ctx}.resource: 稳定 id 不得包含首尾空白`)
  const maxRoll = requireFiniteNumber(effect.maxRoll, `${ctx}.maxRoll`, {
    positive: true,
    integer: true,
  })
  const rewards = assertArray<Record<string, unknown>>(effect.rewards, `${ctx}.rewards`)
  if (rewards.length !== maxRoll)
    throw new Error(`${ctx}.rewards: 档位数必须恰好等于 maxRoll（${rewards.length} != ${maxRoll}）`)
  rewards.forEach((entry, rewardIndex) => {
    const path = `${ctx}.rewards[${rewardIndex}]`
    validateItemAmount(entry, path)
  })
}

function validateChanceGate(effect: Record<string, unknown>, ctx: string): void {
  const chance =
    effect.chance === undefined
      ? 100
      : requireFiniteNumber(effect.chance, `${ctx}.chance`, {
          positive: true,
          integer: true,
        })
  if (chance > 100) throw new Error(`${ctx}.chance: 不得大于 100`)
  if (effect.consumeOnFailure !== undefined && typeof effect.consumeOnFailure !== 'boolean')
    throw new Error(`${ctx}.consumeOnFailure: 期望 boolean`)
}

function isItemUseEffectKind(kind: string): kind is ItemUseEffect['kind'] {
  return Object.hasOwn(ITEM_USE_EFFECT_KINDS, kind)
}

export function validateItemUseEffect(effect: Record<string, unknown>, ctx: string): void {
  if (typeof effect.kind !== 'string') throw new Error(`${ctx}.kind: 期望 string`)
  if (!isItemUseEffectKind(effect.kind)) throw new Error(`${ctx}.kind: 未知物品效果 ${effect.kind}`)
  const kind = effect.kind
  switch (kind) {
    case 'healHp':
    case 'healMp':
      requireFiniteNumber(effect.amount, `${ctx}.amount`, { nonzero: true, integer: true })
      break
    case 'extraPoisonRes':
      requireFiniteNumber(effect.amount, `${ctx}.amount`, { positive: true, integer: true })
      break
    case 'revive': {
      const percent = requireFiniteNumber(effect.hpPercent, `${ctx}.hpPercent`, { positive: true })
      if (percent > 100) throw new Error(`${ctx}.hpPercent: 不得大于 100`)
      break
    }
    case 'applyStatus':
      if (
        typeof effect.status !== 'string' ||
        !Object.hasOwn(ACTOR_STATUS_DEFINITIONS, effect.status)
      )
        throw new Error(`${ctx}.status: 未知状态 ${String(effect.status)}`)
      if (
        requireFiniteNumber(effect.turns, `${ctx}.turns`, { positive: true, integer: true }) >
        CARRIED_STATUS_TURN_RANGE.max
      )
        throw new Error(`${ctx}.turns: 不得大于 ${CARRIED_STATUS_TURN_RANGE.max}`)
      break
    case 'removeStatus':
      validateRemovedStatuses(effect, ctx)
      break
    case 'applyPoison':
      if (typeof effect.poisonId !== 'string' || effect.poisonId.length === 0)
        throw new Error(`${ctx}.poisonId: 期望非空稳定 id`)
      break
    case 'curePoison':
      validatePoisonCure(effect, ctx)
      break
    case 'permanentStatBoost':
      if (
        !isAllowedString(effect.stat, [
          'attack',
          'magicAttack',
          'defense',
          'speed',
          'luck',
          'maxHP',
          'maxMP',
        ])
      )
        throw new Error(`${ctx}.stat: 未知永久属性 ${String(effect.stat)}`)
      requireFiniteNumber(effect.delta, `${ctx}.delta`, { nonzero: true, integer: true })
      break
    case 'gate':
      validateChanceGate(effect, ctx)
      break
    case 'runScript':
      checkScriptRef(effect.script, `${ctx}.script`)
      break
    case 'runSceneHook':
      if (effect.hook !== 'onTeleport') throw new Error(`${ctx}.hook: 当前只支持 onTeleport`)
      validateOptionalUnavailableMessage(effect, ctx)
      break
    case 'craftRecipe':
      validateRecipes(effect, ctx)
      break
    case 'drawFromResourcePool':
      validateResourceDraw(effect, ctx)
      break
    case 'hideParty':
      requireFiniteNumber(effect.turns, `${ctx}.turns`, { positive: true, integer: true })
      break
    case 'modifyHostileAwareness':
      if (effect.rangeMultiplier !== 0 && effect.rangeMultiplier !== 3)
        throw new Error(`${ctx}.rangeMultiplier: 期望 0 或 3`)
      requireFiniteNumber(effect.durationMs, `${ctx}.durationMs`, {
        positive: true,
        integer: true,
      })
      break
    case 'scaleCurrentHp':
      requireFiniteNumber(effect.numerator, `${ctx}.numerator`, {
        positive: true,
        integer: true,
      })
      requireFiniteNumber(effect.denominator, `${ctx}.denominator`, {
        positive: true,
        integer: true,
      })
      break
    case 'levelUp':
      checkLevelGrowthCount(
        requireFiniteNumber(effect.levels, `${ctx}.levels`, { positive: true, integer: true }),
        `${ctx}.levels`,
      )
      break
    case 'placeEntityInFront':
      checkEntityAddress(effect.target, `${ctx}.target`)
      requireFiniteNumber(effect.state, `${ctx}.state`, { integer: true })
      validateOptionalUnavailableMessage(effect, ctx)
      break
    case 'dieIfNotPoisoned':
      break
    default:
      assertNever(kind, `${ctx}.kind`)
  }
}

export function validateAuthorItemUseEffect(
  effect: Record<string, unknown>,
  ctx: string,
  options: CommandValidationOptions,
): void {
  if (typeof effect.kind !== 'string') throw new Error(`${ctx}.kind: 期望 string`)
  if (!Object.hasOwn(AUTHOR_ITEM_USE_EFFECT_KINDS, effect.kind))
    throw new Error(`${ctx}.kind: 未知作者物品效果 ${effect.kind}`)
  if (effect.kind === 'runScript') {
    requireOnlyKeys(effect, ['kind', 'script'], ctx)
    if (typeof effect.script !== 'string' || effect.script.trim().length === 0)
      throw new Error(`${ctx}.script: 期望稳定 shared script id`)
    return
  }
  if (effect.kind === 'itemPrivateScript') {
    requireOnlyKeys(effect, ['kind', 'script'], ctx)
    const script = assertObject(effect.script, `${ctx}.script`)
    requireOnlyKeys(script, ['id', 'label', 'body'], `${ctx}.script`)
    if (script.id !== 'use') throw new Error(`${ctx}.script.id: item-private 固定为 use`)
    if (script.label !== undefined && typeof script.label !== 'string')
      throw new Error(`${ctx}.script.label: 期望 string`)
    checkBaseAuthorCommands(script.body, `${ctx}.script.body`, options)
    return
  }
  validateItemUseEffect(effect, ctx)
}
