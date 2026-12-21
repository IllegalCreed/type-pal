import { existsSync, readFileSync } from 'node:fs'
import { validateCurrentManifestStartup, validateSceneIndex } from '@type-pal/content'
import type { MigrationSnapshot } from './migration-baseline.js'
import type { MigrationJson } from './migration-files.js'
import { sha256 } from './migration-hash.js'
import { assertMigrationFilePath, isMigrationRelativePath } from './migration-path.js'

export const PAL_PROJECT_REL = 'projects/pal'

export interface ProjectMigrationSnapshot extends MigrationSnapshot {
  /** 工程文件原始字节哈希，用于写盘前 TOCTOU 复核。 */
  hashes: Map<string, string>
}

/** The manifest and the indexes expand the read set only. They cannot grant write access. */
export function discoverProjectInputs(
  repo: string,
  seed: ReadonlySet<string>,
  sceneIndexPath = 'content/scenes/index.json',
): Set<string> {
  const managed = new Set(seed)
  const readOptional = (path: string): unknown => {
    const full = safeProjectPath(repo, path)
    if (!existsSync(full)) return undefined
    try {
      return JSON.parse(readFileSync(full, 'utf8'))
    } catch (error) {
      throw new Error(`托管索引 JSON 解析失败 ${path}`, { cause: error })
    }
  }
  const sceneIndex = readOptional(sceneIndexPath)
  if (sceneIndex !== undefined)
    for (const entry of validateSceneIndex(sceneIndex, sceneIndexPath).scenes)
      managed.add(entry.path)
  const mapIndex = readOptional('content/maps/index.json') as
    | { maps?: Array<{ path?: unknown }> }
    | undefined
  if (mapIndex?.maps) {
    if (!Array.isArray(mapIndex.maps)) throw new Error('content/maps/index.json: maps 期望数组')
    for (const asset of mapIndex.maps) {
      if (typeof asset?.path !== 'string') throw new Error('content/maps/index.json: map path 无效')
      managed.add(asset.path)
    }
  }
  return managed
}

export function loadPalProject(repo: string) {
  const header = loadProjectMigrationSnapshot(repo, new Set(['manifest.json']))
  const { manifest } = validateCurrentManifestStartup(header.files.get('manifest.json'))
  const { scenes, actors, shops, tilesets, maps, ...authorTables } = manifest.content
  if (
    manifest.assets.catalog !== 'assets/index.json' ||
    actors !== 'content/actors.json' ||
    shops !== 'content/shops.json' ||
    tilesets !== 'content/tilesets.json' ||
    maps !== 'content/maps/index.json'
  )
    throw new Error('PAL 资源路径与原盘供应目录不符')
  if (typeof scenes !== 'string') throw new Error('PAL manifest 缺 scenes 路径')
  const index = `${scenes.replace(/\/?$/, '/')}index.json`
  const inputs = new Set([
    'manifest.json',
    manifest.assets.catalog,
    actors,
    shops,
    tilesets,
    maps,
    index,
  ])
  for (const path of Object.values(authorTables)) {
    if (typeof path !== 'string') throw new Error('PAL 作者表路径无效')
    inputs.add(path)
  }
  const project = loadProjectMigrationSnapshot(repo, discoverProjectInputs(repo, inputs, index))
  if (header.hashes.get('manifest.json') !== project.hashes.get('manifest.json'))
    throw new Error('PAL 读取期间 manifest 已变更')
  return { manifest, project }
}

function safeProjectPath(repo: string, path: string): string {
  if (!isMigrationRelativePath(path)) throw new Error(`工程路径必须是安全相对路径: ${path}`)
  return assertMigrationFilePath(repo, `${PAL_PROJECT_REL}/${path}`, 'PAL 工程')
}

export function loadProjectMigrationSnapshot(
  repo: string,
  managedFiles: ReadonlySet<string>,
): ProjectMigrationSnapshot {
  const files = new Map<string, MigrationJson>()
  const hashes = new Map<string, string>()
  for (const path of [...managedFiles].sort()) {
    const full = safeProjectPath(repo, path)
    if (!existsSync(full)) continue
    const bytes = readFileSync(full)
    hashes.set(path, sha256(bytes))
    try {
      files.set(path, JSON.parse(bytes.toString('utf8')) as MigrationJson)
    } catch (error) {
      throw new Error(`托管 JSON 解析失败 ${path}`, { cause: error })
    }
  }
  return { files, managedFiles: new Set(managedFiles), hashes }
}

export function assertProjectSnapshotCurrent(
  repo: string,
  snapshot: ProjectMigrationSnapshot,
  targetManagedFiles: ReadonlySet<string> = snapshot.managedFiles,
): void {
  const checked = new Set([...snapshot.managedFiles, ...targetManagedFiles])
  for (const path of checked) {
    const full = safeProjectPath(repo, path)
    const expected = snapshot.hashes.get(path)
    const actual = existsSync(full) ? sha256(readFileSync(full)) : undefined
    if (actual !== expected) throw new Error(`迁移计划后工程已变更: ${path}`)
  }
}
