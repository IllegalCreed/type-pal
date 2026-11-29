import type {
  AssetRecordV1,
  MapIndexV1,
  ProjectMap,
  StampTemplate,
  TilesetDef,
} from '@type-pal/content'
import {
  fsaSource,
  loadAllAuthorScenes,
  loadCurrentProjectFrom,
  loadStampTemplates,
} from '@type-pal/reforge'
import { loadFixtureProjectMaps } from '../../__tests__/project-map-fixtures.js'
import { sha256Hex } from '../binary-signature.js'
import type { EditorState } from '../edit-session.js'
import { assertProjectSaveValid } from '../project-diagnostics.js'
import { toEditorState } from '../project-io.js'
import { buildBlankProject } from '../seed.js'
import { memoryAuthorDirectory } from './author-save-fixture.js'

/** Keep the authored startup map and resources while tests add their own contents or cold maps. */
export async function legalTilesetState(
  options: {
    definitions?: TilesetDef[]
    records?: Record<string, AssetRecordV1>
    blobs?: Record<string, ArrayBuffer>
    mapIndex?: MapIndexV1
    maps?: Record<string, ProjectMap>
    stamps?: StampTemplate[]
  } = {},
): Promise<EditorState> {
  const disk = memoryAuthorDirectory(await buildBlankProject('tileset-authoring'))
  const project = await loadCurrentProjectFrom(fsaSource(disk.dir))
  const [scenes, maps, stamps] = await Promise.all([
    loadAllAuthorScenes(project),
    loadFixtureProjectMaps(project),
    loadStampTemplates(project),
  ])
  const state = toEditorState(project, scenes, maps, {}, stamps)
  const result: EditorState = {
    ...state,
    tilesets: [...(state.tilesets ?? []), ...(options.definitions ?? [])],
    assetCatalog: {
      ...state.assetCatalog,
      assets: { ...state.assetCatalog.assets, ...(options.records ?? {}) },
    },
    assetBlobs: { ...state.assetBlobs, ...(options.blobs ?? {}) },
    maps: { ...state.maps, ...(options.maps ?? {}) },
    mapIndex: {
      ...state.mapIndex,
      maps: [...state.mapIndex.maps, ...(options.mapIndex?.maps ?? [])],
    },
    stamps: [...state.stamps, ...(options.stamps ?? [])],
  }
  assertProjectSaveValid(result)
  return result
}

export async function authoredTilesetRecord(
  path: string,
  bytes: ArrayBuffer,
): Promise<AssetRecordV1> {
  return {
    kind: 'tileset',
    path,
    bytes: bytes.byteLength,
    sha256: await sha256Hex(bytes),
    mediaType: 'application/vnd.type-pal.rle',
    origin: { kind: 'authored' },
  }
}
