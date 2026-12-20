import { gzipSync } from 'node:zlib'
import { expect, test } from 'vitest'
import { put, readOnly, tempRepo } from './__tests__/pal-asset-fixtures.js'
import { loadPalTilesets } from './pal-tileset-assets.js'

test('重复地图号不能被去重后当作完整输入', () => {
  const repo = tempRepo()
  expect(() => loadPalTilesets(repo, [3, 2, 3])).toThrow('PAL tileset 迁移收到重复 mapNum')
})

test('瓦片集逐帧严格解码，不能把中间的空槽当成尾哨兵', () => {
  const repo = tempRepo()
  // 三个字偏移，第二项为零，最后一项仍指向完整的单像素帧。
  const chunk = Uint8Array.of(3, 0, 0, 0, 6, 0, 1, 0, 1, 0, 1, 7, 1, 0, 1, 0, 1, 8)
  put(repo, 'data/extracted/data/tileset/2.rle', gzipSync(chunk))
  expect(() => loadPalTilesets(repo, [2])).toThrow('sprite chunk frame 1 offset 越界')
})

test('同样 223 张地图，缺口错位应报编号，正确编号才核压缩总字节', () => {
  const repo = tempRepo()
  // 一个有效的 1×1 帧和尾哨兵。用同一小块隔离文件集合与实盘总量两项约束。
  const source = gzipSync(Uint8Array.of(2, 0, 0, 0, 1, 0, 1, 0, 1, 7))
  const numbers: number[] = []
  for (let id = 225; id >= 1; id--) {
    if (id === 171) continue
    put(repo, `data/extracted/data/tileset/${id}.rle`, source)
    if (id !== 168) numbers.push(id)
  }
  const before = [...numbers]
  const wrong = numbers.map((id) => (id === 169 ? 168 : id))
  expect(() => loadPalTilesets(repo, wrong)).toThrow(
    'PAL tileset mapNum 集合期望 1..225 且仅缺 168/171',
  )
  expect(() => readOnly(repo, () => loadPalTilesets(repo, numbers))).toThrow(
    `PAL tileset 字节期望 6501041，收到 ${223 * source.byteLength}`,
  )
  expect(numbers).toEqual(before)
})
