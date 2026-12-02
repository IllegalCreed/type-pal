// @vitest-environment jsdom

import { fsaSource, loadAllAuthorScenes, loadCurrentProjectFrom } from '@type-pal/reforge'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest'
import { memoryAuthorDirectory } from '../core/__tests__/author-save-fixture.js'
import { UpdateActorCommand } from '../core/commands.js'
import { EditSession } from '../core/edit-session.js'
import { createEditorAssetReader } from '../core/editor-asset-reader.js'
import type { EditorDerivedData } from '../core/editor-derived-contract.js'
import type {
  EditorDerivedStore,
  EditorDerivedStoreSnapshot,
} from '../core/editor-derived-store.js'
import { toEditorState } from '../core/project-io.js'
import {
  buildProjectReferenceSnapshot,
  createProjectReferenceIndex,
  createProjectReferenceSource,
} from '../core/project-reference.js'
import { ScriptEditSession, UpdateSharedScriptMetadataCommand } from '../core/script-editor.js'
import { buildBlankProject } from '../core/seed.js'
import { stubNodeTestHost } from './__tests__/glm-leaf-workflows/node-bridge.js'
import { ConnectedActorMode, ConnectedDataMode } from './ConnectedEditorPages.js'
import type { DataTab } from './DataMode.js'

const probes = vi.hoisted(() => ({
  actor: vi.fn(),
  data: vi.fn(),
}))

vi.mock('./ActorMode.js', () => ({
  ActorMode: (props: unknown) => {
    probes.actor(props)
    return <div data-testid="actor-mode" />
  },
}))

vi.mock('./DataMode.js', () => ({
  DataMode: (props: unknown) => {
    probes.data(props)
    return <div data-testid="data-mode" />
  },
}))

type ReferenceProbe = {
  referenceIndex?: ReturnType<typeof createProjectReferenceIndex>
  referenceStatus?: string
  projectReferenceIndex?: ReturnType<typeof createProjectReferenceIndex>
  projectReferenceStatus?: string
  script?: { session: ScriptEditSession }
}

async function openAuthorSessions() {
  const files = await buildBlankProject('connector-project')
  files['content/shared-scripts.json'] = { sample: { name: '示例', self: 'none', body: [] } }
  const source = fsaSource(memoryAuthorDirectory(files).dir)
  onTestFinished(() => source.dispose?.())
  const project = await loadCurrentProjectFrom(source)
  const scenes = await loadAllAuthorScenes(project)
  const mainSession = new EditSession(toEditorState(project, scenes, {}, {}, []))
  const scriptSession = new ScriptEditSession({
    scenes,
    items: project.authorContent.items,
    sharedScripts: project.authorContent.sharedScripts,
  })
  return {
    mainSession,
    scriptSession,
    assetBase: project.assetBase,
    assetReader: createEditorAssetReader(source, () => mainSession.getState()),
  }
}

function derivedData(referenceCount: number): EditorDerivedData {
  return {
    statusIssues: [],
    projectIssues: [],
    projectReferences: buildProjectReferenceSnapshot(
      Array.from({ length: referenceCount }, (_, index) => ({
        target: { kind: 'actor' as const, id: 'hero' },
        source: createProjectReferenceSource(
          { kind: 'project-part' as const, id: `source-${index}` },
          `来源 ${index}`,
        ),
        relation: { kind: 'actor-use' as const, use: 'entry-point-party' as const },
        where: `source[${index}]`,
        locator: { kind: 'unavailable' as const, reason: '测试只读来源' },
        deletePolicy: 'block' as const,
      })),
    ),
    assetDiagnostics: [],
  }
}

function controlledDerivedStore(initial: EditorDerivedStoreSnapshot): EditorDerivedStore & {
  publish: (snapshot: EditorDerivedStoreSnapshot) => void
} {
  let snapshot = initial
  const listeners = new Set<() => void>()
  return {
    start: () => () => {},
    retry: () => {},
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getSnapshot: () => snapshot,
    publish: (next) => {
      snapshot = next
      for (const listener of listeners) listener()
    },
  }
}

