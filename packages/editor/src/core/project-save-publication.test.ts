import { validateAssetCatalog, validateAuthorScenes, validateSceneIndex } from '@type-pal/content'
import { PROJECT_SAVE_STATE_PATH } from '@type-pal/reforge'
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { authorSaveStorage, memoryAuthorSaveStore } from './__tests__/author-save-store-fixture.js'
import { originalPortrait, pngBytes } from './__tests__/portrait-bytes.js'
import { memoryWorkspaceRecords } from './__tests__/workspace-record-test-port.js'
import { sha256Hex } from './binary-signature.js'
import { AddSceneCommand, DeleteAssetCommand, DeleteSceneCommand } from './commands.js'
import { EditSession } from './edit-session.js'
import { finishOpen } from './open-actions.js'
import {
  projectFileSnapshot,
  serializeProjectWithMapCopies,
  toEditorState,
  writeProject,
} from './project-io.js'
import { collectCurrentProjectReferenceIndex } from './project-reference-adapters.js'
import { buildBlankProject } from './seed.js'
import { authorizeBoundWorkspaceTarget } from './workspace-persistence.js'

vi.mock('./author-save-store.js', async (original) =>
  memoryAuthorSaveStore(await original<typeof import('./author-save-store.js')>()),
)
const records = memoryWorkspaceRecords()
beforeEach(() => {
  records.install()
  authorSaveStorage.receipts.clear()
})
afterEach(() => vi.unstubAllGlobals())

async function openWorkspace(files: Record<string, unknown>) {
  const disk = memoryAuthorDirectory(files)
  const opened = await finishOpen(disk.dir)
  onTestFinished(() => opened.project.source.dispose?.())
  const { project, scenes, stamps, workspace, authorBaseline } = opened
  const editor = new EditSession(toEditorState(project, scenes, {}, {}, stamps))
  let previous = await projectFileSnapshot(
    await serializeProjectWithMapCopies(editor.getState(), project.source),
  )
  return {
    disk,
    editor,
    async save() {
      const files = await serializeProjectWithMapCopies(editor.getState(), project.source, previous)
      const target = await authorizeBoundWorkspaceTarget(workspace, disk.dir, authorBaseline)
      const result = await writeProject(target, files, {
        prevSnapshot: previous,
        removePaths: [...editor.getDeletedScenePaths(), ...editor.getDeletedAssetPaths()],
      })
      editor.markSaved()
      previous = result.snapshot
      return previous
    },
  }
}

test('saving asset deletion and then undo restores the catalog and original PNG bytes', async () => {
  const assetId = 'portrait.lifecycle'
  const assetPath = 'assets/authored/portraits/lifecycle.png'
  const original = pngBytes(originalPortrait)
  const record = {
    kind: 'portrait',
    path: assetPath,
    mediaType: 'image/png',
    bytes: original.byteLength,
    sha256: await sha256Hex(original),
    origin: { kind: 'authored' },
  } as const
  const files = await buildBlankProject('save-asset-publication')
  const catalogPath = 'assets/index.json'
  const catalog = validateAssetCatalog(files[catalogPath])
  files[catalogPath] = { ...catalog, assets: { ...catalog.assets, [assetId]: record } }
  files[assetPath] = original
  const { disk, editor, save } = await openWorkspace(files)

  expect(
    editor.dispatch(new DeleteAssetCommand(assetId, collectCurrentProjectReferenceIndex, original)),
  ).toBe(true)
  expect(editor.getDeletedAssetPaths()).toEqual([assetPath])
  await save()
  expect(disk.files.has(assetPath)).toBe(false)
  expect(validateAssetCatalog(disk.json(catalogPath)).assets).not.toHaveProperty(assetId)

  expect(editor.undo()).toBe(true)
  expect(editor.getState().assetCatalog.assets[assetId]).toEqual(record)
  expect(editor.getState().assetBlobs[assetPath]).toEqual(original)
  expect(editor.getDeletedAssetPaths()).toEqual([])
  const snapshot = await save()
  expect(disk.files.get(assetPath)).toEqual(original)
  expect(validateAssetCatalog(disk.json(catalogPath)).assets[assetId]).toEqual(record)
  expect(snapshot.has(assetPath)).toBe(true)
  expect(editor.isDirty()).toBe(false)
})

test('scene deletion and undo use the registered path, and an interrupted index publish retains the prior index', async () => {
  const files = await buildBlankProject('save-scene-publication')
  const sceneIndexPath = 'content/scenes/index.json'
  const optionalPath = 'content/authored/optional.json'
  const interruptedPath = 'content/authored/interrupted.json'
  const start = validateAuthorScenes([files['content/scenes/start.json']])[0]!
  const optional = { ...start, id: 'optional' }
  const sceneIndex = validateSceneIndex(files[sceneIndexPath])
  files[sceneIndexPath] = {
    ...sceneIndex,
    scenes: [...sceneIndex.scenes, { id: optional.id, name: '可删除', path: optionalPath }],
  }
  files[optionalPath] = optional
  const { disk, editor, save } = await openWorkspace(files)
  const registeredScenes = () => validateSceneIndex(disk.json(sceneIndexPath)).scenes

  expect(
    editor.dispatch(new DeleteSceneCommand(optional.id, collectCurrentProjectReferenceIndex)),
  ).toBe(true)
  expect(editor.getDeletedScenePaths()).toEqual([optionalPath])
  await save()
  expect(disk.files.has(optionalPath)).toBe(false)
  expect(registeredScenes().map(({ id }) => id)).toEqual(['start'])
  expect(disk.json('manifest.json').defaultEntryId).toBe('new-game')

  expect(editor.undo()).toBe(true)
  expect(editor.getDeletedScenePaths()).toEqual([])
  const snapshot = await save()
  expect(disk.json(optionalPath)).toEqual(optional)
  expect(snapshot.has(optionalPath)).toBe(true)
  const previousIndex = disk.files.get(sceneIndexPath)?.slice(0)

  const startShell = editor.getState().scenes.find(({ id }) => id === start.id)
  if (!startShell) throw new Error('The open project did not project its starting scene')
  const interrupted = { ...startShell, id: 'interrupted' }
  expect(
    editor.dispatch(
      new AddSceneCommand(
        { id: interrupted.id, name: '中断场景', path: interruptedPath },
        interrupted,
      ),
    ),
  ).toBe(true)
  const failure = new Error('the scene index could not be published')
  disk.hooks.beforeClose = (path) => {
    if (path === sceneIndexPath) throw failure
  }
  await expect(save()).rejects.toBe(failure)
  expect(disk.json(interruptedPath)).toEqual(interrupted)
  expect(disk.files.get(sceneIndexPath)).toEqual(previousIndex)
  expect(registeredScenes().map(({ id }) => id)).toEqual(['start', optional.id])
  expect(disk.json(PROJECT_SAVE_STATE_PATH).phase).toBe('pending')
  expect(editor.isDirty()).toBe(true)
})
