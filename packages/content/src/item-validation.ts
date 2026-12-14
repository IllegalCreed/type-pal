import { ACTOR_STATUS_DEFINITIONS, CARRIED_STATUS_TURN_RANGE } from './actor-condition.js'
import {
  AUTHOR_ITEM_USE_EFFECT_KINDS,
  type AuthorItemCore,
  type AuthorItemUseEffect,
  authorItemUseSupportsContext,
} from './author-item-core.js'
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
  requireKeys,
  requireOnlyKeys,
  requireSafeInteger,
  validateOptionalAssetId,
} from './content-validation-fields.js'
import {
  ITEM_USE_EFFECT_KINDS,
  type ItemData,
  type ItemUseEffect,
  itemUseSupportsContext,
  THROW_EFFECT_KINDS,
  type ThrowEffect,
} from './item.js'
import { isRuntimeItemPrivateScriptRef } from './item-script-runtime-ref.js'
import { checkScriptRef } from './script-library.js'
import { validateSkillAnimation } from './skill-validation.js'

const SCENE_ITEM_EFFECT_KINDS = new Set<string>([
  'runScript',
  'runSceneHook',
  'craftRecipe',
  'drawFromResourcePool',
  'modifyHostileAwareness',
  'placeEntityInFront',
])

function isSceneItemEffect(kind: unknown): boolean {
  return typeof kind === 'string' && SCENE_ITEM_EFFECT_KINDS.has(kind)
}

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

