/** 每次物品升级或单个隐藏属性的最大掷点轮数。与主经验余数、角色等级上限无关。 */
export const MAX_GROWTH_STEPS = 65_535

export function checkLevelGrowthCount(levels: number, where?: string): void {
  if (levels > MAX_GROWTH_STEPS)
    throw new Error(`${where ? `${where}: ` : ''}单次升级次数不能超过 ${MAX_GROWTH_STEPS}`)
}
