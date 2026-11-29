import type { AssetId } from '@type-pal/content'
import {
  type AssetBase,
  loadStandardPalette,
  loadTilesetAsset,
  type Palette,
  type RleFrame,
  type TilesetFrameRegistry,
} from '@type-pal/reforge'
import type { EditorAssetReader } from '../core/editor-asset-reader.js'

interface TilesetRequest {
  id: string
  asset: AssetId
  revision: string
}

export interface StampPreviewAssets {
  palette: Palette
  tilesets: TilesetFrameRegistry
}

const paletteCache = new WeakMap<AssetBase, Promise<Palette>>()
type CachedFrames = { revision: string; pending: Promise<Map<number, RleFrame>> }
const frameCache = new WeakMap<EditorAssetReader, Map<AssetId, CachedFrames>>()

function cachedPalette(assetBase: AssetBase): Promise<Palette> {
  const existing = paletteCache.get(assetBase)
  if (existing) return existing
  const pending = loadStandardPalette(assetBase)
  paletteCache.set(assetBase, pending)
  void pending.catch(() => {
    if (paletteCache.get(assetBase) === pending) paletteCache.delete(assetBase)
  })
  return pending
}

async function cachedFrames(reader: EditorAssetReader, request: TilesetRequest) {
  const { asset, revision } = request
  const record = reader.record(asset, 'tileset')
  if (record.sha256 !== revision) throw new Error(`瓦片集“${request.id}”已更新。`)
  const byAsset = frameCache.get(reader) ?? new Map<AssetId, CachedFrames>()
  frameCache.set(reader, byAsset)
  const existing = byAsset.get(asset)
  if (existing?.revision === revision) return existing.pending
  const pending = loadTilesetAsset(reader, asset)
  const entry = { revision, pending }
  // Only the latest revision is held. An older failure must not evict its replacement.
  byAsset.set(asset, entry)
  void pending.catch(() => {
    if (byAsset.get(asset) === entry) byAsset.delete(asset)
  })
  return pending
}

/** Both the workbench and its thumbnails read the same author asset revision. */
export async function loadStampPreviewAssets(
  base: AssetBase,
  reader: EditorAssetReader,
  requests: readonly TilesetRequest[],
): Promise<StampPreviewAssets> {
  if (requests.length === 0) throw new Error('没有可用瓦片集。')
  const [palette, entries] = await Promise.all([
    cachedPalette(base),
    Promise.all(
      requests.map(async (request) => [request.id, await cachedFrames(reader, request)] as const),
    ),
  ])
  return { palette, tilesets: new Map(entries) }
}
