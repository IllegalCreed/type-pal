/** Public record-open contract before/after private local-only helper cleanup. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { authorSaveStorage, memoryAuthorSaveStore } from './__tests__/author-save-store-fixture.js'
import {
  copyWorkspaceRecord,
  memoryWorkspaceRecords,
} from './__tests__/workspace-record-test-port.js'

vi.mock('./author-save-store.js', async (original) =>
  memoryAuthorSaveStore(await original<typeof import('./author-save-store.js')>()),
)

import { finishOpen } from './open-actions.js'
import { buildBlankProject } from './seed.js'
import {
  createLocalWorkspaceContext,
  createSandboxWorkspaceContext,
  PAL_DEVELOPMENT_SENTINEL_PATH,
  SANDBOX_WORKSPACE_MARKER_PATH,
  sandboxMarkerFor,
} from './workspace-context.js'
import { resolveOpenedWorkspaceContext } from './workspace-persistence.js'

const { records, commits, install } = memoryWorkspaceRecords()

beforeEach(() => {
  authorSaveStorage.receipts.clear()
  install()
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

type Disk = ReturnType<typeof memoryAuthorDirectory>
function evidence(disk: Disk) {
  return {
    files: [...disk.files].map(([path, bytes]) => [path, [...new Uint8Array(bytes)]]),
    io: structuredClone(disk.changes),
    records: [...records.values()].map(copyWorkspaceRecord),
    commits: [...commits],
    receipts: [...authorSaveStorage.receipts.values()].map((r) =>
      structuredClone({ ...r, handle: undefined }),
    ),
  }
}
const resolve = (disk: Disk, projectId: string) =>
  resolveOpenedWorkspaceContext(disk.dir, projectId, {
    loadTrustedPalContext: async () => {
      throw new Error('missing-marker path must not request PAL proof')
    },
  })

test.each([
  'blank-project',
  'pal-development-snapshot-clone',
  'save-as',
  'local-directory',
] as const)('local recent source %s survives real registration and reopen without a hint', async (source) => {
  const disk = memoryAuthorDirectory(await buildBlankProject('local-record'))
  const context = createLocalWorkspaceContext('local-record', source)
  const first = await finishOpen(disk.dir, { workspaceHint: context })
  const again = await finishOpen(disk.dir)
  expect(again.workspace).toEqual(first.workspace)
  expect(again.workspace).toMatchObject({
    mode: 'local-project',
    source,
    workspaceId: context.workspaceId,
  })
  const before = evidence(disk)
  expect(await resolve(disk, 'local-record')).toEqual(first.workspace)
  expect(evidence(disk)).toEqual(before)
  expect(disk.changes).toEqual({ creates: [], closes: [], removes: [] })
})

async function restricted(
  kind: 'sandbox' | 'pal',
  source: 'ui-samples' | 'sandbox-copy' | 'review-copy' = 'ui-samples',
) {
  const id = kind === 'pal' ? 'pal' : 'restricted-record',
    files = await buildBlankProject(id)
  const marker = kind === 'pal' ? PAL_DEVELOPMENT_SENTINEL_PATH : SANDBOX_WORKSPACE_MARKER_PATH
  if (kind === 'pal')
    files[marker] = {
      kind: 'type-pal-editor-pal-development',
      version: 1,
      projectId: id,
      workspaceId: crypto.randomUUID(),
    }
  else files[marker] = sandboxMarkerFor(createSandboxWorkspaceContext(id, source))
  const trusted = memoryAuthorDirectory(files),
    disk = memoryAuthorDirectory(files)
  if (kind === 'pal')
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request) => {
        const raw = String(input),
          prefix = 'projects/pal/'
        if (!raw.includes(prefix)) throw new Error(`unexpected trusted source URL: ${raw}`)
        const path = decodeURIComponent(
          raw.slice(raw.lastIndexOf(prefix) + prefix.length).split('?')[0]!,
        )
        const bytes = trusted.files.get(path)
        return bytes === undefined
          ? new Response(null, { status: 404 })
          : new Response(bytes.slice(0))
      }),
    )
  const opened = await finishOpen(disk.dir)
  expect(opened.workspace.mode).toBe(kind === 'pal' ? 'pal-development' : 'sandbox')
  expect(records.get(opened.workspace.workspaceId)?.handle).toBe(disk.dir)
  const originalMarker = disk.files.get(marker)!.slice(0)
  disk.files.delete(marker) // externally removed metadata, not a product mutation
  return { disk, opened, marker, originalMarker, id }
}

test.each([
  'ui-samples',
  'sandbox-copy',
  'review-copy',
] as const)('sandbox source %s with lost marker is refused before record conversion; restoring marker reopens safely', async (source) => {
  const f = await restricted('sandbox', source),
    before = evidence(f.disk)
  await expect(finishOpen(f.disk.dir)).rejects.toThrow(
    '工作区 marker 缺失，拒绝把受限工作区降级为普通本地项目',
  )
  await expect(resolve(f.disk, f.id)).rejects.toThrow(
    '工作区 marker 缺失，拒绝把受限工作区降级为普通本地项目',
  )
  expect(evidence(f.disk)).toEqual(before)
  f.disk.set(f.marker, f.originalMarker)
  const again = await finishOpen(f.disk.dir)
  expect(again.workspace).toEqual(f.opened.workspace)
  expect(f.disk.changes).toEqual({ creates: [], closes: [], removes: [] })
})

test('PAL recent with lost sentinel cannot become local; independent trusted source permits reopen after restoration', async () => {
  const f = await restricted('pal'),
    before = evidence(f.disk)
  await expect(finishOpen(f.disk.dir)).rejects.toThrow(
    '工作区 marker 缺失，拒绝把受限工作区降级为普通本地项目',
  )
  await expect(resolve(f.disk, f.id)).rejects.toThrow(
    '工作区 marker 缺失，拒绝把受限工作区降级为普通本地项目',
  )
  expect(evidence(f.disk)).toEqual(before)
  f.disk.set(f.marker, f.originalMarker)
  const again = await finishOpen(f.disk.dir)
  expect(again.workspace).toEqual(f.opened.workspace)
  expect(f.disk.changes).toEqual({ creates: [], closes: [], removes: [] })
})

test.each([
  'sandbox',
  'pal',
] as const)('public resolver rejects %s record even when corrupted source looks local', async (kind) => {
  const f = await restricted(kind)
  const record = records.get(f.opened.workspace.workspaceId)!
  // Deliberate external record corruption, not a valid constructor output or forged private brand.
  records.set(record.workspaceId, { ...record, source: 'local-directory' })
  const before = evidence(f.disk)
  // Direct public resolver pins the caller guard; a later registration guard is not a substitute.
  await expect(resolve(f.disk, f.id)).rejects.toThrow(
    '工作区 marker 缺失，拒绝把受限工作区降级为普通本地项目',
  )
  expect(evidence(f.disk)).toEqual(before)
  records.set(record.workspaceId, record)
  f.disk.set(f.marker, f.originalMarker)
  expect((await finishOpen(f.disk.dir)).workspace).toEqual(f.opened.workspace)
})

test('local-only record conversion still rejects a corrupted nonlocal source and preserves the record', async () => {
  const disk = memoryAuthorDirectory(await buildBlankProject('bad-local-source'))
  const opened = await finishOpen(disk.dir),
    record = records.get(opened.workspace.workspaceId)!
  records.set(record.workspaceId, { ...record, source: 'ui-samples' })
  const before = evidence(disk)
  await expect(resolve(disk, opened.workspace.projectId)).rejects.toThrow(
    '最近项目记录的 local-project 来源无效',
  )
  expect(evidence(disk)).toEqual(before)
  records.set(record.workspaceId, record)
  expect((await finishOpen(disk.dir)).workspace).toEqual(opened.workspace)
})
