import { existsSync, readFileSync } from 'node:fs'
import {
  formatProjectMap,
  formatStampTemplates,
  type ProjectMap,
  type StampTemplate,
} from '@type-pal/content'
import { isJsonObject, type MigrationJson } from './migration-files.js'
import { sha256 } from './migration-hash.js'
import { assertMigrationFilePath, isMigrationRelativePath } from './migration-path.js'

export { sha256 }

export const PAL_BASELINE_REL = 'packages/migrate/baselines/pal'

export interface MigrationSnapshot {
  files: Map<string, MigrationJson>
  managedFiles: Set<string>
  /** 可在不保留正文时代表原子大文件；PAL 地图 baseline 只存此 hash。 */
  hashes?: Map<string, string>
}

export interface BaselineStateV1 {
  version: 1
  managedFiles: string[]
  files: Record<string, string>
}

export type BaselineState = BaselineStateV1

/** Manifest paths are portable identities, not paths to normalize outside the baseline. */
function assertBaselineRelativePath(path: unknown): asserts path is string {
  if (!isMigrationRelativePath(path)) throw new Error('PAL baseline 路径必须是规范相对字符串')
}

function baselineInput(repo: string, path: string) {
  return assertMigrationFilePath(repo, `${PAL_BASELINE_REL}/${path}`, 'PAL baseline')
}

export function isAtomicProjectMapPath(path: string): boolean {
  return /^content\/maps\/(?!index\.json$)[^/]+\.json$/.test(path)
}

export function serializeMigrationJson(value: MigrationJson, path?: string): string {
  if (path && isAtomicProjectMapPath(path)) return formatProjectMap(value as unknown as ProjectMap)
  if (path === 'content/stamps.json')
    return formatStampTemplates(value as unknown as StampTemplate[])
  return `${JSON.stringify(value, null, 2)}\n`
}

export function snapshotFilePresent(snapshot: MigrationSnapshot, path: string): boolean {
  return snapshot.files.has(path) || snapshot.hashes?.has(path) === true
}

export function snapshotFileHash(snapshot: MigrationSnapshot, path: string): string | undefined {
  const value = snapshot.files.get(path)
  if (value !== undefined) return sha256(serializeMigrationJson(value, path))
  return snapshot.hashes?.get(path)
}

function assertBaselineHash(hash: string, path: string): void {
  if (!/^[a-f0-9]{64}$/.test(hash)) throw new Error(`PAL baseline hash 无效 ${path}`)
}

export function baselineState(snapshot: MigrationSnapshot): BaselineState {
  const managedFiles = [...snapshot.managedFiles].sort()
  const hashes = new Map<string, string>()
  for (const path of managedFiles) {
    assertBaselineRelativePath(path)
    const hash = snapshotFileHash(snapshot, path)
    if (!hash) throw new Error(`baseline 托管清单缺文件或 hash ${path}`)
    assertBaselineHash(hash, path)
    hashes.set(path, hash)
  }
  return { version: 1, managedFiles, files: Object.fromEntries(hashes) }
}

export function baselineWrites(snapshot: MigrationSnapshot): Map<string, string> {
  const writes = new Map<string, string>()
  const state = baselineState(snapshot)
  for (const path of state.managedFiles) {
    if (isAtomicProjectMapPath(path)) continue
    const value = snapshot.files.get(path)
    if (value === undefined) throw new Error(`PAL baseline 缺正文 ${path}`)
    writes.set(`${PAL_BASELINE_REL}/${path}`, serializeMigrationJson(value, path))
  }
  writes.set(
    `${PAL_BASELINE_REL}/_state.json`,
    serializeMigrationJson(state as unknown as MigrationJson),
  )
  return writes
}

function readBaselineHashes(state: unknown): Map<string, string> {
  if (
    !isJsonObject(state) ||
    state.version !== 1 ||
    !Array.isArray(state.managedFiles) ||
    !isJsonObject(state.files)
  )
    throw new Error('PAL baseline _state.json 格式无效')
  const hashes = new Map<string, string>()
  for (const path of state.managedFiles) {
    assertBaselineRelativePath(path)
    if (hashes.has(path)) throw new Error(`PAL baseline 重复路径 ${path}`)
    const hash = Object.hasOwn(state.files, path) ? state.files[path] : undefined
    if (typeof hash !== 'string') throw new Error(`PAL baseline 缺 hash ${path}`)
    assertBaselineHash(hash, path)
    hashes.set(path, hash)
  }
  return hashes
}

export function loadPalBaseline(repo: string): MigrationSnapshot | undefined {
  const statePath = baselineInput(repo, '_state.json')
  if (!existsSync(statePath)) return undefined
  const hashes = readBaselineHashes(JSON.parse(readFileSync(statePath, 'utf8')))
  const files = new Map<string, MigrationJson>()
  for (const [path, expectedHash] of hashes) {
    if (isAtomicProjectMapPath(path)) continue
    const full = baselineInput(repo, path)
    if (!existsSync(full)) throw new Error(`PAL baseline 缺文件 ${path}`)
    const text = readFileSync(full, 'utf8')
    if (sha256(text) !== expectedHash) throw new Error(`PAL baseline 哈希不符 ${path}`)
    files.set(path, JSON.parse(text) as MigrationJson)
  }
  return {
    files,
    managedFiles: new Set(hashes.keys()),
    hashes,
  }
}

/**
 * 长耗时生成/审计结束后的 TOCTOU 复核。
 *
 * baseline 的非原子文件和 `_state.json` 必须仍与最初加载的 snapshot 完全一致；
 * 原子 map 正文不落 baseline，只由 `_state.json` 中的 hash 代表。
 */
export function assertPalBaselineSnapshotCurrent(repo: string, snapshot: MigrationSnapshot): void {
  const expectedState = serializeMigrationJson(baselineState(snapshot) as unknown as MigrationJson)
  const statePath = baselineInput(repo, '_state.json')
  if (!existsSync(statePath) || readFileSync(statePath, 'utf8') !== expectedState)
    throw new Error('迁移计划后 PAL baseline _state.json 已变更')
  for (const path of snapshot.managedFiles) {
    if (isAtomicProjectMapPath(path)) continue
    const full = baselineInput(repo, path)
    const expected = snapshotFileHash(snapshot, path)
    const actual = existsSync(full) ? sha256(readFileSync(full)) : undefined
    if (actual !== expected) throw new Error(`迁移计划后 PAL baseline 已变更: ${path}`)
  }
}
