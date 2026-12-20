import { ACTOR_STATUS_DEFINITIONS } from './actor-condition.js'
import {
  assertArray,
  assertObject,
  isAllowedString,
  requireOnlyKeys,
  requireSafeInteger,
  validateOptionalAssetId,
} from './content-validation-fields.js'
import { THROW_EFFECT_KINDS, type ThrowEffect, type ThrowSpec } from './item.js'
import { validateSkillAnimation } from './skill-animation-validation.js'

function validateMagicStrength(input: unknown, ctx: string): void {
  const strength = assertObject(input, `${ctx}.strength`)
  if (strength.kind === 'fixed') {
    requireOnlyKeys(strength, ['kind', 'value'], `${ctx}.strength`)
    const value = requireSafeInteger(strength.value, `${ctx}.strength.value`)
    if (value < 0) throw new Error(`${ctx}.strength.value: 不得小于 0`)
  } else if (strength.kind === 'casterAttack') {
    requireOnlyKeys(strength, ['kind', 'bonus', 'multiplier'], `${ctx}.strength`)
    const bonus = requireSafeInteger(strength.bonus, `${ctx}.strength.bonus`)
    if (bonus < 0) throw new Error(`${ctx}.strength.bonus: 不得小于 0`)
    const multiplier = assertObject(strength.multiplier, `${ctx}.strength.multiplier`)
    requireOnlyKeys(multiplier, ['kind', 'min', 'max'], `${ctx}.strength.multiplier`)
    if (multiplier.kind !== 'uniformInt')
      throw new Error(`${ctx}.strength.multiplier.kind: 期望 uniformInt`)
    const min = requireSafeInteger(multiplier.min, `${ctx}.strength.multiplier.min`)
    const max = requireSafeInteger(multiplier.max, `${ctx}.strength.multiplier.max`)
    if (min < 0 || max < 0) throw new Error(`${ctx}.strength.multiplier: min/max 不得小于 0`)
    if (min > max) throw new Error(`${ctx}.strength.multiplier: min 不得大于 max`)
  } else {
    throw new Error(`${ctx}.strength.kind: 期望 fixed/casterAttack`)
  }
}

function isThrowEffectKind(kind: string): kind is ThrowEffect['kind'] {
  return Object.hasOwn(THROW_EFFECT_KINDS, kind)
}

/** 投掷效果独立于世界用途。每种效果只接受自身声明的字段。 */
function validateThrowEffect(effect: Record<string, unknown>, ctx: string): void {
  if (typeof effect.kind !== 'string') throw new Error(`${ctx}.kind: 期望 string`)
  if (!isThrowEffectKind(effect.kind)) throw new Error(`${ctx}.kind: 未知投掷效果 ${effect.kind}`)
  const kind = effect.kind
  switch (kind) {
    case 'magicDamage': {
      requireOnlyKeys(effect, ['kind', 'baseDamage', 'element', 'strength'], ctx)
      requireSafeInteger(effect.baseDamage, `${ctx}.baseDamage`)
      if (
        !isAllowedString(effect.element, [
          'none',
          'wind',
          'thunder',
          'water',
          'fire',
          'earth',
          'poison',
        ])
      )
        throw new Error(`${ctx}.element: 未知投掷元素 ${String(effect.element)}`)
      validateMagicStrength(effect.strength, ctx)
      break
    }
    case 'fixedDamage':
      requireOnlyKeys(effect, ['kind', 'amount'], ctx)
      if (requireSafeInteger(effect.amount, `${ctx}.amount`) <= 0)
        throw new Error(`${ctx}.amount: 期望正数`)
      break
    case 'applyPoison':
      requireOnlyKeys(effect, ['kind', 'poisonId'], ctx)
      if (typeof effect.poisonId !== 'string' || effect.poisonId.length === 0)
        throw new Error(`${ctx}.poisonId: 期望非空稳定 id`)
      break
    case 'currentHpDamage': {
      requireOnlyKeys(effect, ['kind', 'numerator', 'denominator', 'bonus', 'cap'], ctx)
      if (requireSafeInteger(effect.numerator, `${ctx}.numerator`) <= 0)
        throw new Error(`${ctx}.numerator: 期望正数`)
      if (requireSafeInteger(effect.denominator, `${ctx}.denominator`) <= 0)
        throw new Error(`${ctx}.denominator: 期望正数`)
      const bonus = requireSafeInteger(effect.bonus, `${ctx}.bonus`)
      if (bonus < 0) throw new Error(`${ctx}.bonus: 不得小于 0`)
      if (requireSafeInteger(effect.cap, `${ctx}.cap`) <= 0) throw new Error(`${ctx}.cap: 期望正数`)
      break
    }
    case 'applyStatus':
      requireOnlyKeys(effect, ['kind', 'status', 'turns', 'onResist'], ctx)
      if (
        typeof effect.status !== 'string' ||
        !Object.hasOwn(ACTOR_STATUS_DEFINITIONS, effect.status)
      )
        throw new Error(`${ctx}.status: 未知状态 ${String(effect.status)}`)
      if (requireSafeInteger(effect.turns, `${ctx}.turns`) <= 0)
        throw new Error(`${ctx}.turns: 期望正数`)
      if (effect.onResist !== 'continue' && effect.onResist !== 'stopTarget')
        throw new Error(`${ctx}.onResist: 期望 continue/stopTarget`)
      break
    case 'killIfHpAtMost': {
      requireOnlyKeys(effect, ['kind', 'percent'], ctx)
      const percent = requireSafeInteger(effect.percent, `${ctx}.percent`)
      if (percent <= 0) throw new Error(`${ctx}.percent: 期望正数`)
      if (percent > 100) throw new Error(`${ctx}.percent: 不得大于 100`)
      break
    }
    case 'damageAndHealCaster':
      requireOnlyKeys(effect, ['kind', 'damage', 'heal'], ctx)
      if (requireSafeInteger(effect.damage, `${ctx}.damage`) <= 0)
        throw new Error(`${ctx}.damage: 期望正数`)
      if (requireSafeInteger(effect.heal, `${ctx}.heal`) <= 0)
        throw new Error(`${ctx}.heal: 期望正数`)
      break
    default:
      throw new Error(`${ctx}.kind: 未处理的投掷效果 ${String(kind satisfies never)}`)
  }
}

/** 整表加载与战斗消耗前共用。空效果列表允许只播放投掷演出。 */
export function checkThrowSpec(value: unknown, ctx = 'throw'): asserts value is ThrowSpec {
  const thrown = assertObject(value, ctx)
  requireOnlyKeys(thrown, ['target', 'effects', 'sound', 'presentation'], ctx)
  if (thrown.target !== 'oneEnemy' && thrown.target !== 'allEnemies')
    throw new Error(`${ctx}.target: 期望 oneEnemy/allEnemies`)
  validateOptionalAssetId(thrown, 'sound', ctx)
  if (thrown.presentation !== undefined) {
    const presentation = assertObject(thrown.presentation, `${ctx}.presentation`)
    requireOnlyKeys(presentation, ['kind', 'animation'], `${ctx}.presentation`)
    if (presentation.kind !== 'magic') throw new Error(`${ctx}.presentation.kind: 期望 magic`)
    validateSkillAnimation(
      assertObject(presentation.animation, `${ctx}.presentation.animation`),
      `${ctx}.presentation.animation`,
    )
  }
  const effects = assertArray<Record<string, unknown>>(thrown.effects, `${ctx}.effects`)
  effects.forEach((effect, effectIndex) => {
    validateThrowEffect(effect, `${ctx}.effects[${effectIndex}]`)
  })
}
