import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { palSoundAssetId } from '@type-pal/content'
import { isJsonObject } from './migration-files.js'
import { fileSource } from './pal-asset-source.js'

function assertWave(bytes: Uint8Array, label: string): void {
  const tag = (offset: number): string => String.fromCharCode(...bytes.subarray(offset, offset + 4))
  if (bytes.byteLength < 12 || tag(0) !== 'RIFF' || tag(8) !== 'WAVE')
    throw new Error(`${label}: 不是 RIFF/WAVE 文件`)
}

function readSoundChunks(repo: string) {
  const metadata: unknown = JSON.parse(
    readFileSync(resolve(repo, 'data/extracted/data/sounds-metadata.json'), 'utf8'),
  )
  if (
    !isJsonObject(metadata) ||
    !Number.isInteger(metadata.chunkCount) ||
    !Array.isArray(metadata.chunks)
  )
    throw new Error('PAL sounds metadata 期望 {chunkCount,chunks} 对象')
  if (metadata.chunkCount !== metadata.chunks.length)
    throw new Error(
      `PAL sounds metadata chunkCount=${String(metadata.chunkCount)}，chunks=${metadata.chunks.length}`,
    )
  if (metadata.chunkCount !== 505)
    throw new Error(`PAL sounds metadata 期望 505 段，收到 ${String(metadata.chunkCount)}`)

  const nonempty: Array<{ index: number; size: number }> = []
  let emptySounds = 0
  for (const [index, raw] of metadata.chunks.entries()) {
    const chunk: unknown = raw
    if (!isJsonObject(chunk)) throw new Error(`PAL sound ${index}: 期望音效记录`)
    if (chunk.index !== index)
      throw new Error(`PAL sound 段号不连续，期望 ${index}，实际 ${chunk.index}`)
    if (typeof chunk.size !== 'number' || !Number.isInteger(chunk.size) || chunk.size < 0)
      throw new Error(`PAL sound ${index}: size 非法`)
    if (typeof chunk.isEmpty !== 'boolean' || chunk.isEmpty !== (chunk.size === 0))
      throw new Error(`PAL sound ${index}: isEmpty 与 size 不一致`)
    if (chunk.isEmpty) emptySounds++
    else nonempty.push({ index, size: chunk.size })
  }
  return { nonempty, emptySounds }
}

function readSoundManifest(repo: string) {
  const extractedManifest: unknown = JSON.parse(
    readFileSync(resolve(repo, 'data/extracted/asset-manifest.json'), 'utf8'),
  )
  if (!isJsonObject(extractedManifest) || !Array.isArray(extractedManifest.files))
    throw new Error('PAL asset-manifest.files 期望数组')
  const manifestSounds = new Map<number, unknown>()
  for (const [position, file] of extractedManifest.files.entries()) {
    if (!isJsonObject(file) || typeof file.path !== 'string')
      throw new Error(`PAL asset-manifest.files[${position}].path 期望字符串`)
    const match = /^sounds\/(\d+)\.wav$/.exec(file.path)
    if (!match) continue
    const index = Number(match[1])
    if (manifestSounds.has(index)) throw new Error(`PAL asset-manifest 重复 sound ${index}`)
    manifestSounds.set(index, file.size)
  }
  return manifestSounds
}

function readSoundDirectory(repo: string) {
  const actualSounds = new Set<number>()
  for (const file of readdirSync(resolve(repo, 'data/extracted/sounds'))) {
    const match = /^(\d+)\.wav$/.exec(file)
    if (!match) throw new Error(`PAL sounds 目录出现非规范文件 ${file}`)
    const index = Number(match[1])
    if (actualSounds.has(index)) throw new Error(`PAL sounds 目录重复 sound ${index}`)
    actualSounds.add(index)
  }
  return actualSounds
}

/** PAL SOUNDS.MKF 提取物的三向闭包：metadata、asset-manifest 与实际 WAV 必须完全一致。 */
export function loadPalSoundAssets(repo: string) {
  const { nonempty, emptySounds } = readSoundChunks(repo)
  const manifestSounds = readSoundManifest(repo)
  const actualSounds = readSoundDirectory(repo)
  const expected = new Set(nonempty.map((chunk) => chunk.index))
  const exactSet = (label: string, actual: ReadonlySet<number>): void => {
    const missing = [...expected].filter((index) => !actual.has(index))
    const extra = [...actual].filter((index) => !expected.has(index))
    if (missing.length || extra.length)
      throw new Error(
        `${label} 与 metadata 不闭包：missing=${missing.join(',')} extra=${extra.join(',')}`,
      )
  }
  exactSet('PAL asset-manifest sounds', new Set(manifestSounds.keys()))
  exactSet('PAL sounds 目录', actualSounds)

  let soundBytes = 0
  const binaries = nonempty.map((chunk) => {
    const sourcePath = resolve(repo, `data/extracted/sounds/${chunk.index}.wav`)
    const bytes = readFileSync(sourcePath)
    if (bytes.byteLength !== chunk.size || manifestSounds.get(chunk.index) !== chunk.size)
      throw new Error(`PAL sound ${chunk.index}: metadata/manifest/文件 size 不一致`)
    assertWave(bytes, `PAL sound ${chunk.index}`)
    soundBytes += bytes.byteLength
    const padded = String(chunk.index).padStart(3, '0')
    return fileSource(palSoundAssetId(chunk.index), sourcePath, {
      kind: 'sound',
      path: `assets/migrated/sounds/${padded}.wav`,
      mediaType: 'audio/wav',
      label: `PAL 音效 ${padded}`,
      origin: { kind: 'legacy-migrated', ref: `sounds/${chunk.index}.wav` },
    })
  })
  return { binaries, report: { sounds: binaries.length, emptySounds, soundBytes } }
}
