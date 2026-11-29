import type { StampTemplate } from '@type-pal/content'
import {
  fsaSource,
  loadAllAuthorScenes,
  loadCurrentProjectFrom,
  loadProjectMapById,
  loadStampTemplates,
} from '@type-pal/reforge'
import { describe, expect, test } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { EditSession } from './edit-session.js'
import { ApplyProjectMapPatchCommand } from './map-patch-command.js'
import { assertProjectSaveValid } from './project-diagnostics.js'
import { toEditorState } from './project-io.js'
import { buildBlankProject } from './seed.js'
import {
  AddStampTemplateCommand,
  DeleteStampTemplateCommand,
  DuplicateStampTemplateCommand,
  ReplaceStampTemplateCommand,
} from './stamp-commands.js'
import { StampDeletionProof } from './tileset-references.js'

function template(id = 'tree', origin: StampTemplate['origin'] = 'authored'): StampTemplate {
  return {
    id,
    name: id,
    origin,
    width: 1,
    height: 1,
    anchor: { row: 0, col: 0 },
    tilesetRefs: ['starter'],
    layers: [{ id: 'floor', name: '地面', tiles: [[1], [null]], sources: [[0], [null]] }],
    collision: [[null], [null]],
  }
}

async function openStampSession(
  stamps: StampTemplate[] = [],
  stampsPath: string | null = 'content/stamps.json',
): Promise<EditSession> {
  const directory = memoryAuthorDirectory(await buildBlankProject('stamp-history'))
  const source = fsaSource(directory.dir)
  const manifest = await source.readJson<{ content: Record<string, string> }>('manifest.json')
  if (stampsPath === null) {
    delete manifest.content.stamps
  } else {
    manifest.content.stamps = stampsPath
    directory.set(stampsPath, stamps)
  }
  directory.set('manifest.json', manifest)
  const project = await loadCurrentProjectFrom(source)
  const scenes = await loadAllAuthorScenes(project)
  const map = await loadProjectMapById(project, 'start')
  const state = toEditorState(
    project,
    scenes,
    { start: map },
    {},
    await loadStampTemplates(project),
  )
  assertProjectSaveValid(state)
  return new EditSession(state)
}

function deleteCommand(session: EditSession, id: string, proofId = id): DeleteStampTemplateCommand {
  return new DeleteStampTemplateCommand(
    id,
    StampDeletionProof.fromBatch(session.getMapReferenceBatch(), proofId),
    (current) => session.getCurrentMapReferenceBatch(current),
  )
}

