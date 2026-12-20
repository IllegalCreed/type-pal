import { describe, expect, test } from 'vitest'
import { expectRejectUnchanged } from './__tests__/validation-assertions.js'
import {
  AMBIENCE_IDENTITY,
  type AmbienceDef,
  isIdentityTint,
  lerpTint,
  resolveAmbienceTint,
  validateAmbiences,
} from './ambience.js'

const DEFS: AmbienceDef[] = [
  { id: 'day', name: '白天', tint: [255, 255, 255] },
  { id: 'night', name: '夜晚', tint: [117, 229, 255] }, // 原版夜盘拟合(R×0.458/G×0.899/B×1.0)
]

describe('作者氛围表', () => {
  const path = 'lighting/dusk.json'
  const dusk = { id: 'dusk', name: '暮色', tint: [0, 112.5, 255] }
  const read = (value: unknown) => validateAmbiences(value, path)

  test('加载不量化颜色，切换时才取整', () => {
    const tint = resolveAmbienceTint('dusk', read([...DEFS, dusk]))
    expect(tint).toEqual([0, 112.5, 255])
    expect(lerpTint(AMBIENCE_IDENTITY, tint, 0.5)).toEqual([128, 184, 255])
    expect(dusk.tint).toEqual([0, 112.5, 255])
  })

  test.each([
    [[], ': 期望对象'],
    [{ ...dusk, id: '  ' }, '.id: 期望非空字符串'],
    [{ id: dusk.id, tint: dusk.tint }, '.name: 期望字符串'],
    [{ ...dusk, tint: [1, 2, 3, 4] }, '.tint: 期望三个颜色通道'],
    [{ ...dusk, tint: [0, 1, -1] }, '.tint[2]: 期望 0 到 255 之间的有限数值'],
    [{ ...dusk, tint: [0, '1', 2] }, '.tint[1]: 期望 0 到 255 之间的有限数值'],
  ] as const)('保留自定义路径与后续记录的出错位置 %j', (invalid, detail) => {
    expectRejectUnchanged(read, [DEFS[0], invalid], `${path}[1]${detail}`)
  })
})

describe('resolveAmbienceTint(氛围 id → 乘色)', () => {
  test('night → 拟合夜色;day → 恒等', () => {
    expect(resolveAmbienceTint('night', DEFS)).toEqual([117, 229, 255])
    expect(resolveAmbienceTint('day', DEFS)).toEqual([255, 255, 255])
  })
  test('缺 id / 未知 id / 空表 → 恒等兜底(工程没带氛围表时零影响)', () => {
    expect(resolveAmbienceTint(undefined, DEFS)).toEqual(AMBIENCE_IDENTITY)
    expect(resolveAmbienceTint('bloodmoon', DEFS)).toEqual(AMBIENCE_IDENTITY)
    expect(resolveAmbienceTint('night', [])).toEqual(AMBIENCE_IDENTITY)
  })
  test('工程可覆写 day(自定义白天色调)', () => {
    const warm: AmbienceDef[] = [{ id: 'day', name: '暖阳', tint: [255, 244, 230] }]
    expect(resolveAmbienceTint('day', warm)).toEqual([255, 244, 230])
    expect(resolveAmbienceTint(undefined, warm)).toEqual(AMBIENCE_IDENTITY) // 缺省仍恒等
  })
})

describe('isIdentityTint / lerpTint', () => {
  test('恒等判定:全通道 ≥254 视为不染(免全屏合成)', () => {
    expect(isIdentityTint([255, 255, 255])).toBe(true)
    expect(isIdentityTint([254, 254, 255])).toBe(true)
    expect(isIdentityTint([117, 229, 255])).toBe(false)
  })
  test('lerp:t=0 起点 / t=1 终点 / 中点 / 越界夹取', () => {
    expect(lerpTint([255, 255, 255], [117, 229, 255], 0)).toEqual([255, 255, 255])
    expect(lerpTint([255, 255, 255], [117, 229, 255], 1)).toEqual([117, 229, 255])
    expect(lerpTint([255, 255, 255], [117, 229, 255], 0.5)).toEqual([186, 242, 255])
    expect(lerpTint([255, 255, 255], [117, 229, 255], 2)).toEqual([117, 229, 255])
    expect(lerpTint([255, 255, 255], [117, 229, 255], -1)).toEqual([255, 255, 255])
  })

  test('非整数插值按分量四舍五入', () => {
    expect(lerpTint([0, 0, 0], [101, 103, 105], 0.5)).toEqual([51, 52, 53])
    expect(lerpTint([10, 10, 10], [15, 15, 15], 0.5)).toEqual([13, 13, 13])
  })
})
