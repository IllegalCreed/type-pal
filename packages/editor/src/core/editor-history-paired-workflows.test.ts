import type { AuthorItemData } from '@type-pal/content'
import {
  fsaSource,
  loadAllAuthorScenes,
  loadCurrentProjectFrom,
  loadProjectMap,
  runtimeItemPrivateScriptRef,
} from '@type-pal/reforge'
import { expect, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import {
  AddEntityCommand,
  AddSceneCommand,
  DeleteEntityCommand,
  DeleteSceneCommand,
  DuplicateSceneCommand,
  UpdateItemCommand,
} from './commands.js'
import { type Command, EditSession } from './edit-session.js'
import { EditorHistoryCoordinator } from './editor-history-coordinator.js'
import { createCanonicalPlacedEntity, createPlacedEntity } from './entity-placement.js'
import { serializeProjectWithMapCopies, toEditorState } from './project-io.js'
import {
  collectCurrentProjectReferenceIndex,
  createCurrentProjectReferenceIndexProvider,
} from './project-reference-adapters.js'
import {
  AddItemPrivateScriptCommand,
  AddSceneDefinitionCommand,
  AddSceneEntityDefinitionCommand,
  DeleteItemPrivateScriptCommand,
  DeleteSceneDefinitionCommand,
  DeleteSceneEntityDefinitionCommand,
  DuplicateSceneDefinitionCommand,
  ScriptEditSession,
  SetItemPrivateScriptBodyCommand,
} from './script-editor.js'
import { mergeEditorProjectionWithCurrentAuthorState } from './script-editor-projection.js'
import {
  emptyScriptPreviewLibrary,
  SetScriptPreviewLibraryCommand,
} from './script-preview-library.js'
import { buildBlankProject } from './seed.js'

async function blankRig() {
  const files = await buildBlankProject('paired-authoring')
  const item: AuthorItemData = {
    id: 'script-item',
    name: '配对工作流物品',
    desc: [],
    buyPrice: 0,
    sellPrice: 0,
    sellable: false,
    use: { target: 'scene', consuming: true, effects: [] },
  }
  files['content/items.json'] = [item]
  const disk = memoryAuthorDirectory(files)
  const source = fsaSource(disk.dir)
  const project = await loadCurrentProjectFrom(source)
  const scenes = await loadAllAuthorScenes(project)
  const main = new EditSession(toEditorState(project, scenes, {}, {}, []), {
    loadMap: (_mapId, path) => loadProjectMap(project.assetBase, path),
  })
  const script = new ScriptEditSession({
    scenes,
    items: project.authorContent.items,
    sharedScripts: project.authorContent.sharedScripts,
  })
  const coordinator = new EditorHistoryCoordinator(main, script)
  return { disk, source, main, script, coordinator }
}

type PairedAuthoring = Awaited<ReturnType<typeof blankRig>>

/** 双侧完整状态快照：场景/实体/物品私有脚本 + dirty/undo 旗标。 */
function snapshot(main: EditSession, script: ScriptEditSession) {
  return {
    mainState: structuredClone(main.getState()),
    scriptState: script.getState(),
    mainRedo: main.canRedo(),
    scriptRedo: script.canRedo(),
    versions: [
      main.getVersion(),
      script.getVersion(),
      main.getHistoryVersion(),
      script.getHistoryVersion(),
    ],
    sceneIds: main
      .getState()
      .sceneIndex.scenes.map((a) => a.id)
      .sort(),
    canonicalSceneIds: script
      .getState()
      .scenes.map((s) => s.id)
      .sort(),
    entityIds: main
      .getState()
      .scenes.flatMap((s) => s.entities.map((e) => `${s.id}/${e.id}`))
      .sort(),
    canonicalEntityIds: script
      .getState()
      .scenes.flatMap((s) => s.entities.map((e) => `${s.id}/${e.id}`))
      .sort(),
    privateScripts: script
      .getState()
      .items.flatMap((i) =>
        (i.use?.effects ?? [])
          .filter((e) => e.kind === 'itemPrivateScript')
          .map(() => `${i.id}:use`),
      )
      .sort(),
    mainDirty: main.isDirty(),
    scriptDirty: script.isDirty(),
    mainUndo: main.canUndo(),
    scriptUndo: script.canUndo(),
  }
}

/** 内容层快照：undo 保守保留 dirty 是已确立行为，不纳入内容恢复断言。 */
function content(s: ReturnType<typeof snapshot>) {
  const {
    mainDirty: _m,
    scriptDirty: _s,
    mainUndo: _u,
    scriptUndo: _r,
    mainRedo: _mr,
    scriptRedo: _sr,
    versions: _v,
    ...rest
  } = s
  return rest
}

/** 以 ItemTab 真实 caller 组合建立 use 私有脚本（正文编辑类用例的前置）。 */
function addPrivateItemScript(rig: PairedAuthoring, itemId: string) {
  const cur = rig.main.getState().items.find((i) => i.id === itemId)!
  rig.coordinator.dispatch(
    new AddItemPrivateScriptCommand(itemId, '使用脚本'),
    new UpdateItemCommand(itemId, {
      use: {
        ...cur.use!,
        effects: [
          ...cur.use!.effects,
          {
            kind: 'runScript' as const,
            script: runtimeItemPrivateScriptRef(itemId),
          },
        ],
      },
    }),
  )
}

/** 保存合并 + 序列化合法性见证（不写盘）。 */
async function expectAuthorFiles(rig: PairedAuthoring) {
  const merged = mergeEditorProjectionWithCurrentAuthorState(
    rig.script.getState(),
    rig.main.getState(),
  )
  const files = await serializeProjectWithMapCopies(merged, rig.source)
  expect(files['content/scenes/index.json']).toEqual(rig.main.getState().sceneIndex)
  expect(files['content/items.json']).toEqual(merged.items)
}

/** 场景、实体和私有脚本的配对命令共用同一次保存与撤销路径。 */
async function expectPairedRoundTrip(
  label: string,
  rig: PairedAuthoring,
  run: () => { main: Command; script: Parameters<EditorHistoryCoordinator['dispatch']>[0] },
  delta: (before: ReturnType<typeof snapshot>) => Record<string, unknown>,
) {
  const before = snapshot(rig.main, rig.script)
  const pair = run()
  rig.coordinator.dispatch(pair.script, pair.main)
  const after = snapshot(rig.main, rig.script)
  expect(after, `${label}: 成功后双侧同步变化`).toMatchObject(delta(before))
  await expectAuthorFiles(rig)
  expect(rig.coordinator.undo()).toBe(true)
  expect(content(snapshot(rig.main, rig.script)), `${label}: 一次 undo 双侧内容恢复`).toEqual(
    content(before),
  )
  expect(rig.coordinator.redo()).toBe(true)
  expect(content(snapshot(rig.main, rig.script)), `${label}: 一次 redo 双侧内容恢复`).toEqual(
    content(after),
  )
}

const bodyOf = (script: ScriptEditSession, itemId: string) => {
  const effect = script
    .getState()
    .items.find((i) => i.id === itemId)!
    .use?.effects.find((e) => e.kind === 'itemPrivateScript')
  return effect?.kind === 'itemPrivateScript' ? effect.script.body : null
}

test('新建场景同时进入目录与脚本会话，一次撤销恢复两侧', async () => {
  const rig = await blankRig()
  const blank = structuredClone(rig.script.getState().scenes[0]!)
  blank.id = 'wf-scene-new'
  blank.entities = []
  const shell = { ...rig.main.getState().scenes[0]!, id: blank.id, entities: [] }
  const dir = rig.main.getState().manifest.content.scenes?.replace(/\/?$/, '/') ?? 'content/scenes/'
  await expectPairedRoundTrip(
    '新建场景',
    rig,
    () => ({
      script: new AddSceneDefinitionCommand(blank),
      main: new AddSceneCommand(
        { id: 'wf-scene-new', name: 'WF新建', path: `${dir}wf-scene-new.json` },
        shell,
      ),
    }),
    (b) => ({
      sceneIds: [...b.sceneIds, 'wf-scene-new'].sort(),
      canonicalSceneIds: [...b.canonicalSceneIds, 'wf-scene-new'].sort(),
    }),
  )
})

test('复制场景以新身份保存，一次撤销移除两侧副本', async () => {
  const rig = await blankRig()
  const sourceId = rig.main.getState().sceneIndex.scenes[0]!.id
  const dir = rig.main.getState().manifest.content.scenes?.replace(/\/?$/, '/') ?? 'content/scenes/'
  await expectPairedRoundTrip(
    '复制场景',
    rig,
    () => ({
      script: new DuplicateSceneDefinitionCommand(sourceId, 'wf-scene-copy'),
      main: new DuplicateSceneCommand(sourceId, {
        id: 'wf-scene-copy',
        name: 'WF复制',
        path: `${dir}wf-scene-copy.json`,
      }),
    }),
    (b) => ({
      sceneIds: [...b.sceneIds, 'wf-scene-copy'].sort(),
      canonicalSceneIds: [...b.canonicalSceneIds, 'wf-scene-copy'].sort(),
    }),
  )
})

test('删除场景同时清理自己的预览初态，撤销恢复原绑定', async () => {
  const rig = await blankRig()
  const blank = structuredClone(rig.script.getState().scenes[0]!)
  blank.id = 'wf-scene-del'
  blank.entities = []
  const shell = { ...rig.main.getState().scenes[0]!, id: blank.id, entities: [] }
  const dir = rig.main.getState().manifest.content.scenes?.replace(/\/?$/, '/') ?? 'content/scenes/'
  rig.coordinator.dispatch(
    new AddSceneDefinitionCommand(blank),
    new AddSceneCommand(
      { id: 'wf-scene-del', name: '待删', path: `${dir}wf-scene-del.json` },
      shell,
    ),
  )
  const preview = {
    ...emptyScriptPreviewLibrary(),
    states: [
      {
        id: 'removed-scene',
        name: '本次删除',
        scenes: [
          { sceneId: blank.id, entities: [] },
          { sceneId: 'start', entities: [] },
        ],
      },
      {
        id: 'orphan-scene',
        name: '载入时失效',
        scenes: [{ sceneId: 'already-missing', entities: [] }],
      },
    ],
    bindings: [
      {
        entry: { sceneId: blank.id, channel: 'onEnter' as const, schemeId: 'old', stageId: 'old' },
        stateId: 'removed-scene',
      },
    ],
  }
  rig.main.dispatch(new SetScriptPreviewLibraryCommand(preview))
  const before = snapshot(rig.main, rig.script)
  const mainState = () => rig.main.getState()
  rig.coordinator.dispatch(
    new DeleteSceneDefinitionCommand('wf-scene-del', (next) =>
      collectCurrentProjectReferenceIndex(mainState(), next),
    ),
    new DeleteSceneCommand(
      'wf-scene-del',
      createCurrentProjectReferenceIndexProvider(() => rig.script.getStateSnapshot()),
    ),
  )
  const after = snapshot(rig.main, rig.script)
  expect(after.sceneIds).toEqual(['start'])
  expect(after.canonicalSceneIds).toEqual(['start'])
  expect(rig.main.getState().scriptPreview).toEqual({
    ...preview,
    states: [
      { ...preview.states[0], scenes: [{ sceneId: 'start', entities: [] }] },
      preview.states[1],
    ],
    bindings: [],
  })
  await expectAuthorFiles(rig)
  expect(rig.coordinator.undo()).toBe(true)
  expect(content(snapshot(rig.main, rig.script)), 'undo 双侧内容恢复').toEqual(content(before))
  expect(rig.main.getState().scriptPreview).toEqual(preview)
  rig.coordinator.redo()
  expect(content(snapshot(rig.main, rig.script))).toEqual(content(after))
  expect(rig.main.getState().scriptPreview!.states.map((state) => state.id)).toEqual([
    'removed-scene',
    'orphan-scene',
  ])
})

test('放置实体同时写入投影和作者场景，一次撤销恢复两侧', async () => {
  const rig = await blankRig()
  const sceneId = rig.main.getState().sceneIndex.scenes[0]!.id
  const pos = { col: 3, row: 4, height: 0 }
  const placement = { mode: 'interact-zone', range: 1 } as const
  const canonical = createCanonicalPlacedEntity('wf-entity', pos, placement)
  const runtime = createPlacedEntity('wf-entity', pos, placement)
  await expectPairedRoundTrip(
    '放置实体',
    rig,
    () => ({
      script: new AddSceneEntityDefinitionCommand(sceneId, canonical),
      main: new AddEntityCommand(sceneId, runtime),
    }),
    (b) => ({
      entityIds: [...b.entityIds, `${sceneId}/wf-entity`].sort(),
      canonicalEntityIds: [...b.canonicalEntityIds, `${sceneId}/wf-entity`].sort(),
    }),
  )
})

test('删除实体同步清理预览初态，失败保留两侧及绑定', async () => {
  const rig = await blankRig()
  const sceneId = rig.main.getState().sceneIndex.scenes[0]!.id
  const pos = { col: 1, row: 1, height: 0 }
  const placement = { mode: 'interact-zone', range: 1 } as const
  const canonical = createCanonicalPlacedEntity('wf-entity-del', pos, placement)
  const runtime = createPlacedEntity('wf-entity-del', pos, placement)
  rig.coordinator.dispatch(
    new AddSceneEntityDefinitionCommand(sceneId, canonical),
    new AddEntityCommand(sceneId, runtime),
  )
  const preview = {
    ...emptyScriptPreviewLibrary(),
    states: [
      {
        id: 'door',
        name: '门口',
        scenes: [
          {
            sceneId,
            entities: [
              { entityId: 'wf-entity-del', pos: { col: 8, row: 9, height: 0 } },
              { entityId: 'already-missing' },
            ],
          },
        ],
      },
    ],
  }
  rig.main.dispatch(new SetScriptPreviewLibraryCommand(preview))
  const before = snapshot(rig.main, rig.script)
  const provider = createCurrentProjectReferenceIndexProvider(() => rig.script.getStateSnapshot())
  const failedDelete = new DeleteEntityCommand(sceneId, 'wf-entity-del', provider)
  const failure = vi.spyOn(failedDelete, 'apply').mockImplementationOnce(() => {
    throw new Error('delete failed')
  })
  expect(() =>
    rig.coordinator.dispatch(
      new DeleteSceneEntityDefinitionCommand(sceneId, 'wf-entity-del'),
      failedDelete,
    ),
  ).toThrow('delete failed')
  expect(snapshot(rig.main, rig.script)).toEqual(before)
  expect(rig.main.getState().scriptPreview).toEqual(preview)
  failure.mockRestore()
  rig.coordinator.dispatch(
    new DeleteSceneEntityDefinitionCommand(sceneId, 'wf-entity-del'),
    new DeleteEntityCommand(sceneId, 'wf-entity-del', provider),
  )
  const after = snapshot(rig.main, rig.script)
  expect(after.entityIds).toEqual(before.entityIds.filter((id) => !id.endsWith('/wf-entity-del')))
  expect(after.canonicalEntityIds).toEqual(after.entityIds)
  expect(rig.main.getState().scriptPreview!.states[0]!.scenes[0]!.entities).toEqual([
    { entityId: 'already-missing' },
  ])
  await expectAuthorFiles(rig)
  expect(rig.coordinator.undo()).toBe(true)
  expect(content(snapshot(rig.main, rig.script)), 'undo 双侧内容恢复').toEqual(content(before))
  expect(rig.main.getState().scriptPreview).toEqual(preview)
  rig.coordinator.redo()
  expect(content(snapshot(rig.main, rig.script))).toEqual(content(after))
  expect(rig.main.getState().scriptPreview!.states[0]!.scenes[0]!.entities).toEqual([
    { entityId: 'already-missing' },
  ])
})

test('新建物品私有脚本同时提交正文与能力字段', async () => {
  const rig = await blankRig()
  const itemId = rig.main.getState().items[0]!.id
  await expectPairedRoundTrip(
    '新建私有脚本',
    rig,
    () => {
      const current = rig.main.getState().items.find((i) => i.id === itemId)!
      return {
        script: new AddItemPrivateScriptCommand(itemId, 'WF使用脚本'),
        main: new UpdateItemCommand(itemId, {
          use: {
            ...current.use!,
            effects: [
              ...current.use!.effects,
              {
                kind: 'runScript' as const,
                script: runtimeItemPrivateScriptRef(itemId),
              },
            ],
          },
        }),
      }
    },
    (b) => ({ privateScripts: [...b.privateScripts, `${itemId}:use`].sort() }),
  )
  expect(rig.main.getState().items[0]?.use?.effects).toEqual([
    { kind: 'runScript', script: runtimeItemPrivateScriptRef(itemId) },
  ])
  expect(bodyOf(rig.script, itemId)).toEqual([])
})

test('删除物品私有脚本同步清除能力引用，撤销恢复正文', async () => {
  const rig = await blankRig()
  const itemId = rig.main.getState().items[0]!.id
  addPrivateItemScript(rig, itemId)
  const before = snapshot(rig.main, rig.script)
  const withScript = rig.main.getState().items.find((i) => i.id === itemId)!
  const scriptRef = runtimeItemPrivateScriptRef(itemId)
  const next = {
    ...withScript.use!,
    effects: withScript.use!.effects.filter(
      (e) =>
        !(
          e.kind === 'runScript' &&
          e.script.chunk === scriptRef.chunk &&
          e.script.id === scriptRef.id
        ),
    ),
  }
  rig.coordinator.dispatch(
    new DeleteItemPrivateScriptCommand(itemId, 'use', 'use'),
    new UpdateItemCommand(itemId, { use: next }),
  )
  expect(snapshot(rig.main, rig.script).privateScripts).toEqual([])
  expect(rig.main.getState().items[0]?.use?.effects).toEqual([])
  await expectAuthorFiles(rig)
  expect(rig.coordinator.undo()).toBe(true)
  expect(content(snapshot(rig.main, rig.script)), 'undo 双侧内容恢复').toEqual(content(before))
  rig.coordinator.redo()
  expect(snapshot(rig.main, rig.script).privateScripts).toEqual([])
  expect(rig.main.getState().items[0]?.use?.effects).toEqual([])
})

// ───────── P08–P11 交错矩阵 ─────────

test('保存重开保留物品能力字段和编辑后的私有脚本', async () => {
  const rig = await blankRig()
  const itemId = rig.main.getState().items[0]!.id
  const cur = rig.main.getState().items.find((i) => i.id === itemId)!
  rig.coordinator.dispatch(
    new AddItemPrivateScriptCommand(itemId, '使用脚本'),
    new UpdateItemCommand(itemId, {
      buyPrice: 123,
      use: {
        ...cur.use!,
        effects: [
          ...cur.use!.effects,
          {
            kind: 'runScript' as const,
            script: runtimeItemPrivateScriptRef(itemId),
          },
        ],
      },
    }),
  )
  rig.script.dispatch(
    new SetItemPrivateScriptBodyCommand(itemId, 'use', 0, [{ kind: 'wait' as const, ms: 9 }]),
  )
  const state = () => ({
    price: rig.main.getState().items[0]!.buyPrice,
    body: bodyOf(rig.script, itemId),
  })
  expect(rig.coordinator.undo()).toBe(true)
  expect(state()).toEqual({ price: 123, body: [] })
  expect(rig.coordinator.undo()).toBe(true)
  expect(state()).toEqual({ price: 0, body: null })
  expect(rig.coordinator.redo()).toBe(true)
  expect(state()).toEqual({ price: 123, body: [] })
  expect(rig.coordinator.redo()).toBe(true)
  expect(state()).toEqual({ price: 123, body: [{ kind: 'wait', ms: 9 }] })
  const merged = mergeEditorProjectionWithCurrentAuthorState(
    rig.script.getState(),
    rig.main.getState(),
  )
  const outputs = await serializeProjectWithMapCopies(merged, rig.source)
  for (const [path, value] of Object.entries(outputs)) rig.disk.set(path, value)
  const reopened = await loadCurrentProjectFrom(rig.source)
  const reopenedScenes = await loadAllAuthorScenes(reopened)
  const reopenedItem = reopened.authorContent.items.find((i) => i.id === itemId)!
  expect(reopenedItem.buyPrice, '重开核主侧作者内容').toBe(123)
  const reopenedScript = new ScriptEditSession({
    scenes: reopenedScenes,
    items: reopened.authorContent.items,
    sharedScripts: reopened.authorContent.sharedScripts,
  })
  expect(bodyOf(reopenedScript, itemId), '重开核脚本侧作者内容').toEqual([{ kind: 'wait', ms: 9 }])
})
