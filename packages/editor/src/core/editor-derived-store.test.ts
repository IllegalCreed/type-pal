import * as content from '@type-pal/content'
import { afterEach, describe, expect, onTestFinished, test, vi } from 'vitest'
import { createCatalogTestState } from '../__tests__/catalog-project-fixture.js'
import {
  coldWorkerData,
  flushRefresh,
  ManualWorker,
} from './__tests__/editor-derived-worker-test-port.js'
import { RenameProjectCommand } from './commands.js'
import { EditSession } from './edit-session.js'
import * as assetReferences from './editor-asset-references.js'
import { createEditorDerivedWorkerRuntime } from './editor-derived-core.js'
import {
  createEditorDerivedStore,
  editorDiagnosticState,
  effectiveEditorDerivedStatus,
} from './editor-derived-store.js'
import * as entityReferences from './entity-address-references.js'
import * as diagnostics from './project-diagnostics.js'
import {
  type ScriptEditorState,
  ScriptEditSession,
  UpdateSharedScriptMetadataCommand,
} from './script-editor.js'
import * as projection from './script-editor-projection.js'

afterEach(() => vi.restoreAllMocks())

function emptyCanonicalScripts(): ScriptEditorState {
  return { scenes: [], items: [], sharedScripts: {} }
}

describe('editor derived worker store', () => {
  test('initializes without maps or blobs and incrementally patches metadata', async () => {
    const main = new EditSession(createCatalogTestState())
    const script = new ScriptEditSession(emptyCanonicalScripts())
    const worker = new ManualWorker()
    const runtime = createEditorDerivedWorkerRuntime()
    const store = createEditorDerivedStore({
      mainSession: main,
      scriptSession: script,
      workerFactory: () => worker,
    })
    const stop = store.start()

    const init = worker.requests[0]!
    expect(init.kind).toBe('init')
    if (init.kind !== 'init') throw new Error('expected init')
    expect(init.input.state).not.toHaveProperty('maps')
    expect(init.input.state).not.toHaveProperty('assetBlobs')
    expect(init.input.state).not.toHaveProperty('tilesetBlobs')
    worker.reply(runtime.handle(init))
    expect(store.getSnapshot().status).toBe('current')

    main.dispatch(new RenameProjectCommand('新的项目名'))
    await flushRefresh()
    expect(store.getSnapshot().status).toBe('stale')
    const patch = worker.requests[1]!
    expect(patch.kind).toBe('patch')
    if (patch.kind !== 'patch') throw new Error('expected patch')
    expect(Object.keys(patch.main.replace)).toEqual(['manifest'])
    expect(patch.main.scenes).toBeUndefined()
    expect(patch.main.items).toBeUndefined()
    expect(patch.script).toEqual({})
    worker.reply(runtime.handle(patch))
    expect(store.getSnapshot()).toMatchObject({
      status: 'current',
      revision: { mainHistoryVersion: 1, scriptHistoryVersion: 0 },
    })
    stop()
  })

  test('runs no global scanner synchronously for a metadata commit', async () => {
    const scanners = {
      validateReferences: vi.spyOn(content, 'validateReferences'),
      projectCurrentAuthorReferenceSlices: vi.spyOn(
        projection,
        'projectCurrentAuthorReferenceSlices',
      ),
      mergeEditorProjectionWithCurrentAuthorState: vi.spyOn(
        projection,
        'mergeEditorProjectionWithCurrentAuthorState',
      ),
      collectEntityAddressReferences: vi.spyOn(entityReferences, 'collectEntityAddressReferences'),
      collectProjectIssues: vi.spyOn(diagnostics, 'collectProjectIssues'),
      collectEditorAssetReferences: vi.spyOn(assetReferences, 'collectEditorAssetReferences'),
    }
    const main = new EditSession(createCatalogTestState())
    const script = new ScriptEditSession(emptyCanonicalScripts())
    const worker = new ManualWorker()
    const runtime = createEditorDerivedWorkerRuntime()
    const store = createEditorDerivedStore({
      mainSession: main,
      scriptSession: script,
      workerFactory: () => worker,
    })
    const stop = store.start()
    worker.reply(runtime.handle(worker.requests[0]!))
    for (const scanner of Object.values(scanners)) scanner.mockClear()

    main.dispatch(new RenameProjectCommand('只改元数据'))
    await flushRefresh()
    expect(worker.requests[1]?.kind).toBe('patch')
    for (const [name, scanner] of Object.entries(scanners))
      expect(scanner, name).toHaveBeenCalledTimes(0)

    stop()
  })

  test('discards an old result, coalesces to latest revision and fails closed', async () => {
    const main = new EditSession(createCatalogTestState())
    const script = new ScriptEditSession(emptyCanonicalScripts())
    const worker = new ManualWorker()
    const runtime = createEditorDerivedWorkerRuntime()
    const store = createEditorDerivedStore({
      mainSession: main,
      scriptSession: script,
      workerFactory: () => worker,
    })
    onTestFinished(store.start())
    worker.reply(runtime.handle(worker.requests[0]!))

    main.dispatch(new RenameProjectCommand('第一版'))
    await flushRefresh()
    const firstPatch = worker.requests[1]!
    main.dispatch(new RenameProjectCommand('第二版'))
    await flushRefresh()
    expect(worker.requests).toHaveLength(2)

    worker.reply(runtime.handle(firstPatch))
    expect(store.getSnapshot()).toMatchObject({
      status: 'stale',
      targetRevision: { mainHistoryVersion: 2, scriptHistoryVersion: 0 },
    })
    expect(worker.requests).toHaveLength(3)
    const latest = worker.requests[2]!
    worker.reply(runtime.handle(latest))
    expect(store.getSnapshot()).toMatchObject({
      status: 'current',
      revision: { mainHistoryVersion: 2, scriptHistoryVersion: 0 },
    })

    main.dispatch(new RenameProjectCommand('第三版'))
    await flushRefresh()
    const failingRequest = worker.requests[3]!
    worker.reply({
      kind: 'failed',
      epoch: failingRequest.epoch,
      jobId: failingRequest.jobId,
      revision: failingRequest.revision,
      message: 'worker boom',
    })
    expect(store.getSnapshot()).toMatchObject({
      status: 'failed',
      message: 'worker boom',
      lastKnown: { revision: { mainHistoryVersion: 2, scriptHistoryVersion: 0 } },
    })
  })

  test('restarts from the latest revision after stale/current failures and ignores the old worker', async () => {
    const main = new EditSession(createCatalogTestState())
    const script = new ScriptEditSession(emptyCanonicalScripts())
    const workers: ManualWorker[] = []
    const runtime = createEditorDerivedWorkerRuntime()
    const store = createEditorDerivedStore({
      mainSession: main,
      scriptSession: script,
      workerFactory: () => {
        const worker = new ManualWorker()
        workers.push(worker)
        return worker
      },
    })
    onTestFinished(store.start())
    const first = workers[0]!
    first.reply(runtime.handle(first.requests[0]!))
    const listener = vi.fn()
    store.subscribe(listener)

    main.dispatch(new RenameProjectCommand('第一版'))
    await flushRefresh()
    const staleRequest = first.requests[1]!
    main.dispatch(new RenameProjectCommand('第二版'))
    await flushRefresh()
    listener.mockClear()
    first.reply({
      kind: 'failed',
      epoch: staleRequest.epoch,
      jobId: staleRequest.jobId,
      revision: staleRequest.revision,
      message: 'stale boom',
    })
    expect(listener).toHaveBeenCalledTimes(1)
    expect(first.terminated).toBe(true)
    expect(workers).toHaveLength(2)
    const second = workers[1]!
    expect(second.requests[0]).toMatchObject({
      kind: 'init',
      revision: { mainHistoryVersion: 2, scriptHistoryVersion: 0 },
    })
    expect(store.getSnapshot()).toMatchObject({
      status: 'stale',
      lastKnown: { revision: { mainHistoryVersion: 0, scriptHistoryVersion: 0 } },
    })
    first.onerror?.({ message: 'late old-worker error' })
    expect(store.getSnapshot().status).toBe('stale')
    second.reply(runtime.handle(second.requests[0]!))
    expect(store.getSnapshot()).toMatchObject({
      status: 'current',
      revision: { mainHistoryVersion: 2, scriptHistoryVersion: 0 },
    })

    main.dispatch(new RenameProjectCommand('第三版'))
    await flushRefresh()
    const currentFailure = second.requests[1]!
    second.reply({
      kind: 'failed',
      epoch: currentFailure.epoch,
      jobId: currentFailure.jobId,
      revision: currentFailure.revision,
      message: 'current boom',
    })
    expect(store.getSnapshot()).toMatchObject({ status: 'failed', message: 'current boom' })

    listener.mockClear()
    main.dispatch(new RenameProjectCommand('第四版'))
    await flushRefresh()
    expect(listener).toHaveBeenCalledTimes(1)
    expect(workers).toHaveLength(3)
    const third = workers[2]!
    expect(third.requests[0]).toMatchObject({
      kind: 'init',
      revision: { mainHistoryVersion: 4, scriptHistoryVersion: 0 },
    })
    expect(store.getSnapshot()).toMatchObject({
      status: 'stale',
      lastKnown: { revision: { mainHistoryVersion: 2, scriptHistoryVersion: 0 } },
    })
    third.reply(runtime.handle(third.requests[0]!))
    expect(store.getSnapshot()).toMatchObject({
      status: 'current',
      revision: { mainHistoryVersion: 4, scriptHistoryVersion: 0 },
    })
  })

  test('preserves last-known data while retrying a failed current revision', () => {
    const main = new EditSession(createCatalogTestState())
    const script = new ScriptEditSession(emptyCanonicalScripts())
    const workers: ManualWorker[] = []
    const runtime = createEditorDerivedWorkerRuntime()
    const store = createEditorDerivedStore({
      mainSession: main,
      scriptSession: script,
      workerFactory: () => {
        const worker = new ManualWorker()
        workers.push(worker)
        return worker
      },
    })
    onTestFinished(store.start())
    const first = workers[0]!
    first.reply(runtime.handle(first.requests[0]!))
    const lastKnown = store.getSnapshot()
    if (lastKnown.status !== 'current') throw new Error('expected current snapshot')
    first.onerror?.({ message: 'worker crashed' })
    expect(store.getSnapshot().status).toBe('failed')
    first.reply(runtime.handle(first.requests[0]!))
    expect(store.getSnapshot()).toMatchObject({ status: 'failed', message: 'worker crashed' })

    store.retry()
    expect(workers).toHaveLength(2)
    expect(store.getSnapshot()).toEqual({
      status: 'stale',
      targetRevision: lastKnown.revision,
      lastKnown: { revision: lastKnown.revision, data: lastKnown.data },
    })
    first.reply(runtime.handle(first.requests[0]!))
    expect(store.getSnapshot()).toEqual({
      status: 'stale',
      targetRevision: lastKnown.revision,
      lastKnown: { revision: lastKnown.revision, data: lastKnown.data },
    })
  })

  test('derives display status from the exact current revision', () => {
    const oldRevision = { mainHistoryVersion: 1, scriptHistoryVersion: 2 }
    const currentRevision = { mainHistoryVersion: 2, scriptHistoryVersion: 2 }
    const data = coldWorkerData(createCatalogTestState(), emptyCanonicalScripts())
    const lastKnown = { revision: oldRevision, data }

    expect(
      effectiveEditorDerivedStatus(
        { status: 'failed', targetRevision: oldRevision, message: 'old failure' },
        currentRevision,
      ),
    ).toBe('checking')
    expect(
      effectiveEditorDerivedStatus(
        { status: 'failed', targetRevision: oldRevision, message: 'old failure', lastKnown },
        currentRevision,
      ),
    ).toBe('stale')
    expect(
      effectiveEditorDerivedStatus(
        { status: 'current', revision: oldRevision, data },
        currentRevision,
      ),
    ).toBe('stale')
    expect(
      effectiveEditorDerivedStatus(
        { status: 'failed', targetRevision: currentRevision, message: 'current failure' },
        currentRevision,
      ),
    ).toBe('failed')
  })

  test('stop cancels a queued refresh and ignores late worker events', async () => {
    const main = new EditSession(createCatalogTestState())
    const script = new ScriptEditSession(emptyCanonicalScripts())
    const workers: ManualWorker[] = []
    const runtime = createEditorDerivedWorkerRuntime()
    const store = createEditorDerivedStore({
      mainSession: main,
      scriptSession: script,
      workerFactory: () => {
        const worker = new ManualWorker()
        workers.push(worker)
        return worker
      },
    })
    const stop = store.start()
    const worker = workers[0]!
    const initRequest = worker.requests[0]!
    worker.reply(runtime.handle(initRequest))
    const beforeStop = store.getSnapshot()
    const listener = vi.fn()
    store.subscribe(listener)

    main.dispatch(new RenameProjectCommand('停止后不再刷新'))
    stop()
    listener.mockClear()
    await flushRefresh()
    expect(workers).toHaveLength(1)
    expect(worker.requests).toHaveLength(1)
    worker.onerror?.({ message: 'late error' })
    worker.reply(runtime.handle(initRequest))
    expect(listener).not.toHaveBeenCalled()
    expect(store.getSnapshot()).toBe(beforeStop)
  })

  test('encodes deletion of an optional diagnostic slice and matches a cold full scan', async () => {
    const initial = createCatalogTestState()
    initial.worldVariables = {
      temporary: { kind: 'flag', name: '临时', description: '', initial: false },
    }
    const main = new EditSession(initial)
    const script = new ScriptEditSession(emptyCanonicalScripts())
    const worker = new ManualWorker()
    const runtime = createEditorDerivedWorkerRuntime()
    const store = createEditorDerivedStore({
      mainSession: main,
      scriptSession: script,
      workerFactory: () => worker,
    })
    onTestFinished(store.start())
    worker.reply(runtime.handle(worker.requests[0]!))
    main.dispatch({
      label: '删除可选变量切片',
      apply: (state) => {
        const next = { ...state }
        delete next.worldVariables
        return next
      },
      invert: () => initial,
    })
    await flushRefresh()
    const request = worker.requests[1]!
    expect(request).toMatchObject({ kind: 'patch', main: { removeKeys: ['worldVariables'] } })
    const reply = runtime.handle(request)
    if (reply.kind !== 'ready') throw new Error(reply.message)
    expect(reply.data).toEqual(coldWorkerData(main.getState(), script.getStateSnapshot()))
    worker.reply(reply)
    expect(store.getSnapshot().status).toBe('current')
  })

  test('publishes only the affected canonical record after script edits', async () => {
    const main = new EditSession(createCatalogTestState())
    const script = new ScriptEditSession({
      scenes: [],
      items: [],
      sharedScripts: {
        first: { name: '第一段', self: 'none', body: [] },
        second: { name: '第二段', self: 'none', body: [] },
      },
    })
    const worker = new ManualWorker()
    const runtime = createEditorDerivedWorkerRuntime()
    const store = createEditorDerivedStore({
      mainSession: main,
      scriptSession: script,
      workerFactory: () => worker,
    })
    onTestFinished(store.start())
    worker.reply(runtime.handle(worker.requests[0]!))

    script.dispatch(new UpdateSharedScriptMetadataCommand('second', { name: '第二段（改）' }))
    await flushRefresh()
    const patch = worker.requests[1]!
    expect(patch.kind).toBe('patch')
    if (patch.kind !== 'patch') throw new Error('expected patch')
    expect(patch.main).toEqual({ replace: {} })
    expect(patch.script.scenes).toBeUndefined()
    expect(patch.script.items).toBeUndefined()
    expect(patch.script.sharedScripts?.keys).toEqual(['first', 'second'])
    expect(Object.keys(patch.script.sharedScripts?.upserts ?? {})).toEqual(['second'])
    worker.reply(runtime.handle(patch))
    expect(store.getSnapshot()).toMatchObject({
      status: 'current',
      revision: { mainHistoryVersion: 0, scriptHistoryVersion: 1 },
    })
  })

  test('diagnostic state helper never exposes binary or map working sets', () => {
    const diagnostic = editorDiagnosticState(createCatalogTestState())
    expect(structuredClone(diagnostic)).toEqual(diagnostic)
    expect(diagnostic).not.toHaveProperty('maps')
    expect(diagnostic).not.toHaveProperty('assetBlobs')
    expect(diagnostic).not.toHaveProperty('tilesetBlobs')
  })
})
