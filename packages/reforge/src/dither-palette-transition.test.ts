import { describe, expect, test } from 'vitest'
import {
  paletteWith,
  type RgbTuple,
  rgbaFrame,
  SENTINEL,
  uniformPalette,
  uniquePalette,
} from './__tests__/dither-palette-fixture.js'
import {
  applyDitherPaletteTransition,
  buildDitherPalettePlan,
  DITHER_MAX_VISITS,
  DITHER_TOTAL_STEPS,
  ditherVisitsForPixel,
} from './dither-transition.js'

const paletteColors = uniquePalette()

function frame(indices: number[], alphas?: number[]): Uint8ClampedArray {
  return new Uint8ClampedArray(
    indices.flatMap((index, pixel) => [...paletteColors[index]!, alphas?.[pixel] ?? 255]),
  )
}

function outputIndices(output: Uint8ClampedArray): number[] {
  return Array.from({ length: Math.floor(output.length / 4) }, (_, pixel) => output[pixel * 4]!)
}

describe('buildDitherPalettePlan / applyDitherPaletteTransition', () => {
  test('旧文字的亮度轮廓进入新场景色系，再向 target 逐级溶解', () => {
    const source = frame([0x00, 0x4f], [41, 42]) // 黑背景 + 旧帧高亮文字
    const target = frame([0xa8, 0xa2], [211, 212])
    const sourceBefore = source.slice()
    const targetBefore = target.slice()
    const plan = buildDitherPalettePlan(source, target, paletteColors, 2)
    const output = new Uint8ClampedArray(source.length)

    applyDitherPaletteTransition(source, target, output, 0, 2, plan)
    expect(output).toEqual(source)

    applyDitherPaletteTransition(source, target, output, 1, 2, plan)
    expect([output[3], output[7]]).toEqual([211, 42])

    // 六相位都首访后：target 色系 A + source 明暗 0/F。文字轮廓仍存在。
    applyDitherPaletteTransition(source, target, output, 6, 2, plan)
    expect(outputIndices(output)).toEqual([0xa0, 0xaf])
    expect([output[3], output[7]]).toEqual([211, 212])

    applyDitherPaletteTransition(source, target, output, 12, 2, plan)
    expect(outputIndices(output)).toEqual([0xa1, 0xae])

    applyDitherPaletteTransition(source, target, output, DITHER_TOTAL_STEPS, 2, plan)
    expect(output).toEqual(target)
    expect(source).toEqual(sourceBefore)
    expect(target).toEqual(targetBefore)
  })

  test('六相位按 RG_INDEX={0,3,1,5,2,4} 错峰换入 target 色系', () => {
    const source = frame(Array.from({ length: 6 }, () => 0x00))
    const target = frame(Array.from({ length: 6 }, () => 0xc5))
    const plan = buildDitherPalettePlan(source, target, paletteColors, 6)
    const output = new Uint8ClampedArray(source.length)
    const phaseOrder = [0, 3, 1, 5, 2, 4]
    for (let step = 1; step <= 6; step++) {
      applyDitherPaletteTransition(source, target, output, step, 6, plan)
      const changed = outputIndices(output)
        .map((value, index) => (value === 0xc0 ? index : -1))
        .filter((index) => index >= 0)
      expect(changed.sort((a, b) => a - b)).toEqual(phaseOrder.slice(0, step).sort((a, b) => a - b))
    }
  })

  test('visits 边界覆盖首次、第二次与各相位第十二次访问', () => {
    const phaseOrder = [0, 3, 1, 5, 2, 4]
    for (let rank = 0; rank < phaseOrder.length; rank++) {
      const logicalIndex = phaseOrder[rank]!
      expect(ditherVisitsForPixel(logicalIndex, rank)).toBe(0)
      expect(ditherVisitsForPixel(logicalIndex, rank + 1)).toBe(1)
      expect(ditherVisitsForPixel(logicalIndex, rank + 6)).toBe(1)
      expect(ditherVisitsForPixel(logicalIndex, rank + 7)).toBe(2)
      expect(ditherVisitsForPixel(logicalIndex, rank + 67)).toBe(DITHER_MAX_VISITS)
    }
    expect(phaseOrder.map((index) => ditherVisitsForPixel(index, 6))).toEqual([1, 1, 1, 1, 1, 1])
    expect(phaseOrder.map((index) => ditherVisitsForPixel(index, 72))).toEqual([
      12, 12, 12, 12, 12, 12,
    ])
  })

  test('单像素保留 source 层级后每趟向 target 移一格，最终帧精确切 target', () => {
    const source = frame([0x0f])
    const target = frame([0xa2])
    const plan = buildDitherPalettePlan(source, target, paletteColors, 1)
    const output = new Uint8ClampedArray(4)
    const samples: number[] = []
    for (let visit = 1; visit <= DITHER_MAX_VISITS; visit++) {
      applyDitherPaletteTransition(source, target, output, 1 + (visit - 1) * 6, 1, plan)
      samples.push(output[0]!)
    }
    expect(samples).toEqual(Array.from({ length: 12 }, (_, index) => 0xaf - index))
    applyDitherPaletteTransition(source, target, output, DITHER_TOTAL_STEPS, 1, plan)
    expect(outputIndices(output)).toEqual([0xa2])

    applyDitherPaletteTransition(source, target, output, 61, 1, plan)
    applyDitherPaletteTransition(source, target, output, 7, 1, plan)
    expect(outputIndices(output)).toEqual([0xae])
  })

  test('4× 点阵网格按逻辑像素整块使用同一级别', () => {
    const width = 8
    const height = 4
    const source = frame(Array.from({ length: width * height }, () => 0x00))
    const target = frame(Array.from({ length: width * height }, () => 0xc5))
    const plan = buildDitherPalettePlan(source, target, paletteColors, width * height)
    const output = new Uint8ClampedArray(source.length)
    applyDitherPaletteTransition(source, target, output, 1, width * height, plan, {
      width,
      pixelScale: 4,
    })
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        expect(output[(y * width + x) * 4]).toBe(x < 4 ? 0xc0 : 0x00)
      }
    }
  })

  test('校验色表容量，并把步数和像素数收口到可用帧边界', () => {
    const source = frame([0x01, 0x02])
    const target = frame([0x10, 0x20, 0x30])
    expect(() => buildDitherPalettePlan(source, target, paletteColors.slice(0, 255), 2)).toThrow(
      /256/,
    )
    const plan = buildDitherPalettePlan(source, target, paletteColors, 999)
    expect(plan.sourceLevels).toHaveLength(2)
    const output = new Uint8ClampedArray(source.length)
    applyDitherPaletteTransition(source, target, output, 999, 999, plan)
    expect(output).toEqual(frame([0x10, 0x20]))
    expect(ditherVisitsForPixel(Number.NaN, Number.NaN)).toBe(0)
  })
})

