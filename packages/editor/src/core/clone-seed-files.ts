/** File inventory for copying a validated current author project. */
import type {
  AssetCatalogV1,
  AssetRecordV1,
  CurrentManifest,
  MapIndexV1,
  SceneIndexV1,
} from '@type-pal/content'

/** 一个种子文件:从项目内 src 读 → 写本地 rel。 */
export interface SeedFile {
  rel: string
  src: string
  kind: 'json' | 'binary'
  /** 字节数(素材有;内容 JSON 未知记 0)—— 克隆进度按累计 size / totalBytes。 */
  size: number
  commitPhase: 'binary' | 'content' | 'catalog'
  catalogAsset?: {
    id: string
    kind: string
    bytes: number
    sha256: string
    record: AssetRecordV1
  }
}

/** 当前 manifest 深拷；所有路径在进入项目边界前已经是项目相对路径。 */
export function cloneSeedManifest(m: CurrentManifest): CurrentManifest {
  return structuredClone(m)
}

/** 场景目录(manifest.content.scenes;规整为以 / 结尾)。 */
export function scenesDir(m: CurrentManifest): string {
  const dir = m.content.scenes ?? 'content/scenes/'
  return dir.endsWith('/') ? dir : `${dir}/`
}

/**
 * 克隆要复制的文件集:内容表(manifest.content 各文件,scenes 目录除外)+ scenes index + 每场景
 * + catalog 登记的全部素材。
 */
export function enumerateSeedFiles(
  manifest: CurrentManifest,
  sceneIndex: SceneIndexV1,
  mapIndex?: MapIndexV1,
  catalog?: AssetCatalogV1,
): SeedFile[] {
  const out: SeedFile[] = []
  const json = (rel: string): void => {
    out.push({
      rel,
      src: rel,
      kind: 'json',
      size: 0,
      commitPhase: 'content',
    })
  }

  // 内容表(scenes 是目录,跳过)
  for (const [key, val] of Object.entries(manifest.content)) {
    if (key === 'scenes' || typeof val !== 'string') continue
    json(val)
  }
  // The inventory stages scene bodies before their index; the journal owns publication order.
  const dir = scenesDir(manifest)
  for (const scene of sceneIndex.scenes) json(scene.path)
  json(`${dir}index.json`)
  // map index 本身已由 manifest.content 循环加入；这里补齐其登记的所有地图 JSON。
  for (const asset of mapIndex?.maps ?? []) json(asset.path)
  for (const [id, record] of Object.entries(catalog?.assets ?? {}))
    out.push({
      rel: record.path,
      src: record.path,
      kind: 'binary',
      size: record.bytes,
      commitPhase: 'binary',
      catalogAsset: {
        id,
        kind: record.kind,
        bytes: record.bytes,
        sha256: record.sha256,
        record,
      },
    })
  out.push({
    rel: manifest.assets.catalog,
    src: manifest.assets.catalog,
    kind: 'json',
    size: 0,
    commitPhase: 'catalog',
  })
  const paths = new Set<string>()
  for (const file of out) {
    if (paths.has(file.rel)) throw new Error(`克隆输出路径重复: ${file.rel}`)
    paths.add(file.rel)
  }
  return out
}
