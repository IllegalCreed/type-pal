import { validateProjectMap } from '@type-pal/content'
import { buildProjectMapLayer } from '@type-pal/reforge'
import { expect, test } from 'vitest'
import { loadBlankCommandProject } from './__tests__/blank-command-project.js'
import { EditSession } from './edit-session.js'
import {
  AddProjectMapLayerCommand,
  MoveProjectMapLayerCommand,
  RemoveProjectMapLayerCommand,
  ResizeProjectMapCommand,
  UpdateProjectMapLayerCommand,
} from './map-structure-commands.js'

async function openMap() {
  const { source, state } = await loadBlankCommandProject('map-structure')
  const map = validateProjectMap(await source.readJson('content/maps/start.json'))
  return { map, session: new EditSession({ ...state, maps: { start: map } }) }
}

test.each([
  { index: -3, expected: ['extra', 'floor'] },
  { index: 99, expected: ['floor', 'extra'] },
])('layer insertion at $index stays within the map order', async ({ index, expected }) => {
  const { map, session } = await openMap()
  const layer = buildProjectMapLayer(map, 'extra', '新层')
  expect(session.dispatch(new AddProjectMapLayerCommand('start', layer, index))).toBe(true)
  expect(session.getState().maps.start?.layers.map(({ id }) => id)).toEqual(expected)
  expect(() => validateProjectMap(session.getState().maps.start)).not.toThrow()
  expect(session.undo()).toBe(true)
  expect(session.getState().maps.start).toEqual(map)
})

test('a map keeps at least one layer and deletion restores the exact map on undo', async () => {
  const { map, session } = await openMap()
  expect(session.dispatch(new RemoveProjectMapLayerCommand('start', 'floor'))).toBe(false)
  expect(session.isDirty()).toBe(false)
  expect(session.canUndo()).toBe(false)

  const layer = buildProjectMapLayer(map, 'objects', '物件')
  expect(session.dispatch(new AddProjectMapLayerCommand('start', layer))).toBe(true)
  const withObjects = session.getState().maps.start
  expect(session.dispatch(new RemoveProjectMapLayerCommand('start', 'floor'))).toBe(true)
  expect(session.getState().maps.start?.layers).toEqual([layer])
  expect(session.undo()).toBe(true)
  expect(session.getState().maps.start).toBe(withObjects)
})

test('reordering layers undoes to the previous order and ignores absent layers', async () => {
  const { map, session } = await openMap()
  const before = session.getState()
  expect(session.dispatch(new MoveProjectMapLayerCommand('start', 'missing', 0))).toBe(false)
  expect(session.getState()).toBe(before)
  const layer = buildProjectMapLayer(map, 'objects', '物件')
  session.dispatch(new AddProjectMapLayerCommand('start', layer))
  expect(session.dispatch(new MoveProjectMapLayerCommand('start', 'objects', 0))).toBe(true)
  expect(session.getState().maps.start?.layers.map(({ id }) => id)).toEqual(['objects', 'floor'])
  expect(session.undo()).toBe(true)
  expect(session.getState().maps.start?.layers.map(({ id }) => id)).toEqual(['floor', 'objects'])
})

test('cropping restores discarded map data on undo and leaves the scene index alone', async () => {
  const { map, session } = await openMap()
  const { sceneIndex } = session.getState()
  expect(session.dispatch(new ResizeProjectMapCommand('missing', 1, 1))).toBe(false)
  expect(session.dispatch(new ResizeProjectMapCommand('start', 1, 1))).toBe(true)
  const cropped = session.getState()
  expect(cropped.maps.start).toMatchObject({ width: 1, height: 1 })
  expect(cropped.maps.start?.layers[0]?.tiles).toEqual(
    map.layers[0]?.tiles.slice(0, 2).map((row) => row.slice(0, 1)),
  )
  expect(cropped.sceneIndex).toBe(sceneIndex)
  expect(session.undo()).toBe(true)
  expect(session.getState().maps.start).toBe(map)
})

test('saving an unchanged layer name leaves edit history and dirtiness intact', async () => {
  const { map, session } = await openMap()
  const floor = map.layers.find((layer) => layer.id === 'floor')
  if (!floor) throw new Error('起始地图缺少地面层')
  expect(
    session.dispatch(new UpdateProjectMapLayerCommand('start', 'missing', { name: '新地面' })),
  ).toBe(false)
  expect(
    session.dispatch(new UpdateProjectMapLayerCommand('start', floor.id, { name: '新地面' })),
  ).toBe(true)
  expect(session.getState().maps.start?.layers.find((layer) => layer.id === floor.id)?.name).toBe(
    '新地面',
  )
  expect(session.undo()).toBe(true)
  expect(session.getState().maps.start).toEqual(map)
  session.markSaved()

  expect(
    session.dispatch(new UpdateProjectMapLayerCommand('start', floor.id, { name: floor.name })),
  ).toBe(false)
  expect(session.isDirty()).toBe(false)
  expect(session.redo()).toBe(true)
  expect(session.getState().maps.start?.layers.find((layer) => layer.id === floor.id)?.name).toBe(
    '新地面',
  )
})
