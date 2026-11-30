import type { CurrentManifest } from '@type-pal/content'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { authorSaveStorage, memoryAuthorSaveStore } from './__tests__/author-save-store-fixture.js'
import { memoryWorkspaceRecords } from './__tests__/workspace-record-test-port.js'
import { recoverInterruptedAuthorSave } from './author-save-journal.js'
import { finishOpen } from './open-actions.js'
import { resumeOwnProjectSave, writeProject } from './project-io.js'
import { buildBlankProject } from './seed.js'
import { authorizeBoundWorkspaceTarget } from './workspace-persistence.js'

vi.mock('./author-save-store.js', async (original) =>
  memoryAuthorSaveStore(await original<typeof import('./author-save-store.js')>()),
)
const workspaceRecords = memoryWorkspaceRecords()
beforeEach(() => {
  workspaceRecords.install()
  authorSaveStorage.receipts.clear()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function openedProject(id: string) {
  const files = await buildBlankProject(id)
  const disk = memoryAuthorDirectory(files)
  const opened = await finishOpen(disk.dir)
  return {
    files,
    disk,
    opened,
    authorize: () =>
      authorizeBoundWorkspaceTarget(opened.workspace, disk.dir, opened.authorBaseline),
  }
}

test('a malformed on-disk catalog stops staging and leaves the directory untouched', async () => {
  const control = await openedProject('catalog-read')
  await expect(writeProject(await control.authorize(), control.files)).resolves.toBeTruthy()

  const { authorize, disk, files } = await openedProject('catalog-read')
  const assets = await disk.dir.getDirectoryHandle('assets')
  const getFile = assets.getFileHandle.bind(assets)
  vi.spyOn(assets, 'getFileHandle').mockImplementation(async (name, options) => {
    const handle = await getFile(name, options)
    if (name !== 'index.json') return handle
    return {
      ...handle,
      async getFile() {
        const file = await handle.getFile()
        file.text = async () => '{not-json'
        return file
      },
    }
  })
  const before = new Map(disk.files)
  const priorReceipts = new Map(authorSaveStorage.receipts)
  disk.resetChanges()
  await expect(writeProject(await authorize(), files)).rejects.toBeInstanceOf(SyntaxError)
  expect(disk.files).toEqual(before)
  expect(disk.changes).toEqual({ creates: [], closes: [], removes: [] })
  expect(authorSaveStorage.receipts).toEqual(priorReceipts)
})

test('a failed manifest close keeps progress incomplete until recovery commits the new content', async () => {
  const { authorize, disk, files } = await openedProject('save-progress')
  const path = 'content/locale.json'
  const next = { ...files, [path]: { ...disk.json(path), 'name.hero': '新的主角名字' } }
  const events: Array<{ completed: number; total: number }> = []
  const failure = new Error('manifest close failed')
  disk.hooks.beforeClose = (name) => {
    if (name === 'manifest.json') throw failure
  }
  await expect(
    writeProject(await authorize(), next, { onProgress: (progress) => events.push(progress) }),
  ).rejects.toBe(failure)
  expect(events.length).toBeGreaterThan(0)
  expect(events.every(({ completed, total }) => completed < total)).toBe(true)
  expect(disk.json('.type-pal/save-state.json').phase).toBe('pending')

  disk.hooks.beforeClose = undefined
  await expect(recoverInterruptedAuthorSave(disk.dir)).resolves.toMatchObject({ kind: 'committed' })
  expect(disk.json(path)['name.hero']).toBe('新的主角名字')
  expect(disk.json('.type-pal/save-state.json').phase).toBe('committed')
})

test.each([
  'success',
  'interruption',
] as const)('save completion follows removal of an unregistered optional table (%s)', async (outcome) => {
  const files = await buildBlankProject('remove-optional-table')
  ;(files['manifest.json'] as CurrentManifest).content.ambiences = 'content/ambiences.json'
  files['content/ambiences.json'] = []
  const disk = memoryAuthorDirectory(files)
  const opened = await finishOpen(disk.dir)
  const next = structuredClone(files)
  delete (next['manifest.json'] as CurrentManifest).content.ambiences
  delete next['content/ambiences.json']
  const events: Array<{ completed: number; total: number }> = []
  let entered = false
  disk.resetChanges()
  disk.hooks.beforeRemove = (path) => {
    if (path !== 'content/ambiences.json') return
    entered = true
    expect(events.length).toBeGreaterThan(0)
    expect(
      events.every(
        (p) => Number.isFinite(p.total) && p.total > 0 && p.completed >= 0 && p.completed < p.total,
      ),
    ).toBe(true)
    if (outcome === 'interruption') throw new Error('stopped actual deletion')
  }
  const running = writeProject(
    await authorizeBoundWorkspaceTarget(opened.workspace, disk.dir, opened.authorBaseline),
    next,
    {
      removePaths: ['content/ambiences.json'],
      onProgress: (p) => events.push({ ...p }),
    },
  )
  if (outcome === 'interruption') {
    await expect(running).rejects.toThrow('stopped actual deletion')
    expect(disk.files.has('content/ambiences.json')).toBe(true)
    expect(disk.json('.type-pal/save-state.json').phase).toBe('pending')
    expect(authorSaveStorage.receipts.get(opened.workspace.workspaceId)).toMatchObject({
      phase: 'applying',
      issued: true,
    })
    disk.hooks.beforeRemove = undefined
    await expect(recoverInterruptedAuthorSave(disk.dir)).resolves.toMatchObject({
      kind: 'committed',
    })
  } else {
    await running
    expect(events.at(-1)!.completed).toBe(events.at(-1)!.total)
  }
  expect(entered).toBe(true)
  expect(disk.changes.removes).toContain('content/ambiences.json')
  expect(disk.files.has('content/ambiences.json')).toBe(false)
  expect(disk.json('.type-pal/save-state.json').phase).toBe('committed')
  await expect(finishOpen(disk.dir)).resolves.toMatchObject({ kind: 'current' })
})

test.each([
  'write',
  'readback',
] as const)('a %s failure at the pending marker prevents any author content from being applied', async (phase) => {
  const { authorize, disk, files } = await openedProject('save-marker')
  const markerPath = '.type-pal/save-state.json'
  const localePath = 'content/locale.json'
  const original = disk.json(localePath)
  const input = { ...files, [localePath]: { ...original, 'name.hero': '未提交的名字' } }
  const failure = new Error('save marker write denied')
  if (phase === 'write') {
    disk.hooks.beforeClose = (path) => {
      if (path === markerPath) throw failure
    }
  } else {
    disk.hooks.afterClose = (path) => {
      if (path !== markerPath) return
      const pending = disk.json(markerPath)
      disk.set(markerPath, { ...pending, operationId: '33333333-3333-4333-8333-333333333333' })
    }
  }
  const result = writeProject(await authorize(), input)
  if (phase === 'write') await expect(result).rejects.toBe(failure)
  else await expect(result).rejects.toThrow('save-state')
  expect(disk.json(localePath)).toEqual(original)
  expect(disk.changes.closes).not.toContain(localePath)
})

test('an incremental save only rewrites the edited manifest', async () => {
  const { authorize, disk, files } = await openedProject('incremental-project-save')
  const first = await writeProject(await authorize(), files)
  const previous = new Map(first.snapshot)
  const manifest = {
    ...(files['manifest.json'] as CurrentManifest),
    name: 'Renamed author project',
  }
  disk.resetChanges()
  const next = await writeProject(
    await authorize(),
    { ...files, 'manifest.json': manifest },
    { prevSnapshot: first.snapshot },
  )

  expect(disk.changes.closes.filter((path) => !path.startsWith('.type-pal/'))).toEqual([
    'manifest.json',
  ])
  expect(disk.json('manifest.json').name).toBe(manifest.name)
  previous.set('manifest.json', `${JSON.stringify(manifest, null, 2)}\n`)
  expect(next.snapshot).toEqual(previous)
})

test('manifest closes only after all author files it can reference', async () => {
  const { disk, files, authorize } = await openedProject('manifest-write-order')
  await writeProject(await authorize(), files)
  const author = disk.changes.closes.filter((path) => !path.startsWith('.type-pal/'))
  const expected = Object.keys(files).filter((path) => path !== 'manifest.json')
  expect(author.at(-1)).toBe('manifest.json')
  expect(author.slice(0, -1).sort()).toEqual(expected.sort())
})

test('a successful save offers no pending recovery on the same page', async () => {
  const { disk, files, authorize, opened } = await openedProject('no-recovery-after-save')
  await writeProject(await authorize(), files)
  expect(disk.json('manifest.json').name).toBe('no-recovery-after-save')
  const onRecovering = vi.fn()
  await expect(
    resumeOwnProjectSave(opened.workspace, disk.dir, opened.authorBaseline, onRecovering),
  ).resolves.toBeNull()
  expect(onRecovering).not.toHaveBeenCalled()
})
