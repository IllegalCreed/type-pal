import { validateProjectMap } from '@type-pal/content'
import { paintProjectMapTiles } from '@type-pal/reforge'
import { expect, test } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { sceneGuardFixture } from './__tests__/scene-reference-fixture.js'
import {
  BindSceneMapCommand,
  CreateMapAssetCommand,
  DeleteMapAssetCommand,
  DuplicateMapAssetCommand,
  MapAssetInUseError,
  ResizeProjectMapCommand,
} from './commands.js'
import { EditSession } from './edit-session.js'
import { collectCurrentProjectReferenceIndex } from './project-reference-adapters.js'

const yard = { id: 'yard', name: '院落', path: 'content/maps/yard.json' }
test('sharing one map reports each scene, and deleting it after unbinding preserves directory order on undo', async () => {
  const { main: session, source } = await sceneGuardFixture()
  const original = validateProjectMap(await source.readJson('content/maps/start.json'))
  session.dispatch(new CreateMapAssetCommand(yard, original))
  session.dispatch(
    new DuplicateMapAssetCommand('yard', {
      id: 'room',
      name: '厢房',
      path: 'content/maps/room.json',
    }),
  )
  const unbound = session.getState()
  session.dispatch(new BindSceneMapCommand('target', 'yard'))
  session.dispatch(new BindSceneMapCommand('start', 'yard'))
  const mapIds = () => session.getState().scenes.map((s) => s.mapId)
  expect(mapIds()).toEqual(['yard', 'yard'])
  const remove = new DeleteMapAssetCommand('yard', collectCurrentProjectReferenceIndex)
  expect(() => session.dispatch(remove)).toThrow(
    expect.objectContaining({ sceneIds: ['start', 'target'] }),
  )
  session.undo()
  expect(mapIds()).toEqual(['start', 'yard'])
  session.undo()
  expect(mapIds()).toEqual(['start', 'start'])
  expect(session.dispatch(remove)).toBe(true)
  expect(session.getState().mapIndex.maps.map((item) => item.id)).toEqual(['start', 'room'])
  expect(session.getState().maps.yard).toBeUndefined()
  session.undo()
  expect(session.getState().mapIndex).toEqual(unbound.mapIndex)
  expect(session.getState().maps.yard).toEqual(original)
})

test('a map replacement in an in-memory script projection blocks removing the only target', async () => {
  const { state } = await referenceProject()
  const initial = new DuplicateMapAssetCommand('start', yard).apply(state)
  initial.scriptChunks = {
    context: {
      version: 1,
      id: 'context',
      scripts: { enter: [{ kind: 'setSceneMapOverride', mapId: yard.id }] },
    },
  }
  expect(() =>
    new DeleteMapAssetCommand(yard.id, collectCurrentProjectReferenceIndex).apply(initial),
  ).toThrow(MapAssetInUseError)
  expect(initial.maps.yard).toEqual(state.maps.start)
})

test('resizing by map ID restores the cropped tile and preserves it on expansion and redo', async () => {
  const { state } = await referenceProject()
  const original = paintProjectMapTiles(state.maps.start!, [
    { layerId: 'floor', col: 2, row: 5, tileId: 1, tilesetId: 'starter', height: 0 },
  ])
  const session = new EditSession({ ...state, maps: { start: original } })
  const current = () => session.getState().maps.start!
  expect(
    session.dispatch(new ResizeProjectMapCommand('start', original.width, original.height)),
  ).toBe(false)
  session.dispatch(new ResizeProjectMapCommand('start', 2, 2))
  expect(current().layers[0]?.tiles).toHaveLength(4)
  expect(original.layers[0]?.tiles[5]?.[2]).toBe(1)
  session.undo()
  expect(current().layers[0]?.tiles[5]?.[2]).toBe(1)
  session.dispatch(new ResizeProjectMapCommand('start', original.width + 1, original.height + 1))
  session.undo()
  session.redo()
  expect(current().width).toBe(original.width + 1)
  expect(current().layers[0]?.tiles[5]?.[2]).toBe(1)
})