describe('ConnectedEditorPages reference snapshots', () => {
  let host: HTMLDivElement
  let root: Root
  const frames = new Map<number, FrameRequestCallback>()

  beforeEach(async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    await stubNodeTestHost()
    let frame = 0
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      const id = ++frame
      frames.set(id, callback)
      return id
    })
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
    probes.actor.mockClear()
    probes.data.mockClear()
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
  })

  afterEach(async () => {
    try {
      await act(async () => root.unmount())
      expect(frames.size).toBe(0)
    } finally {
      frames.clear()
      host.remove()
      vi.unstubAllGlobals()
    }
  })

  const flush = async (): Promise<void> =>
    act(async () => {
      const ready = [...frames.values()]
      frames.clear()
      for (const callback of ready) callback(performance.now())
    })

  test('store-only publish refreshes both connectors and session revisions fail closed until caught up', async () => {
    const { mainSession, scriptSession, assetBase, assetReader } = await openAuthorSessions()
    const store = controlledDerivedStore({
      status: 'current',
      revision: { mainHistoryVersion: 0, scriptHistoryVersion: 0 },
      data: derivedData(1),
    })
    const currentIndex = () => createProjectReferenceIndex(derivedData(0).projectReferences)

    const render = async (tab: DataTab) =>
      act(async () =>
        root.render(
          <>
            <ConnectedActorMode
              derivedStore={store}
              scriptSession={scriptSession}
              session={mainSession}
              assetBase={assetBase}
              assetReader={assetReader}
              getCurrentReferenceIndex={currentIndex}
            />
            <ConnectedDataMode
              playIdentity={{
                projectId: 'connector-project',
                workspaceId: '11111111-1111-4111-8111-111111111111',
                source: 'http',
              }}
              derivedStore={store}
              scriptSession={scriptSession}
              session={mainSession}
              tab={tab}
              tabBar={null}
              assetBase={assetBase}
              assetReader={assetReader}
              audioResolver={assetReader}
              getCurrentProjectReferenceIndex={currentIndex}
              onOpenProjectReference={() => {}}
            />
          </>,
        ),
      )
    await render('skill')

    const latestActor = () => probes.actor.mock.calls.at(-1)?.[0] as ReferenceProbe
    const latestData = () => probes.data.mock.calls.at(-1)?.[0] as ReferenceProbe
    const actorReferences = () =>
      latestActor().referenceIndex?.referencesTo({ kind: 'actor', id: 'hero' }).length
    const dataReferences = () =>
      latestData().projectReferenceIndex?.referencesTo({ kind: 'actor', id: 'hero' }).length
    expect([latestActor().referenceStatus, actorReferences()]).toEqual(['current', 1])
    expect([latestData().projectReferenceStatus, dataReferences()]).toEqual(['current', 1])
    expect(latestData().script).toBeUndefined()

    await act(async () => {
      store.publish({
        status: 'current',
        revision: { mainHistoryVersion: 0, scriptHistoryVersion: 0 },
        data: derivedData(2),
      })
    })
    expect([actorReferences(), dataReferences()]).toEqual([1, 1])
    await flush()
    expect([actorReferences(), dataReferences()]).toEqual([2, 2])

    await act(async () => {
      mainSession.dispatch(new UpdateActorCommand('hero', { name: 'actor.hero.updated' }))
    })
    expect([latestActor().referenceStatus, latestData().projectReferenceStatus]).toEqual([
      'stale',
      'stale',
    ])

    await act(async () => {
      store.publish({
        status: 'current',
        revision: { mainHistoryVersion: 1, scriptHistoryVersion: 0 },
        data: derivedData(3),
      })
    })
    await flush()
    expect([latestActor().referenceStatus, actorReferences()]).toEqual(['current', 3])
    expect([latestData().projectReferenceStatus, dataReferences()]).toEqual(['current', 3])

    await act(async () => {
      scriptSession.dispatch(new UpdateSharedScriptMetadataCommand('sample', { name: '已修改' }))
    })
    expect([latestActor().referenceStatus, latestData().projectReferenceStatus]).toEqual([
      'stale',
      'stale',
    ])

    await act(async () => {
      store.publish({
        status: 'current',
        revision: { mainHistoryVersion: 1, scriptHistoryVersion: 1 },
        data: derivedData(4),
      })
    })
    await flush()
    expect([latestActor().referenceStatus, actorReferences()]).toEqual(['current', 4])
    expect([latestData().projectReferenceStatus, dataReferences()]).toEqual(['current', 4])

    await render('shop')
    expect(latestData().script?.session).toBe(scriptSession)
    await act(async () => {
      store.publish({
        status: 'checking',
        targetRevision: { mainHistoryVersion: 1, scriptHistoryVersion: 1 },
      })
    })
    await act(async () => root.render(null))
    expect(frames.size).toBe(0)
  })
})
