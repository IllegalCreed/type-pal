/** Public workspace admission, with real identity checks and controllable directory IO. */
import type { CurrentManifest } from '@type-pal/content'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { authorSaveStorage, memoryAuthorSaveStore } from './__tests__/author-save-store-fixture.js'
import { memoryWorkspaceRecords } from './__tests__/workspace-record-test-port.js'

vi.mock('./author-save-store.js', async (original) =>
  memoryAuthorSaveStore(await original<typeof import('./author-save-store.js')>()),
)
const workspaceRecords = memoryWorkspaceRecords()
const bindings = workspaceRecords.records
beforeEach(() => {
  workspaceRecords.install()
  authorSaveStorage.receipts.clear()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

import { finishOpen } from './open-actions.js'
import { writeProject } from './project-io.js'
import { buildBlankProject } from './seed.js'
import { createLocalWorkspaceContext, createSandboxWorkspaceContext } from './workspace-context.js'
import {
  authorizeBoundWorkspaceTarget,
  authorizeFirstSaveTarget,
  registerAuthorizedWorkspaceMutation,
  withAuthorizedWorkspaceMutation,
} from './workspace-persistence.js'

const authorChanges = (disk: ReturnType<typeof memoryAuthorDirectory>) =>
  Object.fromEntries(
    Object.entries(disk.changes).map(([kind, paths]) => [
      kind,
      paths.filter((path) => path !== '.type-pal' && !path.startsWith('.type-pal/')),
    ]),
  )

test('first save with an empty authorized directory writes a fresh project', async () => {
  const disk = memoryAuthorDirectory()
  const files = await buildBlankProject('batch-policy')
  const context = createLocalWorkspaceContext(
    (files['manifest.json'] as CurrentManifest).id,
    'blank-project',
  )
  const target = await authorizeFirstSaveTarget(context, disk.dir)
  await writeProject(target, files)
  expect(disk.json('manifest.json').id).toBe('batch-policy')
})

test('a file appearing after first-save authorization prevents any project writes', async () => {
  const disk = memoryAuthorDirectory()
  const files = await buildBlankProject('batch-policy')
  const context = createLocalWorkspaceContext(
    (files['manifest.json'] as CurrentManifest).id,
    'blank-project',
  )
  const target = await authorizeFirstSaveTarget(context, disk.dir)
  disk.set('foreign-file.txt', 'external content')
  disk.resetChanges()
  // 回调是可成功写入的真实 writer（不是自造 throw）：拒绝只能来自产品门禁。
  await expect(writeProject(target, files)).rejects.toThrow('目标文件夹必须为空')
  expect(authorChanges(disk)).toEqual({ creates: [], closes: [], removes: [] })
  expect(new TextDecoder().decode(disk.files.get('foreign-file.txt'))).toBe('external content')
  expect(disk.files.has('manifest.json')).toBe(false)
})

test('a completed first-save authorization cannot be reused', async () => {
  const disk = memoryAuthorDirectory()
  const files = await buildBlankProject('batch-policy-once')
  const context = createLocalWorkspaceContext(
    (files['manifest.json'] as CurrentManifest).id,
    'blank-project',
  )
  const target = await authorizeFirstSaveTarget(context, disk.dir)
  await expect(writeProject(target, files)).resolves.toBeTruthy()
  await expect(
    withAuthorizedWorkspaceMutation(target, () => writeProject(target, files)),
  ).rejects.toThrow('授权已消费')
})

test('bound save rejects another directory even with equivalent project content', async () => {
  const files = await buildBlankProject('batch-policy-cross')
  const diskA = memoryAuthorDirectory(files)
  const opened = await finishOpen(diskA.dir)
  bindings.set(opened.workspace.workspaceId, {
    ...opened.workspace,
    name: diskA.dir.name,
    handle: diskA.dir,
    updatedAt: 1,
  })
  const diskB = memoryAuthorDirectory(await buildBlankProject('batch-policy-cross'))
  // 正控：本工作区自己的绑定目录可授权。
  await expect(
    authorizeBoundWorkspaceTarget(opened.workspace, diskA.dir, opened.authorBaseline),
  ).resolves.toBeTruthy()
  diskA.resetChanges()
  diskB.resetChanges()
  await expect(
    authorizeBoundWorkspaceTarget(opened.workspace, diskB.dir, opened.authorBaseline),
  ).rejects.toThrow('不是当前工作区已绑定的目录')
  expect(authorChanges(diskA)).toEqual({ creates: [], closes: [], removes: [] })
  expect(authorChanges(diskB)).toEqual({ creates: [], closes: [], removes: [] })
})

test('a completed first save cannot authorize another first save in the same nonempty directory', async () => {
  const files = await buildBlankProject('batch-policy-continue')
  const manifest = files['manifest.json'] as CurrentManifest
  const disk = memoryAuthorDirectory()
  const context = createLocalWorkspaceContext(manifest.id, 'blank-project')
  const first = await authorizeFirstSaveTarget(context, disk.dir)
  await writeProject(first, files)
  // 首存已完成：同一目录再申请“首存”授权必须被空目录门拒绝（首存资格不延续）。
  await expect(authorizeFirstSaveTarget(context, disk.dir)).rejects.toThrow('目标文件夹必须为空')
  expect(disk.json('manifest.json').id).toBe(manifest.id)
})

test('a corrupted sandbox marker blocks local open without changing directory bytes', async () => {
  const files = await buildBlankProject('batch-policy-marker')
  const disk = memoryAuthorDirectory(files)
  disk.set('.type-pal/workspace.json', '{not valid marker')
  const before = new Map(disk.files)
  disk.resetChanges()
  await expect(finishOpen(disk.dir)).rejects.toThrow()
  expect(disk.files).toEqual(before)
  expect(disk.changes).toEqual({ creates: [], closes: [], removes: [] })
})

test('a sandbox marker read error propagates instead of assuming a local workspace', async () => {
  const files = await buildBlankProject('batch-policy-marker-io')
  const disk = memoryAuthorDirectory(files)
  disk.set('.type-pal/workspace.json', 'marker io target')
  const metadata = await disk.dir.getDirectoryHandle('.type-pal')
  const getFileHandle = metadata.getFileHandle.bind(metadata)
  const failure = new DOMException('marker read failure', 'NotReadableError')
  vi.spyOn(metadata, 'getFileHandle').mockImplementation((name, options) => {
    if (name === 'workspace.json') return Promise.reject(failure)
    return getFileHandle(name, options)
  })
  await expect(finishOpen(disk.dir)).rejects.toBe(failure)
  expect(disk.changes).toEqual({ creates: [], closes: [], removes: [] })
})

test('a completed bound authorization also cannot be reused', async () => {
  const files = await buildBlankProject('batch-policy-d')
  const disk = memoryAuthorDirectory(files)
  const opened = await finishOpen(disk.dir)
  bindings.set(opened.workspace.workspaceId, {
    ...opened.workspace,
    name: disk.dir.name,
    handle: disk.dir,
    updatedAt: 1,
  })
  const target = await authorizeBoundWorkspaceTarget(
    opened.workspace,
    disk.dir,
    opened.authorBaseline,
  )
  await expect(writeProject(target, files)).resolves.toBeTruthy()
  await expect(writeProject(target, files)).rejects.toThrow('授权已消费')
})

test('a failed sandbox marker close leaves no recovery receipt or reusable local target', async () => {
  const files = await buildBlankProject('batch-p5')
  const disk = memoryAuthorDirectory()
  const workspace = createSandboxWorkspaceContext('batch-p5', 'sandbox-copy')
  const target = await authorizeFirstSaveTarget(workspace, disk.dir)
  disk.hooks.beforeClose = (path) => {
    if (path.includes('workspace.json')) throw new Error('marker write denied')
  }
  await expect(
    withAuthorizedWorkspaceMutation(target, async (mutation) => {
      await registerAuthorizedWorkspaceMutation(mutation, workspace, disk.dir.name)
      await writeProject(mutation, files)
    }),
  ).rejects.toThrow('marker write denied')
  disk.hooks.beforeClose = undefined
  // Even an incomplete marker blocks a new local identity.
  const localCtx = createLocalWorkspaceContext('batch-p5', 'blank-project')
  await expect(authorizeFirstSaveTarget(localCtx, disk.dir)).rejects.toThrow(
    '普通本地项目不能覆盖带工作区身份的目录',
  )
  // 失败现场：marker 只有空占位（未完成受限登记），无待恢复凭据——失败副本不可被任何一方利用。
  const { recoverInterruptedAuthorSave } = await import('./author-save-journal.js')
  await expect(recoverInterruptedAuthorSave(disk.dir)).resolves.toBeNull()
  expect(authorSaveStorage.receipts.size).toBe(0)
  const markerBytes = disk.files.get('.type-pal/workspace.json')
  expect(markerBytes?.byteLength ?? 0).toBe(0)
})
