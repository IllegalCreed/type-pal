import {
  MAP_INDEX_PATH,
  type MapAssetDefV1,
  validateMapIndex,
  validateProjectMap,
} from '@type-pal/content'
import {
  fsaSource,
  loadAllAuthorScenes,
  loadCurrentProjectFrom,
  loadProjectMapById,
  loadStampTemplates,
} from '@type-pal/reforge'
import { expect, test } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { loadBlankCommandProject } from './__tests__/blank-command-project.js'
import { EditSession } from './edit-session.js'
import {
  BindSceneMapCommand,
  CreateMapAssetCommand,
  DeleteMapAssetCommand,
  DuplicateMapAssetCommand,
  RenameMapAssetCommand,
} from './map-asset-commands.js'
import { toEditorState } from './project-io.js'
import { buildBlankProject } from './seed.js'

const startPath = 'content/maps/start.json'

test('an unloaded registered map still reserves its ID', async () => {
  const { source, state } = await loadBlankCommandProject('map-existing')
  const session = new EditSession(state)
  const map = validateProjectMap(await source.readJson(startPath))

  expect(session.getMapDocumentStatus('start').state).toBe('unloaded')
  expect(() =>
    session.dispatch(
      new CreateMapAssetCommand(
        { id: 'start', name: '重复地图', path: 'content/maps/dup.json' },
        map,
      ),
    ),
  ).toThrow('地图 id "start" 已存在')
  expect(session.getState()).toBe(state)
  expect(session.isDirty()).toBe(false)
  expect(session.canUndo()).toBe(false)
})

test('creation owns its inputs through undo and redo without touching other documents', async () => {
  const { source, state: loaded } = await loadBlankCommandProject('map-draft')
  const original = validateProjectMap(await source.readJson(startPath))
  const state = { ...loaded, maps: { start: original } }
  const session = new EditSession(state)
  const def: MapAssetDefV1 = { id: 'yard', name: '院子', path: 'content/maps/yard.json' }
  const map = validateProjectMap(await source.readJson(startPath))
  const collisionRow = map.collision[0]
  if (!collisionRow) throw new Error('起始地图缺少碰撞行')
  const command = new CreateMapAssetCommand(def, map)
  def.name = '替换的外部草稿'
  map.width += 1
  collisionRow[0] = collisionRow[0] === 0 ? 1 : 0

  expect(session.dispatch(command)).toBe(true)
  expect(session.getState().mapIndex.maps).toEqual([
    ...loaded.mapIndex.maps,
    { id: 'yard', name: '院子', path: 'content/maps/yard.json' },
  ])
  expect(session.getState().maps.yard).toEqual(original)
  expect(session.getState().maps.start).toBe(original)
  expect(session.getState().manifest).toBe(loaded.manifest)
  expect(session.getState().scenes).toBe(loaded.scenes)
  expect(session.getState().actors).toBe(loaded.actors)
  expect(session.getState().sprites).toBe(loaded.sprites)
  expect(session.getState().assetCatalog).toBe(loaded.assetCatalog)
  expect(session.undo()).toBe(true)
  expect(session.getState().maps.yard).toBeUndefined()
  expect(session.getState().mapIndex).toEqual(loaded.mapIndex)
  expect(session.redo()).toBe(true)
  expect(session.getState().maps.yard).toEqual(original)
  expect(session.getState().mapIndex.maps.at(-1)?.name).toBe('院子')
})

test('renaming trims the display label and preserves identity and storage path', async () => {
  const { state } = await loadBlankCommandProject('map-display-label')
  const session = new EditSession(state)
  expect(session.dispatch(new RenameMapAssetCommand('start', ' 起始地图 '))).toBe(false)
  expect(session.dispatch(new RenameMapAssetCommand('start', ' 湖畔 '))).toBe(true)
  expect(session.getState().mapIndex.maps).toEqual([{ id: 'start', name: '湖畔', path: startPath }])
  expect(session.undo()).toBe(true)
  expect(session.getState().mapIndex.maps).toEqual([
    { id: 'start', name: '起始地图', path: startPath },
  ])
})

test('binding ignores absent scenes, absent maps and the existing binding', async () => {
  const { state } = await loadBlankCommandProject('map-bind-no-change')
  const session = new EditSession(state)
  expect(session.dispatch(new BindSceneMapCommand('missing', 'start'))).toBe(false)
  expect(session.dispatch(new BindSceneMapCommand('start', 'missing'))).toBe(false)
  expect(session.dispatch(new BindSceneMapCommand('start', 'start'))).toBe(false)
  expect(session.getState()).toBe(state)
  expect(session.canUndo()).toBe(false)
})

test('copy waits for a loaded source and leaves history clean while it is absent', async () => {
  const { state } = await loadBlankCommandProject('map-copy-source')
  const session = new EditSession(state)
  expect(
    session.dispatch(
      new DuplicateMapAssetCommand('start', {
        id: 'copy',
        name: '副本',
        path: 'content/maps/copy.json',
      }),
    ),
  ).toBe(false)
  expect(session.getState()).toBe(state)
  expect(session.canUndo()).toBe(false)
})

test('redo restores the copied map after a clean source map leaves the cache', async () => {
  const disk = memoryAuthorDirectory(await buildBlankProject('map-copy-history'))
  const source = fsaSource(disk.dir)
  const index = validateMapIndex(await source.readJson(MAP_INDEX_PATH))
  const annexPath = 'content/maps/annex.json'
  disk.set(annexPath, await source.readText(startPath))
  disk.set(MAP_INDEX_PATH, {
    version: 1,
    maps: [...index.maps, { id: 'annex', name: '别院', path: annexPath }],
  })
  const project = await loadCurrentProjectFrom(source)
  const [scenes, stamps] = await Promise.all([
    loadAllAuthorScenes(project),
    loadStampTemplates(project),
  ])
  const state = toEditorState(project, scenes, {}, {}, stamps)
  const session = new EditSession(state, {
    maxLoadedMaps: 1,
    loadMap: (mapId) => loadProjectMapById(project, mapId),
  })
  const originalMap = await session.ensureMapLoaded('start')
  const copy: MapAssetDefV1 = { id: 'copy', name: '副本', path: 'content/maps/copy.json' }

  expect(session.dispatch(new DuplicateMapAssetCommand('start', copy))).toBe(true)
  expect(session.getState().maps.copy).toEqual(originalMap)
  expect(session.getState().maps.copy).not.toBe(originalMap)
  expect(session.undo()).toBe(true)
  await session.ensureMapLoaded('annex')
  expect(session.getMapDocumentStatus('start').state).toBe('unloaded')
  expect(session.getState().maps.copy).toBeUndefined()

  expect(session.redo()).toBe(true)
  expect(session.getState().mapIndex.maps.at(-1)).toEqual(copy)
  expect(session.getState().maps.copy).toEqual(originalMap)
  expect(session.getMapDocumentStatus('start').state).toBe('unloaded')
})

test('deleting an unloaded document cannot lose the bytes needed for undo', async () => {
  const { state } = await loadBlankCommandProject('map-deletion-source')
  const session = new EditSession(state)
  const references = () => {
    throw new Error('缺正文时不先查询引用')
  }
  expect(session.dispatch(new DeleteMapAssetCommand('start', references))).toBe(false)
  expect(session.getState()).toBe(state)
  expect(session.canUndo()).toBe(false)
})
