// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/bitmap-test-port.js'
import { installReactActEnvironment } from '../__tests__/react-io-wait.js'
import { memoryAuthorDirectory } from '../core/__tests__/author-save-fixture.js'
import {
  authorSaveStorage,
  memoryAuthorSaveStore,
} from '../core/__tests__/author-save-store-fixture.js'
import { simulatorLibrary } from '../core/__tests__/battle-simulator-fixture.js'
import { previewAuthorScene, previewLibrary } from '../core/__tests__/script-preview-fixture.js'
import { memoryWorkspaceRecords } from '../core/__tests__/workspace-record-test-port.js'
import { SetBattleSimulatorLibraryCommand } from '../core/battle-simulator-commands.js'
import {
  BATTLE_SIMULATOR_PATH,
  emptyBattleSimulatorLibrary,
} from '../core/battle-simulator-library.js'
import {
  AddActorCommand,
  AddEntityCommand,
  AddSceneCommand,
  RenameProjectCommand,
  UpdateLocaleCommand,
} from '../core/commands.js'
import { EditSession } from '../core/edit-session.js'
import { createCanonicalPlacedEntity, createPlacedEntity } from '../core/entity-placement.js'
import { finishOpen, type Opened } from '../core/open-actions.js'
import { toEditorState } from '../core/project-io.js'
import { ProjectLeaveGuard, type ProjectSaveOutcome } from '../core/project-leave-guard.js'
import {
  AddSceneDefinitionCommand,
  AddSceneEntityDefinitionCommand,
  ScriptEditSession,
} from '../core/script-editor.js'
import {
  emptyScriptPreviewLibrary,
  SCRIPT_PREVIEW_PATH,
  SetScriptPreviewLibraryCommand,
} from '../core/script-preview-library.js'
import { buildBlankProject } from '../core/seed.js'
import { createLocalWorkspaceContext } from '../core/workspace-context.js'
import { type EditorProjectSession, useEditorProjectSession } from './use-editor-project-session.js'

vi.mock('../core/author-save-store.js', async (original) =>
  memoryAuthorSaveStore(await original<typeof import('../core/author-save-store.js')>()),
)

const records = memoryWorkspaceRecords()
let mounts: { root: Root; host: HTMLDivElement; disconnect: () => void }[]
let restoreActEnvironment: () => void

beforeEach(() => {
  mounts = []
  restoreActEnvironment = installReactActEnvironment()
  installBrowserHardwarePorts()
  vi.stubGlobal('isSecureContext', true)
  records.install()
  authorSaveStorage.receipts.clear()
})

afterEach(async () => {
  try {
    await act(async () => {
      for (const { root } of mounts) root.unmount()
    })
  } finally {
    for (const { host, disconnect } of mounts) {
      host.remove()
      disconnect()
    }
    restoreActEnvironment()
    vi.unstubAllGlobals()
  }
})

function session(opened: Opened) {
  return new EditSession(
    toEditorState(
      opened.project,
      opened.scenes,
      {},
      {},
      opened.stamps,
      opened.battleSimulator,
      opened.scriptPreview,
    ),
  )
}

async function mountProjectSession(
  opened: Opened,
  main: EditSession,
  options: {
    initialDir?: FileSystemDirectoryHandle | null
    picker?: () => Promise<FileSystemDirectoryHandle | null>
  } = {},
) {
  vi.stubGlobal('showDirectoryPicker', async () => {
    const directory = await options.picker?.()
    if (!directory) throw new DOMException('Directory selection cancelled', 'AbortError')
    return directory
  })
  const scriptSession = new ScriptEditSession({
    scenes: opened.scenes,
    items: opened.project.authorContent.items,
    sharedScripts: opened.project.authorContent.sharedScripts,
  })
  const projectGuard = new ProjectLeaveGuard(main, scriptSession)
  const initialDirectory =
    options.initialDir === null ? undefined : (options.initialDir ?? opened.dir)
  let session: EditorProjectSession
  function Harness() {
    session = useEditorProjectSession({
      main,
      script: scriptSession,
      projectGuard,
      projectSource: opened.project.source,
      workspace: opened.workspace,
      authorBaseline: opened.authorBaseline,
      ...(initialDirectory ? { initialDirectory } : {}),
    })
    return null
  }
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  mounts.push({ root, host, disconnect: projectGuard.connect() })
  await act(async () => root.render(<Harness />))
  return {
    async run(): Promise<ProjectSaveOutcome> {
      let actual: ProjectSaveOutcome = 'cancelled'
      await act(async () => {
        actual = await session.save()
      })
      return actual
    },
    current: () => session,
    scriptSession,
  }
}

