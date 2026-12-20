import { gzipSync } from 'node:zlib'
import { encodeSpriteChunk } from '@type-pal/shared'
import { expect, test } from 'vitest'
import { put, tempRepo } from './__tests__/pal-asset-fixtures.js'
import { loadPalEffectSprites } from './pal-effect-sprites.js'

const EFFECT_FRAME = encodeSpriteChunk([
  { width: 2, height: 2, pixels: new Uint8Array(4).fill(3), opaque: new Uint8Array(4).fill(1) },
])
const EFFECT_CHUNK = gzipSync(EFFECT_FRAME)

test('全套文件均可解码时仍检查原盘的字节和帧数总量', () => {
  const repo = tempRepo()
  put(repo, 'data/extracted/data/magic/effect.rle', EFFECT_CHUNK)
  for (let i = 0; i < 55; i++)
    put(repo, `data/extracted/data/magic/fire-${String(i).padStart(2, '0')}.rle`, EFFECT_CHUNK)
  expect(() => loadPalEffectSprites(repo)).toThrow(
    `PAL 特效精灵基线漂移: assets=56 bytes=${56 * EFFECT_CHUNK.byteLength} frames=56`,
  )
})

test('物理特效只有第一个 gzip 字节匹配时，拒绝读取后续法术文件', () => {
  const repo = tempRepo()
  put(repo, 'data/extracted/data/magic/effect.rle', Uint8Array.of(0x1f, 0, 0, 0))
  expect(() => loadPalEffectSprites(repo)).toThrow('PAL 物理命中特效: 期望 gzip RLE')
})
