import type { AuthorSceneDef } from '@type-pal/content'
import { describe, expect, onTestFinished, test } from 'vitest'
import { createCatalogTestState } from '../__tests__/catalog-project-fixture.js'
import {
  coldWorkerData,
  flushRefresh,
  ManualWorker,
} from './__tests__/editor-derived-worker-test-port.js'
import { RenameProjectCommand } from './commands.js'
import { type Command, EditSession } from './edit-session.js'
import type { EditorDerivedData } from './editor-derived-contract.js'
import { createEditorDerivedWorkerRuntime } from './editor-derived-core.js'
import { createEditorDerivedStore, editorDiagnosticState } from './editor-derived-store.js'
import { assertProjectSaveValid, collectEditorDiagnosticsSnapshot } from './project-diagnostics.js'
import {
  AddSharedScriptCommand,
  type ScriptEditorState,
  ScriptEditSession,
} from './script-editor.js'
import { mergeEditorProjectionWithCurrentAuthorState } from './script-editor-projection.js'

function fixture(): {
  state: ReturnType<typeof createCatalogTestState>
  canonical: ScriptEditorState
} {
  const state = createCatalogTestState()
  const scenes = [
    {
      id: 's001',
      mapId: 'map-001',
      entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
      entities: [
        {
          id: 'entity-ok',
          sprite: 'sprite-ok',
          pos: { col: 0, row: 0, height: 0 },
          facing: 'down',
        },
      ],
    },
  ] satisfies AuthorSceneDef[]
  state.scenes = structuredClone(scenes)
  state.mapIndex = {
    version: 1,
    maps: [{ id: 'map-001', name: '测试地图', path: 'content/maps/map-001.json' }],
  }
  state.sprites = [
    {
      id: 'sprite-ok',
      asset: 'sprite.ok',
      label: '测试精灵',
      layout: { kind: 'directional', framesPerDir: 3 },
    },
  ]
  state.assetCatalog = {
    version: 1,
    assets: {
      'video.ok': {
        kind: 'video',
        path: 'assets/authored/video/ok.mp4',
        mediaType: 'video/mp4',
        bytes: 1,
        sha256: 'a'.repeat(64),
        origin: { kind: 'authored' },
      },
      'sprite.ok': {
        kind: 'sprite',
        path: 'assets/generated/sprites/ok.rle',
        mediaType: 'application/vnd.type-pal.rle',
        bytes: 1,
        sha256: 'b'.repeat(64),
        origin: { kind: 'generated' },
      },
    },
  }
  state.worldVariables = {}
  return {
    state,
    canonical: {
      scenes: structuredClone(scenes),
      items: [],
      sharedScripts: {},
    },
  }
}

const diagnosticCases = [
  {
    name: 'invalid asset reference',
    invalid: (state: ReturnType<typeof createCatalogTestState>) => {
      state.manifest.entryPoints[0]!.introVideo = 'video.missing'
    },
    valid: (state: ReturnType<typeof createCatalogTestState>) => {
      state.manifest.entryPoints[0]!.introVideo = 'video.ok'
    },
    matches: (issue: { path: string }) => issue.path === 'entryPoints[0].introVideo',
    saveError: /保存前资源引用校验失败/,
  },
  {
    name: 'invalid startWorld seed',
    invalid: (state: ReturnType<typeof createCatalogTestState>) => {
      state.manifest.entryPoints[0]!.startWorld.seedStats = { hero: { hp: -1 } }
    },
    valid: (state: ReturnType<typeof createCatalogTestState>) => {
      state.manifest.entryPoints[0]!.startWorld.seedStats = { hero: { hp: 1 } }
    },
    matches: (issue: { path: string }) => issue.path.includes('seedStats.hero.hp'),
    saveError: /保存前开局数据校验失败/,
  },
  {
    name: 'dangling entity address',
    invalid: (_state: ReturnType<typeof createCatalogTestState>, script: ScriptEditorState) => {
      script.sharedScripts.bad = {
        name: 'bad',
        self: 'none',
        body: [
          {
            kind: 'setEntityState',
            target: { scene: 's001', entity: 'entity-missing' },
            state: 1,
          },
        ],
      }
    },
    valid: (_state: ReturnType<typeof createCatalogTestState>, script: ScriptEditorState) => {
      script.sharedScripts.good = {
        name: 'good',
        self: 'none',
        body: [
          {
            kind: 'setEntityState',
            target: { scene: 's001', entity: 'entity-ok' },
            state: 1,
          },
        ],
      }
    },
    matches: (issue: { message: string }) => issue.message.includes('entity-missing'),
    saveError: /保存前实体引用校验失败/,
  },
  {
    name: 'missing canonical shared script',
    invalid: (_state: ReturnType<typeof createCatalogTestState>, script: ScriptEditorState) => {
      script.sharedScripts.bad = {
        name: 'bad',
        self: 'none',
        body: [{ kind: 'callScript', script: 'shared/missing' }],
      }
    },
    valid: (_state: ReturnType<typeof createCatalogTestState>, script: ScriptEditorState) => {
      script.sharedScripts.target = { name: 'target', self: 'none', body: [] }
      script.sharedScripts.good = {
        name: 'good',
        self: 'none',
        body: [{ kind: 'callScript', script: 'target' }],
      }
    },
    matches: (issue: { message: string }) => issue.message.includes('shared/missing'),
    saveError: /保存前脚本引用校验失败.*shared\/missing/,
  },
  {
    name: 'undeclared world variable',
    invalid: (_state: ReturnType<typeof createCatalogTestState>, script: ScriptEditorState) => {
      script.sharedScripts.bad = {
        name: 'bad',
        self: 'none',
        body: [{ kind: 'setFlag', flag: 'quest.open', value: true }],
      }
    },
    valid: (state: ReturnType<typeof createCatalogTestState>, script: ScriptEditorState) => {
      state.worldVariables = {
        'quest.open': { kind: 'flag', name: '任务开启', description: '', initial: false },
      }
      script.sharedScripts.good = {
        name: 'good',
        self: 'none',
        body: [{ kind: 'setFlag', flag: 'quest.open', value: true }],
      }
    },
    matches: (issue: { message: string }) => issue.message.includes('quest.open'),
    saveError: /保存前世界变量校验失败/,
  },
] as const

