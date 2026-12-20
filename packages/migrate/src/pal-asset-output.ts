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
import { dirname, resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import {
  type AssetCatalogV1,
  type AssetRecordV1,
  findAssetRecord,
  validateAssetCatalog,
} from '@type-pal/content'
import { sha256 } from './migration-hash.js'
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

/**
 * 只从旧 catalog 的生成器所有权推导退役文件；不扫描目录，也不触碰 authored/unmanaged 文件。
 * 文件被修改时停止计划；实际删除交给可恢复的迁移事务。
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
    // 先检查每一层归属，再判断文件是否缺失。悬空链接也不属于本次发布。
    const full = assertMigrationFilePath(args.repo, `projects/pal/${record.path}`, `退役资源 ${id}`)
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

interface AssetWrite {
  source: PalBinaryAssetSource
  target: AssetRecordV1
  relativeTemporary: string
}

function planAssetWrites(
  repo: string,
  catalog: AssetCatalogV1,
  binaries: readonly PalBinaryAssetSource[],
) {
  const sourceIds = new Set(binaries.map((asset) => asset.id))
  if (sourceIds.size !== binaries.length) throw new Error('PAL 二进制迁移源存在重复 AssetId')
  const ownerByPath = new Map<string, string>()
  const temporaryPaths = new Map<string, string>()
  for (const [id, record] of Object.entries(catalog.assets)) {
    const owner = ownerByPath.get(record.path)
    if (owner) throw new Error(`PAL catalog 资源路径冲突: ${owner} / ${id} -> ${record.path}`)
    ownerByPath.set(record.path, id)
    assertMigrationFilePath(repo, `projects/pal/${record.path}`, `资源 ${id}`)
    if (sourceIds.has(id) && record.origin.kind !== 'authored') {
      const temporary = `projects/pal/${record.path}.tmp-${randomUUID()}`
      assertMigrationFilePath(repo, temporary, `资源 ${id} 临时文件`)
      temporaryPaths.set(id, temporary)
    }
  }
  const outputs: AssetWrite[] = []
  let authored = 0
  // 先验证完整清单。已接管的源只核对作者文件，不加入写入队列。
  for (const source of binaries) {
    const target = findAssetRecord(catalog, source.id)
    if (!target) throw new Error(`PAL catalog 缺迁移资源 ${source.id}`)
    if (target.origin.kind === 'authored') {
      assertBytes(resolve(repo, 'projects/pal', target.path), target)
      authored++
      continue
    }
    const sourceControlled = ['kind', 'path', 'mediaType', 'bytes', 'sha256'] as const
    for (const key of sourceControlled) {
      if (target[key] !== source.record[key])
        throw new Error(`迁移资源 ${source.id}.${key} 被非 authored 记录改写`)
    }
    if (!isDeepStrictEqual(target.origin, source.record.origin))
      throw new Error(`迁移资源 ${source.id}.origin 被非 authored 记录改写`)
    assertSourceBytes(source)
    outputs.push({ source, target, relativeTemporary: temporaryPaths.get(source.id)! })
  }
  for (const [id, record] of Object.entries(catalog.assets)) {
    if (sourceIds.has(id)) continue
    if (record.origin.kind !== 'authored' && record.origin.kind !== 'generated')
      throw new Error(`未知迁移所有权资源 ${id}`)
    assertBytes(resolve(repo, 'projects/pal', record.path), record)
  }
  return { outputs, authored }
}

function publishAsset(
  repo: string,
  { source, target, relativeTemporary }: AssetWrite,
): 'unchanged' | 'written' {
  // 文件可能在预检后变更，临写入前重新读源并核字节。
  const bytes = assertSourceBytes(source)
  const relativeDestination = `projects/pal/${target.path}`
  const destination = assertMigrationFilePath(repo, relativeDestination, `资源 ${source.id}`)
  if (existsSync(destination)) {
    const current = readFileSync(destination)
    if (current.byteLength === target.bytes && sha256(current) === target.sha256) {
      return 'unchanged'
    }
  }
  assertMigrationFilePath(repo, relativeDestination, `资源 ${source.id}`)
  mkdirSync(dirname(destination), { recursive: true })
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
  return 'written'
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
  const { outputs, authored } = planAssetWrites(repo, catalog, binaries)
  const result = { written: 0, unchanged: 0 }
  for (const output of outputs) result[publishAsset(repo, output)]++

  let bytes = 0
  for (const record of Object.values(catalog.assets)) {
    const file = assertBytes(resolve(repo, 'projects/pal', record.path), record)
    bytes += file.byteLength
  }
  return {
    ...result,
    authored,
    files: Object.keys(catalog.assets).length,
    bytes,
  }
}
