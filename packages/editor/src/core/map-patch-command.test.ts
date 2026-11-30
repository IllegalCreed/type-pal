import { validateProjectMap } from '@type-pal/content'
import {
  buildProjectMapLayer,
  insertProjectMapLayer,
  paintProjectMapTiles,
  withProjectMapStampPlacements,
} from '@type-pal/reforge'
import { expect, test } from 'vitest'
import { loadBlankCommandProject } from './__tests__/blank-command-project.js'
import { EditSession } from './edit-session.js'
import { CreateMapAssetCommand } from './map-asset-commands.js'
import type { ProjectMapPatch } from './map-patch.js'
import { ApplyProjectMapPatchCommand } from './map-patch-command.js'

const writable = {
  requiredWritableLayerIds: ['floor', 'objects'],
  hiddenLayerIds: [],
  lockedLayerIds: [],
}

async function editableMap() {
  const { source, state } = await loadBlankCommandProject('map-patch-command')
  const seed = validateProjectMap(await source.readJson('content/maps/start.json'))
  const layered = insertProjectMapLayer(seed, buildProjectMapLayer(seed, 'objects', '物件'))
  const map = paintProjectMapTiles(layered, [
    { layerId: 'objects', row: 1, col: 1, tileId: 1, tilesetId: 'starter', height: 3 },
  ])
  return { state, map }
}

test.each<{ code: string; patch: ProjectMapPatch }>([
  {
    code: 'visual-owned',
    patch: {
      visual: [{ channel: 'height', ref: { layerId: 'objects', row: 1, col: 1 }, value: 3 }],
      collision: [],
    },
  },
  {
    code: 'collision-owned',
    patch: {
      visual: [],
      collision: [{ ref: { row: 0, col: 1 }, value: 0 }],
    },
  },
])('an ordinary command rejects $code before changing history', async ({ code, patch }) => {
  const { state, map } = await editableMap()
  const owned = withProjectMapStampPlacements(map, [
    {
      id: 'placed-tree',
      anchor: { row: 1, col: 1 },
      visualSlots: [{ layerId: 'objects', row: 1, col: 1 }],
      gridPoints: [{ row: 0, col: 1 }],
    },
  ])
  const session = new EditSession({ ...state, maps: { start: owned } })
  const before = session.getState()
  expect(() => session.dispatch(new ApplyProjectMapPatchCommand('start', patch, writable))).toThrow(
    expect.objectContaining({ issues: [expect.objectContaining({ code })] }),
  )
  expect(session.getState()).toBe(before)
  expect(session.getMapRevision('start')).toBe(0)
  expect(session.isDirty()).toBe(false)
  expect(session.canUndo()).toBe(false)
})

test('a patch of a missing document rejects before there is an undo entry', async () => {
  const { state } = await loadBlankCommandProject('map-patch-missing')
  const session = new EditSession(state)
  expect(() =>
    session.dispatch(
      new ApplyProjectMapPatchCommand('start', { visual: [], collision: [] }, writable),
    ),
  ).toThrow(expect.objectContaining({ issues: [expect.objectContaining({ code: 'map-missing' })] }))
  expect(session.getState()).toBe(state)
  expect(session.canUndo()).toBe(false)
})

test('captured patch data applies across layers in one undoable edit', async () => {
  const { state, map } = await editableMap()
  const session = new EditSession({ ...state, maps: { start: map } })
  session.dispatch(
    new CreateMapAssetCommand({ id: 'annex', name: '别院', path: 'content/maps/annex.json' }, map),
  )
  const other = session.getState().maps.annex
  const hidden: string[] = []
  const floorRef = { layerId: 'floor', row: 0, col: 0 }
  const command = new ApplyProjectMapPatchCommand(
    'start',
    {
      visual: [
        { channel: 'tileId', ref: floorRef, value: 1 },
        { channel: 'height', ref: { layerId: 'objects', row: 1, col: 1 }, value: 6 },
      ],
      collision: [{ ref: { row: 1, col: 1 }, value: 1 }],
    },
    { ...writable, hiddenLayerIds: hidden },
  )
  floorRef.col = 1
  hidden.push('objects')
  expect(session.dispatch(command)).toBe(true)
  const changed = session.getState()
  expect(changed.maps.annex).toBe(other)
  expect(changed.maps.start?.layers[0]?.tiles[0]?.slice(0, 3)).toEqual([1, 1, 0])
  expect(changed.maps.start?.layers[1]?.heights?.[1]?.[1]).toBe(6)
  expect(changed.maps.start?.collision[1]?.[1]).toBe(1)
  expect(map.layers[0]?.tiles[0]?.[0]).toBe(0)
  expect(map.layers[1]?.heights?.[1]?.[1]).toBe(3)
  expect(map.collision[1]?.[1]).toBe(0)
  expect(session.undo()).toBe(true)
  expect(session.getState().maps.start).toEqual(map)
  expect(session.getState().maps.annex).toBe(other)
})

test('an out-of-range collision edit preserves the map and an existing redo entry', async () => {
  const { state, map } = await editableMap()
  const session = new EditSession({ ...state, maps: { start: map } })
  const collisionEdit = (value: number) =>
    new ApplyProjectMapPatchCommand(
      'start',
      { visual: [], collision: [{ ref: { row: 0, col: 0 }, value }] },
      writable,
    )
  expect(session.dispatch(collisionEdit(1))).toBe(true)
  expect(session.undo()).toBe(true)
  session.markSaved()
  const before = session.getState()

  expect(() => session.dispatch(collisionEdit(Number.MAX_SAFE_INTEGER + 1))).toThrow(
    expect.objectContaining({ issues: [expect.objectContaining({ code: 'invalid-value' })] }),
  )
  expect(session.getState()).toBe(before)
  expect(session.isDirty()).toBe(false)
  expect(session.redo()).toBe(true)
  expect(session.getState().maps.start?.collision[0]?.[0]).toBe(1)
})
