import { type AuthorItemData, validateAuthorItems } from '@type-pal/content'
import { isJsonObject } from './migration-files.js'

/** 基线的傀儡用途可能尚未限定战斗。先补这项和隐蛊，再用完整作者规则校验。 */
export function applyPalItemOverlays(input: readonly unknown[]): AuthorItemData[] {
  const items = structuredClone(input)
  for (const item of items) {
    if (!isJsonObject(item)) continue
    if (item.id === '141') {
      item.use = {
        target: 'allAllies',
        consuming: true,
        battleOnly: true,
        effects: [{ kind: 'hideParty', turns: 3 }],
      }
      continue
    }
    const use = item.use
    if (!isJsonObject(use) || !Array.isArray(use.effects)) continue
    if (
      use.effects.some(
        (effect: unknown) =>
          isJsonObject(effect) && effect.kind === 'applyStatus' && effect.status === 'puppet',
      )
    )
      use.battleOnly = true
  }
  return validateAuthorItems(items)
}

type CraftRecipeEffect = Extract<
  NonNullable<AuthorItemData['use']>['effects'][number],
  { kind: 'craftRecipe' }
>
type ResourcePoolEffect = Extract<
  NonNullable<AuthorItemData['use']>['effects'][number],
  { kind: 'drawFromResourcePool' }
>

function sameItemAmounts(
  left: readonly { itemId: string; count: number }[],
  right: readonly { itemId: string; count: number }[],
): boolean {
  return (
    left.length === right.length &&
    left.every(
      (amount, index) =>
        amount.itemId === right[index]?.itemId && amount.count === right[index]?.count,
    )
  )
}

function sameRecipes(
  left: CraftRecipeEffect['recipes'],
  right: CraftRecipeEffect['recipes'],
): boolean {
  return (
    left.length === right.length &&
    left.every(
      (recipe, index) =>
        sameItemAmounts(recipe.ingredients, right[index]?.ingredients ?? []) &&
        sameItemAmounts(recipe.products, right[index]?.products ?? []),
    )
  )
}

function uniqueItemsById(
  items: readonly AuthorItemData[],
  label: string,
): Map<string, AuthorItemData> {
  const byId = new Map<string, AuthorItemData>()
  for (const item of items) {
    if (byId.has(item.id))
      throw new Error(`PAL generated craft message: ${label} 重复 item id ${item.id}`)
    byId.set(item.id, item)
  }
  return byId
}

/**
 * current publication 保留作者 items，只把同轮 raw producer 已完整翻译的 craft 失败原文同步回来。
 * 配方仍由作者树承载；结构对不上时停线，不能把 message 挂到错误配方，也不能覆盖其它作者字段。
 */
export function applyPalGeneratedCraftMessages(
  current: readonly AuthorItemData[],
  generated: readonly AuthorItemData[],
): AuthorItemData[] {
  const output = current.map((item) => structuredClone(item))
  const currentById = uniqueItemsById(output, 'current')
  const generatedById = uniqueItemsById(generated, 'generated')

  for (const generatedItem of generatedById.values()) {
    const generatedCrafts =
      generatedItem.use?.effects.filter((effect) => effect.kind === 'craftRecipe') ?? []
    if (!generatedCrafts.some((effect) => effect.unavailableMessage !== undefined)) continue
    const currentItem = currentById.get(generatedItem.id)
    if (!currentItem)
      throw new Error(`PAL generated craft message: current 缺物品 ${generatedItem.id}`)
    const currentCrafts =
      currentItem.use?.effects.filter((effect) => effect.kind === 'craftRecipe') ?? []
    if (currentCrafts.length !== generatedCrafts.length)
      throw new Error(`PAL generated craft message: item${generatedItem.id} craft 数量漂移`)

    generatedCrafts.forEach((generatedCraft, index) => {
      const message = generatedCraft.unavailableMessage
      const currentCraft = currentCrafts[index]
      if (!currentCraft || !sameRecipes(currentCraft.recipes, generatedCraft.recipes))
        throw new Error(`PAL generated craft message: item${generatedItem.id} recipes drift`)
      if (message === undefined) return
      if (!message.length || message.trim() !== message)
        throw new Error(`PAL generated craft message: item${generatedItem.id} message 非法`)
      currentCraft.unavailableMessage = message
    })
  }
  return output
}

function sameResourcePool(left: ResourcePoolEffect, right: ResourcePoolEffect): boolean {
  return (
    left.resource === right.resource &&
    left.maxRoll === right.maxRoll &&
    sameItemAmounts(left.rewards, right.rewards)
  )
}

/** current publication 只同步同轮 raw producer 已完整翻译的资源池失败原文。 */
export function applyPalGeneratedResourcePoolMessages(
  current: readonly AuthorItemData[],
  generated: readonly AuthorItemData[],
): AuthorItemData[] {
  const output = current.map((item) => structuredClone(item))
  const currentById = uniqueItemsById(output, 'current')
  const generatedById = uniqueItemsById(generated, 'generated')

  for (const generatedItem of generatedById.values()) {
    const generatedPools =
      generatedItem.use?.effects.filter((effect) => effect.kind === 'drawFromResourcePool') ?? []
    if (!generatedPools.some((effect) => effect.unavailableMessage !== undefined)) continue
    const currentItem = currentById.get(generatedItem.id)
    if (!currentItem)
      throw new Error(`PAL generated resource message: current 缺物品 ${generatedItem.id}`)
    const currentPools =
      currentItem.use?.effects.filter((effect) => effect.kind === 'drawFromResourcePool') ?? []
    if (currentPools.length !== generatedPools.length)
      throw new Error(`PAL generated resource message: item${generatedItem.id} pool 数量漂移`)

    generatedPools.forEach((generatedPool, index) => {
      const message = generatedPool.unavailableMessage
      const currentPool = currentPools[index]
      if (!currentPool || !sameResourcePool(currentPool, generatedPool))
        throw new Error(
          `PAL generated resource message: item${generatedItem.id} resource pool drift`,
        )
      if (message === undefined) return
      if (!message.length || message.trim() !== message)
        throw new Error(`PAL generated resource message: item${generatedItem.id} message 非法`)
      currentPool.unavailableMessage = message
    })
  }
  return output
}