test.each([
  'states',
  'orphan-default-only',
] as const)('preview states round-trip through actual project save without altering game scenes, and last removal is reversible: %s', async (mode) => {
  const disk = memoryAuthorDirectory(await buildBlankProject('preview-save'))
  disk.set('content/scenes/start.json', previewAuthorScene())
  disk.set('content/scenes/outside.json', { ...previewAuthorScene(), id: 'outside' })
  disk.set('content/scenes/index.json', {
    version: 1,
    scenes: [
      { id: 'start', name: '客栈', path: 'content/scenes/start.json' },
      { id: 'outside', name: '院外', path: 'content/scenes/outside.json' },
    ],
  })
  const outsideBefore = disk.json('content/scenes/outside.json')
  const before = disk.json('content/scenes/start.json')
  const opened = await finishOpen(disk.dir)
  const editor = session(opened)
  const app = await mountProjectSession(opened, editor)
  const library = previewLibrary()
  library.states[0]!.scenes.push({
    sceneId: 'outside',
    entities: [{ entityId: 'host', pos: { col: 10, row: 11, height: 0 }, hidden: true }],
  })
  const { stageId: _stageId, ...entry } = library.bindings[0]!.entry
  library.schemeDefaults = [{ entry, stateId: 'door' }]
  if (mode === 'orphan-default-only') {
    // Loaded dangling references stay repairable; an empty state list must not erase the sidecar.
    library.states = []
    library.bindings = []
  }

  editor.dispatch(new SetScriptPreviewLibraryCommand(library))
  await app.run()
  expect(app.current().notice).toBeUndefined()
  expect(disk.json('content/scenes/start.json')).toEqual(before)
  expect(disk.json('content/scenes/outside.json')).toEqual(outsideBefore)
  const reopened = await finishOpen(disk.dir)
  expect(reopened.scriptPreview).toEqual(library)
  const next = session(reopened)
  const nextApp = await mountProjectSession(reopened, next)
  next.dispatch(new SetScriptPreviewLibraryCommand(emptyScriptPreviewLibrary()))
  await nextApp.run()
  expect(nextApp.current().notice).toBeUndefined()
  expect(disk.files.has(SCRIPT_PREVIEW_PATH)).toBe(false)
  expect((await finishOpen(disk.dir)).scriptPreview).toBeUndefined()
  next.undo()
  await nextApp.run()
  expect(nextApp.current().notice).toBeUndefined()
  expect((await finishOpen(disk.dir)).scriptPreview).toEqual(library)
})

test('actual project session save deletes the last simulator record after reopen, then undo/save restores it', async () => {
  const disk = memoryAuthorDirectory(await buildBlankProject('sim-app-save'))
  disk.set(BATTLE_SIMULATOR_PATH, simulatorLibrary())
  const opened = await finishOpen(disk.dir),
    editor = session(opened),
    app = await mountProjectSession(opened, editor)
  expect(editor.getState().battleSimulator).toEqual(simulatorLibrary())
  editor.dispatch(new SetBattleSimulatorLibraryCommand(emptyBattleSimulatorLibrary()))
  await app.run()
  expect(app.current().notice).toBeUndefined()
  expect(disk.files.has(BATTLE_SIMULATOR_PATH)).toBe(false)
  expect((await finishOpen(disk.dir)).battleSimulator).toBeUndefined()
  expect(editor.undo()).toBe(true)
  await app.run()
  expect(app.current().notice).toBeUndefined()
  expect((await finishOpen(disk.dir)).battleSimulator).toEqual(simulatorLibrary())
})

test('actual project session save keeps conflict visible, both sessions usable, and newer disk untouched', async () => {
  const disk = memoryAuthorDirectory(await buildBlankProject('app-conflict'))
  const a = await finishOpen(disk.dir),
    b = await finishOpen(disk.dir)
  const left = session(a),
    right = session(b)
  const leftApp = await mountProjectSession(a, left),
    rightApp = await mountProjectSession(b, right)
  left.dispatch(new UpdateLocaleCommand('name.hero', 'Saved by A'))
  right.dispatch(new RenameProjectCommand('Unsaved B'))
  await leftApp.run()
  expect(leftApp.current().notice).toBeUndefined()
  expect(left.isDirty()).toBe(false)
  disk.resetChanges()
  await rightApp.run()
  expect(rightApp.current().notice).toEqual({
    kind: 'error',
    title: '保存失败',
    message: expect.stringContaining('本次未写入'),
  })
  expect(rightApp.current().activity).toEqual(null)
  expect(right.isDirty()).toBe(true)
  expect(disk.json('content/locale.json')['name.hero']).toBe('Saved by A')
  expect(disk.changes).toEqual({ creates: [], closes: [], removes: [] })
  right.dispatch(new RenameProjectCommand('Still usable'))
  expect(right.getState().manifest.name).toBe('Still usable')
})

