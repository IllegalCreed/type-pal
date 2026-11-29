import { MAP_INDEX_PATH, nextMapAssetIdentity } from '@type-pal/content'
import {
  fsaSource,
  loadAllAuthorScenes,
  loadCurrentProjectFrom,
  loadProjectMapById,
} from '@type-pal/reforge'
import { expect, test } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { EditSession } from './edit-session.js'
import { CreateMapAssetCommand } from './map-asset-commands.js'
import {
  createMapWorkspaceState,
  mapWorkspaceDocument,
  mapWorkspaceReducer,
} from './map-selection.js'
import { serializeProjectWithMapCopies, toEditorState } from './project-io.js'
import { buildBlankProject } from './seed.js'

async function openProject(withMap: boolean) {
  const files = await buildBlankProject('map-lookup')
  const disk = memoryAuthorDirectory(files)
  if (withMap) {
    disk.set(MAP_INDEX_PATH, {
      version: 1,
      maps: [{ id: 'constructor', name: '起始地图', path: 'content/maps/start.json' }],
    })
    const originalScene = await fsaSource(disk.dir).readJson<object>('content/scenes/start.json')
    disk.set('content/scenes/start.json', { ...originalScene, mapId: 'constructor' })
  }
  const project = await loadCurrentProjectFrom(fsaSource(disk.dir))
  const scenes = await loadAllAuthorScenes(project)
  const state = toEditorState(project, scenes, {}, {}, [])
  return { project, state }
}

test('地图登记和撤销只读取真正存在的地图身份', async () => {
  const { project, state } = await openProject(false)
  const map = await loadProjectMapById(project, 'start')
  const session = new EditSession(state)
  const identity = nextMapAssetIdentity(state.mapIndex, 'constructor')
  expect(identity.id).toBe('constructor')
  const result = () =>
    session.dispatch(new CreateMapAssetCommand({ ...identity, name: '院子地图' }, map))
  expect(result).not.toThrow()
  expect(session.getState().mapIndex.maps.find((map) => map.id === identity.id)).toEqual({
    ...identity,
    name: '院子地图',
  })
  expect(Object.hasOwn(session.getState().maps, identity.id)).toBe(true)
  expect(session.undo()).toBe(true)
  expect(Object.hasOwn(session.getState().maps, identity.id)).toBe(false)
  expect(session.getState().maps[identity.id]).toBeUndefined()
  await expect(session.ensureMapLoaded(identity.id)).rejects.toThrow(/不在 map index/)
})

test('懒加载从项目正文读取名为 constructor 的已登记地图', async () => {
  const { project, state } = await openProject(true)
  const session = new EditSession(state, {
    loadMap(mapId) {
      return loadProjectMapById(project, mapId)
    },
  })
  expect(session.getMapDocumentStatus('constructor').state).toBe('unloaded')
  const actual = await session.ensureMapLoaded('constructor')
  expect(actual).toEqual(await loadProjectMapById(project, 'constructor'))
  expect(session.getState().maps.constructor).toBe(actual)
  expect(session.isDirty()).toBe(false)
  expect(session.canUndo()).toBe(false)
})

test('保存准备从原路径逐字节承接未加载的已登记地图', async () => {
  const { project, state } = await openProject(true)
  const path = 'content/maps/start.json'
  const original = await project.source.readText(path)
  const output = serializeProjectWithMapCopies(state, project.source)
  await expect(output).resolves.toMatchObject({ [path]: original })
})

test('地图工作区给同名 ID 独立的初始状态并可移除该状态', () => {
  const mapId = 'constructor'
  const before = createMapWorkspaceState()
  expect(mapWorkspaceDocument(before, mapId)).toMatchObject({
    selection: { kind: 'none' },
    hiddenLayerIds: [],
  })
  const changed = mapWorkspaceReducer(before, {
    type: 'toggle-hidden-layer',
    mapId,
    layerId: 'floor',
  })
  expect(mapWorkspaceDocument(changed, mapId).hiddenLayerIds).toEqual(['floor'])
  expect(mapWorkspaceDocument(changed, 'another-map').hiddenLayerIds).toEqual([])
  const removed = mapWorkspaceReducer(changed, { type: 'remove-map', mapId })
  expect(mapWorkspaceDocument(removed, mapId).hiddenLayerIds).toEqual([])
  expect(mapWorkspaceReducer(removed, { type: 'remove-map', mapId })).toBe(removed)
})
