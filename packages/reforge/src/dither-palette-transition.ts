/**
 * RGBA 屏幕的 72 步错相溶解。
 *
 * 开始时把 source/target RGB 映射到当前工程已加载的 256 色表。某像素首次被访问时，
 * 保留 source 在本色系中的明暗层级，换入 target 的色系；后续 11 次访问再把该层级
 * 每次向 target 推进一格。这会保留旧帧文字/轮廓，同时立即显出新场景的色系，不是 alpha
 * crossfade，也不是 target-only 假色。
 *
 * 色表只是渲染特效的输入，不进入内容 schema；正常场景仍是 RGBA 渲染。
 */

import type { Palette } from '@type-pal/shared'

export interface DitherPixelGrid {
  /** RGBA canvas 的物理像素宽度。 */
  width: number
  /** 一个逻辑点阵像素对应的物理边长；reforge 世界层为 4。 */
  pixelScale: number
  /** 仅当 output 仍是同一计划、网格和范围的上次结果时传入。 */
  previousStep?: number
}

/** phase(0-5) 在 RG_INDEX={0,3,1,5,2,4} 中的次序。 */
const PHASE_RANK = [0, 2, 4, 1, 5, 3] as const
export const DITHER_MAX_VISITS = 12
export const DITHER_TOTAL_STEPS = DITHER_MAX_VISITS * PHASE_RANK.length

function safeStep(step: number): number {
  return Number.isFinite(step) ? Math.max(0, Math.min(DITHER_TOTAL_STEPS, Math.trunc(step))) : 0
}

/**
 * 某个逻辑像素在全局 step 下已被相位访问的次数 0..12。
 * 首次访问换入 target 色系；其余 11 次逐级向 target 明暗收敛。
 */
export function ditherVisitsForPixel(logicalPixelIndex: number, step: number): number {
  const index = Number.isFinite(logicalPixelIndex) ? Math.max(0, Math.trunc(logicalPixelIndex)) : 0
  const normalizedStep = safeStep(step)
  const phaseRank = PHASE_RANK[index % PHASE_RANK.length] ?? 0
  return normalizedStep > phaseRank
    ? Math.min(
        DITHER_MAX_VISITS,
        Math.floor((normalizedStep - 1 - phaseRank) / PHASE_RANK.length) + 1,
      )
    : 0
}

/** 过渡起手预计算的索引计划；大小约为两张 8-bit 屏幕。 */
export interface DitherPalettePlan {
  /** source 每个像素的明暗层级 0..15。 */
  sourceLevels: Uint8Array
  /** target 每个像素对应的色表位置。 */
  targetIndices: Uint8Array
  /** 256 个 RGB 三元组的扁平快照。 */
  colors: Uint8Array
}

function packRgb(red: number, green: number, blue: number): number {
  return (red * 65_536 + green * 256 + blue) >>> 0
}

function boundedPixels(requested: number, ...capacities: number[]): number {
  return Number.isFinite(requested)
    ? Math.max(0, Math.min(Math.trunc(requested), ...capacities))
    : 0
}

/** 重色和等距都保留最先出现的槽号。缓存只服务本次端点映射，计划仅持有颜色快照。 */
function createPaletteLookup(paletteColors: Palette['colors']) {
  if (paletteColors.length < 256) throw new Error('dither 需要完整的 256 色渲染表')
  const colors = new Uint8Array(256 * 3)
  const resolved = new Map<number, number>()
  for (let index = 0; index < 256; index++) {
    const color = paletteColors[index] ?? [0, 0, 0]
    const offset = index * 3
    colors[offset] = color[0]
    colors[offset + 1] = color[1]
    colors[offset + 2] = color[2]
    const key = packRgb(colors[offset] ?? 0, colors[offset + 1] ?? 0, colors[offset + 2] ?? 0)
    if (!resolved.has(key)) resolved.set(key, index)
  }
  const resolveIndex = (red: number, green: number, blue: number): number => {
    const key = packRgb(red, green, blue)
    const cached = resolved.get(key)
    if (cached !== undefined) return cached
    let nearestIndex = 0
    let nearestDistance = Number.POSITIVE_INFINITY
    for (let index = 0; index < 256; index++) {
      const offset = index * 3
      const dr = red - (colors[offset] ?? 0)
      const dg = green - (colors[offset + 1] ?? 0)
      const db = blue - (colors[offset + 2] ?? 0)
      const distance = dr * dr + dg * dg + db * db
      if (distance < nearestDistance) {
        nearestDistance = distance
        nearestIndex = index
      }
    }
    resolved.set(key, nearestIndex)
    return nearestIndex
  }

  return { colors, resolveIndex }
}

/**
 * 把 RGBA 端点预映射到当前 256 色表。正常场景/文字都是该色表烘焙的精确 RGB；
 * 氛围 multiply 等产生的非精确色才走最近 RGB 容错，并按颜色缓存。
 */
export function buildDitherPalettePlan(
  source: Uint8ClampedArray,
  target: Uint8ClampedArray,
  paletteColors: Palette['colors'],
  pixelCount: number,
): DitherPalettePlan {
  const { colors, resolveIndex } = createPaletteLookup(paletteColors)
  const safePixelCount = boundedPixels(
    pixelCount,
    Math.floor(source.length / 4),
    Math.floor(target.length / 4),
  )
  const sourceLevels = new Uint8Array(safePixelCount)
  const targetIndices = new Uint8Array(safePixelCount)
  for (let pixel = 0; pixel < safePixelCount; pixel++) {
    const offset = pixel * 4
    const sourceIndex = resolveIndex(
      source[offset] ?? 0,
      source[offset + 1] ?? 0,
      source[offset + 2] ?? 0,
    )
    sourceLevels[pixel] = sourceIndex & 0x0f
    targetIndices[pixel] = resolveIndex(
      target[offset] ?? 0,
      target[offset + 1] ?? 0,
      target[offset + 2] ?? 0,
    )
  }
  return { sourceLevels, targetIndices, colors }
}