function validateItemUseEffect(effect: Record<string, unknown>, ctx: string): void {
  if (typeof effect.kind !== 'string') throw new Error(`${ctx}.kind: 期望 string`)
  if (!Object.hasOwn(ITEM_USE_EFFECT_KINDS, effect.kind))
    throw new Error(`${ctx}.kind: 未知物品效果 ${effect.kind}`)
  const kind = effect.kind as ItemUseEffect['kind']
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
    case 'removeStatus': {
      const statuses = assertArray<unknown>(effect.statuses, `${ctx}.statuses`)
      if (statuses.length === 0) throw new Error(`${ctx}.statuses: 不得为空`)
      const seen = new Set<string>()
      statuses.forEach((status, index) => {
        if (typeof status !== 'string' || !Object.hasOwn(ACTOR_STATUS_DEFINITIONS, status))
          throw new Error(`${ctx}.statuses[${index}]: 未知状态 ${String(status)}`)
        if (seen.has(status)) throw new Error(`${ctx}.statuses[${index}]: 状态 ${status} 重复`)
        seen.add(status)
      })
      break
    }
    case 'applyPoison':
      if (typeof effect.poisonId !== 'string' || effect.poisonId.length === 0)
        throw new Error(`${ctx}.poisonId: 期望非空稳定 id`)
      break
    case 'curePoison':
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
    case 'gate': {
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
      break
    }
    case 'runScript':
      checkScriptRef(effect.script, `${ctx}.script`)
      break
    case 'runSceneHook':
      if (effect.hook !== 'onTeleport') throw new Error(`${ctx}.hook: 当前只支持 onTeleport`)
      validateOptionalUnavailableMessage(effect, ctx)
      break
    case 'craftRecipe': {
      validateOptionalUnavailableMessage(effect, ctx)
      const recipes = assertArray<Record<string, unknown>>(effect.recipes, `${ctx}.recipes`)
      if (recipes.length === 0) throw new Error(`${ctx}.recipes: 至少需要一条配方`)
      for (const [recipeIndex, recipe] of recipes.entries()) {
        for (const field of ['ingredients', 'products'] as const) {
          const entries = assertArray<Record<string, unknown>>(
            recipe[field],
            `${ctx}.recipes[${recipeIndex}].${field}`,
          )
          if (entries.length === 0)
            throw new Error(`${ctx}.recipes[${recipeIndex}].${field}: 不得为空`)
          for (const [entryIndex, entry] of entries.entries()) {
            const path = `${ctx}.recipes[${recipeIndex}].${field}[${entryIndex}]`
            if (typeof entry.itemId !== 'string' || entry.itemId.length === 0)
              throw new Error(`${path}.itemId: 期望非空 string`)
            requireFiniteNumber(entry.count, `${path}.count`, { positive: true, integer: true })
          }
        }
      }
      break
    }
    case 'drawFromResourcePool': {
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
        throw new Error(
          `${ctx}.rewards: 档位数必须恰好等于 maxRoll（${rewards.length} != ${maxRoll}）`,
        )
      rewards.forEach((entry, rewardIndex) => {
        const path = `${ctx}.rewards[${rewardIndex}]`
        if (typeof entry.itemId !== 'string' || entry.itemId.length === 0)
          throw new Error(`${path}.itemId: 期望非空 string`)
        requireFiniteNumber(entry.count, `${path}.count`, { positive: true, integer: true })
      })
      break
    }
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
      requireFiniteNumber(effect.levels, `${ctx}.levels`, { positive: true, integer: true })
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

/** 投掷效果独立 guard；每个判别分支严格 exact-key，非法内容不得进入消费阶段。 */
function validateThrowEffect(effect: Record<string, unknown>, ctx: string): void {
  if (typeof effect.kind !== 'string') throw new Error(`${ctx}.kind: 期望 string`)
  if (!Object.hasOwn(THROW_EFFECT_KINDS, effect.kind))
    throw new Error(`${ctx}.kind: 未知投掷效果 ${effect.kind}`)
  const kind = effect.kind as ThrowEffect['kind']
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
      const strength = assertObject(effect.strength, `${ctx}.strength`) as Record<string, unknown>
      if (strength.kind === 'fixed') {
        requireOnlyKeys(strength, ['kind', 'value'], `${ctx}.strength`)
        const value = requireSafeInteger(strength.value, `${ctx}.strength.value`)
        if (value < 0) throw new Error(`${ctx}.strength.value: 不得小于 0`)
      } else if (strength.kind === 'casterAttack') {
        requireOnlyKeys(strength, ['kind', 'bonus', 'multiplier'], `${ctx}.strength`)
        const bonus = requireSafeInteger(strength.bonus, `${ctx}.strength.bonus`)
        if (bonus < 0) throw new Error(`${ctx}.strength.bonus: 不得小于 0`)
        const multiplier = assertObject(
          strength.multiplier,
          `${ctx}.strength.multiplier`,
        ) as Record<string, unknown>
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
      assertNever(kind, `${ctx}.kind`)
  }
}

/** 单条当前投掷能力的公开 fail-closed 边界；战斗消费前与整表 validator 共用。 */
export function checkThrowSpec(
  value: unknown,
  ctx = 'throw',
): asserts value is import('./item.js').ThrowSpec {
  const thrown = assertObject(value, ctx) as Record<string, unknown>
  requireOnlyKeys(thrown, ['target', 'effects', 'sound', 'presentation'], ctx)
  if (thrown.target !== 'oneEnemy' && thrown.target !== 'allEnemies')
    throw new Error(`${ctx}.target: 期望 oneEnemy/allEnemies`)
  validateOptionalAssetId(thrown, 'sound', ctx)
  if (thrown.presentation !== undefined) {
    const presentation = assertObject(thrown.presentation, `${ctx}.presentation`) as Record<
      string,
      unknown
    >
    requireOnlyKeys(presentation, ['kind', 'animation'], `${ctx}.presentation`)
    if (presentation.kind !== 'magic') throw new Error(`${ctx}.presentation.kind: 期望 magic`)
    validateSkillAnimation(
      assertObject(presentation.animation, `${ctx}.presentation.animation`) as Record<
        string,
        unknown
      >,
      `${ctx}.presentation.animation`,
    )
  }
  const effects = assertArray<Record<string, unknown>>(thrown.effects, `${ctx}.effects`)
  effects.forEach((effect, effectIndex) => {
    validateThrowEffect(effect, `${ctx}.effects[${effectIndex}]`)
  })
}

function validateAuthorItemUseEffect(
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
    const script = assertObject(effect.script, `${ctx}.script`) as Record<string, unknown>
    requireOnlyKeys(script, ['id', 'label', 'body'], `${ctx}.script`)
    if (script.id !== 'use') throw new Error(`${ctx}.script.id: item-private 固定为 use`)
    if (script.label !== undefined && typeof script.label !== 'string')
      throw new Error(`${ctx}.script.label: 期望 string`)
    checkBaseAuthorCommands(script.body, `${ctx}.script.body`, options)
    return
  }
  validateItemUseEffect(effect, ctx)
}

function isItemPrivateRuntimeEffect(effect: Record<string, unknown>, itemId: string): boolean {
  if (effect.kind !== 'runScript') return false
  const script = effect.script
  if (typeof script !== 'object' || script === null || Array.isArray(script)) return false
  const ref = script as Record<string, unknown>
  return (
    typeof ref.chunk === 'string' &&
    isRuntimeItemPrivateScriptRef({ chunk: ref.chunk }) &&
    ref.id === itemId
  )
}

