import { buildBlankProjectMap, paintProjectMapTiles } from '@type-pal/reforge'
import { expect, test } from 'vitest'
import {
  type MapPatchIssueCode,
  type MapPatchPermissionSnapshot,
  type ProjectMapPatch,
  type ProjectMapVisualWrite,
  prepareProjectMapPatch,
} from './map-patch.js'

const placedTile = { layerId: 'floor', row: 0, col: 0 }
const emptyTile = { layerId: 'floor', row: 1, col: 1 }
const writable = {
  requiredWritableLayerIds: ['floor'],
  hiddenLayerIds: [],
  lockedLayerIds: [],
}
const unsafeInteger = Number.MAX_SAFE_INTEGER + 1

const tile = (value: number, ref = placedTile): ProjectMapVisualWrite => ({
  channel: 'tileId',
  ref,
  value,
})
const height = (value: number, ref = placedTile): ProjectMapVisualWrite => ({
  channel: 'height',
  ref,
  value,
})
const visual = (...writes: ProjectMapVisualWrite[]): ProjectMapPatch => ({
  visual: writes,
  collision: [],
})
const collision = (value: number, ref = { row: 0, col: 0 }): ProjectMapPatch => ({
  visual: [],
  collision: [{ ref, value }],
})

function mapWithOneTile() {
  return paintProjectMapTiles(buildBlankProjectMap(2, 2, 'tiles'), [
    { ...placedTile, tileId: 1, tilesetId: 'tiles', height: 2 },
  ])
}

test.each<[string, ProjectMapPatch, MapPatchIssueCode]>([
  ['missing layer', visual(tile(2, { ...placedTile, layerId: 'missing' })), 'layer-missing'],
  ['visual outside the map', visual(tile(2, { ...placedTile, row: 4 })), 'out-of-bounds'],
  [
    'fractional visual coordinate',
    visual(tile(2, { ...placedTile, row: 1.5 })),
    'invalid-coordinate',
  ],
  ['height on an empty slot', visual(height(1, emptyTile)), 'null-height'],
  ['missing tileset on a new tile', visual(tile(1, emptyTile)), 'missing-source'],
  ['duplicate visual channel', visual(height(2), height(3)), 'duplicate-channel'],
  ['negative tile', visual(tile(-1)), 'invalid-value'],
  ['negative height', visual(height(-1)), 'invalid-value'],
  ['empty tileset', visual({ channel: 'tilesetId', ref: placedTile, value: '' }), 'invalid-value'],
  ['unsafe tile integer', visual(tile(unsafeInteger)), 'invalid-value'],
  ['unsafe height integer', visual(height(unsafeInteger)), 'invalid-value'],
  ['unsafe collision integer', collision(unsafeInteger), 'invalid-value'],
  ['fractional collision coordinate', collision(1, { row: 1.5, col: 1 }), 'invalid-coordinate'],
  ['collision outside the map', collision(1, { row: 4, col: 1 }), 'out-of-bounds'],
])('%s rejects the entire patch with the matching issue', (_reason, patch, code) => {
  const map = mapWithOneTile()
  const before = structuredClone({ map, patch })
  expect(() => prepareProjectMapPatch(map, patch, writable)).toThrow(
    expect.objectContaining({
      name: 'ProjectMapPatchError',
      issues: expect.arrayContaining([expect.objectContaining({ code })]),
    }),
  )
  expect({ map, patch }).toEqual(before)
})

test.each([1, 2])('repeating a collision write with second value %i remains an error', (value) => {
  const map = mapWithOneTile()
  const ref = { row: 0, col: 0 }
  expect(() =>
    prepareProjectMapPatch(
      map,
      {
        visual: [],
        collision: [
          { ref, value: 1 },
          { ref, value },
        ],
      },
      writable,
    ),
  ).toThrow(
    expect.objectContaining({
      issues: [
        {
          code: 'duplicate-channel',
          message: '格点 0:0 的 collision 通道重复写入',
          ref,
        },
      ],
    }),
  )
})

test('collision requires a layer permission even without a visual write', () => {
  expect(() =>
    prepareProjectMapPatch(mapWithOneTile(), collision(1), {
      ...writable,
      requiredWritableLayerIds: [],
    }),
  ).toThrow(
    expect.objectContaining({
      issues: [expect.objectContaining({ code: 'collision-authority-missing' })],
    }),
  )
})

test.each<[string, MapPatchPermissionSnapshot, MapPatchIssueCode]>([
  ['hidden', { ...writable, hiddenLayerIds: ['floor'] }, 'hidden-layer'],
  ['locked', { ...writable, lockedLayerIds: ['floor'] }, 'locked-layer'],
])('%s layers block visual changes and collision-only changes', (_reason, permission, code) => {
  const map = mapWithOneTile()
  const before = structuredClone(map)
  for (const patch of [visual(tile(2)), collision(1)]) {
    expect(() => prepareProjectMapPatch(map, patch, permission)).toThrow(
      expect.objectContaining({ issues: [expect.objectContaining({ code })] }),
    )
  }
  expect(map).toEqual(before)
})
