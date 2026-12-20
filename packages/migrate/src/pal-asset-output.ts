import { randomUUID } from 'node:crypto'
import {
  closeSync,
  existsSync,
  fstatSync,
  fsyncSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  realpathSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { dirname, isAbsolute, resolve } from 'node:path'
import { type AssetCatalogV1, type AssetRecordV1, validateAssetCatalog } from '@type-pal/content'
import { sha256 } from './migration-baseline.js'
import { assertMigrationFilePath } from './migration-path.js'
import type { PalBinaryAssetSource } from './pal-asset-source.js'

function sourceBytes(source: PalBinaryAssetSource): Uint8Array {
  return source.sourcePath === undefined ? source.bytes : readFileSync(source.sourcePath)
}
export interface PalAssetMaterializationReport {
  written: number
  unchanged: number
  authored: number
  files: number
  bytes: number
}

function assertBytes(path: string, record: AssetRecordV1): Buffer {
  if (!existsSync(path)) throw new Error(`资源文件不存在: ${path}`)
  const bytes = readFileSync(path)
  if (bytes.byteLength !== record.bytes)
    throw new Error(`资源 bytes 不符: ${path}，登记 ${record.bytes}，实际 ${bytes.byteLength}`)
  const actual = sha256(bytes)
  if (actual !== record.sha256)
    throw new Error(`资源 sha256 不符: ${path}，登记 ${record.sha256}，实际 ${actual}`)
  return bytes
}

export interface PalAssetRetirement {
  id: string
  path: string
  expectedSha256: string
}

function assertRetirableMigratedPath(path: string): void {
  if (
    isAbsolute(path) ||
    path.includes('\\') ||
    path.split('/').some((part) => part === '' || part === '.' || part === '..') ||
    !path.startsWith('assets/migrated/')
  )
    throw new Error(`退役迁移资源路径越界: ${path}`)
}

/**
 * 只从旧 catalog 的生成器所有权推导退役文件；不扫描目录，也不触碰 authored/unmanaged 文件。
 * 文件已被修改时 fail loud，实际删除交给可恢复 migration transaction。
 */
export function planPalAssetRetirements(args: {
  repo: string
  previousCatalog: AssetCatalogV1
  targetCatalog: AssetCatalogV1
}): PalAssetRetirement[] {
  const previous = validateAssetCatalog(args.previousCatalog)
  const target = validateAssetCatalog(args.targetCatalog)
  const targetPaths = new Set(Object.values(target.assets).map((record) => record.path))
  const retirements: PalAssetRetirement[] = []
  for (const [id, record] of Object.entries(previous.assets)) {
    if (record.origin.kind !== 'legacy-migrated' || targetPaths.has(record.path)) continue
    assertRetirableMigratedPath(record.path)
    const full = resolve(args.repo, 'projects/pal', record.path)
    if (!existsSync(full)) continue
    assertBytes(full, record)
    retirements.push({ id, path: record.path, expectedSha256: record.sha256 })
  }
  return retirements.sort((a, b) => a.path.localeCompare(b.path) || a.id.localeCompare(b.id))
}

function assertSourceBytes(source: PalBinaryAssetSource): Uint8Array {
  const bytes = sourceBytes(source)
  if (bytes.byteLength !== source.record.bytes || sha256(bytes) !== source.record.sha256)
    throw new Error(`迁移源 ${source.id} 的 bytes/hash 与 catalog 记录不符`)
  return bytes
}

function syncPath(path: string): void {
  const fd = openSync(path, 'r')
  try {
    fsyncSync(fd)
  } finally {
    closeSync(fd)
  }
}

/**
 * 二进制不进入 MG2 JSON 事务。此函数按 catalog 所有权确定性物化，并在返回前逐文件重读闭包。
 * 作者接管同 AssetId 后只验证 authored 文件，绝不再复制 migrated 来源。
 */
export function materializePalAssets(args: {
  repo: string
  catalog: AssetCatalogV1
  binaries: readonly PalBinaryAssetSource[]
}): PalAssetMaterializationReport {
  const repo = realpathSync(args.repo)
  const { binaries } = args
  const catalog = validateAssetCatalog(args.catalog)
  const sourceById = new Map(binaries.map((asset) => [asset.id, asset]))
  if (sourceById.size !== binaries.length) throw new Error('PAL 二进制迁移源存在重复 AssetId')
  const ownerByPath = new Map<string, string>()
  const temporaryPaths = new Map<string, string>()
  for (const [id, record] of Object.entries(catalog.assets)) {
    const owner = ownerByPath.get(record.path)
    if (owner) throw new Error(`PAL catalog 资源路径冲突: ${owner} / ${id} -> ${record.path}`)
    ownerByPath.set(record.path, id)
    assertMigrationFilePath(repo, `projects/pal/${record.path}`, `资源 ${id}`)
    if (sourceById.has(id) && record.origin.kind !== 'authored') {
      const temporary = `projects/pal/${record.path}.tmp-${randomUUID()}`
      assertMigrationFilePath(repo, temporary, `资源 ${id} 临时文件`)
      temporaryPaths.set(id, temporary)
    }
  }
  // 全量预检必须先于第一个写入，避免后续坏源留下半批目标。
  for (const source of binaries) {
    const target = catalog.assets[source.id]
    if (!target) throw new Error(`PAL catalog 缺迁移资源 ${source.id}`)
    if (target.origin.kind === 'authored') {
      assertBytes(resolve(repo, 'projects/pal', target.path), target)
      continue
    }
    const sourceControlled = ['kind', 'path', 'mediaType', 'bytes', 'sha256'] as const
    for (const key of sourceControlled) {
      if (target[key] !== source.record[key])
        throw new Error(`迁移资源 ${source.id}.${key} 被非 authored 记录改写`)
    }
    if (JSON.stringify(target.origin) !== JSON.stringify(source.record.origin))
      throw new Error(`迁移资源 ${source.id}.origin 被非 authored 记录改写`)
    assertSourceBytes(source)
  }
  for (const [id, record] of Object.entries(catalog.assets)) {
    if (sourceById.has(id)) continue
    if (record.origin.kind !== 'authored' && record.origin.kind !== 'generated')
      throw new Error(`未知迁移所有权资源 ${id}`)
    assertBytes(resolve(repo, 'projects/pal', record.path), record)
  }

  let written = 0
  let unchanged = 0
  let authored = 0
  for (const source of binaries) {
    const target = catalog.assets[source.id]
    if (!target) throw new Error(`PAL catalog 缺迁移资源 ${source.id}`)
    if (target.origin.kind === 'authored') {
      authored++
      continue
    }
    const bytes = assertSourceBytes(source)
    const relativeDestination = `projects/pal/${target.path}`
    const destination = assertMigrationFilePath(repo, relativeDestination, `资源 ${source.id}`)
    if (existsSync(destination)) {
      const current = readFileSync(destination)
      if (current.byteLength === target.bytes && sha256(current) === target.sha256) {
        unchanged++
        continue
      }
    }
    assertMigrationFilePath(repo, relativeDestination, `资源 ${source.id}`)
    mkdirSync(dirname(destination), { recursive: true })
    const relativeTemporary = temporaryPaths.get(source.id)!
    const temporary = assertMigrationFilePath(repo, relativeTemporary, `资源 ${source.id} 临时文件`)
    assertMigrationFilePath(repo, relativeDestination, `资源 ${source.id}`)
    let owned: { dev: number; ino: number } | undefined
    try {
      // Never unlink/reuse a pre-existing temporary file, including one from another writer.
      const fd = openSync(temporary, 'wx')
      try {
        owned = fstatSync(fd)
        writeFileSync(fd, bytes)
        fsyncSync(fd)
      } finally {
        closeSync(fd)
      }
      assertMigrationFilePath(repo, relativeTemporary, `资源 ${source.id} 临时文件`)
      assertMigrationFilePath(repo, relativeDestination, `资源 ${source.id}`)
      renameSync(temporary, destination)
      owned = undefined
      assertMigrationFilePath(repo, relativeDestination, `资源 ${source.id}`)
      syncPath(destination)
      syncPath(dirname(destination))
    } catch (error) {
      if (owned) {
        try {
          assertMigrationFilePath(repo, relativeTemporary, `资源 ${source.id} 临时文件`)
          const stat = lstatSync(temporary, { throwIfNoEntry: false })
          if (stat?.dev === owned.dev && stat.ino === owned.ino) unlinkSync(temporary)
        } catch {
          // A changed/linked parent is not safe for cleanup. Preserve the original failure.
        }
      }
      throw error
    }
    written++
  }

  let bytes = 0
  for (const record of Object.values(catalog.assets)) {
    const file = assertBytes(resolve(repo, 'projects/pal', record.path), record)
    bytes += file.byteLength
  }
  return {
    written,
    unchanged,
    authored,
    files: Object.keys(catalog.assets).length,
    bytes,
  }
}