function synchronousData(
  state: ReturnType<typeof createCatalogTestState>,
  script: ScriptEditorState,
): EditorDerivedData {
  const shell = {
    ...editorDiagnosticState(state),
    maps: {},
    assetBlobs: {},
    tilesetBlobs: {},
  }
  const snapshot = collectEditorDiagnosticsSnapshot(shell, script)
  return {
    statusIssues: snapshot.statusIssues,
    projectIssues: snapshot.projectIssues,
    projectReferences: snapshot.projectReferences,
    assetDiagnostics: snapshot.assetDiagnostics,
  }
}

describe('derived diagnostics and author save admission', () => {
  test('keeps the current-state save validator authoritative while the worker snapshot is stale', async () => {
    const source = fixture()
    const main = new EditSession(source.state)
    const script = new ScriptEditSession(source.canonical)
    const worker = new ManualWorker()
    const runtime = createEditorDerivedWorkerRuntime()
    const store = createEditorDerivedStore({
      mainSession: main,
      scriptSession: script,
      workerFactory: () => worker,
    })
    onTestFinished(store.start())
    worker.reply(runtime.handle(worker.requests[0]!))
    expect(store.getSnapshot().status).toBe('current')

    const duplicateEntry: Command = {
      label: '制造重复入口测试态',
      apply: (state) => ({
        ...state,
        manifest: {
          ...state.manifest,
          defaultEntryId: 'duplicate',
          entryPoints: [
            {
              id: 'duplicate',
              label: '入口 A',
              scene: 's001',
              startWorld: { party: [], money: 0, inventory: [] },
            },
            {
              id: 'duplicate',
              label: '入口 B',
              scene: 's001',
              startWorld: { party: [], money: 0, inventory: [] },
            },
          ],
        },
      }),
      invert: () => source.state,
    }
    main.dispatch(duplicateEntry)
    await flushRefresh()
    expect(store.getSnapshot()).toMatchObject({
      status: 'stale',
      lastKnown: { revision: { mainHistoryVersion: 0, scriptHistoryVersion: 0 } },
      targetRevision: { mainHistoryVersion: 1, scriptHistoryVersion: 0 },
    })
    expect(() => assertProjectSaveValid(main.getState())).toThrow(/重复/)
  })

  test.each(diagnosticCases)('stale worker cannot authorize save for $name', async ({
    invalid,
    saveError,
  }) => {
    const current = fixture()
    const broken = fixture()
    current.state.manifest.content.worldVariables = 'content/world-variables.json'
    broken.state.manifest.content.worldVariables = 'content/world-variables.json'
    invalid(broken.state, broken.canonical)
    const main = new EditSession(current.state)
    const script = new ScriptEditSession(current.canonical)
    const worker = new ManualWorker()
    const runtime = createEditorDerivedWorkerRuntime()
    const store = createEditorDerivedStore({
      mainSession: main,
      scriptSession: script,
      workerFactory: () => worker,
    })
    onTestFinished(store.start())
    worker.reply(runtime.handle(worker.requests[0]!))
    expect(store.getSnapshot().status).toBe('current')
    expect(() =>
      assertProjectSaveValid(
        mergeEditorProjectionWithCurrentAuthorState(script.getStateSnapshot(), main.getState()),
      ),
    ).not.toThrow()

    const beforeMain = main.getState()
    main.dispatch({
      label: '注入保存门非法 main fixture',
      apply: () => broken.state,
      invert: () => beforeMain,
    })
    const beforeScript = script.getStateSnapshot()
    script.dispatch({
      label: '注入保存门非法 canonical fixture',
      affectedRecords: { all: true },
      apply: () => broken.canonical,
      invert: () => beforeScript,
    })
    await flushRefresh()
    expect(store.getSnapshot()).toMatchObject({
      status: 'stale',
      targetRevision: { mainHistoryVersion: 1, scriptHistoryVersion: 1 },
    })
    expect(() =>
      assertProjectSaveValid(
        mergeEditorProjectionWithCurrentAuthorState(script.getStateSnapshot(), main.getState()),
      ),
    ).toThrow(saveError)
  })

  test.each(
    diagnosticCases,
  )('worker/sync differential covers $name positive and negative fixtures', ({
    invalid,
    valid,
    matches,
  }) => {
    const broken = fixture()
    invalid(broken.state, broken.canonical)
    const workerBroken = coldWorkerData(broken.state, broken.canonical)
    expect(workerBroken).toEqual(synchronousData(broken.state, broken.canonical))
    expect(workerBroken.statusIssues.some(matches)).toBe(true)

    const healthy = fixture()
    valid(healthy.state, healthy.canonical)
    const workerHealthy = coldWorkerData(healthy.state, healthy.canonical)
    expect(workerHealthy).toEqual(synchronousData(healthy.state, healthy.canonical))
    expect(workerHealthy.statusIssues.some(matches)).toBe(false)
  })

  test('20 seeded random mutations from one base keep patches equal to cold worker and sync', async () => {
    let seed = 0x1
    const random = (): number => {
      seed += 0x6d2b79f5
      let value = seed
      value = Math.imul(value ^ (value >>> 15), value | 1)
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
      return ((value ^ (value >>> 14)) >>> 0) / 0x1_0000_0000
    }
    const lanes = ['manifest', 'scene', 'item', 'world-variable', 'shared-script'] as const
    const visited = new Set<(typeof lanes)[number]>()

    for (let round = 1; round <= 20; round += 1) {
      const current = fixture()
      const main = new EditSession(current.state)
      const script = new ScriptEditSession(current.canonical)
      const worker = new ManualWorker()
      const runtime = createEditorDerivedWorkerRuntime()
      const store = createEditorDerivedStore({
        mainSession: main,
        scriptSession: script,
        workerFactory: () => worker,
      })
      const stop = store.start()
      onTestFinished(stop)
      worker.reply(runtime.handle(worker.requests[0]!))

      const lane = lanes[Math.floor(random() * lanes.length)]!
      const suffix = Math.floor(random() * 0x1_0000_0000).toString(36)
      visited.add(lane)
      const dispatchMain = (
        label: string,
        transform: (state: ReturnType<typeof main.getState>) => ReturnType<typeof main.getState>,
      ): void => {
        const before = main.getState()
        main.dispatch({ label, apply: transform, invert: () => before })
      }

      if (lane === 'manifest') main.dispatch(new RenameProjectCommand(`随机项目 ${suffix}`))
      else if (lane === 'scene')
        dispatchMain(`随机场景 ${suffix}`, (state) => {
          const target = state.scenes[Math.floor(random() * state.scenes.length)]!
          return {
            ...state,
            scenes: state.scenes.map((scene) =>
              scene.id === target.id ? { ...scene, mapId: `map-${suffix}` } : scene,
            ),
          }
        })
      else if (lane === 'item')
        dispatchMain(`随机物品 ${suffix}`, (state) => {
          const target = state.items[Math.floor(random() * state.items.length)]
          return target
            ? {
                ...state,
                items: state.items.map((item) =>
                  item.id === target.id ? { ...item, name: `随机物品 ${suffix}` } : item,
                ),
              }
            : {
                ...state,
                items: [
                  ...state.items,
                  {
                    id: `item-${suffix}`,
                    name: `随机物品 ${suffix}`,
                    desc: [],
                    buyPrice: 0,
                    sellPrice: 0,
                    sellable: false,
                  },
                ],
              }
        })
      else if (lane === 'world-variable')
        dispatchMain(`随机变量 ${suffix}`, (state) => ({
          ...state,
          worldVariables: {
            ...(state.worldVariables ?? {}),
            [`random.flag.${suffix}`]: {
              kind: 'flag',
              name: `随机变量 ${suffix}`,
              description: '',
              initial: false,
            },
          },
        }))
      else
        script.dispatch(
          new AddSharedScriptCommand(`random/${suffix}`, {
            name: `随机共享脚本 ${suffix}`,
            self: 'none',
            body: [{ kind: 'playVideo', asset: `video.${suffix}` }],
          }),
        )

      await flushRefresh()
      const request = worker.requests[1]!
      expect(request, `round ${round} / ${lane}`).toBeDefined()
      const reply = runtime.handle(request)
      if (reply.kind !== 'ready') throw new Error(reply.message)
      const currentState = main.getState()
      const currentScript = script.getStateSnapshot()
      expect(reply.data, `round ${round} / ${lane} vs cold worker`).toEqual(
        coldWorkerData(currentState, currentScript),
      )
      expect(reply.data, `round ${round} / ${lane} vs sync`).toEqual(
        synchronousData(currentState, currentScript),
      )
      worker.reply(reply)
      stop()
    }

    expect(visited.size).toBe(lanes.length)
  })
})
