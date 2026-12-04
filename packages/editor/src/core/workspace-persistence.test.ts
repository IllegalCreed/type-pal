import type { CurrentManifest } from '@type-pal/content'
import type { FileSource } from '@type-pal/reforge'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { authorSaveStorage, memoryAuthorSaveStore } from './__tests__/author-save-store-fixture.js'
import { performPolicyFixtureWrite } from './__tests__/policy-io.js'

vi.mock('./author-save-store.js', async (original) =>
  memoryAuthorSaveStore(await original<typeof import('./author-save-store.js')>()),
)
beforeEach(() => authorSaveStorage.receipts.clear())

const handleStore = vi.hoisted(() => ({
  load: vi.fn(),
  find: vi.fn(),
  saveUnderLock: vi.fn(),
}))

vi.mock('./handle-store.js', async (original) => {
  const actual = await original<typeof import('./handle-store.js')>()
  return {
    ...actual,
    loadWorkspaceRecord: handleStore.load,
    findWorkspaceRecordByHandle: handleStore.find,
    saveWorkspaceHandleUnderLock: async (
      ...args: Parameters<typeof actual.saveWorkspaceHandleUnderLock>
    ) => {
      actual.assertWorkspaceRegistrationLock(args[0], args[1].workspaceId)
      return handleStore.saveUnderLock(...args)
    },
  }
})

import { capturePolicyFixtureBaseline } from './__tests__/author-save-fixture.js'
import { type AuthorDiskBaseline, createEmptyAuthorDiskBaseline } from './author-disk-baseline.js'
import { writeProject } from './project-io.js'
import { buildBlankProject } from './seed.js'
import type { WorkspaceContext } from './workspace-context.js'
import {
  createLocalWorkspaceContext,
  createPalDevelopmentWorkspaceContext,
  createSandboxWorkspaceContext,
  fingerprintJsonFiles,
  PAL_DEVELOPMENT_SENTINEL_PATH,
  palFingerprintPaths,
  parseSandboxWorkspaceMarker,
  SANDBOX_WORKSPACE_MARKER_PATH,
} from './workspace-context.js'
import {
  type AuthorizedWorkspaceMutation,
  type AuthorizedWorkspaceTarget,
  authorizeBoundWorkspaceTarget as authorizeBoundWithBaseline,
  authorizedDirectory,
  authorizeFirstSaveTarget as authorizeFirstWithBaseline,
  createSaveAsWorkspaceContext,
  inspectWorkspaceMetadata,
  preflightFirstSaveTarget,
  registerAuthorizedWorkspaceMutation,
  resolveOpenedWorkspaceContext,
  withAuthorizedWorkspaceMutation,
} from './workspace-persistence.js'

// Preserve these existing policy tests' intent while supplying the new required session evidence.
// Capture once per fixture context, never resample after a write or external drift.
const fixtureBaselines = new WeakMap<WorkspaceContext, AuthorDiskBaseline>()
async function fixtureBaseline(
  context: WorkspaceContext,
  dir: FileSystemDirectoryHandle,
  fresh: boolean,
) {
  let baseline = fixtureBaselines.get(context)
  if (!baseline) {
    baseline = fresh
      ? createEmptyAuthorDiskBaseline(context.projectId)
      : await capturePolicyFixtureBaseline(dir, context.projectId)
    fixtureBaselines.set(context, baseline)
  }
  return baseline
}
async function authorizeFirstSaveTarget(
  context: WorkspaceContext,
  dir: FileSystemDirectoryHandle,
  opts: Parameters<typeof authorizeFirstWithBaseline>[2] = {},
) {
  return authorizeFirstWithBaseline(context, dir, {
    ...opts,
    authorBaseline: await fixtureBaseline(context, dir, context.mode !== 'pal-development'),
  })
}
async function authorizeBoundWorkspaceTarget(
  context: WorkspaceContext,
  dir: FileSystemDirectoryHandle,
) {
  return authorizeBoundWithBaseline(context, dir, await fixtureBaseline(context, dir, false))
}

interface MemFile {
  kind: 'file'
  name: string
  bytes: Uint8Array<ArrayBufferLike>
}

interface MemDir {
  kind: 'directory'
  name: string
  children: Map<string, MemDir | MemFile>
  writes: number
}

function emptyDir(name = 'workspace'): MemDir {
  return { kind: 'directory', name, children: new Map(), writes: 0 }
}

function bytes(value: string | Uint8Array): Uint8Array {
  return typeof value === 'string' ? new TextEncoder().encode(value) : value
}

function setFile(root: MemDir, path: string, value: string | Uint8Array): void {
  const segments = path.split('/')
  const fileName = segments.pop()!
  let current = root
  for (const segment of segments) {
    const found = current.children.get(segment)
    if (found?.kind === 'file') throw new Error(`${segment} is a file`)
    if (found) current = found
    else {
      const child = emptyDir(segment)
      current.children.set(segment, child)
      current = child
    }
  }
  current.children.set(fileName, { kind: 'file', name: fileName, bytes: bytes(value) })
}

