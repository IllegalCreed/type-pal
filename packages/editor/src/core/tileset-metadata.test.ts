import { expect, test } from 'vitest'
import { legalTilesetState } from './__tests__/tileset-authoring-project.js'
import { EditSession } from './edit-session.js'
import { UpdateTilesetMetadataCommand } from './tileset-commands.js'

test('名称和分类独立登记，撤销逐次恢复且资源诊断标签保留', async () => {
  const session = new EditSession(await legalTilesetState())
  const before = session.getState()
  const starter = before.tilesets?.find(({ id }) => id === 'starter')
  if (!starter) throw new Error('缺起始瓦片集')
  expect(
    session.dispatch(new UpdateTilesetMetadataCommand(starter.id, { category: 'dungeon' })),
  ).toBe(true)
  expect(session.getState().tilesets?.[0]).toEqual({ ...starter, category: 'dungeon' })
  expect(session.dispatch(new UpdateTilesetMetadataCommand(starter.id, { name: '深林' }))).toBe(
    true,
  )
  expect(session.getState().tilesets?.[0]).toEqual({
    ...starter,
    name: '深林',
    category: 'dungeon',
  })
  expect(session.getState().assetCatalog).toBe(before.assetCatalog)
  expect(session.getState().assetBlobs).toBe(before.assetBlobs)
  expect(session.undo()).toBe(true)
  expect(session.getState().tilesets?.[0]).toEqual({ ...starter, category: 'dungeon' })
  expect(session.undo()).toBe(true)
  expect(session.getState().tilesets?.[0]).toEqual(starter)
})

test('空白与已删除目标不产生历史', async () => {
  const session = new EditSession(await legalTilesetState())
  const before = session.getState()
  expect(() =>
    session.dispatch(new UpdateTilesetMetadataCommand('starter', { name: ' ' })),
  ).toThrow('瓦片集名称不能为空')
  expect(() =>
    session.dispatch(new UpdateTilesetMetadataCommand('starter', { category: '' })),
  ).toThrow('瓦片集分类不能为空')
  expect(session.dispatch(new UpdateTilesetMetadataCommand('missing', { name: '不存在' }))).toBe(
    false,
  )
  expect(session.getState()).toBe(before)
  expect(session.canUndo()).toBe(false)
})