export function validateItems(json: unknown): ItemData[] {
  const arr = assertArray<ItemData>(json, 'items')
  arr.forEach((it, i) => {
    const o = assertObject(it, `items[${i}]`)
    requireKeys(o, ['id', 'name', 'buyPrice', 'sellPrice', 'sellable'], `items[${i}]`)
    if (typeof (it as { id: unknown }).id !== 'string') throw new Error(`items[${i}]: id 非string`)
    const record = it as unknown as Record<string, unknown>
    validateOptionalAssetId(record, 'icon', `items[${i}]`)
    for (const field of ['use', 'throw'] as const) {
      if (record[field] === undefined) continue
      const spec = assertObject(record[field], `items[${i}].${field}`) as Record<string, unknown>
      validateOptionalAssetId(spec, 'sound', `items[${i}].${field}`)
    }
    if (record.use !== undefined) {
      const use = assertObject(record.use, `items[${i}].use`) as Record<string, unknown>
      if (typeof use.consuming !== 'boolean')
        throw new Error(`items[${i}].use.consuming: 期望 boolean`)
      if (!isAllowedString(use.target, ['oneAlly', 'allAllies', 'self', 'scene']))
        throw new Error(`items[${i}].use.target: 期望 oneAlly/allAllies/self/scene`)
      if (use.battleOnly !== undefined && typeof use.battleOnly !== 'boolean')
        throw new Error(`items[${i}].use.battleOnly: 期望 boolean`)
      if (use.menuAfterUse !== undefined && !isAllowedString(use.menuAfterUse, ['keep', 'close']))
        throw new Error(`items[${i}].use.menuAfterUse: 期望 keep/close`)
      const effects = assertArray<Record<string, unknown>>(use.effects, `items[${i}].use.effects`)
      const itemId = String(record.id)
      const isPrivateRuntime = (effect: Record<string, unknown>) =>
        isItemPrivateRuntimeEffect(effect, itemId)
      const external = effects.filter(
        (effect) =>
          (effect.kind === 'runScript' && !isPrivateRuntime(effect)) ||
          effect.kind === 'runSceneHook' ||
          effect.kind === 'placeEntityInFront',
      )
      if (external.length > 0 && (external.length !== 1 || effects.length !== 1))
        throw new Error(
          `items[${i}].use.effects: 外部脚本/场景钩子必须作为唯一效果；复杂编排请放入被引用脚本，以免失败时提交半套世界修改`,
        )
      effects.forEach((effect, effectIndex) => {
        validateItemUseEffect(effect, `items[${i}].use.effects[${effectIndex}]`)
      })
      const typedUse = use as unknown as import('./item.js').UseSpec
      const supportsWorld = itemUseSupportsContext(typedUse, 'world')
      const supportsBattle = itemUseSupportsContext(typedUse, 'battle')
      if (
        use.battleOnly !== true &&
        effects.some((effect) => effect.kind === 'applyStatus' && effect.status === 'puppet')
      )
        throw new Error(
          `items[${i}].use.effects: 傀儡只能用于战斗中已倒下的队员，必须标记 battleOnly`,
        )
      if (effects.length > 0 && use.battleOnly === true && !supportsBattle)
        throw new Error(`items[${i}].use.effects: battleOnly 用途包含不可用于战斗的效果`)
      if (effects.length > 0 && !supportsWorld && !supportsBattle)
        throw new Error(`items[${i}].use.effects: 效果组合不存在可执行的世界/战斗上下文`)
      const privateScriptNeedsCharacterTarget = effects.some(
        (effect) =>
          !isPrivateRuntime(effect) && effect.kind !== 'gate' && !isSceneItemEffect(effect.kind),
      )
      const hasSceneEffect = effects.some((effect) =>
        isPrivateRuntime(effect)
          ? !privateScriptNeedsCharacterTarget
          : isSceneItemEffect(effect.kind),
      )
      const hasCharacterOrBattleEffect = effects.some(
        (effect) =>
          !isPrivateRuntime(effect) && !isSceneItemEffect(effect.kind) && effect.kind !== 'gate',
      )
      if (hasSceneEffect && hasCharacterOrBattleEffect)
        throw new Error(`items[${i}].use.effects: 场景/剧情效果不能与角色或战斗效果混合`)
      if (effects.length > 0 && hasSceneEffect && use.target !== 'scene')
        throw new Error(`items[${i}].use.target: 场景/剧情效果必须使用 scene`)
      if (effects.length > 0 && use.target === 'scene' && !hasSceneEffect)
        throw new Error(`items[${i}].use.target: scene 目标必须包含场景/剧情效果`)
      if (effects.some((effect) => effect.kind === 'hideParty') && use.target !== 'allAllies')
        throw new Error(`items[${i}].use.target: hideParty 必须使用 allAllies`)
      if (use.consuming === true) {
        for (const [effectIndex, effect] of effects.entries()) {
          if (effect.kind !== 'craftRecipe') continue
          const recipes = effect.recipes as Record<string, unknown>[]
          for (const [recipeIndex, recipe] of recipes.entries()) {
            const ingredients = recipe.ingredients as Record<string, unknown>[]
            if (ingredients.some((entry) => entry.itemId === record.id))
              throw new Error(
                `items[${i}].use.effects[${effectIndex}].recipes[${recipeIndex}]: consuming 工具不能同时作为自身配方材料`,
              )
          }
        }
      }
    }
    if (record.throw !== undefined) {
      checkThrowSpec(record.throw, `items[${i}].throw`)
    }
    if (record.equip !== undefined) {
      const equip = assertObject(record.equip, `items[${i}].equip`) as Record<string, unknown>
      const equipableBy = assertArray<unknown>(equip.equipableBy, `items[${i}].equip.equipableBy`)
      equipableBy.forEach((actorId, actorIndex) => {
        if (typeof actorId !== 'string' || actorId.length === 0)
          throw new Error(`items[${i}].equip.equipableBy[${actorIndex}]: 期望非空 ActorDef.id`)
      })
      const effects = assertArray<Record<string, unknown>>(
        equip.effects,
        `items[${i}].equip.effects`,
      )
      let battleSpriteEffects = 0
      effects.forEach((effect, effectIndex) => {
        const ctx = `items[${i}].equip.effects[${effectIndex}]`
        if (
          effect.kind === 'grantStatus' &&
          (typeof effect.status !== 'string' ||
            !Object.hasOwn(ACTOR_STATUS_DEFINITIONS, effect.status))
        )
          throw new Error(`${ctx}.status: 未知状态 ${String(effect.status)}`)
        if (effect.kind !== 'battleSprite') return
        battleSpriteEffects += 1
        requireOnlyKeys(effect, ['kind', 'byActor'], ctx)
        const byActor = assertObject(effect.byActor, `${ctx}.byActor`) as Record<string, unknown>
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
      })
      if (battleSpriteEffects > 1)
        throw new Error(`items[${i}].equip.effects: battleSprite 效果最多一个`)
    }
  })
  return arr
}

