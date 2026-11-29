import { CONTENT_VERSION, type CurrentManifest } from '@type-pal/content'
import { loadProjectMapById } from '@type-pal/reforge/author-io'
import { afterEach, expect, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { verifyOpenedAuthorBaseline } from './author-disk-baseline.js'
import { openLocalProject } from './open-local.js'
import { buildBlankProject } from './seed.js'

const releaseSource = vi.hoisted(() => vi.fn())

vi.mock('@type-pal/reforge', async (importOriginal) => {
  const real = await importOriginal<typeof import('@type-pal/reforge')>()
  return {
    ...real,
    fsaSource(dir: FileSystemDirectoryHandle) {
      const source = real.fsaSource(dir)
      return {
        ...source,
        dispose() {
          releaseSource(dir)
          source.dispose?.()
        },
      }
    },
  }
})

afterEach(() => releaseSource.mockClear())

test('opens a current author directory and keeps its source for subsequent reads', async () => {
  const disk = memoryAuthorDirectory(await buildBlankProject('local-editor-open'))
  const opened = await openLocalProject(disk.dir)

  expect(opened.kind).toBe('current')
  expect(opened.project.manifest).toMatchObject({
    id: 'local-editor-open',
    contentVersion: CONTENT_VERSION,
  })
  expect(opened.project.sceneIndex.scenes.map(({ id }) => id)).toEqual(['start'])
  expect(opened.scenes.map(({ id, mapId }) => ({ id, mapId }))).toEqual([
    { id: 'start', mapId: 'start' },
  ])
  await verifyOpenedAuthorBaseline(opened.authorBaseline, disk.dir)
  await expect(loadProjectMapById(opened.project, 'start')).resolves.toMatchObject({
    version: 4,
    width: 12,
    height: 12,
    tilesetRefs: ['starter'],
  })
  expect(releaseSource).not.toHaveBeenCalled()
  expect(disk.changes).toEqual({ creates: [], closes: [], removes: [] })
})

test('rejects older content before reading the author scene and disposes the source', async () => {
  const previous = CONTENT_VERSION - 1
  const disk = memoryAuthorDirectory(await buildBlankProject('older-editor-project'))
  const manifest: CurrentManifest = disk.json('manifest.json')
  disk.set('manifest.json', { ...manifest, contentVersion: previous })
  const reads: string[] = []
  disk.hooks.afterRead = (path) => {
    reads.push(path)
  }

  await expect(openLocalProject(disk.dir)).rejects.toThrow(
    `contentVersion ${previous}；开发期编辑器只接受当前 contentVersion ${CONTENT_VERSION}`,
  )
  expect(reads).toEqual(['manifest.json'])
  expect(releaseSource).toHaveBeenCalledExactlyOnceWith(disk.dir)
})

test.each([
  { label: 'missing', files: {} },
  { label: 'malformed', files: { 'manifest.json': '{' } },
])('reports a $label manifest with the directory name', async ({ files }) => {
  const disk = memoryAuthorDirectory(files)
  await expect(openLocalProject(disk.dir)).rejects.toThrow(
    `打开项目失败:「${disk.dir.name}」里没有有效的 manifest.json`,
  )
  expect(releaseSource).toHaveBeenCalledExactlyOnceWith(disk.dir)
})

test('rejects a malformed current scene and releases the source', async () => {
  const disk = memoryAuthorDirectory(await buildBlankProject('invalid-local-scene'))
  disk.set('content/scenes/start.json', { id: 'start', mapId: 'start', entities: [] })

  await expect(openLocalProject(disk.dir)).rejects.toThrow(
    new RegExp(`canonical v${CONTENT_VERSION} 内容无效.*entry`),
  )
  expect(releaseSource).toHaveBeenCalledExactlyOnceWith(disk.dir)
  expect(disk.changes).toEqual({ creates: [], closes: [], removes: [] })
})
