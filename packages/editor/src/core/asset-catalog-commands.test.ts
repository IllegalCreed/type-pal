import { validateAssetCatalog } from '@type-pal/content'
import {
  fsaSource,
  loadAllAuthorScenes,
  loadCurrentProjectFrom,
  loadStampTemplates,
} from '@type-pal/reforge/author-io'
import { expect, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { originalPortrait, pngBytes, replacementPortrait } from './__tests__/portrait-bytes.js'
import { sha256Hex } from './binary-signature.js'
import {
  AssetInUseError,
  DeleteAssetCommand,
  UpdateAssetLabelCommand,
  UpsertAssetCommand,
} from './commands.js'
import { type EditorState, EditSession } from './edit-session.js'
import { toEditorState } from './project-io.js'
import { collectCurrentProjectReferenceIndex } from './project-reference-adapters.js'
import type { ScriptEditorState } from './script-editor.js'
import { buildBlankProject } from './seed.js'

const assetId = 'portrait.test'
const path = 'assets/authored/portraits/test.png'

async function portraitProject() {
  const files = await buildBlankProject('Catalog commands')
  const bytes = pngBytes(originalPortrait)
  const record = {
    kind: 'portrait' as const,
    path,
    mediaType: 'image/png',
    bytes: bytes.byteLength,
    sha256: await sha256Hex(bytes),
    label: '原头像名',
    origin: { kind: 'authored' as const },
  }
  const catalog = validateAssetCatalog(files['assets/index.json'])
  files['assets/index.json'] = { ...catalog, assets: { ...catalog.assets, [assetId]: record } }
  files[path] = bytes
  const source = fsaSource(memoryAuthorDirectory(files).dir)
  try {
    const project = await loadCurrentProjectFrom(source)
    const state = toEditorState(
      project,
      await loadAllAuthorScenes(project),
      {},
      {},
      await loadStampTemplates(project),
    )
    return { state, record, bytes }
  } finally {
    source.dispose?.()
  }
}

function snapshotEditorState(state: EditorState): EditorState {
  const snapshot = structuredClone(state)
  // Cloning gives the map lookup a prototype. Keep its original lookup shape
  // so the strict comparison can detect changes to either the contents or the lookup.
  Object.setPrototypeOf(snapshot.maps, Object.getPrototypeOf(state.maps))
  return snapshot
}

function scriptUsingPortrait(): ScriptEditorState {
  return {
    scenes: [],
    items: [],
    sharedScripts: {
      shared: {
        name: '共享脚本',
        self: 'none',
        body: [
          {
            kind: 'dialog',
            cue: {
              identity: { kind: 'unbound', portrait: { asset: assetId, side: 'left' } },
              rows: [{ text: 'name.hero' }],
            },
          },
        ],
      },
    },
  }
}

test('clearing a displayed name removes the field, keeps the resource, and is undoable', async () => {
  const { state, record } = await portraitProject()
  const session = new EditSession(state)
  const command = new UpdateAssetLabelCommand(assetId, '')
  expect(command.label).toBe('修改资源名称')
  expect(session.dispatch(command)).toBe(true)
  const current = session.getState().assetCatalog.assets[assetId]
  expect(current).toMatchObject({ path: record.path, sha256: record.sha256 })
  expect(current).not.toHaveProperty('label')
  expect(state.assetCatalog.assets[assetId]).toEqual(record)
  expect(session.undo()).toBe(true)
  expect(session.getState().assetCatalog.assets[assetId]).toEqual(record)
  expect(session.redo()).toBe(true)
  expect(session.getState().assetCatalog.assets[assetId]).not.toHaveProperty('label')
})

test('missing deletion targets skip the oracle; oracle failure leaves state and history unchanged', async () => {
  const { state } = await portraitProject()
  const before = snapshotEditorState(state)
  const unavailable = new Error('oracle unavailable')
  const provider = vi.fn(() => {
    throw unavailable
  })
  expect(new DeleteAssetCommand('portrait.missing', provider).apply(state)).toBe(state)
  expect(provider).not.toHaveBeenCalled()
  expect(state).toStrictEqual(before)
  const session = new EditSession(state)
  expect(() => session.dispatch(new DeleteAssetCommand(assetId, provider))).toThrow(unavailable)
  expect(session.getHistoryVersion()).toBe(0)
  expect(session.getState()).toBe(state)
  expect(session.getState()).toStrictEqual(before)
  expect(session.canRedo()).toBe(false)
})

test('live canonical references block deletion before it enters history', async () => {
  const { state } = await portraitProject()
  const before = snapshotEditorState(state)
  const session = new EditSession(state)
  const scripts = scriptUsingPortrait()
  const provider = (current: EditorState) => collectCurrentProjectReferenceIndex(current, scripts)
  const deleteReferenced = () => session.dispatch(new DeleteAssetCommand(assetId, provider))
  expect(deleteReferenced).toThrow(
    expect.objectContaining({
      name: AssetInUseError.name,
      assetId,
      message: `资源 ${assetId} 仍被 1 处引用，不能删除`,
      references: [expect.objectContaining({ target: { kind: 'asset', id: assetId } })],
    }),
  )
  expect(session.getHistoryVersion()).toBe(0)
  expect(session.getState()).toBe(state)
  expect(session.getState()).toStrictEqual(before)
})

test('redo rechecks newly added author references and preserves the redo future when blocked', async () => {
  const { state, record } = await portraitProject()
  let scripts: ScriptEditorState = { scenes: [], items: [], sharedScripts: {} }
  const provider = (current: EditorState) => collectCurrentProjectReferenceIndex(current, scripts)
  const session = new EditSession(state)
  expect(session.dispatch(new DeleteAssetCommand(assetId, provider))).toBe(true)
  expect(Object.hasOwn(session.getState().assetCatalog.assets, assetId)).toBe(false)
  expect(session.undo()).toBe(true)
  const version = session.getHistoryVersion()
  scripts = scriptUsingPortrait()
  expect(() => session.redo()).toThrow(AssetInUseError)
  expect(session.getState().assetCatalog.assets[assetId]).toEqual(record)
  expect(session.getHistoryVersion()).toBe(version)
  expect(session.canRedo()).toBe(true)
})

test('undo of a replacement restores the old bytes that originally lived only on disk', async () => {
  const { state, record, bytes } = await portraitProject()
  const replacement = pngBytes(replacementPortrait)
  const updated = {
    ...record,
    path: 'assets/authored/portraits/replacement.png',
    sha256: await sha256Hex(replacement),
  }
  const session = new EditSession(state)
  expect(session.dispatch(new UpsertAssetCommand(assetId, updated, replacement, bytes))).toBe(true)
  expect(session.getState().assetCatalog.assets[assetId]).toEqual(updated)
  const pending = session.getState().assetBlobs[updated.path]
  expect(pending && new Uint8Array(pending)).toEqual(new Uint8Array(replacement))
  expect(session.getState().assetBlobs[path]).toBeUndefined()
  expect(session.undo()).toBe(true)
  expect(session.getState().assetCatalog.assets[assetId]).toEqual(record)
  expect(session.getState().assetBlobs[updated.path]).toBeUndefined()
  const restored = session.getState().assetBlobs[path]
  expect(restored && new Uint8Array(restored)).toEqual(new Uint8Array(bytes))
})

test('a missing resource does not create a label-only catalog entry', async () => {
  const { state } = await portraitProject()
  const session = new EditSession(state)

  expect(session.dispatch(new UpdateAssetLabelCommand('constructor', '未登记'))).toBe(false)
  expect(session.getState()).toBe(state)
  expect(session.canUndo()).toBe(false)
})

test('deleting a missing resource leaves the catalog and history unchanged', async () => {
  const { state } = await portraitProject()
  const session = new EditSession(state)

  expect(
    session.dispatch(new DeleteAssetCommand('constructor', collectCurrentProjectReferenceIndex)),
  ).toBe(false)
  expect(session.getState()).toBe(state)
  expect(session.canUndo()).toBe(false)
})

test('an authored resource may register a name also found on the object prototype', async () => {
  const { state, record, bytes } = await portraitProject()
  const session = new EditSession(state)
  const authored = { ...record, path: 'assets/authored/portraits/registered.png' }
  session.dispatch(new UpsertAssetCommand('constructor', authored, bytes))
  validateAssetCatalog(session.getState().assetCatalog)

  expect(session.dispatch(new UpdateAssetLabelCommand('constructor', '真资源'))).toBe(true)
  expect(Object.entries(session.getState().assetCatalog.assets)).toContainEqual([
    'constructor',
    { ...authored, label: '真资源' },
  ])
  expect(
    session.dispatch(new DeleteAssetCommand('constructor', collectCurrentProjectReferenceIndex)),
  ).toBe(true)
  expect(Object.hasOwn(session.getState().assetCatalog.assets, 'constructor')).toBe(false)
  expect(session.undo()).toBe(true)
  expect(Object.hasOwn(session.getState().assetCatalog.assets, 'constructor')).toBe(true)
})

test('undo restores an explicitly empty stored resource label', async () => {
  const { state, record, bytes } = await portraitProject()
  const session = new EditSession(state)
  session.dispatch(new UpsertAssetCommand(assetId, { ...record, label: '' }, bytes))
  validateAssetCatalog(session.getState().assetCatalog)
  session.dispatch(new UpdateAssetLabelCommand(assetId, '新名称'))

  expect(session.undo()).toBe(true)
  expect(session.getState().assetCatalog.assets[assetId]).toHaveProperty('label', '')
})

test('undo after saving a deletion restores the disk-only bytes and the same catalog path', async () => {
  const { state, bytes, record } = await portraitProject()
  const session = new EditSession(state)
  expect(state.assetBlobs[path]).toBeUndefined()
  session.dispatch(new DeleteAssetCommand(assetId, collectCurrentProjectReferenceIndex, bytes))
  expect(session.getDeletedAssetPaths()).toEqual([path])
  session.markSaved()
  expect(session.undo()).toBe(true)
  expect(session.getState().assetCatalog.assets[assetId]).toEqual(record)
  expect(await sha256Hex(session.getState().assetBlobs[path]!)).toBe(record.sha256)
  expect(session.redo()).toBe(true)
  expect(session.getState().assetBlobs[path]).toBeUndefined()
  expect(session.getState().assetCatalog.assets[assetId]).toBeUndefined()
})

test('importing a second expression, naming it and assigning it to an actor undo independently', async () => {
  const { state, record } = await portraitProject()
  const session = new EditSession(state)
  const expression = 'portrait.angry'
  const bytes = pngBytes(replacementPortrait)
  const next = {
    ...record,
    path: 'assets/authored/portraits/angry.png',
    bytes: bytes.byteLength,
    sha256: await sha256Hex(bytes),
  }
  Reflect.deleteProperty(next, 'label')
  const current = () => session.getState()
  session.dispatch(new UpsertAssetCommand(expression, next, bytes))
  expect(await sha256Hex(current().assetBlobs[next.path]!)).toBe(next.sha256)
  session.dispatch(new UpdateAssetLabelCommand(expression, '愤怒'))
  expect(current().assetCatalog.assets[expression]).toEqual({ ...next, label: '愤怒' })
  session.dispatch(new UpdateLocaleCommand('name.traveler', '旅人'))
  session.dispatch(new UpdateActorCommand('hero', { portraits: { default: assetId } }))
  const original = structuredClone(current().actors[0]!)
  const portraits = { default: assetId, expressions: { 愤怒: expression } }
  const update = new UpdateActorCommand('hero', { name: 'name.traveler', portraits })
  portraits.expressions.愤怒 = assetId
  session.dispatch(update)
  expect(current().actors[0]).toEqual({
    ...original,
    name: 'name.traveler',
    portraits: { default: assetId, expressions: { 愤怒: expression } },
  })
  assertProjectSaveValid(current())
  session.undo()
  expect(current().actors[0]).toEqual(original)
  session.undo()
  session.undo()
  session.undo()
  expect(current().assetCatalog.assets[expression]).toStrictEqual(next)
  expect(session.undo()).toBe(true)
  expect(current().assetCatalog).toEqual(state.assetCatalog)
  expect(current().assetBlobs).toEqual(state.assetBlobs)
})

import { UpdateActorCommand } from './actor-commands.js'
import { UpdateLocaleCommand } from './locale-commands.js'
import { assertProjectSaveValid } from './project-diagnostics.js'
