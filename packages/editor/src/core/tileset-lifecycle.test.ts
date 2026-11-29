import type { TilesetDef } from '@type-pal/content'
import {
  buildBlankProjectMap,
  compressGzip,
  encodeSpriteChunk,
  paintProjectMapTiles,
} from '@type-pal/reforge'
import { describe, expect, test } from 'vitest'
import { authoredTilesetRecord, legalTilesetState } from './__tests__/tileset-authoring-project.js'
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
const nightForest: TilesetDef = { ...forest, id: 'forest-night', name: '夜林' }
const inputPath = 'assets/authored/tilesets/forest.rle'
const outputPath = 'assets/authored/tilesets/forest-new.rle'
const mapIndex = {
  version: 1 as const,
  maps: [{ id: 'map-a', name: '地图 A', path: 'content/maps/map-a.json' }],
}

function terrain(tilesetId: string, tileId: number) {
  return paintProjectMapTiles(buildBlankProjectMap(1, 1, tilesetId), [
    { layerId: 'floor', row: 0, col: 0, tileId, tilesetId, height: 0 },
  ])
}

async function replacementBytes(frameCount: number): Promise<ArrayBuffer> {
  const frames = Array.from({ length: frameCount }, (_, index) => ({
    width: 32,
    height: 16,
    pixels: new Uint8Array(512).fill(index + 1),
    opaque: new Uint8Array(512).fill(1),
  }))
  return new Uint8Array(await compressGzip(encodeSpriteChunk(frames))).buffer
}

async function removeCommand(session: EditSession, id: string, persisted?: ArrayBuffer) {
  const current = (state: ReturnType<EditSession['getState']>) =>
    session.getCurrentMapReferenceBatch(state)
  const batch = await session.ensureMapReferencesIndexed()
  return new RemoveTilesetCommand(
    id,
    TilesetRemovalProof.fromBatch(batch, session.getState(), id),
    current,
    persisted,
  )
}

