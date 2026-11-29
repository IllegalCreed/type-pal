import type { AssetRecordV1, TilesetDef } from '@type-pal/content'
import { compressGzip, encodeSpriteChunk } from '@type-pal/reforge'
import { expect, test } from 'vitest'
import { legalTilesetState } from './__tests__/glm-state-commands-c.js'
import { sha256Hex } from './binary-signature.js'
import { EditSession } from './edit-session.js'
import { buildSeedAssets } from './seed-assets.js'
import {
  AddTilesetCommand,
  RemoveTilesetCommand,
  ReplaceTilesetAssetCommand,
} from './tileset-commands.js'
import { TilesetRemovalProof, TilesetReplacementProof } from './tileset-references.js'

const forest: TilesetDef = {
  id: 'forest',
  name: '森林',
  category: 'outdoor',
  asset: 'tileset.forest',
}

async function record(path: string, bytes: ArrayBuffer): Promise<AssetRecordV1> {
  return {
    kind: 'tileset',
    path: `assets/authored/tilesets/${path}.rle`,
    bytes: bytes.byteLength,
    sha256: await sha256Hex(bytes),
    mediaType: 'application/vnd.type-pal.rle',
    origin: { kind: 'authored' },
  }
}

function changeCallerBuffer(bytes: ArrayBuffer): void {
  const view = new Uint8Array(bytes)
  const last = view.length - 1
  view[last] = (view[last] ?? 0) ^ 1
}

async function loadedForest() {
  const previous = (await buildSeedAssets()).tilesetRle.slice(0)
  const oldRecord = await record('forest-before', previous)
  const state = await legalTilesetState({
    definitions: [forest],
    records: { [forest.asset]: oldRecord },
  })
  return { session: new EditSession(state), previous, oldRecord }
}

test('上传重做使用命令创建时的已校验资源字节', async () => {
  const session = new EditSession(await legalTilesetState())
  const payload = (await buildSeedAssets()).tilesetRle.slice(0)
  const expected = payload.slice(0)
  const metadata = await record('new-forest', payload)
  expect(session.dispatch(new AddTilesetCommand(forest, metadata, payload))).toBe(true)
  expect(session.undo()).toBe(true)
  changeCallerBuffer(payload)
  expect(session.redo()).toBe(true)
  const saved = session.getState().assetBlobs[metadata.path]
  expect(new Uint8Array(saved!)).toEqual(new Uint8Array(expected))
})

test('替换的重做与撤销都使用命令持有的记录和字节', async () => {
  const { session, previous, oldRecord } = await loadedForest()
  const frame = {
    width: 32,
    height: 16,
    pixels: new Uint8Array(512).fill(1),
    opaque: new Uint8Array(512).fill(1),
  }
  const payload = new Uint8Array(await compressGzip(encodeSpriteChunk([frame]))).buffer
  const metadata = await record('forest-after', payload)
  const expected = payload.slice(0)
  const expectedPath = metadata.path
  const oldBytes = previous.slice(0)
  const proof = TilesetReplacementProof.fromBatch(
    await session.ensureMapReferencesIndexed(),
    forest.id,
    1,
    { asset: forest.asset, previousRecord: oldRecord, definitions: [forest] },
  )
  const command = new ReplaceTilesetAssetCommand(
    forest.id,
    forest.asset,
    metadata,
    payload,
    previous,
    proof,
    (state) => session.getCurrentMapReferenceBatch(state),
  )
  expect(session.dispatch(command)).toBe(true)
  changeCallerBuffer(previous)
  expect(session.undo()).toBe(true)
  expect
    .soft(new Uint8Array(session.getState().assetBlobs[oldRecord.path]!))
    .toEqual(new Uint8Array(oldBytes))
  changeCallerBuffer(payload)
  metadata.path = 'assets/authored/tilesets/changed-after.rle'
  expect(session.redo()).toBe(true)
  expect.soft(session.getState().assetCatalog.assets[forest.asset]?.path).toBe(expectedPath)
  expect(new Uint8Array(session.getState().assetBlobs[expectedPath]!)).toEqual(
    new Uint8Array(expected),
  )
})

test('移除最后一个定义后，撤销拿回确认时的独立源字节', async () => {
  const { session, previous, oldRecord } = await loadedForest()
  const expected = previous.slice(0)
  const proof = TilesetRemovalProof.fromBatch(
    await session.ensureMapReferencesIndexed(),
    session.getState(),
    forest.id,
  )
  const command = new RemoveTilesetCommand(
    forest.id,
    proof,
    (state) => session.getCurrentMapReferenceBatch(state),
    previous,
  )
  expect(session.dispatch(command)).toBe(true)
  expect(session.getState().assetCatalog.assets[forest.asset]).toBeUndefined()
  changeCallerBuffer(previous)
  expect(session.undo()).toBe(true)
  expect(new Uint8Array(session.getState().assetBlobs[oldRecord.path]!)).toEqual(
    new Uint8Array(expected),
  )
})
