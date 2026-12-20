import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  palBattleBackgroundAssetId,
  palFaceAssetId,
  palItemIconAssetId,
  palPortraitAssetId,
} from '@type-pal/content'
import type { Palette } from '@type-pal/shared'
import { PNG } from 'pngjs'
import { bakeIndexedRgba } from './bake-indexed-rgba.js'
import { isJsonObject } from './migration-files.js'
import { fileSource, generatedSource, type PalBinaryAssetSource } from './pal-asset-source.js'
import { readPaletteColors } from './pal-indexed-palette.js'
import { PAL_PLAYER_FACE_FRAME_BY_ROLE_ID, ROLE_SLUGS } from './source-facts.js'

function bakeIndexedPng(sourcePath: string, palette: Palette['colors'], label: string): Uint8Array {
  const source = PNG.sync.read(readFileSync(sourcePath))
  if (source.data.byteLength !== source.width * source.height * 4)
    throw new Error(`${label}: PNG 像素长度非法`)
  const output = new PNG({ width: source.width, height: source.height })
  output.data = Buffer.from(bakeIndexedRgba(source.data, palette))
  return PNG.sync.write(output)
}

function assertIndexedBattleBackground(bytes: Uint8Array, label: string): void {
  const png = PNG.sync.read(Buffer.from(bytes))
  if (png.width !== 320 || png.height !== 200)
    throw new Error(`${label}: 战场背景期望 320×200，实际 ${png.width}×${png.height}`)
  for (let offset = 0; offset < png.data.byteLength; offset += 4) {
    const red = png.data[offset]
    if (
      red !== png.data[offset + 1] ||
      red !== png.data[offset + 2] ||
      png.data[offset + 3] !== 255
    )
      throw new Error(`${label}: 像素 ${offset / 4} 不满足 R=G=B=index 且 alpha=255`)
  }
}

// RGM count includes empty slots. Only the extractor's sparse list binds PNGs to IDs.
function readPortraitChunks(repo: string): number[] {
  const manifest: unknown = JSON.parse(
    readFileSync(resolve(repo, 'data/extracted/data/portraits.json'), 'utf8'),
  )
  if (
    !isJsonObject(manifest) ||
    typeof manifest.count !== 'number' ||
    !Number.isSafeInteger(manifest.count) ||
    manifest.count <= 0
  )
    throw new Error('PAL portraits manifest 期望正整数 count')
  if (!Array.isArray(manifest.portraits))
    throw new Error('PAL portraits manifest 期望 portraits 数组')
  if (manifest.portraits.length !== 88)
    throw new Error(`PAL 立绘期望 88 张，收到 ${manifest.portraits.length}`)

  const chunks = new Set<number>()
  for (const [index, entry] of manifest.portraits.entries()) {
    const chunk: unknown = entry?.chunkIndex
    if (
      typeof chunk !== 'number' ||
      !Number.isInteger(chunk) ||
      chunk <= 0 ||
      chunk >= manifest.count
    )
      throw new Error(`PAL portraits[${index}].chunkIndex 期望 1 至 ${manifest.count - 1} 的整数`)
    if (chunks.has(chunk)) throw new Error(`PAL 立绘编号重复 ${chunk}`)
    chunks.add(chunk)
  }
  const names = new Set(
    readdirSync(resolve(repo, 'data/extracted/images/portraits')).filter((name) =>
      /\.png$/i.test(name),
    ),
  )
  for (const chunk of chunks) {
    const name = portraitFilename(chunk)
    if (!names.delete(name)) throw new Error(`PAL 立绘缺少 ${name}`)
  }
  for (const name of names) throw new Error(`PAL 立绘未登记 ${name}`)
  return [...chunks].sort((a, b) => a - b)
}

function portraitFilename(chunk: number): string {
  return `${String(chunk).padStart(2, '0')}.png`
}

