import {
  type AssetCatalogV1,
  CONTENT_VERSION,
  CURRENT_PROJECT_MINIMUM_SAVE_VERSION,
  validateAssetCatalog,
} from '@type-pal/content'
import type { EditorState, EditSession } from '../core/edit-session.js'
import { createEditorAssetReader } from '../core/editor-asset-reader.js'

/** Metadata-only catalog for label, selection, and reference tests. */
export const catalogTestAssetCatalog = validateAssetCatalog({
  version: 1,
  assets: {
    'portrait.primary': {
      kind: 'portrait',
      path: 'assets/authored/images/primary.png',
      mediaType: 'image/png',
      bytes: 4,
      sha256: '1'.repeat(64),
      label: '主要立绘',
      origin: { kind: 'authored' },
    },
    'portrait.secondary': {
      kind: 'portrait',
      path: 'assets/authored/images/secondary.png',
      mediaType: 'image/png',
      bytes: 4,
      sha256: '2'.repeat(64),
      label: '次要立绘',
      origin: { kind: 'authored' },
    },
    'face.primary': {
      kind: 'face',
      path: 'assets/authored/images/face.png',
      mediaType: 'image/png',
      bytes: 4,
      sha256: '3'.repeat(64),
      label: '战斗头像',
      origin: { kind: 'authored' },
    },
    'music.opening': {
      kind: 'music',
      path: 'assets/authored/music/opening.mid',
      mediaType: 'audio/midi',
      bytes: 4,
      sha256: '4'.repeat(64),
      label: '开场音乐',
      origin: { kind: 'authored' },
    },
    'music.ending': {
      kind: 'music',
      path: 'assets/authored/music/ending.mid',
      mediaType: 'audio/midi',
      bytes: 4,
      sha256: '5'.repeat(64),
      label: '终章音乐',
      origin: { kind: 'authored' },
    },
    'sound.hit': {
      kind: 'sound',
      path: 'assets/authored/sound/hit.wav',
      mediaType: 'audio/wav',
      bytes: 4,
      sha256: '6'.repeat(64),
      label: '命中音效',
      origin: { kind: 'authored' },
    },
    'sound.heal': {
      kind: 'sound',
      path: 'assets/authored/sound/heal.wav',
      mediaType: 'audio/wav',
      bytes: 4,
      sha256: '7'.repeat(64),
      label: '治疗音效',
      origin: { kind: 'authored' },
    },
    'video.opening': {
      kind: 'video',
      path: 'assets/authored/video/opening.mp4',
      mediaType: 'video/mp4',
      bytes: 4,
      sha256: '8'.repeat(64),
      label: '开场视频',
      origin: { kind: 'authored' },
    },
    'video.ending': {
      kind: 'video',
      path: 'assets/authored/video/ending.mp4',
      mediaType: 'video/mp4',
      bytes: 4,
      sha256: '9'.repeat(64),
      label: '片尾视频',
      origin: { kind: 'authored' },
    },
    'frame-animation.logo': {
      kind: 'frame-animation',
      path: 'assets/authored/frame-animation/logo.tpfs',
      mediaType: 'application/vnd.type-pal.frame-sequence',
      bytes: 4,
      sha256: 'a'.repeat(64),
      label: '徽标帧动画',
      origin: { kind: 'authored' },
    },
  },
} satisfies AssetCatalogV1)

export function createCatalogTestState(
  assetCatalog: AssetCatalogV1 = catalogTestAssetCatalog,
): EditorState {
  // Start with one registered scene and a lazily loaded map, as the editor does.
  const startWorld = { party: [], money: 0, inventory: [] }
  return {
    manifest: {
      id: 'catalog-controls-test',
      name: '目录控件测试',
      contentVersion: CONTENT_VERSION,
      minimumSaveVersion: CURRENT_PROJECT_MINIMUM_SAVE_VERSION,
      defaultEntryId: 'main',
      entryPoints: [{ id: 'main', label: '主要入口', scene: 's001', startWorld }],
      content: {},
      assets: { catalog: 'assets/index.json', roles: {} },
    },
    scenes: [
      {
        id: 's001',
        mapId: 'catalog-map',
        entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
        entities: [],
      },
    ],
    actors: [],
    levelUp: {},
    skills: [],
    items: [],
    enemies: [],
    enemyTeams: [],
    poisons: [],
    shops: [],
    locale: {},
    sprites: [],
    battleSprites: [],
    maps: {},
    sceneIndex: {
      version: 1,
      scenes: [{ id: 's001', name: '目录测试场景', path: 'content/scenes/s001.json' }],
    },
    mapIndex: {
      version: 1,
      maps: [{ id: 'catalog-map', name: '目录测试地图', path: 'content/maps/catalog-map.json' }],
    },
    tilesets: [],
    tilesetBlobs: {},
    assetCatalog: structuredClone(assetCatalog),
    assetBlobs: {},
    scriptChunks: {},
    stamps: [],
  }
}

// These catalog tests inject timeline and deletion bytes separately. Unexpected reads fail.
export function createCatalogTestReader(session: Pick<EditSession, 'getState'>) {
  const missing = async (path: string): Promise<never> => {
    throw new DOMException(`未给目录夹具提供 ${path} 的文件`, 'NotFoundError')
  }
  return createEditorAssetReader(
    { readText: missing, readJson: missing, readBytes: missing, urlFor: missing },
    () => session.getState(),
  )
}