describe('palette identity and pixel buffers', () => {
  test('duplicate exact RGB chooses first palette identity', () => {
    const base = uniquePalette()
    const palette = paletteWith(base, { 18: base[1]! }) // 索引 1 与 18 同 RGB
    const rgb = base[1]! // (1, 73, 151)
    const plan = buildDitherPalettePlan(rgbaFrame([rgb]), rgbaFrame([rgb]), palette, 1)
    expect(plan.targetIndices[0]).toBe(1) // 首次 set 胜出，不是 18
    expect(plan.sourceLevels[0]).toBe(1)
  })

  test('nearest RGB uses green and blue distance', () => {
    // 两组独立判别（Q-NEXT2-R1-01：任一分量缺失都须翻转结果）。其余 254 色均为
    // [255,255,255]（距离 ~3×245² 量级，不干扰）；索引 5=[10,0,0]。
    // G 轴：6=[10,10,0]，像素 [10,9,0]——全距 6:0²+1²+0²=1 < 5:0²+9²+0²=81 → 6；
    //   漏 dg² 则 5/6 同距 0 → 取先 → 5（Codex preflight 已核真实入口返回 6）。
    const gPalette = paletteWith(uniformPalette([255, 255, 255]), {
      5: [10, 0, 0],
      6: [10, 10, 0],
    })
    const gPlan = buildDitherPalettePlan(
      rgbaFrame([[10, 9, 0]]),
      rgbaFrame([[10, 9, 0]]),
      gPalette,
      1,
    )
    expect(gPlan.targetIndices[0]).toBe(6)
    // B 轴：6=[10,0,10]，像素 [10,0,9]——全距 6:0²+0²+1²=1 < 5:0²+0²+9²=81 → 6；
    //   漏 db² 则同距 0 → 5。
    const bPalette = paletteWith(uniformPalette([255, 255, 255]), {
      5: [10, 0, 0],
      6: [10, 0, 10],
    })
    const bPlan = buildDitherPalettePlan(
      rgbaFrame([[10, 0, 9]]),
      rgbaFrame([[10, 0, 9]]),
      bPalette,
      1,
    )
    expect(bPlan.targetIndices[0]).toBe(6)
  })

  test('nearest distance tie keeps earlier index', () => {
    const palette = paletteWith(uniformPalette([200, 200, 200]), {
      5: [0, 0, 0],
      6: [2, 0, 0],
    })
    const plan = buildDitherPalettePlan(rgbaFrame([[1, 0, 0]]), rgbaFrame([[1, 0, 0]]), palette, 1)
    expect(plan.targetIndices[0]).toBe(5) // 距 5 = 距 6 = 1 → 严格 < 保留先扫描的 5
  })

  test('a repeated nonexact color still maps to palette index zero', () => {
    const palette = paletteWith(uniformPalette([200, 200, 200]), { 0: [0, 0, 0] })
    const nonexact: RgbTuple = [1, 1, 1] // 最近 = 索引 0（非 exact，走缓存/最近路径）
    const plan = buildDitherPalettePlan(
      rgbaFrame([nonexact, nonexact, nonexact]),
      rgbaFrame([nonexact, nonexact, nonexact]),
      palette,
      3,
    )
    expect(Array.from(plan.targetIndices)).toEqual([0, 0, 0]) // 重复同色全落同一索引身份
    expect(Array.from(plan.sourceLevels)).toEqual([0, 0, 0])
  })

  test('palette snapshot is detached', () => {
    const palette = uniquePalette()
    const plan = buildDitherPalettePlan(
      rgbaFrame([palette[0x00]!]),
      rgbaFrame([palette[0xc5]!]),
      palette,
      1,
    )
    const snapshot = plan.colors.slice()
    palette[0xc0] = [9, 9, 9] // 调用方后续改表
    expect(Array.from(plan.colors)).toEqual(Array.from(snapshot)) // plan 持独立快照
    const output = new Uint8ClampedArray(4)
    applyDitherPaletteTransition(
      rgbaFrame([palette[0x00]!]),
      rgbaFrame([palette[0xc5]!]),
      output,
      6,
      1,
      plan,
    )
    // 应用仍用原快照色 0xc0 = (192,192,64)（手算：(0xc0*73)&255=192、(0xc0*151)&255=64）
    expect(Array.from(output)).toEqual([192, 192, 64, 255])
  })

  test('output capacity bounds writes', () => {
    const palette = uniquePalette()
    const source = rgbaFrame([palette[0x00]!, palette[0x01]!, palette[0x02]!]) // 3px 端点
    const target = rgbaFrame([palette[0xc5]!, palette[0xc6]!, palette[0xc7]!])
    const plan = buildDitherPalettePlan(source, target, palette, 2)
    const owner = new Uint8ClampedArray(12).fill(SENTINEL)
    const output = owner.subarray(4, 8) // 非零偏移、仅 1 像素容量
    applyDitherPaletteTransition(source, target, output, 1, 999, plan)
    // 容量 = min(端点 3, 输出 1, plan 2) = 1：只写首像素（step1 首访 → target 色系 level0）
    expect(Array.from(owner)).toEqual([
      SENTINEL,
      SENTINEL,
      SENTINEL,
      SENTINEL,
      192,
      192,
      64,
      255,
      SENTINEL,
      SENTINEL,
      SENTINEL,
      SENTINEL,
    ])
  })

  test('real plan capacity bounds later apply', () => {
    const palette = uniquePalette()
    const source = rgbaFrame([palette[0x00]!, palette[0x01]!, palette[0x02]!])
    const target = rgbaFrame([palette[0xc5]!, palette[0xc6]!, palette[0xc7]!])
    const plan = buildDitherPalettePlan(source, target, palette, 1) // 真实 plan 只覆盖 1px
    const output = new Uint8ClampedArray(12).fill(SENTINEL)
    applyDitherPaletteTransition(source, target, output, 1, 3, plan)
    expect(Array.from(output)).toEqual([
      192,
      192,
      64,
      255, // 像素 0（plan 容量内）
      SENTINEL,
      SENTINEL,
      SENTINEL,
      SENTINEL, // plan 容量外原样
      SENTINEL,
      SENTINEL,
      SENTINEL,
      SENTINEL,
    ])
  })

  test('nonzero endpoint and output views use own offsets', () => {
    const palette = uniquePalette()
    const srcOwner = new Uint8ClampedArray(16).fill(SENTINEL)
    const tarOwner = new Uint8ClampedArray(20).fill(SENTINEL)
    const outOwner = new Uint8ClampedArray(24).fill(SENTINEL)
    const source = srcOwner.subarray(4, 12) // 2px，非零偏移
    const target = tarOwner.subarray(8, 16)
    const output = outOwner.subarray(4, 12)
    source.set(rgbaFrame([palette[0x00]!, palette[0x01]!]))
    target.set(rgbaFrame([palette[0xc5]!, palette[0xc6]!]))
    const sourceBefore = source.slice()
    const targetBefore = target.slice()
    const plan = buildDitherPalettePlan(source, target, palette, 2)
    applyDitherPaletteTransition(source, target, output, 0, 2, plan) // step0 全 source 拷贝
    expect(Array.from(output)).toEqual(Array.from(sourceBefore))
    applyDitherPaletteTransition(source, target, output, 1, 2, plan) // 首访像素 0 换 target 色系
    const expectedPixel0 = [192, 192, 64, 255]
    const expectedPixel1 = Array.from(sourceBefore.slice(4)) // li1 rank2 未访（step1）
    expect(Array.from(output)).toEqual([...expectedPixel0, ...expectedPixel1])
    // 视图外哨兵字节全保持；输入视图不变
    expect(Array.from(srcOwner.subarray(0, 4))).toEqual([SENTINEL, SENTINEL, SENTINEL, SENTINEL])
    expect(Array.from(srcOwner.subarray(12))).toEqual([SENTINEL, SENTINEL, SENTINEL, SENTINEL])
    expect(Array.from(outOwner.subarray(0, 4))).toEqual([SENTINEL, SENTINEL, SENTINEL, SENTINEL])
    expect(Array.from(outOwner.subarray(12))).toEqual(Array.from({ length: 12 }, () => SENTINEL))
    expect(Array.from(source)).toEqual(Array.from(sourceBefore))
    expect(Array.from(target)).toEqual(Array.from(targetBefore))
  })

  test('distinct endpoint-buffer views are rejected', () => {
    const palette = uniquePalette()
    const source = rgbaFrame([palette[0x00]!])
    const target = rgbaFrame([palette[0xc5]!])
    const plan = buildDitherPalettePlan(source, target, palette, 1)
    // 与 source 同背板：不同对象、不相交区间（纯守卫，无数据冲突）
    const srcBuffer = new ArrayBuffer(32)
    const srcView = new Uint8ClampedArray(srcBuffer, 0, 8)
    srcView.set(source)
    const outputSharingSource = new Uint8ClampedArray(srcBuffer, 16, 4)
    expect(() =>
      applyDitherPaletteTransition(srcView, target, outputSharingSource, 1, 1, plan),
    ).toThrow(/独立/)
    // 与 target 同背板（旧测试只覆盖 output===source 对象同一）
    const tarBuffer = new ArrayBuffer(32)
    const tarView = new Uint8ClampedArray(tarBuffer, 0, 8)
    tarView.set(target)
    const outputSharingTarget = new Uint8ClampedArray(tarBuffer, 16, 4)
    expect(() =>
      applyDitherPaletteTransition(source, tarView, outputSharingTarget, 1, 1, plan),
    ).toThrow(/独立/)
  })

  test('zero requested pixels leave output untouched', () => {
    const palette = uniquePalette()
    const source = rgbaFrame([palette[0x00]!, palette[0x01]!])
    const target = rgbaFrame([palette[0xc5]!, palette[0xc6]!])
    const plan = buildDitherPalettePlan(source, target, palette, 2)
    const output = new Uint8ClampedArray(8).fill(SENTINEL)
    applyDitherPaletteTransition(source, target, output, 1, 0, plan)
    expect(Array.from(output)).toEqual(Array.from({ length: 8 }, () => SENTINEL))
    expect(Array.from(source)).toEqual(Array.from(rgbaFrame([palette[0x00]!, palette[0x01]!])))
    expect(Array.from(target)).toEqual(Array.from(rgbaFrame([palette[0xc5]!, palette[0xc6]!])))
  })

  test('ragged two-dimensional grid maps logical rows', () => {
    const palette = uniquePalette()
    const source = rgbaFrame(Array.from({ length: 25 }, () => palette[0x00]!))
    const target = rgbaFrame(Array.from({ length: 25 }, () => palette[0xc5]!))
    const plan = buildDitherPalettePlan(source, target, palette, 25)
    const output = new Uint8ClampedArray(100)
    applyDitherPaletteTransition(source, target, output, 3, 25, plan, {
      width: 5,
      pixelScale: 2,
    })
    // 手算：physicalWidth=5、logicalWidth=ceil(5/2)=3；li = floor(y/2)*3 + floor(x/2)。
    // PHASE_RANK={0,2,4,1,5,3}（li%6 → rank）：li∈{0,1,3,6,7} 的 rank<3 在 step3 已首访，
    // 其余未访。行掩码（y0..y4）：11110 / 11110 / 11000 / 11000 / 11110。
    const visited = [192, 192, 64, 255] // colors[((0xc5&0xf0)|0)*3] = 0xc0 行 + target alpha
    const untouched = [0, 0, 0, 255] // palette[0] = (0,0,0) + source alpha
    const mask = [1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 0, 0, 1, 1, 0, 0, 0, 1, 1, 1, 1, 0]
    const expected: number[] = []
    for (const bit of mask) expected.push(...(bit ? visited : untouched))
    expect(Array.from(output)).toEqual(expected)
  })
})