/** 战场直接按像素排序，放大画布按逻辑点阵排序；不足一格的右缘也占一列。 */
function logicalPixelAt(grid: DitherPixelGrid | undefined, count: number) {
  const width = grid ? Math.max(1, Math.min(count || 1, Math.trunc(grid.width))) : 0
  if (!grid || !width) return (pixel: number) => pixel
  const scale = Math.max(1, Math.trunc(grid.pixelScale))
  const columns = Math.ceil(width / scale)
  return (pixel: number) =>
    Math.floor(Math.floor(pixel / width) / scale) * columns + Math.floor((pixel % width) / scale)
}

/**
 * 从不可变 source/target + 预计算计划生成指定 step 的 RGBA output。
 * grid 存在时，同一个逻辑点阵像素对应的物理像素共享 visits，避免 4× 块内噪点。
 */
export function applyDitherPaletteTransition(
  source: Uint8ClampedArray,
  target: Uint8ClampedArray,
  output: Uint8ClampedArray,
  step: number,
  pixelCount: number,
  plan: DitherPalettePlan,
  grid?: DitherPixelGrid,
): void {
  if (output.buffer === source.buffer || output.buffer === target.buffer) {
    throw new Error('dither output 必须独立于 source/target')
  }
  const normalizedStep = safeStep(step)
  const safePixelCount = boundedPixels(
    pixelCount,
    Math.floor(source.length / 4),
    Math.floor(target.length / 4),
    Math.floor(output.length / 4),
    plan.sourceLevels.length,
    plan.targetIndices.length,
  )
  if (normalizedStep === 0 || normalizedStep === DITHER_TOTAL_STEPS) {
    // 第 72 步直接交付目标原字节，保留无法由 11 次明暗移动还原的颜色和 alpha。
    const frame = normalizedStep === 0 ? source : target
    output.set(frame.subarray(0, safePixelCount * 4))
    return
  }
  const phaseVisits = PHASE_RANK.map((_, phase) => ditherVisitsForPixel(phase, normalizedStep))
  function paint(pixel: number, visits: number) {
    const offset = pixel * 4
    // A translucent cover can produce an RGB outside the indexed palette.
    // Requantizing a stationary pixel would make it flash until step 72.
    if (
      visits === 0 ||
      (source[offset] === target[offset] &&
        source[offset + 1] === target[offset + 1] &&
        source[offset + 2] === target[offset + 2])
    ) {
      output[offset] = source[offset] ?? 0
      output[offset + 1] = source[offset + 1] ?? 0
      output[offset + 2] = source[offset + 2] ?? 0
      output[offset + 3] = (visits === 0 ? source : target)[offset + 3] ?? 0
      return
    }

    const targetIndex = plan.targetIndices[pixel] ?? 0
    const targetLevel = targetIndex & 0x0f
    const sourceLevel = plan.sourceLevels[pixel] ?? 0
    const moves = visits - 1
    const currentLevel =
      sourceLevel < targetLevel
        ? Math.min(targetLevel, sourceLevel + moves)
        : Math.max(targetLevel, sourceLevel - moves)
    const currentIndex = (targetIndex & 0xf0) | currentLevel
    const colorOffset = currentIndex * 3
    output[offset] = plan.colors[colorOffset] ?? 0
    output[offset + 1] = plan.colors[colorOffset + 1] ?? 0
    output[offset + 2] = plan.colors[colorOffset + 2] ?? 0
    // 原索引帧无 alpha；访问后该像素已属于 target 画面，覆盖率直接取 target。
    output[offset + 3] = target[offset + 3] ?? 0
  }
  const previous = grid?.previousStep
  if (
    grid &&
    previous !== undefined &&
    Number.isInteger(previous) &&
    previous >= 0 &&
    previous <= normalizedStep &&
    normalizedStep - previous < PHASE_RANK.length &&
    Number.isSafeInteger(grid.width) &&
    grid.width > 0 &&
    Number.isSafeInteger(grid.pixelScale) &&
    grid.pixelScale > 0
  ) {
    // Advance only the visited lanes. Every physical pixel is still
    // evaluated from the endpoints, even within a nonuniform logical tile.
    const { width, pixelScale } = grid
    const columns = Math.ceil(width / pixelScale)
    const stride = PHASE_RANK.length
    for (const [phase, visits] of phaseVisits.entries()) {
      if (visits === ditherVisitsForPixel(phase, previous)) continue
      for (let row = 0, start = 0; start < safePixelCount; row++, start += width) {
        const base = Math.floor(row / pixelScale) * columns
        const first = (phase + stride - (base % stride)) % stride
        const end = Math.min(start + width, safePixelCount)
        for (let x = start + first * pixelScale; x < end; x += stride * pixelScale) {
          const limit = Math.min(x + pixelScale, end)
          for (let pixel = x; pixel < limit; pixel++) paint(pixel, visits)
        }
      }
    }
    return
  }
  const logicalIndex = logicalPixelAt(grid, safePixelCount)
  for (let pixel = 0; pixel < safePixelCount; pixel++) {
    paint(pixel, phaseVisits[logicalIndex(pixel) % PHASE_RANK.length] ?? phaseVisits[0] ?? 0)
  }
}