/** 当前物品共享形状 guard；物品私有脚本方言由调用方注入。 */
export function validateAuthorItemCore(
  json: unknown,
  options: CommandValidationOptions = {},
): AuthorItemCore[] {
  const arr = assertArray<AuthorItemCore>(json, 'items')
  arr.forEach((item, itemIndex) => {
    const itemRecord = assertObject(item, `items[${itemIndex}]`) as Record<string, unknown>
    if (itemRecord.use !== undefined) {
      const spec = assertObject(itemRecord.use, `items[${itemIndex}].use`) as Record<
        string,
        unknown
      >
      const effects = assertArray<AuthorItemUseEffect>(
        spec.effects,
        `items[${itemIndex}].use.effects`,
      )
      effects.forEach((effect, effectIndex) => {
        const ctx = `items[${itemIndex}].use.effects[${effectIndex}]`
        validateAuthorItemUseEffect(effect as unknown as Record<string, unknown>, ctx, options)
      })
      const privateScripts = effects.filter((effect) => effect.kind === 'itemPrivateScript')
      if (privateScripts.length > 1)
        throw new Error(`items[${itemIndex}].use.effects: item-private use 槽只能出现一次`)
    }
    if (item.use !== undefined) {
      const supportsWorld = authorItemUseSupportsContext(item.use, 'world')
      const supportsBattle = authorItemUseSupportsContext(item.use, 'battle')
      if (item.use.effects.length > 0 && item.use.battleOnly === true && !supportsBattle)
        throw new Error(`items[${itemIndex}].use.effects: battleOnly 用途包含不可用于战斗的效果`)
      if (item.use.effects.length > 0 && !supportsWorld && !supportsBattle)
        throw new Error(`items[${itemIndex}].use.effects: 效果组合不存在可执行的世界/战斗上下文`)
    }
  })

  // 复用当前非脚本物品规则；脚本效果只替换成等价的世界专用占位引用。
  const commonShape = arr.map((item) => {
    const mapUse = (spec: AuthorItemCore['use']) => {
      if (spec === undefined) return undefined
      const privateScriptNeedsCharacterTarget = spec.effects.some(
        (effect) =>
          effect.kind !== 'itemPrivateScript' &&
          effect.kind !== 'gate' &&
          !isSceneItemEffect(effect.kind),
      )
      return {
        ...spec,
        effects: spec.effects.map((effect) => {
          if (effect.kind === 'runScript')
            return { kind: 'runScript' as const, script: { chunk: '__author__', id: 'script' } }
          if (effect.kind === 'itemPrivateScript')
            return privateScriptNeedsCharacterTarget
              ? { kind: 'gate' as const, chance: 100 }
              : {
                  kind: 'modifyHostileAwareness' as const,
                  rangeMultiplier: 0 as const,
                  durationMs: 1,
                }
          return effect
        }),
      }
    }
    return { ...item, use: mapUse(item.use) }
  })
  validateItems(commonShape)
  return arr
}