export function loadPalStaticImages(repo: string) {
  const palette = readPaletteColors(resolve(repo, 'data/extracted/data/palette/0.json'))
  const binaries: PalBinaryAssetSource[] = []

  let portraitBytes = 0
  for (const chunk of readPortraitChunks(repo)) {
    const ref = `images/portraits/${portraitFilename(chunk)}`
    const sourcePath = resolve(repo, 'data/extracted', ref)
    const padded = String(chunk).padStart(3, '0')
    const bytes = bakeIndexedPng(sourcePath, palette, `PAL 立绘 ${padded}`)
    portraitBytes += bytes.byteLength
    binaries.push(
      generatedSource(palPortraitAssetId(chunk), bytes, {
        kind: 'portrait',
        path: `assets/migrated/portraits/${padded}.png`,
        mediaType: 'image/png',
        label: `PAL 立绘 ${padded}`,
        origin: {
          kind: 'legacy-migrated',
          ref,
        },
      }),
    )
  }
  const portraits = binaries.length

  let faceBytes = 0
  for (const [roleId, frame] of PAL_PLAYER_FACE_FRAME_BY_ROLE_ID.entries()) {
    const actorId = ROLE_SLUGS[roleId]
    if (!actorId) throw new Error(`PAL player face 存在未知 roleId ${roleId}`)
    const sourceRef = `images/ui/frame-${String(frame).padStart(2, '0')}.png`
    const bytes = bakeIndexedPng(
      resolve(repo, `data/extracted/${sourceRef}`),
      palette,
      `PAL ${actorId} 小头像`,
    )
    faceBytes += bytes.byteLength
    binaries.push(
      generatedSource(palFaceAssetId(actorId), bytes, {
        kind: 'face',
        path: `assets/migrated/faces/${actorId}.png`,
        mediaType: 'image/png',
        label: `PAL ${actorId} 战斗头像`,
        origin: { kind: 'legacy-migrated', ref: sourceRef },
      }),
    )
  }

  const rows: unknown = JSON.parse(
    readFileSync(resolve(repo, 'data/extracted/data/items.json'), 'utf8'),
  )
  if (!Array.isArray(rows)) throw new Error('PAL items.json 期望数组')
  const items = rows.map((item: unknown, index) => {
    if (!isJsonObject(item)) throw new Error(`PAL items[${index}]: 期望物品记录`)
    return item
  })
  const zeroIcons = items.filter((item) => item.bitmap === 0).map((item) => item.id)
  if (items.length !== 234 || zeroIcons.length !== 1 || zeroIcons[0] !== 277)
    throw new Error(`PAL 物品图标 0 哨兵漂移: items=${items.length} zero=${zeroIcons.join(',')}`)
  const itemChunks = [
    ...new Set(
      items
        .map((item) => item.bitmap)
        .filter(
          (bitmap): bitmap is number =>
            typeof bitmap === 'number' && Number.isInteger(bitmap) && bitmap > 0,
        ),
    ),
  ].sort((left, right) => left - right)
  if (itemChunks.length !== 233)
    throw new Error(`PAL 非零物品图标期望 233 个，收到 ${itemChunks.length}`)
  let itemIconBytes = 0
  for (const chunk of itemChunks) {
    const padded = String(chunk).padStart(3, '0')
    const sourceRef = `images/items/${padded}.png`
    const sourcePath = resolve(repo, `data/extracted/${sourceRef}`)
    if (!existsSync(sourcePath)) throw new Error(`PAL 物品图标源缺失: ${sourceRef}`)
    const bytes = bakeIndexedPng(sourcePath, palette, `PAL 物品图标 ${padded}`)
    itemIconBytes += bytes.byteLength
    binaries.push(
      generatedSource(palItemIconAssetId(chunk), bytes, {
        kind: 'item-icon',
        path: `assets/migrated/item-icons/${padded}.png`,
        mediaType: 'image/png',
        label: `PAL 物品图标 ${padded}`,
        origin: { kind: 'legacy-migrated', ref: sourceRef },
      }),
    )
  }

  let battleBackgroundBytes = 0
  for (let chunk = 6; chunk <= 57; chunk++) {
    const padded = String(chunk).padStart(3, '0')
    const sourceRef = `images/battle/bg/${padded}.png`
    const sourcePath = resolve(repo, `data/extracted/${sourceRef}`)
    const bytes = readFileSync(sourcePath)
    assertIndexedBattleBackground(bytes, `PAL 战场背景 ${padded}`)
    battleBackgroundBytes += bytes.byteLength
    binaries.push(
      fileSource(palBattleBackgroundAssetId(chunk), sourcePath, {
        kind: 'battle-background',
        path: `assets/migrated/battle-backgrounds/${padded}.png`,
        mediaType: 'image/png',
        label: `PAL 战场背景 ${padded}`,
        origin: { kind: 'legacy-migrated', ref: sourceRef },
      }),
    )
  }

  return {
    binaries,
    report: {
      portraits,
      portraitBytes,
      faces: PAL_PLAYER_FACE_FRAME_BY_ROLE_ID.length,
      faceBytes,
      itemIcons: itemChunks.length,
      itemIconBytes,
      battleBackgrounds: 52,
      battleBackgroundBytes,
    },
  }
}
