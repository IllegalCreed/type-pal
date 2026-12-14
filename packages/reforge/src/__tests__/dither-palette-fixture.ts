export type RgbTuple = [number, number, number]

/** 基表：256 条 unique 合法 RGB（红 = index → packRgb 必不碰撞）。 */
export function uniquePalette(): RgbTuple[] {
  return Array.from(
    { length: 256 },
    (_, index): RgbTuple => [index, (index * 73) & 0xff, (index * 151) & 0xff],
  )
}

/** 克隆基表并覆盖指定槽位（构造重复 RGB / 最近色对照点）。 */
export function paletteWith(base: RgbTuple[], overrides: Record<number, RgbTuple>): RgbTuple[] {
  const out = base.map((color): RgbTuple => [...color])
  for (const [index, rgb] of Object.entries(overrides)) out[Number(index)] = [...rgb]
  return out
}

/** 256 条同色 filler（配合少数覆盖位构造大距离背景）。 */
export function uniformPalette(rgb: RgbTuple): RgbTuple[] {
  return Array.from({ length: 256 }, (): RgbTuple => [...rgb])
}

/** RGBA 帧（每像素 4B，alpha 缺省 255）。 */
export function rgbaFrame(pixels: RgbTuple[], alpha = 255): Uint8ClampedArray {
  return new Uint8ClampedArray(pixels.flatMap((c) => [c[0], c[1], c[2], alpha]))
}

/** 视图/容量合同的哨兵填充字节（产品合法域外常量，区分「未写」与「写了同值」）。 */
export const SENTINEL = 167