test('actual project session first-save uses an empty target baseline then reuses its own advanced baseline', async () => {
  const source = memoryAuthorDirectory(await buildBlankProject('app-first'))
  const opened = await finishOpen(source.dir),
    editor = session(opened)
  // Model the existing unbound HTTP/sandbox author context; no source directory is writable.
  const context = createLocalWorkspaceContext(
    opened.project.manifest.id,
    'local-directory',
    '11111111-1111-4111-8111-111111111111',
  )
  const target = memoryAuthorDirectory()
  const app = await mountProjectSession({ ...opened, workspace: context }, editor, {
    initialDir: null,
    picker: async () => target.dir,
  })
  editor.dispatch(new RenameProjectCommand('first'))
  await app.run()
  expect(app.current().notice).toBeUndefined()
  expect(target.json('manifest.json').name).toBe('first')
  editor.dispatch(new RenameProjectCommand('second'))
  await app.run()
  expect(app.current().notice).toBeUndefined()
  expect(target.json('manifest.json').name).toBe('second')
  expect(source.json('manifest.json').name).not.toBe('second')
  const readAgain = await finishOpen(target.dir)
  expect(readAgain.workspace.workspaceId).toBe(context.workspaceId)
})

test('actual project session does not clear newer author edits made while saving an earlier snapshot', async () => {
  const disk = memoryAuthorDirectory(await buildBlankProject('app-dirty'))
  const opened = await finishOpen(disk.dir),
    editor = session(opened)
  const app = await mountProjectSession(opened, editor)
  editor.dispatch(new RenameProjectCommand('snapshot'))
  let once = false
  disk.hooks.beforeClose = () => {
    if (!once) {
      once = true
      editor.dispatch(new RenameProjectCommand('newer'))
    }
  }
  await app.run()
  expect(app.current().notice).toBeUndefined()
  expect(disk.json('manifest.json').name).toBe('snapshot')
  expect(editor.getState().manifest.name).toBe('newer')
  expect(editor.isDirty()).toBe(true)
  disk.hooks.beforeClose = undefined
  await app.run()
  expect(disk.json('manifest.json').name).toBe('newer')
  expect(editor.isDirty()).toBe(false)
})

test('actual project session cancel-first-picker neither writes nor clears dirty', async () => {
  const disk = memoryAuthorDirectory(await buildBlankProject('app-cancel'))
  const opened = await finishOpen(disk.dir),
    editor = session(opened)
  editor.dispatch(new RenameProjectCommand('pending'))
  const app = await mountProjectSession(opened, editor, { initialDir: null })
  expect(await app.run()).toBe('cancelled')
  expect(editor.isDirty()).toBe(true)
  expect(app.current().notice).toBeUndefined()
  expect(app.current().activity).toEqual(null)
  expect(disk.changes).toEqual({ creates: [], closes: [], removes: [] })
})

test('actual project session save and ordinary reopen complete a new actor and its scene reference together', async () => {
  const disk = memoryAuthorDirectory(await buildBlankProject('app-recovery'))
  const opened = await finishOpen(disk.dir),
    editor = session(opened)
  const app = await mountProjectSession(opened, editor)
  const actor = structuredClone(editor.getState().actors[0]!)
  actor.id = 'workflow-npc'
  actor.battler!.baseStats.maxHP = 237
  editor.dispatch(new AddActorCommand(actor))
  editor.dispatch(
    new AddEntityCommand(
      'start',
      createPlacedEntity(
        'workflow-entity',
        { col: 1, row: 1, height: 0 },
        { mode: 'actor', actorId: actor.id },
      ),
    ),
  )
  app.scriptSession.dispatch(
    new AddSceneEntityDefinitionCommand(
      'start',
      createCanonicalPlacedEntity(
        'workflow-entity',
        { col: 1, row: 1, height: 0 },
        { mode: 'actor', actorId: actor.id },
      ),
    ),
  )
  disk.hooks.beforeClose = (path) => {
    if (path === 'content/actors.json') throw new Error('workflow interrupted')
  }
  await app.run()
  expect(app.current().notice).toEqual({
    kind: 'error',
    title: '保存失败',
    message: 'workflow interrupted',
  })
  expect(editor.isDirty()).toBe(true)
  expect(disk.json('content/actors.json').some((a: { id: string }) => a.id === actor.id)).toBe(
    false,
  )
  disk.hooks.beforeClose = undefined
  // No explicit recovery API: the ordinary open action must recover BEFORE its canonical load.
  const reopened = await finishOpen(disk.dir)
  expect(reopened.project.actorsById[actor.id]!.battler!.baseStats.maxHP).toBe(237)
  expect(
    reopened.scenes[0]!.entities.some(
      (e) => e.id === 'workflow-entity' && 'actor' in e && e.actor === actor.id,
    ),
  ).toBe(true)
  const reloaded = await mountProjectSession(reopened, session(reopened))
  expect(await reloaded.run()).toBe('committed')
})