describe('tileset asset registration and removal', () => {
  test('上传原子登记两份索引和待写文件，撤销删除并可重做', async () => {
    const bytes = (await buildSeedAssets()).tilesetRle
    const record = await authoredTilesetRecord(inputPath, bytes)
    const session = new EditSession(await legalTilesetState())
    const before = session.getState()
    expect(session.dispatch(new AddTilesetCommand(forest, record, bytes))).toBe(true)
    expect(session.getState().tilesets?.at(-1)).toEqual(forest)
    expect(session.getState().assetCatalog.assets[forest.asset]).toEqual(record)
    expect(new Uint8Array(session.getState().assetBlobs[inputPath]!)).toEqual(new Uint8Array(bytes))
    expect(session.undo()).toBe(true)
    expect(session.getState().tilesets).toEqual(before.tilesets)
    expect(session.getState().assetCatalog.assets[forest.asset]).toBeUndefined()
    expect(session.getState().assetBlobs[inputPath]).toBeUndefined()
    expect(session.redo()).toBe(true)
    expect(session.getState().assetCatalog.assets[forest.asset]).toEqual(record)
    expect(session.getState().tilesets?.at(-1)).toEqual(forest)
  })

  test('上传拒绝重号、空资源 ID、冲突登记和损坏二进制，不产生历史', async () => {
    const bytes = (await buildSeedAssets()).tilesetRle
    const record = await authoredTilesetRecord(inputPath, bytes)
    const bare = new Uint8Array([4, 5, 6]).buffer
    const bareRecord = await authoredTilesetRecord('assets/authored/tilesets/bare.rle', bare)
    const session = new EditSession(
      await legalTilesetState({
        definitions: [forest],
        records: { [forest.asset]: record },
        blobs: { [record.path]: bytes },
      }),
    )
    const before = session.getState()
    const rejected = [
      [new AddTilesetCommand(forest, record, bytes), '瓦片集定义 id 已存在'],
      [new AddTilesetCommand({ ...nightForest, asset: '' }, record, bytes), '瓦片集定义缺 AssetId'],
      [new AddTilesetCommand(nightForest, { ...record, label: '不同记录' }, bytes), '记录不同'],
      [
        new AddTilesetCommand({ ...nightForest, asset: 'tileset.other' }, record, bytes),
        '资源路径已由 tileset.forest 登记',
      ],
      [
        new AddTilesetCommand(nightForest, { ...record, bytes: 3 }, bytes),
        'bytes 与二进制长度不一致',
      ],
      [new AddTilesetCommand(nightForest, bareRecord, bare), '必须是 canonical gzip'],
    ] as const

    for (const [command, reason] of rejected) {
      expect(() => session.dispatch(command)).toThrow(reason)
      expect(session.getState()).toBe(before)
      expect(session.canUndo()).toBe(false)
    }
  })

  test('新增别名可撤销，删共享定义后保留图像，删最后一项才移除图像', async () => {
    const bytes = (await buildSeedAssets()).tilesetRle
    const record = await authoredTilesetRecord(inputPath, bytes)
    const session = new EditSession(
      await legalTilesetState({
        definitions: [forest],
        records: { [forest.asset]: record },
        blobs: { [record.path]: bytes },
      }),
    )
    const before = session.getState()
    expect(session.dispatch(new AddTilesetCommand(nightForest, record, bytes))).toBe(true)
    expect(session.undo()).toBe(true)
    expect(session.getState().assetCatalog.assets[forest.asset]).toEqual(record)
    expect(session.getState().assetBlobs[inputPath]).toBe(bytes)
    expect(session.redo()).toBe(true)
    expect(session.dispatch(await removeCommand(session, forest.id))).toBe(true)
    expect(session.getState().tilesets?.at(-1)).toEqual(nightForest)
    expect(session.getState().assetBlobs[inputPath]).toBe(bytes)
    expect(session.dispatch(await removeCommand(session, nightForest.id))).toBe(true)
    expect(session.getState().assetCatalog.assets[forest.asset]).toBeUndefined()
    expect(session.getState().assetBlobs[inputPath]).toBeUndefined()
    expect(session.undo()).toBe(true)
    expect(session.getState().assetCatalog.assets[forest.asset]).toEqual(record)
    expect(new Uint8Array(session.getState().assetBlobs[inputPath]!)).toEqual(new Uint8Array(bytes))
    expect(session.undo()).toBe(true)
    expect(session.getState().tilesets?.slice(before.tilesets?.length)).toEqual([nightForest])
  })

  test('删末项需要可恢复来源，查不到定义时不产生变更', async () => {
    const bytes = (await buildSeedAssets()).tilesetRle
    const record = await authoredTilesetRecord(inputPath, bytes)
    const session = new EditSession(
      await legalTilesetState({
        definitions: [forest],
        records: { [forest.asset]: record },
      }),
    )
    const batch = await session.ensureMapReferencesIndexed()
    const before = session.getState()
    const proof = TilesetRemovalProof.fromBatch(batch, before, forest.id)
    const current = (state: typeof before) => session.getCurrentMapReferenceBatch(state)
    expect(session.dispatch(new RemoveTilesetCommand('missing', proof, current))).toBe(false)
    const withoutBytes = new RemoveTilesetCommand(forest.id, proof, current)
    expect(() => session.dispatch(withoutBytes)).toThrow('必须读取可恢复的源资源')
    expect(session.getState()).toBe(before)
    expect(session.canUndo()).toBe(false)
    expect(session.dispatch(await removeCommand(session, forest.id, bytes))).toBe(true)
    expect(session.undo()).toBe(true)
    expect(new Uint8Array(session.getState().assetBlobs[inputPath]!)).toEqual(new Uint8Array(bytes))
  })
})