function jsonFile(root: MemDir, path: string, value: unknown): void {
  setFile(root, path, `${JSON.stringify(value, null, 2)}\n`)
}

function getFile(root: MemDir, path: string): MemFile | undefined {
  const segments = path.split('/')
  let node: MemDir | MemFile = root
  for (const segment of segments) {
    if (node.kind !== 'directory') return undefined
    const next = node.children.get(segment)
    if (!next) return undefined
    node = next
  }
  return node.kind === 'file' ? node : undefined
}

async function toBytes(value: unknown): Promise<Uint8Array> {
  if (typeof value === 'string') return new TextEncoder().encode(value)
  if (value instanceof Blob) return new Uint8Array(await value.arrayBuffer())
  if (value instanceof ArrayBuffer) return new Uint8Array(value)
  if (ArrayBuffer.isView(value))
    return new Uint8Array(value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength))
  throw new Error(`unsupported write ${String(value)}`)
}

function dirHandle(node: MemDir): FileSystemDirectoryHandle {
  return {
    kind: 'directory',
    name: node.name,
    async isSameEntry(other: FileSystemHandle) {
      return (other as unknown as { __node?: MemDir }).__node === node
    },
    async *entries() {
      for (const [name, child] of node.children)
        yield [name, child.kind === 'directory' ? dirHandle(child) : fileHandle(node, child)]
    },
    async getDirectoryHandle(name: string, options?: { create?: boolean }) {
      let child = node.children.get(name)
      if (!child && options?.create) {
        child = emptyDir(name)
        node.children.set(name, child)
      }
      if (!child || child.kind !== 'directory') throw new DOMException(name, 'NotFoundError')
      return dirHandle(child)
    },
    async getFileHandle(name: string, options?: { create?: boolean }) {
      let child = node.children.get(name)
      if (!child && options?.create) {
        child = { kind: 'file', name, bytes: new Uint8Array() }
        node.children.set(name, child)
      }
      if (!child || child.kind !== 'file') throw new DOMException(name, 'NotFoundError')
      return fileHandle(node, child)
    },
    async removeEntry(name: string) {
      if (!node.children.delete(name)) throw new DOMException(name, 'NotFoundError')
    },
    __node: node,
  } as unknown as FileSystemDirectoryHandle
}

function fileHandle(parent: MemDir, file: MemFile): FileSystemFileHandle {
  return {
    kind: 'file',
    name: file.name,
    async getFile() {
      return new Blob([file.bytes as BlobPart]) as File
    },
    async createWritable() {
      let pending: Uint8Array<ArrayBufferLike> = new Uint8Array()
      return {
        async write(value: unknown) {
          pending = await toBytes(value)
        },
        async close() {
          file.bytes = pending
          parent.writes++
        },
      }
    },
  } as unknown as FileSystemFileHandle
}

const PAL_ID = 'b71e6905-4422-4f0b-9bc4-a65f23f4c721'
const SANDBOX_ID = '44444444-4444-4444-8444-444444444444'
const LOCAL_ID = '55555555-5555-4555-8555-555555555555'

const manifest = {
  id: 'pal',
  name: 'PAL',
  contentVersion: 23,
  minimumSaveVersion: 12,
  defaultEntryId: 'main',
  content: {
    scenes: 'content/scenes/',
    maps: 'content/maps/index.json',
  },
  assets: { catalog: 'assets/index.json', roles: {} },
  entryPoints: [
    {
      id: 'main',
      label: '主要入口',
      scene: 's001',
      startWorld: { party: [], money: 0, inventory: [] },
    },
  ],
} satisfies CurrentManifest

const sentinel = {
  kind: 'type-pal-editor-pal-development',
  version: 1,
  workspaceId: PAL_ID,
  projectId: 'pal',
} as const

function palFiles(): Record<string, unknown> {
  return {
    [PAL_DEVELOPMENT_SENTINEL_PATH]: sentinel,
    'manifest.json': manifest,
    'assets/index.json': { version: 1, assets: {} },
    'content/scenes/index.json': {
      version: 1,
      scenes: ['s001', 's002'].map((id) => ({
        id,
        name: id,
        path: `content/scenes/${id}.json`,
      })),
    },
    'content/maps/index.json': { version: 1, maps: ['m001', 'm002'] },
  }
}

function sourceFromJson(files: Record<string, unknown>): FileSource {
  return {
    async readJson<T>(path: string) {
      if (!Object.hasOwn(files, path)) throw new DOMException(path, 'NotFoundError')
      return structuredClone(files[path]) as T
    },
    async readText(path: string) {
      return JSON.stringify(await this.readJson(path))
    },
    async readBytes(path: string) {
      return new TextEncoder().encode(await this.readText(path)).buffer
    },
    async urlFor(path: string) {
      return path
    },
  }
}

