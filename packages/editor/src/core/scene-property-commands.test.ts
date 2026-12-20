import { expect, test } from 'vitest'
import { catalogTestAssetCatalog } from '../__tests__/catalog-project-fixture.js'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { loadBlankCommandProject } from './__tests__/blank-command-project.js'
import { AddSceneCommand, DuplicateMapAssetCommand, UpdateSceneCommand } from './commands.js'
import { EditSession } from './edit-session.js'
import { assertProjectSaveValid } from './project-diagnostics.js'

test('music edits keep the required entrance through track changes, inheritance and undo', async () => {
  const { state } = await loadBlankCommandProject()
  Object.assign(state.assetCatalog.assets, structuredClone(catalogTestAssetCatalog.assets))
  const original = structuredClone(state.scenes[0]?.entry)
  const session = new EditSession(state)
  const scene = () => session.getState().scenes[0]!
  for (const music of ['music.opening', 'music.ending', undefined]) {
    session.dispatch(new UpdateSceneCommand('start', { music }))
    expect(scene().music).toBe(music)
    expect(scene().entry).toEqual(original)
  }
  expect(state.scenes[0]?.music).toBeUndefined()
  for (const previous of ['music.ending', 'music.opening', undefined]) {
    expect(session.undo()).toBe(true)
    expect(scene().music).toBe(previous)
  }
})

test('clearing a scene battlefield restores inheritance, including when the prior ID was zero', async () => {
  const { state } = await referenceProject()
  const session = new EditSession(state)
  const scene = () => session.getState().scenes[0]!
  session.dispatch(new UpdateSceneCommand('start', { battleFieldId: 0 }))
  expect(scene().battleFieldId).toBe(0)
  assertProjectSaveValid(session.getState())
  session.dispatch(new UpdateSceneCommand('start', { battleFieldId: undefined }))
  expect(scene().battleFieldId).toBeUndefined()
  session.undo()
  expect(scene().battleFieldId).toBe(0)
  session.undo()
  expect(scene().battleFieldId).toBeUndefined()
})

test('changing the default entrance captures the coordinates and restores the old facing', async () => {
  const { state } = await loadBlankCommandProject()
  const entry = { pos: { col: 9, row: 1, height: 0 }, facing: 'up' as const }
  const change = new UpdateSceneCommand('start', { entry })
  entry.pos.row = 99
  const changed = change.apply(state)
  expect(changed.scenes[0]?.entry).toEqual({ pos: { col: 9, row: 1, height: 0 }, facing: 'up' })
  expect(state.scenes[0]?.entry.facing).toBe('down')
  expect(change.invert(changed).scenes[0]?.entry).toEqual(state.scenes[0]?.entry)
})

test.each([
  'start',
  'yard',
])('a scene keeps the selected map %s through undo and redo', async (mapId) => {
  const { state } = await referenceProject()
  const initial = new DuplicateMapAssetCommand('start', {
    id: 'yard',
    name: '院子',
    path: 'content/maps/yard.json',
  }).apply(state)
  const session = new EditSession(initial)
  const source = state.scenes[0]!
  const first = { id: 'copy', name: '新场景', path: 'content/scenes/copy.json' }
  session.dispatch(
    new AddSceneCommand(first, {
      id: first.id,
      mapId,
      entry: source.entry,
      entities: [],
    }),
  )
  expect(session.getState().scenes.map((s) => s.mapId)).toEqual(['start', mapId])
  expect(session.getState().sceneIndex.scenes.at(-1)).toEqual(first)
  expect(session.undo()).toBe(true)
  expect(session.getState().scenes).toEqual([source])
  expect(session.getState().sceneIndex).toEqual(state.sceneIndex)
  expect(session.redo()).toBe(true)
  expect(session.getState().scenes.at(-1)).toMatchObject({ id: 'copy', mapId })
})