describe('stamp template authoring history', () => {
  test('首次新增原子登记 manifest，撤销恢复 absent，重做保持单一模板身份', async () => {
    const session = await openStampSession([], null)
    const input = template()
    const command = new AddStampTemplateCommand(input)
    input.layers[0]!.tiles[0]![0] = 2
    expect(session.dispatch(command)).toBe(true)
    const added = session.getState()
    expect(added.stamps).toEqual([template()])
    expect(added.manifest.content.stamps).toBe('content/stamps.json')
    expect(() => session.dispatch(new AddStampTemplateCommand(template()))).toThrow('已存在')
    expect(session.getState()).toBe(added)
    expect(session.undo()).toBe(true)
    expect(session.getState().stamps).toEqual([])
    expect(session.getState().manifest.content).not.toHaveProperty('stamps')
    expect(session.redo()).toBe(true)
    expect(session.getState().stamps).toEqual([template()])
    expect(session.getState().manifest.content.stamps).toBe('content/stamps.json')
  })

  test('新增和撤销保留工程已登记的非默认模板文件', async () => {
    const path = 'content/custom-stamps.json'
    const session = await openStampSession([], path)
    expect(session.dispatch(new AddStampTemplateCommand(template()))).toBe(true)
    expect(session.getState().manifest.content.stamps).toBe(path)
    expect(session.undo()).toBe(true)
    expect(session.getState().manifest.content.stamps).toBe(path)
  })

  test('更新 migrated 模板必须显式接管，undo 恢复整项', async () => {
    const source = template('tree', 'migrated')
    const session = await openStampSession([source])
    const next = {
      ...template(),
      name: '我的树',
      layers: [{ ...template().layers[0]!, tiles: [[2], [null]] }],
    }
    expect(() => session.dispatch(new ReplaceStampTemplateCommand(next))).toThrow('显式接管')
    expect(() =>
      session.dispatch(new ReplaceStampTemplateCommand(source, { takeOwnership: true })),
    ).toThrow('origin 必须为 authored')
    expect(session.getState().stamps).toEqual([source])
    expect(session.canUndo()).toBe(false)
    expect(session.dispatch(new ReplaceStampTemplateCommand(next, { takeOwnership: true }))).toBe(
      true,
    )
    expect(session.getState().stamps).toEqual([next])
    expect(session.undo()).toBe(true)
    expect(session.getState().stamps).toEqual([source])
  })

  test('同值更新保留会话身份和 redo，缺目标与倒回 migrated 均拒绝', async () => {
    const session = await openStampSession([template()])
    expect(session.dispatch(new ReplaceStampTemplateCommand({ ...template(), name: '改名' }))).toBe(
      true,
    )
    expect(session.undo()).toBe(true)
    session.markSaved()
    const current = session.getState()
    expect(session.dispatch(new ReplaceStampTemplateCommand(template()))).toBe(false)
    expect(() => session.dispatch(new ReplaceStampTemplateCommand(template('missing')))).toThrow(
      '不存在',
    )
    expect(() =>
      session.dispatch(new ReplaceStampTemplateCommand(template('tree', 'migrated'))),
    ).toThrow('不能改回 migrated')
    expect(session.getState()).toBe(current)
    expect(session.isDirty()).toBe(false)
    expect(session.canUndo()).toBe(false)
    expect(session.redo()).toBe(true)
    expect(session.getState().stamps[0]?.name).toBe('改名')
  })

  test.each([
    ['我的树', '我的树'],
    [undefined, 'tree 副本'],
  ])('复制的名称参数 %s 产生独立作者模板，可撤销重做', async (name, expectedName) => {
    const original = template('tree', 'migrated')
    const session = await openStampSession([original])
    expect(session.dispatch(new DuplicateStampTemplateCommand('tree', 'tree-copy', name))).toBe(
      true,
    )
    const duplicate = { ...original, id: 'tree-copy', name: expectedName, origin: 'authored' }
    expect(session.getState().stamps).toEqual([original, duplicate])
    expect(session.undo()).toBe(true)
    expect(session.getState().stamps).toEqual([original])
    expect(session.redo()).toBe(true)
    expect(session.getState().stamps).toEqual([original, duplicate])
  })

  test('复制拒绝缺来源、重名和空白 ID，且不登记状态或历史', async () => {
    const session = await openStampSession([template()])
    const before = session.getState()
    expect(() => session.dispatch(new DuplicateStampTemplateCommand('missing', 'copy'))).toThrow(
      '不存在',
    )
    expect(() => session.dispatch(new DuplicateStampTemplateCommand('tree', 'tree'))).toThrow(
      '已存在',
    )
    expect(() => session.dispatch(new DuplicateStampTemplateCommand('tree', '   '))).toThrow(
      'stamps[0].id',
    )
    expect(session.getState()).toBe(before)
    expect(session.canUndo()).toBe(false)
  })

  test('删除沿完整引用证明，撤销恢复顺序，重做仍删除同项', async () => {
    const session = await openStampSession([template('a'), template('b'), template('c')])
    await session.ensureMapReferencesIndexed()
    const initial = session.getState()
    expect(session.dispatch(deleteCommand(session, 'missing'))).toBe(false)
    expect(() => session.dispatch(deleteCommand(session, 'b', 'a'))).toThrow(
      '必须完成全项目引用扫描',
    )
    expect(session.getState()).toBe(initial)
    expect(session.dispatch(deleteCommand(session, 'b'))).toBe(true)
    expect(session.getState().stamps.map(({ id }) => id)).toEqual(['a', 'c'])
    expect(session.undo()).toBe(true)
    expect(session.getState().stamps).toEqual(initial.stamps)
    expect(session.redo()).toBe(true)
    expect(session.getState().stamps.map(({ id }) => id)).toEqual(['a', 'c'])
  })

  test('地图编辑作废删除证明，新扫描后才可删', async () => {
    const session = await openStampSession([template()])
    await session.ensureMapReferencesIndexed()
    const stale = deleteCommand(session, 'tree')
    const map = session.getState().maps.start
    const layerId = map?.layers[0]?.id
    if (!layerId) throw new Error('起始地图缺少地板图层')
    session.dispatch(
      new ApplyProjectMapPatchCommand(
        'start',
        { visual: [], collision: [{ ref: { row: 1, col: 1 }, value: 9 }] },
        { hiddenLayerIds: [], lockedLayerIds: [], requiredWritableLayerIds: [layerId] },
      ),
    )
    const edited = session.getState()
    expect(edited.maps.start?.collision[1]?.[1]).toBe(9)
    expect(() => session.dispatch(stale)).toThrow(
      /地图引用事实已变化|地图索引已变化|地图引用扫描不完整/,
    )
    expect(session.getState()).toBe(edited)
    await session.ensureMapReferencesIndexed()
    expect(session.dispatch(deleteCommand(session, 'tree'))).toBe(true)
    expect(session.getState().stamps).toEqual([])
  })
})

describe('stamp reference invalidation', () => {
  test('命令更新同一模板时，保留其它引用事实身份', async () => {
    const session = await openStampSession([template('a'), template('b')])
    await session.ensureMapReferencesIndexed()
    const before = session.getMapReferenceBatch()
    expect(session.getMapReferenceBatch()).toBe(before)
    const beforeB = before.stampFacts.find((facts) => facts.stampId === 'b')
    expect(beforeB?.stampName).toBe('b')
    session.dispatch(new ReplaceStampTemplateCommand({ ...template('a'), name: 'A 改' }))
    const after = session.getMapReferenceBatch()
    expect(after).not.toBe(before)
    expect(after.stampFacts.find((facts) => facts.stampId === 'b')).toBe(beforeB)
    expect(after.stampFacts.find((facts) => facts.stampId === 'a')).toMatchObject({
      stampName: 'A 改',
      tilesetIds: ['starter'],
    })
    expect(session.getMapReferenceBatch()).toBe(after)
  })

  test('受影响模板提示错误时，按需全量扫描后刷新事实', async () => {
    const session = await openStampSession([template('a')])
    await session.ensureMapReferencesIndexed()
    session.dispatch({
      label: '带错误引用提示的内容命令',
      mapReferenceStampIds: ['wrong-id'],
      apply: (current) => ({
        ...current,
        stamps: current.stamps.map((stamp) =>
          stamp.id === 'a' ? { ...stamp, name: 'A 新名称' } : stamp,
        ),
      }),
      invert: (current) => current,
    })
    expect(session.getMapReferenceBatch()).toMatchObject({
      done: false,
      stampCompleted: 0,
      stampTotal: 1,
    })
    const repaired = await session.ensureMapReferencesIndexed()
    expect(repaired).toMatchObject({ done: true, stampCompleted: 1, stampTotal: 1 })
    expect(repaired.stampFacts[0]?.stampName).toBe('A 新名称')
  })
})