function dirFromJson(files: Record<string, unknown>, name = 'pal'): MemDir {
  const root = emptyDir(name)
  for (const [path, value] of Object.entries(files)) jsonFile(root, path, value)
  return root
}

describe('workspace persistence policy', () => {
  beforeEach(() => {
    handleStore.load.mockReset().mockResolvedValue(null)
    handleStore.find.mockReset().mockResolvedValue(null)
    handleStore.saveUnderLock.mockReset().mockResolvedValue(undefined)
  })

  test('普通项目首存只接受空目录；未经授权的 performPolicyFixtureWrite 在 FSA mutation 前失败', async () => {
    const workspace = createLocalWorkspaceContext('local', 'save-as', LOCAL_ID)
    const occupied = emptyDir()
    setFile(occupied, 'keep.txt', 'keep')
    await expect(preflightFirstSaveTarget(workspace, dirHandle(occupied))).rejects.toThrow(
      '目标文件夹必须为空',
    )
    expect(occupied.writes).toBe(0)

    await expect(
      performPolicyFixtureWrite({} as AuthorizedWorkspaceTarget, 'forbidden.txt', 'no'),
    ).rejects.toThrow('未经 workspace persistence policy 授权')
    expect(getFile(occupied, 'forbidden.txt')).toBeUndefined()
  })

  test('沙盒先提交最小受限 marker，随后只能由同 workspaceId 的绑定句柄继续写', async () => {
    const root = emptyDir()
    const handle = dirHandle(root)
    const workspace = createSandboxWorkspaceContext('pal', 'ui-samples', SANDBOX_ID)
    await preflightFirstSaveTarget(workspace, handle)
    const target = await authorizeFirstSaveTarget(workspace, handle)

    expect(() => authorizedDirectory(target as unknown as AuthorizedWorkspaceMutation)).toThrow(
      'active workspace mutation',
    )
    await withAuthorizedWorkspaceMutation(target, async (mutation) => {
      expect(authorizedDirectory(mutation)).toBe(handle)
    })
    const marker = JSON.parse(
      new TextDecoder().decode(getFile(root, SANDBOX_WORKSPACE_MARKER_PATH)!.bytes),
    ) as Record<string, unknown>
    expect(marker).toEqual({
      kind: 'type-pal-editor-workspace',
      version: 1,
      mode: 'sandbox',
      workspaceId: SANDBOX_ID,
      projectId: 'pal',
      source: 'ui-samples',
    })
    expect(marker).not.toHaveProperty('persistencePolicy')

    handleStore.load.mockResolvedValue({
      workspaceId: SANDBOX_ID,
      projectId: 'pal',
      mode: 'sandbox',
      source: 'ui-samples',
      handle,
    })
    await expect(authorizeBoundWorkspaceTarget(workspace, handle)).resolves.toBeDefined()
    await expect(
      authorizeBoundWorkspaceTarget(workspace, dirHandle(emptyDir('other'))),
    ).rejects.toThrow('不是当前工作区已绑定的目录')
  })

  test('沙盒授权阶段零写；两个 identity 争用同一空目录时只有一个 marker 能提交', async () => {
    const root = emptyDir('shared-target')
    const handle = dirHandle(root)
    const first = createSandboxWorkspaceContext('pal', 'ui-samples', SANDBOX_ID)
    const second = createSandboxWorkspaceContext(
      'pal',
      'review-copy',
      '88888888-8888-4888-8888-888888888888',
    )
    const firstTarget = await authorizeFirstSaveTarget(first, handle)
    const secondTarget = await authorizeFirstSaveTarget(second, handle)
    expect(root.writes).toBe(0)
    expect(getFile(root, SANDBOX_WORKSPACE_MARKER_PATH)).toBeUndefined()

    const [committed, refused] = await Promise.allSettled([
      withAuthorizedWorkspaceMutation(firstTarget, async () => undefined),
      withAuthorizedWorkspaceMutation(secondTarget, async () => undefined),
    ])
    expect(committed.status).toBe('fulfilled')
    expect(refused).toMatchObject({
      status: 'rejected',
      reason: expect.objectContaining({
        message: '沙盒 workspace marker 与当前工作区 identity 不一致',
      }),
    })
    const sidecarDir = root.children.get('.type-pal')
    expect(sidecarDir?.kind).toBe('directory')
    expect(sidecarDir?.kind === 'directory' ? sidecarDir.writes : -1).toBe(1)
    const marker = JSON.parse(
      new TextDecoder().decode(getFile(root, SANDBOX_WORKSPACE_MARKER_PATH)!.bytes),
    ) as { workspaceId: string }
    expect(marker.workspaceId).toBe(SANDBOX_ID)
  })

  test('授权 capability 不能靠对象展开换目录伪造，bound 也不能由调用方自证', async () => {
    const root = emptyDir('authorized')
    const handle = dirHandle(root)
    const workspace = createLocalWorkspaceContext('local', 'save-as', LOCAL_ID)
    const target = await authorizeFirstSaveTarget(workspace, handle)
    const forged = { ...target, dir: dirHandle(emptyDir('forged')) } as AuthorizedWorkspaceTarget
    await expect(performPolicyFixtureWrite(forged, 'manifest.json', {})).rejects.toThrow(
      '未经 workspace',
    )

    handleStore.load.mockResolvedValue({
      workspaceId: LOCAL_ID,
      projectId: 'local',
      mode: 'local-project',
      source: 'save-as',
      handle: dirHandle(emptyDir('registered-elsewhere')),
    })
    await expect(authorizeBoundWorkspaceTarget(workspace, handle)).rejects.toThrow(
      '不是当前工作区已绑定的目录',
    )
  })

  test('写入完成后的 recent 登记复用同一 active identity lock', async () => {
    const root = emptyDir('registered')
    const handle = dirHandle(root)
    const workspace = createLocalWorkspaceContext('local', 'save-as', LOCAL_ID)
    const target = await authorizeFirstSaveTarget(workspace, handle)

    await withAuthorizedWorkspaceMutation(target, async (mutation) => {
      await performPolicyFixtureWrite(mutation, 'manifest.json', { id: 'local' })
      await registerAuthorizedWorkspaceMutation(mutation, workspace, 'registered')
    })

    expect(handleStore.saveUnderLock).toHaveBeenCalledTimes(1)
    expect(handleStore.saveUnderLock.mock.calls[0]?.slice(1)).toEqual([
      workspace,
      'registered',
      handle,
    ])
  })

  test('一次性 capability 完成后不可重放，并发消费只允许一个写操作进入', async () => {
    const firstRoot = emptyDir('replay')
    const workspace = createLocalWorkspaceContext('local', 'save-as', LOCAL_ID)
    const firstTarget = await authorizeFirstSaveTarget(workspace, dirHandle(firstRoot))
    await performPolicyFixtureWrite(firstTarget, 'first.json', { ok: true })
    await expect(
      performPolicyFixtureWrite(firstTarget, 'replayed.json', { no: true }),
    ).rejects.toThrow('授权已消费或正在使用')
    expect(getFile(firstRoot, 'replayed.json')).toBeUndefined()

    const concurrentRoot = emptyDir('concurrent')
    const concurrentWorkspace = createLocalWorkspaceContext(
      'local',
      'save-as',
      '66666666-6666-4666-8666-666666666666',
    )
    const concurrentTarget = await authorizeFirstSaveTarget(
      concurrentWorkspace,
      dirHandle(concurrentRoot),
    )
    const [write, replay] = await Promise.allSettled([
      performPolicyFixtureWrite(concurrentTarget, 'one.json', 1),
      performPolicyFixtureWrite(concurrentTarget, 'two.json', 2),
    ])
    expect(write.status).toBe('fulfilled')
    expect(replay).toMatchObject({
      status: 'rejected',
      reason: expect.objectContaining({ message: 'workspace 写入授权已消费或正在使用' }),
    })
    expect(getFile(concurrentRoot, 'one.json')?.bytes).toEqual(bytes('1\n'))
    expect(getFile(concurrentRoot, 'two.json')).toBeUndefined()
    expect(concurrentRoot.writes).toBe(1)
  })

  test('普通 HTTP 项目首存部分写入后只允许本会话同一目录续写', async () => {
    const workspace = createLocalWorkspaceContext('local', 'local-directory', LOCAL_ID)
    const root = emptyDir('local-first-save')
    const handle = dirHandle(root)
    const interrupted = await authorizeFirstSaveTarget(workspace, handle)
    await expect(
      withAuthorizedWorkspaceMutation(interrupted, async (mutation) => {
        await performPolicyFixtureWrite(mutation, 'manifest.json', { id: 'local' })
        throw new Error('simulated first-save interruption')
      }),
    ).rejects.toThrow('simulated first-save interruption')

    const retry = await authorizeFirstSaveTarget(workspace, handle, {
      resumesInterruptedAttempt: true,
    })
    await expect(
      performPolicyFixtureWrite(retry, 'content/retry.json', { ok: true }),
    ).resolves.toBeUndefined()

    const unrelated = createLocalWorkspaceContext(
      'local',
      'local-directory',
      '99999999-9999-4999-8999-999999999999',
    )
    await expect(
      authorizeFirstSaveTarget(unrelated, handle, { resumesInterruptedAttempt: true }),
    ).rejects.toThrow('目标文件夹必须为空')
  })

  test('只读预检或未消费授权不会签发 local 首存续写资格', async () => {
    const workspace = createLocalWorkspaceContext(
      'local',
      'local-directory',
      'abababab-abab-4bab-8bab-abababababab',
    )
    const root = emptyDir('selected-but-never-written')
    const handle = dirHandle(root)
    await preflightFirstSaveTarget(workspace, handle)
    await authorizeFirstSaveTarget(workspace, handle)
    setFile(root, 'external.txt', 'not written by this editor')

    await expect(
      authorizeFirstSaveTarget(workspace, handle, { resumesInterruptedAttempt: true }),
    ).rejects.toThrow('目标文件夹必须为空')
    expect(root.writes).toBe(0)
  })

  test('空目录句柄若已属于另一 workspace，新的首存必须在零写时拒绝', async () => {
    const root = emptyDir('cleared-but-still-bound')
    const handle = dirHandle(root)
    handleStore.find.mockResolvedValue({
      workspaceId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      projectId: 'local',
      mode: 'local-project',
      source: 'local-directory',
      handle,
    })
    const workspace = createLocalWorkspaceContext('local', 'local-directory', LOCAL_ID)

    await expect(authorizeFirstSaveTarget(workspace, handle)).rejects.toThrow(
      '已经绑定到另一个 workspace identity',
    )
    expect(root.writes).toBe(0)
  })

  test('PAL workspace 已绑定 A 时，完全相同的副本 B 也必须在首写前零写拒绝', async () => {
    const files = palFiles()
    const context = await createPalDevelopmentWorkspaceContext(sourceFromJson(files), manifest)
    const rootA = dirFromJson(files, 'pal-a')
    const rootB = dirFromJson(files, 'pal-b')
    handleStore.load.mockResolvedValue({
      workspaceId: PAL_ID,
      projectId: 'pal',
      mode: 'pal-development',
      source: 'dev-http',
      handle: dirHandle(rootA),
    })

    await expect(authorizeFirstSaveTarget(context, dirHandle(rootB))).rejects.toThrow(
      '已绑定到另一个目录',
    )
    expect(rootB.writes).toBe(0)
    expect(getFile(rootB, 'content/changed.json')).toBeUndefined()
  })

  test('PAL bound 保存推进会话指纹；外部关键快照漂移后下一笔写入零写拒绝', async () => {
    const files = palFiles()
    const context = await createPalDevelopmentWorkspaceContext(sourceFromJson(files), manifest)
    const root = dirFromJson(files)
    const handle = dirHandle(root)
    const firstTarget = await authorizeFirstSaveTarget(context, handle)
    await performPolicyFixtureWrite(firstTarget, 'content/scenes/index.json', [
      's001',
      's002',
      's003',
    ])

    handleStore.load.mockResolvedValue({
      workspaceId: PAL_ID,
      projectId: 'pal',
      mode: 'pal-development',
      source: 'dev-http',
      handle,
    })
    const bound = await authorizeBoundWorkspaceTarget(context, handle)
    await performPolicyFixtureWrite(bound, 'content/author-note.json', { ok: true })
    const writesBeforeDrift = root.writes

    jsonFile(root, 'content/maps/index.json', { version: 1, maps: ['external-change'] })
    await expect(authorizeBoundWorkspaceTarget(context, handle)).rejects.toThrow(
      '关键快照与本次会话预期不一致',
    )
    expect(root.writes).toBe(writesBeforeDrift)
  })

  test('PAL 自身受控文件部分写入中断可在同句柄重试，夹杂外部漂移仍拒绝', async () => {
    const files = palFiles()
    const context = await createPalDevelopmentWorkspaceContext(sourceFromJson(files), manifest)
    const root = dirFromJson(files)
    const handle = dirHandle(root)
    const interrupted = await authorizeFirstSaveTarget(context, handle)

    await expect(
      withAuthorizedWorkspaceMutation(interrupted, async (mutation) => {
        await performPolicyFixtureWrite(mutation, 'content/scenes/index.json', [
          's001',
          'partial-editor-write',
        ])
        throw new Error('simulated close failure')
      }),
    ).rejects.toThrow('simulated close failure')

    const retry = await authorizeFirstSaveTarget(context, handle, {
      resumesInterruptedAttempt: true,
    })
    await expect(
      performPolicyFixtureWrite(retry, 'content/retry.json', { ok: true }),
    ).resolves.toBeUndefined()

    const driftFiles = palFiles()
    const driftContext = await createPalDevelopmentWorkspaceContext(
      sourceFromJson(driftFiles),
      manifest,
    )
    const driftRoot = dirFromJson(driftFiles, 'pal-with-external-drift')
    const driftHandle = dirHandle(driftRoot)
    const driftTarget = await authorizeFirstSaveTarget(driftContext, driftHandle)
    await expect(
      withAuthorizedWorkspaceMutation(driftTarget, async (mutation) => {
        await performPolicyFixtureWrite(mutation, 'content/scenes/index.json', [
          's001',
          'partial-editor-write',
        ])
        jsonFile(driftRoot, 'content/maps/index.json', {
          version: 1,
          maps: ['external-change'],
        })
        throw new Error('simulated close failure with drift')
      }),
    ).rejects.toThrow('simulated close failure with drift')
    await expect(
      authorizeFirstSaveTarget(driftContext, driftHandle, {
        resumesInterruptedAttempt: true,
      }),
    ).rejects.toThrow('关键快照与本次会话预期不一致')
  })

  test('PAL 写后校验只接受本次编辑器期望状态，不收编回调末尾的外部漂移', async () => {
    const files = palFiles()
    const context = await createPalDevelopmentWorkspaceContext(sourceFromJson(files), manifest)
    const root = dirFromJson(files)
    const handle = dirHandle(root)
    const target = await authorizeFirstSaveTarget(context, handle)

    await expect(
      withAuthorizedWorkspaceMutation(target, async (mutation) => {
        await performPolicyFixtureWrite(mutation, 'content/scenes/index.json', [
          's001',
          'editor-change',
        ])
        await registerAuthorizedWorkspaceMutation(mutation, context, 'pal')
        // Simulate migration/external tooling landing after the editor's first write but before
        // the operation can advance its session precondition.
        jsonFile(root, 'content/maps/index.json', {
          version: 1,
          maps: ['external-change'],
        })
      }),
    ).rejects.toThrow('写入后的关键快照与本次编辑器操作不一致')
    expect(handleStore.saveUnderLock).not.toHaveBeenCalled()

    handleStore.load.mockResolvedValue({
      workspaceId: PAL_ID,
      projectId: 'pal',
      mode: 'pal-development',
      source: 'dev-http',
      handle,
    })
    await expect(authorizeBoundWorkspaceTarget(context, handle)).rejects.toThrow(
      '关键快照与本次会话预期不一致',
    )
  })

  test('PAL 目标 sentinel 在锁内变化时，首写重验保留文件且拒绝创建作者文件', async () => {
    const files = palFiles()
    const context = await createPalDevelopmentWorkspaceContext(sourceFromJson(files), manifest)
    const root = dirFromJson(files)
    const target = await authorizeFirstSaveTarget(context, dirHandle(root))

    const foreignSentinel = { ...sentinel, workspaceId: LOCAL_ID }
    await expect(
      withAuthorizedWorkspaceMutation(target, async (mutation) => {
        // The scope is already verified. A sidecar is not in the author byte baseline.
        jsonFile(root, PAL_DEVELOPMENT_SENTINEL_PATH, foreignSentinel)
        await performPolicyFixtureWrite(mutation, 'content/changed.json', {})
      }),
    ).rejects.toThrow('PAL 开发基线 sentinel 与当前会话不一致')
    expect(root.writes).toBe(0)
    expect(getFile(root, 'content/changed.json')).toBeUndefined()
    const actualSentinel = getFile(root, PAL_DEVELOPMENT_SENTINEL_PATH)?.bytes
    expect(JSON.parse(new TextDecoder().decode(actualSentinel))).toEqual(foreignSentinel)
  })

  test('项目写入和删除都不能覆盖 workspace identity 旁车', async () => {
    const root = emptyDir('local')
    const workspace = createLocalWorkspaceContext('local', 'save-as', LOCAL_ID)
    const target = await authorizeFirstSaveTarget(workspace, dirHandle(root))
    await expect(writeProject(target, { [SANDBOX_WORKSPACE_MARKER_PATH]: {} })).rejects.toThrow(
      '不能覆盖 workspace identity',
    )
    await expect(
      writeProject(
        target,
        { 'manifest.json': {} },
        { removePaths: [PAL_DEVELOPMENT_SENTINEL_PATH] },
      ),
    ).rejects.toThrow('不能覆盖 workspace identity')
    await expect(
      writeProject(
        target,
        { 'manifest.json': {} },
        {
          prevSnapshot: new Map([[SANDBOX_WORKSPACE_MARKER_PATH, 'old']]),
        },
      ),
    ).rejects.toThrow('不能覆盖 workspace identity')
    await expect(writeProject(target, { '.TYPE-PAL/workspace.json': {} })).rejects.toThrow(
      '不能覆盖 workspace identity',
    )
    await expect(
      writeProject(target, { 'manifest.json': {} }, { removePaths: ['.type-pal./workspace.json'] }),
    ).rejects.toThrow('不能覆盖 workspace identity')
    expect(root.writes).toBe(0)
  })

  test('sandbox marker source 必须是严格字符串而非可 String 化值', () => {
    expect(() =>
      parseSandboxWorkspaceMarker({
        kind: 'type-pal-editor-workspace',
        version: 1,
        mode: 'sandbox',
        workspaceId: SANDBOX_ID,
        projectId: 'pal',
        source: ['ui-samples'],
      }),
    ).toThrow('内容无效')
  })

  test('ui_samples 沙盒即使选择完全匹配的 PAL 开发目录也拒绝写入', async () => {
    const root = dirFromJson(palFiles())
    const target = dirHandle(root)
    const sandbox = createSandboxWorkspaceContext('pal', 'ui-samples', SANDBOX_ID)
    await expect(preflightFirstSaveTarget(sandbox, target)).rejects.toThrow(
      '新沙盒只能保存到空文件夹',
    )
    expect(root.writes).toBe(0)
  })

  test('ui_samples 保存独立沙盒并可按 marker 重开，PAL 受控快照保持不变', async () => {
    const sourceFiles = palFiles()
    const palRoot = dirFromJson(sourceFiles, 'pal-source')
    const paths = palFingerprintPaths(manifest)
    const readPalJson = async (path: string): Promise<unknown> => {
      const file = getFile(palRoot, path)
      if (!file) throw new Error(`missing ${path}`)
      return JSON.parse(new TextDecoder().decode(file.bytes)) as unknown
    }
    const before = await fingerprintJsonFiles(paths, readPalJson)

    const sandboxRoot = emptyDir('review-copy')
    const sandboxHandle = dirHandle(sandboxRoot)
    const sandbox = createSandboxWorkspaceContext('pal', 'ui-samples', SANDBOX_ID)
    const target = await authorizeFirstSaveTarget(sandbox, sandboxHandle)
    const sandboxFiles = await buildBlankProject('review-copy')
    sandboxFiles['manifest.json'] = {
      ...(sandboxFiles['manifest.json'] as CurrentManifest),
      id: 'pal',
    }
    await withAuthorizedWorkspaceMutation(target, async (mutation) => {
      await registerAuthorizedWorkspaceMutation(mutation, sandbox, 'review-copy')
      await writeProject(mutation, sandboxFiles)
    })

    const restored = await resolveOpenedWorkspaceContext(sandboxHandle, 'pal', {
      loadTrustedPalContext: async () => {
        throw new Error('sandbox marker must remain authoritative')
      },
    })
    expect(restored).toMatchObject({
      mode: 'sandbox',
      workspaceId: SANDBOX_ID,
      source: 'ui-samples',
    })
    expect(await fingerprintJsonFiles(paths, readPalJson)).toBe(before)
  })

  test('PAL 首存要求可信 sentinel + boot 固定关键快照；数组变化会使二次校验失败', async () => {
    const files = palFiles()
    const context = await createPalDevelopmentWorkspaceContext(sourceFromJson(files), manifest)
    const root = dirFromJson(files)
    await expect(preflightFirstSaveTarget(context, dirHandle(root))).resolves.toBeUndefined()

    jsonFile(root, 'content/scenes/index.json', ['s002', 's001'])
    await expect(authorizeFirstSaveTarget(context, dirHandle(root))).rejects.toThrow(
      '关键快照与本次会话预期不一致',
    )
    expect(root.writes).toBe(0)
  })

  test('Save As 创建新工作区，沙盒仍受限，PAL 副本采用普通本地权限', async () => {
    const sandbox = createSandboxWorkspaceContext('pal', 'ui-samples', SANDBOX_ID)
    const sandboxCopy = createSaveAsWorkspaceContext(sandbox)
    expect(sandboxCopy).toMatchObject({ mode: 'sandbox', source: 'sandbox-copy' })
    expect(sandboxCopy.workspaceId).not.toBe(sandbox.workspaceId)

    const local = createLocalWorkspaceContext('pal', 'local-directory', LOCAL_ID)
    const pal = await createPalDevelopmentWorkspaceContext(sourceFromJson(palFiles()), manifest)
    for (const original of [local, pal]) {
      const copy = createSaveAsWorkspaceContext(original)
      expect(copy).toMatchObject({
        mode: 'local-project',
        projectId: original.projectId,
        source: 'save-as',
        persistencePolicy: 'local-bound',
      })
      expect(copy.workspaceId).not.toBe(original.workspaceId)
      expect(copy.palProof).toBeUndefined()
    }
  })

  test('有效 marker 可在 IDB 清空后权威恢复 sandbox；复制同 identity 到另一目录 fail-closed', async () => {
    const root = emptyDir()
    const sandbox = createSandboxWorkspaceContext('pal', 'ui-samples', SANDBOX_ID)
    await withAuthorizedWorkspaceMutation(
      await authorizeFirstSaveTarget(sandbox, dirHandle(root)),
      async () => undefined,
    )
    const metadata = await inspectWorkspaceMetadata(dirHandle(root))
    const restored = await resolveOpenedWorkspaceContext(dirHandle(root), 'pal', {
      metadata,
      loadTrustedPalContext: async () => {
        throw new Error('sandbox must win')
      },
    })
    expect(restored).toMatchObject({ workspaceId: SANDBOX_ID, mode: 'sandbox' })

    handleStore.load.mockResolvedValue({ handle: dirHandle(emptyDir('original')) })
    await expect(
      resolveOpenedWorkspaceContext(dirHandle(root), 'pal', {
        metadata,
        loadTrustedPalContext: async () => {
          throw new Error('sandbox must win')
        },
      }),
    ).rejects.toThrow('已属于另一个目录')
  })

  test('非法或试图升权的 workspace marker 不得降级为普通本地项目', async () => {
    const root = emptyDir()
    jsonFile(root, SANDBOX_WORKSPACE_MARKER_PATH, {
      kind: 'type-pal-editor-workspace',
      version: 1,
      mode: 'local-project',
      workspaceId: SANDBOX_ID,
      projectId: 'pal',
      source: 'ui-samples',
    })
    await expect(
      resolveOpenedWorkspaceContext(dirHandle(root), 'pal', {
        loadTrustedPalContext: async () => {
          throw new Error('invalid marker must fail first')
        },
      }),
    ).rejects.toThrow('工作区 identity 冲突')
  })

  test('无 marker 的普通目录按 isSameEntry 恢复 workspaceId；受限 IDB 记录缺 marker 时拒绝降级', async () => {
    const root = emptyDir('local')
    const handle = dirHandle(root)
    handleStore.find.mockResolvedValue({
      workspaceId: LOCAL_ID,
      projectId: 'local',
      mode: 'local-project',
      source: 'local-directory',
      handle,
    })
    const restored = await resolveOpenedWorkspaceContext(handle, 'local', {
      loadTrustedPalContext: async () => {
        throw new Error('not pal')
      },
    })
    expect(restored.workspaceId).toBe(LOCAL_ID)

    handleStore.find.mockResolvedValue({
      workspaceId: SANDBOX_ID,
      projectId: 'local',
      mode: 'sandbox',
      source: 'ui-samples',
      handle,
    })
    await expect(
      resolveOpenedWorkspaceContext(handle, 'local', {
        loadTrustedPalContext: async () => {
          throw new Error('not pal')
        },
      }),
    ).rejects.toThrow('marker 缺失')

    handleStore.find.mockResolvedValue({
      workspaceId: LOCAL_ID,
      projectId: 'local',
      mode: 'local-project',
      source: 'dev-http',
      handle,
    })
    await expect(
      resolveOpenedWorkspaceContext(handle, 'local', {
        loadTrustedPalContext: async () => {
          throw new Error('not pal')
        },
      }),
    ).rejects.toThrow('local-project 来源无效')
  })

  test('PAL sentinel 不能单独授予权限；必须由可信 HTTP context 复算目标指纹', async () => {
    const files = palFiles()
    const root = dirFromJson(files)
    const trusted = await createPalDevelopmentWorkspaceContext(sourceFromJson(files), manifest)
    const restored = await resolveOpenedWorkspaceContext(dirHandle(root), 'pal', {
      loadTrustedPalContext: async () => trusted,
    })
    expect(restored).toMatchObject({ mode: 'pal-development', workspaceId: PAL_ID })

    jsonFile(root, 'assets/index.json', { version: 1, assets: { forged: {} } })
    await expect(
      resolveOpenedWorkspaceContext(dirHandle(root), 'pal', {
        loadTrustedPalContext: async () => trusted,
      }),
    ).rejects.toThrow('关键快照与本次会话预期不一致')
  })

  test('force sandbox 打开可信 PAL 也只返回新的未绑定沙盒 authority', async () => {
    const files = palFiles()
    const trusted = await createPalDevelopmentWorkspaceContext(sourceFromJson(files), manifest)
    const context = await resolveOpenedWorkspaceContext(dirHandle(dirFromJson(files)), 'pal', {
      forceSandbox: true,
      loadTrustedPalContext: async () => trusted,
    })
    expect(context).toMatchObject({ mode: 'sandbox', source: 'ui-samples', projectId: 'pal' })
    expect(context.workspaceId).not.toBe(PAL_ID)
  })

  test('force sandbox 重开有效沙盒时保留其 marker identity', async () => {
    const root = emptyDir()
    const sandbox = createSandboxWorkspaceContext('pal', 'ui-samples', SANDBOX_ID)
    await withAuthorizedWorkspaceMutation(
      await authorizeFirstSaveTarget(sandbox, dirHandle(root)),
      async () => undefined,
    )
    const restored = await resolveOpenedWorkspaceContext(dirHandle(root), 'pal', {
      forceSandbox: true,
      loadTrustedPalContext: async () => {
        throw new Error('sandbox marker must win')
      },
    })
    expect(restored).toMatchObject({
      mode: 'sandbox',
      workspaceId: SANDBOX_ID,
      source: 'ui-samples',
    })
  })

  test('recent identity 与目录 marker 不一致时 fail-closed', async () => {
    const root = emptyDir()
    const sandbox = createSandboxWorkspaceContext('pal', 'ui-samples', SANDBOX_ID)
    await withAuthorizedWorkspaceMutation(
      await authorizeFirstSaveTarget(sandbox, dirHandle(root)),
      async () => undefined,
    )
    await expect(
      resolveOpenedWorkspaceContext(dirHandle(root), 'pal', {
        expectedIdentity: {
          workspaceId: LOCAL_ID,
          projectId: 'pal',
          name: 'wrong recent',
          mode: 'local-project',
          source: 'local-directory',
          handle: dirHandle(root),
          updatedAt: 1,
        },
        loadTrustedPalContext: async () => {
          throw new Error('sandbox must win')
        },
      }),
    ).rejects.toThrow('最近项目记录与目录中的 workspace identity 不一致')
  })
})
