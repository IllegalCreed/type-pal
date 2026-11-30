import { type AuthorItemData, validateAuthorItems } from '@type-pal/content'
import {
  fsaSource,
  loadAllAuthorScenes,
  loadCurrentProjectFrom,
  projectItemsView,
  runtimeItemPrivateScriptRef,
} from '@type-pal/reforge'
import { beforeEach, expect, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { authorSaveStorage, memoryAuthorSaveStore } from './__tests__/author-save-store-fixture.js'

import { AddItemCommand, DeleteItemCommand, UpdateItemCommand } from './commands.js'
import { EditSession } from './edit-session.js'
import { EditorHistoryCoordinator } from './editor-history-coordinator.js'
import { cloneItemForAuthoring, createBlankItem } from './item-authoring.js'
import { collectEditorStatusIssues } from './project-diagnostics.js'
import { serializeProjectWithMapCopies, toEditorState, writeProject } from './project-io.js'
import { collectCurrentProjectReferenceIndex } from './project-reference-adapters.js'
import {
  AddItemDefinitionCommand,
  AddItemPrivateScriptCommand,
  DeleteItemDefinitionCommand,
  ScriptEditSession,
  SetItemPrivateScriptBodyCommand,
} from './script-editor.js'
import {
  mergeCurrentItemShell,
  mergeEditorProjectionWithCurrentAuthorState,
  projectEditorItemShells,
} from './script-editor-projection.js'
import { buildBlankProject } from './seed.js'
import { createLocalWorkspaceContext } from './workspace-context.js'
import { authorizeFirstSaveTarget } from './workspace-persistence.js'

// Origin persistence only. The save authorization, journal, writer and loader are real.
const records = vi.hoisted(
  () => new Map<string, import('./handle-store.js').WorkspaceHandleRecord>(),
)
vi.mock('./author-save-store.js', async (original) =>
  memoryAuthorSaveStore(await original<typeof import('./author-save-store.js')>()),
)
vi.mock('./handle-store.js', async (original) => ({
  ...(await original<typeof import('./handle-store.js')>()),
  loadWorkspaceRecord: async (id: string) => records.get(id) ?? null,
  findWorkspaceRecordByHandle: async (handle: FileSystemDirectoryHandle) => {
    for (const record of records.values())
      if (await record.handle.isSameEntry(handle)) return record
    return null
  },
  saveWorkspaceHandleUnderLock: async (
    _lock: unknown,
    context: import('./workspace-context.js').WorkspaceContext,
    name: string,
    handle: FileSystemDirectoryHandle,
  ) => {
    records.set(context.workspaceId, { ...context, name, handle, updatedAt: 1 })
  },
}))
beforeEach(() => {
  records.clear()
  authorSaveStorage.receipts.clear()
})

async function itemAuthoringProject(items: AuthorItemData[] = []) {
  validateAuthorItems(items)
  const files = await buildBlankProject('item-authoring-tests')
  files['content/items.json'] = structuredClone(items)
  files['content/shared-scripts.json'] = Object.fromEntries(
    ['shared/plain', 'item:source:use', 'item:other:use'].map((id) => [
      id,
      { name: id, self: 'none', body: [] },
    ]),
  )
  const disk = memoryAuthorDirectory(files)
  const source = fsaSource(disk.dir)
  const project = await loadCurrentProjectFrom(source)
  const scenes = await loadAllAuthorScenes(project)
  const main = new EditSession({
    ...toEditorState(project, scenes, {}, {}, []),
    items: projectEditorItemShells(project),
  })
  const script = new ScriptEditSession({
    scenes,
    items: project.authorContent.items,
    sharedScripts: project.authorContent.sharedScripts,
  })
  const history = new EditorHistoryCoordinator(main, script)
  const snapshot = () =>
    structuredClone({
      main: main.getState(),
      script: script.getStateSnapshot(),
      history: history.getToolbarSnapshot(),
      version: history.getVersion(),
    })
  const author = () =>
    mergeEditorProjectionWithCurrentAuthorState(script.getStateSnapshot(), main.getState())
  return { main, script, history, snapshot, author, source, disk }
}

test('new record immediately accepts a private body, atomically notifies, and real writer/loader preserves it', async () => {
  const project = await itemAuthoringProject()
  const notifications: { shell: string[]; canonical: string[] }[] = []
  const observe = () => {
    const shellIds = project.main.getState().items.map((item) => item.id)
    notifications.push({
      shell: shellIds,
      canonical: project.script.getStateSnapshot().items.map((item) => item.id),
    })
  }
  const unsubscribeMain = project.main.subscribe(observe)
  const unsubscribeScript = project.script.subscribe(observe)
  const created = createBlankItem([])
  try {
    project.history.dispatch(new AddItemDefinitionCommand(created), new AddItemCommand(created))
    project.main.dispatch(
      new UpdateItemCommand(created.id, { use: { target: 'scene', consuming: true, effects: [] } }),
    )
    project.history.dispatch(
      new AddItemPrivateScriptCommand(created.id, '新正文'),
      new UpdateItemCommand(created.id, {
        use: {
          target: 'scene',
          consuming: true,
          effects: [{ kind: 'runScript', script: runtimeItemPrivateScriptRef(created.id) }],
        },
      }),
    )
    project.script.dispatch(
      new SetItemPrivateScriptBodyCommand(created.id, 'use', 0, [{ kind: 'wait', ms: 23 }]),
    )
  } finally {
    unsubscribeMain()
    unsubscribeScript()
  }
  expect(notifications.length).toBeGreaterThanOrEqual(4)
  expect(notifications[0]).toEqual({ shell: [created.id], canonical: [created.id] })
  // Observers are deliberately exception-isolated by the product: assert outside their callbacks.
  for (const notification of notifications)
    expect(notification.canonical).toEqual(notification.shell)
  const before = project.snapshot()
  const files = await serializeProjectWithMapCopies(project.author(), project.source)
  // First-save inputs include the seed's actual binaries, not catalog-only placeholders.
  for (const record of Object.values(project.main.getState().assetCatalog.assets))
    files[record.path] = await project.source.readBytes(record.path)
  const output = memoryAuthorDirectory()
  await writeProject(
    await authorizeFirstSaveTarget(
      createLocalWorkspaceContext('item-authoring-tests', 'blank-project'),
      output.dir,
    ),
    files,
  )
  expect(output.json('.type-pal/save-state.json').phase).toBe('committed')
  const reopened = await loadCurrentProjectFrom(fsaSource(output.dir))
  expect(reopened.authorContent.items).toEqual(project.script.getStateSnapshot().items)
  expect(reopened.authorContent.items[0]!.use!.effects).toEqual([
    {
      kind: 'itemPrivateScript',
      script: { id: 'use', label: '新正文', body: [{ kind: 'wait', ms: 23 }] },
    },
  ])
  expect(project.snapshot()).toEqual(before)
})

test.each([
  'shared/plain',
  'item:source:use',
  'item:other:use',
])('shared %s survives diagnostics and serialization; missing ID is reported verbatim', async (sharedId) => {
  const item: AuthorItemData = {
    ...createBlankItem([]),
    id: 'source',
    use: { target: 'scene', consuming: true, effects: [{ kind: 'runScript', script: sharedId }] },
  }
  const project = await itemAuthoringProject([item])
  const before = project.snapshot()
  expect(
    collectEditorStatusIssues(project.main.getState(), project.script.getStateSnapshot()).filter(
      (issue) => issue.message.includes('共享脚本'),
    ),
  ).toEqual([])
  const files = await serializeProjectWithMapCopies(project.author(), project.source)
  const reopened = await loadCurrentProjectFrom(fsaSource(memoryAuthorDirectory(files).dir))
  expect(reopened.authorContent.items).toEqual([item])
  expect(project.snapshot()).toEqual(before)
  project.main.dispatch(
    new UpdateItemCommand('source', {
      use: {
        ...project.main.getState().items[0]!.use!,
        effects: [
          { kind: 'runScript', script: { chunk: '__author-script-runtime', id: 'missing:脚本' } },
        ],
      },
    }),
  )
  await expect(serializeProjectWithMapCopies(project.author(), project.source)).rejects.toThrow(
    'missing:脚本',
  )
  expect(
    collectEditorStatusIssues(project.main.getState(), project.script.getStateSnapshot()).some(
      (issue) => issue.message.includes('missing:脚本'),
    ),
  ).toBe(true)
})

test('copy takes current unsaved fields/body; delete, undo/redo and same-ID recreation cannot reuse orphan body', async () => {
  const source: AuthorItemData = {
    ...createBlankItem([]),
    id: 'source',
    use: {
      target: 'oneAlly',
      consuming: true,
      effects: [
        { kind: 'healHp', amount: 5 },
        { kind: 'itemPrivateScript', script: { id: 'use', body: [{ kind: 'wait', ms: 1 }] } },
      ],
    },
  }
  const project = await itemAuthoringProject([source])
  project.main.dispatch(new UpdateItemCommand('source', { name: '未保存名称', buyPrice: 99 }))
  project.script.dispatch(
    new SetItemPrivateScriptBodyCommand('source', 'use', 1, [{ kind: 'wait', ms: 29 }]),
  )
  const current = project.main.getState().items[0]!
  const copy = cloneItemForAuthoring(
    mergeCurrentItemShell(current, project.script.getStateSnapshot().items[0], true),
    [current],
  )
  const beforeCopy = project.snapshot()
  project.history.dispatch(
    new AddItemDefinitionCommand(copy, 1),
    new AddItemCommand(projectItemsView({ [copy.id]: copy })[copy.id]!, 1),
  )
  expect(copy.name).toBe('未保存名称 副本')
  expect(copy.buyPrice).toBe(99)
  expect(copy.use!.effects[1]).toEqual({
    kind: 'itemPrivateScript',
    script: { id: 'use', body: [{ kind: 'wait', ms: 29 }] },
  })
  expect(project.main.getState().items[1]!.use!.effects[1]).toEqual({
    kind: 'runScript',
    script: runtimeItemPrivateScriptRef(copy.id),
  })
  project.history.undo()
  expect(project.main.getState()).toEqual(beforeCopy.main)
  expect(project.script.getStateSnapshot()).toEqual(beforeCopy.script)
  project.history.redo()
  project.script.dispatch(
    new SetItemPrivateScriptBodyCommand(copy.id, 'use', 1, [{ kind: 'wait', ms: 61 }]),
  )
  expect(project.script.getStateSnapshot().items[0]!.use!.effects[1]).toEqual(copy.use!.effects[1])
  const beforeDelete = project.snapshot()
  const refs = (state: typeof beforeDelete.main) =>
    collectCurrentProjectReferenceIndex(state, project.script.getStateSnapshot())
  project.history.dispatch(
    new DeleteItemDefinitionCommand(copy.id),
    new DeleteItemCommand(copy.id, refs),
  )
  expect(project.main.getState().items.map((item) => item.id)).toEqual(['source'])
  expect(project.script.getStateSnapshot().items.map((item) => item.id)).toEqual(['source'])
  project.history.undo()
  expect(project.main.getState()).toEqual(beforeDelete.main)
  expect(project.script.getStateSnapshot()).toEqual(beforeDelete.script)
  project.history.redo()
  const replacement = { ...createBlankItem([]), id: copy.id }
  project.history.dispatch(
    new AddItemDefinitionCommand(replacement),
    new AddItemCommand(replacement),
  )
  expect(project.script.getStateSnapshot().items[1]).toEqual(replacement)
  expect(project.author().items[1]).toEqual(replacement)
})

test('second-side failure preserves both records and redo; missing private body and foreign owner fail closed', async () => {
  const project = await itemAuthoringProject()
  const item = createBlankItem([])
  project.history.dispatch(new AddItemDefinitionCommand(item), new AddItemCommand(item))
  project.history.undo()
  const before = project.snapshot()
  expect(() =>
    project.history.dispatch(new AddItemDefinitionCommand(item), {
      label: '拒绝主会话',
      apply() {
        throw new Error('second-side failure')
      },
      invert: (state) => state,
    }),
  ).toThrow('second-side failure')
  expect(project.snapshot()).toEqual(before)
  project.history.redo()
  const shell = {
    ...item,
    use: {
      target: 'scene' as const,
      consuming: true,
      effects: [{ kind: 'runScript' as const, script: runtimeItemPrivateScriptRef(item.id) }],
    },
  }
  expect(() => mergeCurrentItemShell(shell, item, true)).toThrow('正文缺失')
  project.main.dispatch(new UpdateItemCommand(item.id, { use: shell.use }))
  expect(project.author).toThrow('正文缺失')
  shell.use.effects[0]!.script = runtimeItemPrivateScriptRef('wrong:owner')
  expect(() => mergeCurrentItemShell(shell, item)).toThrow('owner 不符')
  shell.use.effects[0]!.script = { chunk: 'unknown', id: 'use' }
  expect(() => mergeCurrentItemShell(shell, item)).toThrow('不是 current runtime ref')
})