test('actual project session first-save retry uses its recovered binding even when no author close was observed', async () => {
  const opened = await finishOpen(
    memoryAuthorDirectory(await buildBlankProject('first-save-retry')).dir,
  )
  const editor = session(opened)
  const target = memoryAuthorDirectory()
  const picker = vi.fn(async () => target.dir)
  const app = await mountProjectSession(
    {
      ...opened,
      workspace: createLocalWorkspaceContext(opened.project.manifest.id, 'blank-project'),
    },
    editor,
    { initialDir: null, picker },
  )
  target.hooks.beforeClose = (path) => {
    if (!path.startsWith('.type-pal/')) throw new Error('first author close failed')
  }
  await app.run()
  expect(app.current().notice).toEqual({
    kind: 'error',
    title: '保存失败',
    message: 'first author close failed',
  })
  target.hooks.beforeClose = undefined
  editor.dispatch(new RenameProjectCommand('new edit while interrupted'))
  await app.run()
  expect(app.current().notice).toBeUndefined()
  expect(target.json('manifest.json').name).toBe('new edit while interrupted')
  expect(picker).toHaveBeenCalledTimes(2)
  expect(editor.isDirty()).toBe(false)
  await app.run()
  expect(picker).toHaveBeenCalledTimes(2)
})

test('actual project session own retry finishes its prior intent then removes a scene undone during interruption', async () => {
  const disk = memoryAuthorDirectory(await buildBlankProject('undo-pending-scene'))
  const opened = await finishOpen(disk.dir),
    editor = session(opened)
  const app = await mountProjectSession(opened, editor)
  const added = { ...structuredClone(opened.scenes[0]!), id: 'temporary-scene' }
  const path = 'content/scenes/temporary-scene.json'
  editor.dispatch(
    new AddSceneCommand(
      { id: added.id, name: 'temporary', path },
      { ...structuredClone(editor.getState().scenes[0]!), id: added.id },
    ),
  )
  app.scriptSession.dispatch(new AddSceneDefinitionCommand(added))
  disk.hooks.beforeClose = (p) => {
    if (p === path) throw new Error('stopped before new scene close')
  }
  await app.run()
  expect(app.current().notice).toEqual({
    kind: 'error',
    title: '保存失败',
    message: 'stopped before new scene close',
  })
  expect(disk.files.get(path)?.byteLength).toBe(0)
  expect(editor.undo()).toBe(true)
  expect(app.scriptSession.undo()).toBe(true)
  disk.hooks.beforeClose = undefined
  await app.run()
  expect(app.current().notice).toBeUndefined()
  expect(disk.files.has(path)).toBe(false)
  expect((await finishOpen(disk.dir)).scenes.map((s) => s.id)).toEqual(['start'])
})

test('actual project session reports cleanup as saved with warning and IO AbortError as a visible failure', async () => {
  const disk = memoryAuthorDirectory(await buildBlankProject('cleanup-ui'))
  const opened = await finishOpen(disk.dir),
    editor = session(opened)
  const app = await mountProjectSession(opened, editor)
  editor.dispatch(new RenameProjectCommand('saved with cleanup warning'))
  disk.hooks.beforeRemove = (path) => {
    if (path.includes('/blobs/')) throw new Error('cleanup denied')
  }
  expect(await app.run()).toBe('committed')
  expect(app.current().notice).toEqual({
    kind: 'warning',
    message: expect.stringContaining('内容已保存'),
  })
  expect(editor.isDirty()).toBe(false)
  disk.hooks.beforeRemove = undefined
  editor.dispatch(new RenameProjectCommand('unsaved after abort'))
  disk.hooks.beforeClose = (path) => {
    if (path === 'manifest.json') throw new DOMException('author write aborted', 'AbortError')
  }
  expect(await app.run()).toBe('failed')
  expect(app.current().notice).toEqual({
    kind: 'error',
    title: '保存失败',
    message: 'AbortError: author write aborted',
  })
  expect(editor.isDirty()).toBe(true)
})