test('incremental lanes match independent full renders on an uneven scaled grid', () => {
  const pixels = Array.from({ length: 19 * 9 + 13 }, (_, i) => i)
  const source = frame(
    pixels,
    pixels.map((i) => i ^ 127),
  )
  const target = frame(
    pixels.map((i) => 255 - i),
    pixels,
  )
  const plan = buildDitherPalettePlan(source, target, paletteColors, pixels.length)
  const reused = new Uint8ClampedArray(source.length)
  const grid = { width: 19, pixelScale: 4 }
  let previousStep = -1
  for (const step of [...Array.from({ length: 73 }, (_, i) => i), 13, 15, 15, 20, 27, 0, 4]) {
    const reference = new Uint8ClampedArray(source.length)
    applyDitherPaletteTransition(source, target, reference, step, pixels.length, plan, grid)
    applyDitherPaletteTransition(source, target, reused, step, pixels.length, plan, {
      ...grid,
      previousStep,
    })
    expect(reused).toEqual(reference)
    previousStep = step
  }
})

test('an unchanged blended foreground keeps its RGB even when it is between palette entries', () => {
  const palette = uniformPalette([0, 0, 0])
  const source = rgbaFrame([[120, 26, 19]], 255)
  const target = rgbaFrame([[120, 26, 19]], 192)
  const output = new Uint8ClampedArray(4)
  const plan = buildDitherPalettePlan(source, target, palette, 1)
  for (const step of [0, 1, 6, 71, 72]) {
    applyDitherPaletteTransition(source, target, output, step, 1, plan)
    expect(output).toEqual(step === 0 ? source : target)
  }
})
