// @vitest-environment jsdom

import { PROJECT_SAVE_STATE_PATH } from '@type-pal/reforge'
import { act, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { memoryAuthorDirectory } from '../core/__tests__/author-save-fixture.js'
import {
  authorSaveStorage,
  memoryAuthorSaveStore,
} from '../core/__tests__/author-save-store-fixture.js'
import { memoryWorkspaceRecords } from '../core/__tests__/workspace-record-test-port.js'
import { RenameProjectCommand, UpdateSceneNameCommand } from '../core/commands.js'
import { EditSession } from '../core/edit-session.js'
import { EditorHistoryCoordinator } from '../core/editor-history-coordinator.js'
import { finishOpen } from '../core/open-actions.js'
import { toEditorState } from '../core/project-io.js'
import { ScriptEditSession } from '../core/script-editor.js'
import { projectEditorItemShells } from '../core/script-editor-projection.js'
import { buildBlankProject } from '../core/seed.js'
import { App } from './App.js'

// Canvas pixels belong to the scene presentation tests. The mounted App still owns
// the real editor, history, keyboard handling and author persistence in these tests.
vi.mock('./SceneCanvas.js', () => ({ SceneCanvas: () => <div /> }))
vi.mock('../core/author-save-store.js', async (original) =>
  memoryAuthorSaveStore(await original<typeof import('../core/author-save-store.js')>()),
)

const records = memoryWorkspaceRecords()
const unmounts: Array<() => Promise<void>> = []
let restoreLocation: () => void
beforeEach(async () => {
  records.install()
  authorSaveStorage.receipts.clear()
  const { Blob } = await vi.importActual<{ Blob: typeof globalThis.Blob }>('node:buffer')
  vi.stubGlobal('Blob', Blob)
  vi.stubGlobal('isSecureContext', true)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  const url = window.location.href
  const state = window.history.state
  window.history.replaceState({}, '', '/?module=scene&page=workspace')
  restoreLocation = () => window.history.replaceState(state, '', url)
})
afterEach(async () => {
  try {
    for (const unmount of unmounts.splice(0).reverse()) await unmount()
  } finally {
    restoreLocation?.()
    vi.unstubAllGlobals()
  }
})

async function mountWorkspace(disk: ReturnType<typeof memoryAuthorDirectory>) {
  const { project, scenes, stamps, workspace, authorBaseline } = await finishOpen(disk.dir)
  const editor = new EditSession({
    ...toEditorState(project, scenes, {}, {}, stamps),
    items: projectEditorItemShells(project),
  })
  const script = new ScriptEditSession({
    scenes,
    items: project.authorContent.items,
    sharedScripts: project.authorContent.sharedScripts,
  })
  const history = new EditorHistoryCoordinator(editor, script)
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  let mounted = true
  const unmount = async () => {
    if (!mounted) return
    mounted = false
    try {
      await act(async () => root.unmount())
    } finally {
      host.remove()
      project.source.dispose?.()
    }
  }
  unmounts.push(unmount)
  await act(async () => {
    root.render(
      <StrictMode>
        <App
          session={editor}
          history={history}
          script={{ session: script }}
          project={project}
          workspace={workspace}
          authorBaseline={authorBaseline}
          initialDir={disk.dir}
          onOpened={() => {}}
          onBackToPicker={() => {}}
        />
      </StrictMode>,
    )
  })
  return { host, editor, workspace, unmount }
}

test('unmount releases the old history and reopening the workspace presents only the new session', async () => {
  const disk = memoryAuthorDirectory(await buildBlankProject('workspace-lifecycle'))
  const first = await mountWorkspace(disk)
  expect(first.host.querySelector('[aria-label="场景编排工作区"]')).not.toBeNull()
  expect(first.host.textContent).toContain('workspace-lifecycle')
  await act(async () => {
    expect(first.editor.dispatch(new RenameProjectCommand('未保存的名称'))).toBe(true)
  })
  expect(first.host.textContent).toContain('未保存的名称')
  await first.unmount()

  const next = await mountWorkspace(disk)
  expect(next.workspace.workspaceId).toBe(first.workspace.workspaceId)
  expect(() => first.editor.dispatch(new RenameProjectCommand('卸载后的改名'))).toThrow(
    '项目历史已断开',
  )
  expect(next.host.textContent).toContain('workspace-lifecycle')
  expect(next.host.textContent).not.toContain('未保存的名称')
  expect(next.host.textContent).not.toContain('卸载后的改名')
  expect(next.editor.canUndo()).toBe(false)
})

test('Cmd+S commits the current workspace and releases the keyboard handler on unmount', async () => {
  const disk = memoryAuthorDirectory(await buildBlankProject('workspace-shortcut'))
  const { host, editor, unmount } = await mountWorkspace(disk)
  await act(async () => {
    expect(editor.dispatch(new RenameProjectCommand('快捷键保存的工程'))).toBe(true)
    expect(editor.dispatch(new UpdateSceneNameCommand('start', '快捷键保存的场景'))).toBe(true)
  })
  disk.resetChanges()
  const saveShortcut = () =>
    new KeyboardEvent('keydown', { key: 's', metaKey: true, cancelable: true, bubbles: true })
  const mountedKey = saveShortcut()
  await act(async () => window.dispatchEvent(mountedKey))
  expect(mountedKey.defaultPrevented).toBe(true)
  await act(async () => {
    await vi.waitFor(() => expect(editor.isDirty()).toBe(false), { timeout: 3000, interval: 10 })
  })
  expect(host.querySelector('[aria-busy="true"]')).toBeNull()
  expect(disk.changes.closes).toEqual(
    expect.arrayContaining(['manifest.json', 'content/scenes/index.json', PROJECT_SAVE_STATE_PATH]),
  )
  expect(disk.json(PROJECT_SAVE_STATE_PATH)).toMatchObject({
    kind: 'type-pal-author-save',
    phase: 'committed',
  })
  expect(disk.json('manifest.json').name).toBe('快捷键保存的工程')
  expect(disk.json('content/scenes/index.json')).toEqual({
    version: 1,
    scenes: [{ id: 'start', name: '快捷键保存的场景', path: 'content/scenes/start.json' }],
  })

  await unmount()
  disk.resetChanges()
  const unmountedKey = saveShortcut()
  await act(async () => window.dispatchEvent(unmountedKey))
  expect(unmountedKey.defaultPrevented).toBe(false)
  expect(disk.changes).toEqual({ creates: [], closes: [], removes: [] })
})
