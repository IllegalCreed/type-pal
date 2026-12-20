import { ACTOR_STATUS_DEFINITIONS } from './actor-condition.js'
import {
  type AuthorItemCore,
  type AuthorItemUseSpec,
  authorItemUseSupportsContext,
} from './author-item-core.js'
import type { CommandValidationOptions } from './author-script-core.js'
import {
  assertArray,
  assertObject,
  isAllowedString,
  requireKeys,
  requireOnlyKeys,
  validateOptionalAssetId,
} from './content-validation-fields.js'
import { type ItemData, itemUseSupportsContext, type UseSpec } from './item.js'
import { isRuntimeItemPrivateScriptRef } from './item-script-runtime-ref.js'
import { checkThrowSpec } from './item-throw-validation.js'
import { validateAuthorItemUseEffect, validateItemUseEffect } from './item-use-effect-validation.js'
import { isScriptRef } from './script-library.js'

export { checkThrowSpec } from './item-throw-validation.js'

type ItemUse = UseSpec | AuthorItemUseSpec
type UseEffect = ItemUse['effects'][number]

const SCENE_ITEM_EFFECT_KINDS = new Set<string>([
  'runScript',
  'runSceneHook',
  'craftRecipe',
  'drawFromResourcePool',
  'modifyHostileAwareness',
  'placeEntityInFront',
])

// 只有本物品的内联脚本可以穿插在普通效果之间。共享脚本名不参与归属判断。
function isPrivateUse(effect: UseEffect, itemId: string): boolean {
  if (effect.kind === 'itemPrivateScript') return true
  return (
    effect.kind === 'runScript' &&
    isScriptRef(effect.script) &&
    isRuntimeItemPrivateScriptRef(effect.script) &&
    effect.script.id === itemId
  )
}

function checkExternalUse(use: ItemUse, itemId: string, path: string): void {
  if (use.effects.length <= 1) return
  for (const effect of use.effects) {
    if (
      effect.kind === 'runSceneHook' ||
      effect.kind === 'placeEntityInFront' ||
      (effect.kind === 'runScript' && !isPrivateUse(effect, itemId))
    )
      throw new Error(
        `${path}.effects: 外部脚本/场景钩子必须作为唯一效果；复杂编排请放入被引用脚本，以免失败时提交半套世界修改`,
      )
  }
}

function checkUseContext(
  use: ItemUse,
  path: string,
  supported: { world: boolean; battle: boolean },
): void {
  if (!use.effects.length) return
  if (use.battleOnly === true && !supported.battle)
    throw new Error(`${path}.effects: battleOnly 用途包含不可用于战斗的效果`)
  if (!supported.world && !supported.battle)
    throw new Error(`${path}.effects: 效果组合不存在可执行的世界/战斗上下文`)
}

function checkPuppet(use: ItemUse, path: string): void {
  if (
    use.battleOnly !== true &&
    use.effects.some((e) => e.kind === 'applyStatus' && e.status === 'puppet')
  )
    throw new Error(`${path}.effects: 傀儡只能用于战斗中已倒下的队员，必须标记 battleOnly`)
}

function checkUseTarget(use: ItemUse, itemId: string, path: string): void {
  if (!use.effects.length) return
  // 私有脚本跟随同链的角色效果。只有它和概率门时，目标仍为场景。
  const hasCharacter = use.effects.some(
    (effect) =>
      !isPrivateUse(effect, itemId) &&
      effect.kind !== 'gate' &&
      !SCENE_ITEM_EFFECT_KINDS.has(effect.kind),
  )
  const hasScene = use.effects.some((effect) =>
    isPrivateUse(effect, itemId) ? !hasCharacter : SCENE_ITEM_EFFECT_KINDS.has(effect.kind),
  )
  if (hasScene && hasCharacter)
    throw new Error(`${path}.effects: 场景/剧情效果不能与角色或战斗效果混合`)
  if (hasScene && use.target !== 'scene')
    throw new Error(`${path}.target: 场景/剧情效果必须使用 scene`)
  if (!hasScene && use.target === 'scene')
    throw new Error(`${path}.target: scene 目标必须包含场景/剧情效果`)
  if (use.effects.some((effect) => effect.kind === 'hideParty') && use.target !== 'allAllies')
    throw new Error(`${path}.target: hideParty 必须使用 allAllies`)
}

function checkToolConsumption(use: ItemUse, itemId: string, path: string): void {
  if (!use.consuming) return
  for (const [index, effect] of use.effects.entries()) {
    if (effect.kind !== 'craftRecipe') continue
    const ownRecipe = effect.recipes.findIndex((recipe) =>
      recipe.ingredients.some((entry) => entry.itemId === itemId),
    )
    if (ownRecipe !== -1)
      throw new Error(
        `${path}.effects[${index}].recipes[${ownRecipe}]: consuming 工具不能同时作为自身配方材料`,
      )
  }
}