describe('tileset image replacement', () => {
  test('共享范围内任一引用过大均不可缩帧；合法替换和撤销保持定义与原件', async () => {
    const oldBytes = (await buildSeedAssets()).tilesetRle
    const nextBytes = await replacementBytes(3)
    const oldRecord = await authoredTilesetRecord(inputPath, oldBytes)
    const nextRecord = await authoredTilesetRecord(outputPath, nextBytes)
    const definitions = [forest, nightForest]
    const session = new EditSession(
      await legalTilesetState({
        definitions,
        records: { [forest.asset]: oldRecord },
        blobs: { [oldRecord.path]: oldBytes },
        mapIndex,
        maps: { 'map-a': terrain(nightForest.id, 2) },
      }),
    )
    const batch = await session.ensureMapReferencesIndexed()
    const proofInput = { asset: forest.asset, previousRecord: oldRecord, definitions }
    expect(() => TilesetReplacementProof.fromBatch(batch, forest.id, 2, proofInput)).toThrow(
      '地图“map-a” #2',
    )
    const proof = TilesetReplacementProof.fromBatch(batch, forest.id, 3, proofInput)
    const before = session.getState()
    const current = (state: typeof before) => session.getCurrentMapReferenceBatch(state)
    const bare = new Uint8Array([4, 5, 6]).buffer
    const badRecord = await authoredTilesetRecord('assets/authored/tilesets/bare.rle', bare)
    expect(() =>
      session.dispatch(
        new ReplaceTilesetAssetCommand(
          forest.id,
          forest.asset,
          badRecord,
          bare,
          oldBytes,
          proof,
          current,
        ),
      ),
    ).toThrow('canonical gzip')
    expect(() =>
      session.dispatch(
        new ReplaceTilesetAssetCommand(
          'missing',
          forest.asset,
          nextRecord,
          nextBytes,
          oldBytes,
          proof,
          current,
        ),
      ),
    ).toThrow('瓦片集定义与待替换 AssetId 不一致')
    const starter = before.tilesets?.find(({ id }) => id === 'starter')
    if (!starter) throw new Error('缺起始资源')
    const starterRecord = before.assetCatalog.assets[starter.asset]
    if (!starterRecord) throw new Error('缺起始目录记录')
    expect(() =>
      session.dispatch(
        new ReplaceTilesetAssetCommand(
          forest.id,
          forest.asset,
          { ...nextRecord, path: starterRecord.path },
          nextBytes,
          oldBytes,
          proof,
          current,
        ),
      ),
    ).toThrow('瓦片集替换路径已由')
    expect(session.getState()).toBe(before)
    expect(session.canUndo()).toBe(false)

    const command = new ReplaceTilesetAssetCommand(
      forest.id,
      forest.asset,
      nextRecord,
      nextBytes,
      oldBytes,
      proof,
      current,
    )
    expect(session.dispatch(command)).toBe(true)
    expect(session.getState().tilesets).toBe(before.tilesets)
    expect(session.getState().assetCatalog.assets[forest.asset]).toEqual(nextRecord)
    expect(session.getState().assetBlobs[inputPath]).toBeUndefined()
    expect(new Uint8Array(session.getState().assetBlobs[outputPath]!)).toEqual(
      new Uint8Array(nextBytes),
    )
    expect(session.undo()).toBe(true)
    expect(session.getState().assetCatalog.assets[forest.asset]).toEqual(oldRecord)
    expect(new Uint8Array(session.getState().assetBlobs[inputPath]!)).toEqual(
      new Uint8Array(oldBytes),
    )
    expect(session.getState().assetBlobs[outputPath]).toBeUndefined()
  })

  test('撤销替换后，新加载地图作废旧证明，重做保留 future', async () => {
    const oldBytes = (await buildSeedAssets()).tilesetRle
    const nextBytes = await replacementBytes(3)
    const oldRecord = await authoredTilesetRecord(inputPath, oldBytes)
    const nextRecord = await authoredTilesetRecord(outputPath, nextBytes)
    let diskMap = terrain(forest.id, 1)
    const session = new EditSession(
      await legalTilesetState({
        definitions: [forest],
        records: { [forest.asset]: oldRecord },
        blobs: { [oldRecord.path]: oldBytes },
        mapIndex,
      }),
      { loadMap: async () => diskMap },
    )
    const batch = await session.ensureMapReferencesIndexed()
    const proof = TilesetReplacementProof.fromBatch(batch, forest.id, 3, {
      asset: forest.asset,
      previousRecord: oldRecord,
      definitions: [forest],
    })
    const command = new ReplaceTilesetAssetCommand(
      forest.id,
      forest.asset,
      nextRecord,
      nextBytes,
      oldBytes,
      proof,
      (state) => session.getCurrentMapReferenceBatch(state),
    )
    expect(session.dispatch(command)).toBe(true)
    expect(session.undo()).toBe(true)
    diskMap = terrain(forest.id, 3)
    await session.ensureMapLoaded('map-a')
    expect(() => session.redo()).toThrow('地图引用事实已变化')
    expect(session.canRedo()).toBe(true)
    expect(session.getState().assetCatalog.assets[forest.asset]).toEqual(oldRecord)
  })
})