function checkEquipment(value: unknown, path: string): void {
  const equip = assertObject(value, path)
  const equipableBy = assertArray<unknown>(equip.equipableBy, `${path}.equipableBy`)
  equipableBy.forEach((actorId, actorIndex) => {
    if (typeof actorId !== 'string' || actorId.length === 0)
      throw new Error(`${path}.equipableBy[${actorIndex}]: 期望非空 ActorDef.id`)
  })
  const effects = assertArray<Record<string, unknown>>(equip.effects, `${path}.effects`)
  let battleSpriteEffects = 0
  effects.forEach((effect, effectIndex) => {
    const ctx = `${path}.effects[${effectIndex}]`
    if (
      effect.kind === 'grantStatus' &&
      (typeof effect.status !== 'string' || !Object.hasOwn(ACTOR_STATUS_DEFINITIONS, effect.status))
    )
      throw new Error(`${ctx}.status: 未知状态 ${String(effect.status)}`)
    if (effect.kind !== 'battleSprite') return
    battleSpriteEffects += 1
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
  })
  if (battleSpriteEffects > 1) throw new Error(`${path}.effects: battleSprite 效果最多一个`)
}

function checkUseFields(use: ItemUse, path: string): void {
  if (typeof use.consuming !== 'boolean') throw new Error(`${path}.consuming: 期望 boolean`)
  if (!isAllowedString(use.target, ['oneAlly', 'allAllies', 'self', 'scene']))
    throw new Error(`${path}.target: 期望 oneAlly/allAllies/self/scene`)
  if (use.battleOnly !== undefined && typeof use.battleOnly !== 'boolean')
    throw new Error(`${path}.battleOnly: 期望 boolean`)
  if (use.menuAfterUse !== undefined && !isAllowedString(use.menuAfterUse, ['keep', 'close']))
    throw new Error(`${path}.menuAfterUse: 期望 keep/close`)
}

function checkItemHeader(value: unknown, path: string): void {
  const record = assertObject(value, path)
  requireKeys(record, ['id', 'name', 'buyPrice', 'sellPrice', 'sellable'], path)
  if (typeof record.id !== 'string') throw new Error(`${path}: id 非string`)
  validateOptionalAssetId(record, 'icon', path)
  for (const field of ['use', 'throw'] as const) {
    if (record[field] === undefined) continue
    const spec = assertObject(record[field], `${path}.${field}`)
    validateOptionalAssetId(spec, 'sound', `${path}.${field}`)
  }
}

function checkItemCapabilities(item: ItemData | AuthorItemCore, path: string): void {
  if (item.use) {
    checkUseTarget(item.use, item.id, `${path}.use`)
    checkToolConsumption(item.use, item.id, `${path}.use`)
  }
  if (item.throw !== undefined) checkThrowSpec(item.throw, `${path}.throw`)
  if (item.equip !== undefined) checkEquipment(item.equip, `${path}.equip`)
}

export function validateItems(json: unknown): ItemData[] {
  const items = assertArray<ItemData>(json, 'items')
  items.forEach((item, index) => {
    const path = `items[${index}]`
    checkItemHeader(item, path)
    const use = item.use
    if (use) {
      const usePath = `${path}.use`
      checkUseFields(use, usePath)
      const effects = assertArray<Record<string, unknown>>(use.effects, `${usePath}.effects`)
      checkExternalUse(use, item.id, usePath)
      effects.forEach((effect, i) => {
        const where = `${usePath}.effects[${i}]`
        validateItemUseEffect(effect, where)
      })
      checkPuppet(use, usePath)
      checkUseContext(use, usePath, {
        world: itemUseSupportsContext(use, 'world'),
        battle: itemUseSupportsContext(use, 'battle'),
      })
    }
    checkItemCapabilities(item, path)
  })
  return items
}

/** 先核整张表的作者脚本和执行环境，保留它们相对公共字段的报错优先级。 */
export function validateAuthorItemCore(
  json: unknown,
  options: CommandValidationOptions = {},
): AuthorItemCore[] {
  const items = assertArray<AuthorItemCore>(json, 'items')
  items.forEach((item, index) => {
    const path = `items[${index}].use`
    assertObject(item, `items[${index}]`)
    const use = item.use
    if (use === undefined) return
    const spec = assertObject(use, path)
    const effects = assertArray<Record<string, unknown>>(spec.effects, `${path}.effects`)
    effects.forEach((effect, i) => {
      const where = `${path}.effects[${i}]`
      validateAuthorItemUseEffect(effect, where, options)
    })
    if (use.effects.filter((effect) => effect.kind === 'itemPrivateScript').length > 1)
      throw new Error(`${path}.effects: item-private use 槽只能出现一次`)
    checkUseContext(use, path, {
      world: authorItemUseSupportsContext(use, 'world'),
      battle: authorItemUseSupportsContext(use, 'battle'),
    })
  })
  items.forEach((item, index) => {
    const path = `items[${index}]`
    checkItemHeader(item, path)
    if (item.use) {
      const usePath = `${path}.use`
      checkUseFields(item.use, usePath)
      checkExternalUse(item.use, item.id, usePath)
      checkPuppet(item.use, usePath)
    }
    checkItemCapabilities(item, path)
  })
  return items
}
