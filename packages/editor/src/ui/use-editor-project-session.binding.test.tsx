// @vitest-environment jsdom
import { act, useSyncExternalStore } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { unmountHost } from '../__tests__/react-host-cleanup.js'
import { memoryAuthorDirectory } from '../core/__tests__/author-save-fixture.js'
import {
  authorSaveStorage,
  memoryAuthorSaveStore,
} from '../core/__tests__/author-save-store-fixture.js'
import { memoryWorkspaceRecords } from '../core/__tests__/workspace-record-test-port.js'
import { EditSession } from '../core/edit-session.js'
import { finishOpen } from '../core/open-actions.js'
import { toEditorState } from '../core/project-io.js'
import { ProjectLeaveGuard } from '../core/project-leave-guard.js'
import { ScriptEditSession } from '../core/script-editor.js'
import { buildBlankProject } from '../core/seed.js'
import { stubNodeTestHost } from './__tests__/glm-leaf-workflows/node-bridge.js'
import { type EditorProjectSession, useEditorProjectSession } from './use-editor-project-session.js'

vi.mock('../core/author-save-store.js', async (original) =>
  memoryAuthorSaveStore(await original<typeof import('../core/author-save-store.js')>()),
)

const records = memoryWorkspaceRecords()
let root: Root
let host: HTMLDivElement
let disconnect: (() => void) | undefined

beforeEach(async () => {
  await stubNodeTestHost()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  authorSaveStorage.receipts.clear()
  records.install()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  try {
    await unmountHost({ host, root })
  } finally {
    disconnect?.()
    disconnect = undefined
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  }
})

async function mountBoundProject() {
  const disk = memoryAuthorDirectory(await buildBlankProject('bound-project'))
  const opened = await finishOpen(disk.dir)
  const { project, workspace, authorBaseline } = opened
  const main = new EditSession(toEditorState(project, opened.scenes, {}, {}, opened.stamps))
  const script = new ScriptEditSession({
    scenes: opened.scenes,
    items: project.authorContent.items,
    sharedScripts: project.authorContent.sharedScripts,
  })
  const projectGuard = new ProjectLeaveGuard(main, script)
  let current: EditorProjectSession
  function Harness() {
    useSyncExternalStore(
      (listener) => main.subscribe(listener),
      () => main.getVersion(),
    )
    current = useEditorProjectSession({
      main,
      script,
      projectGuard,
      projectSource: project.source,
      workspace,
      initialDirectory: opened.dir,
      authorBaseline,
    })
    return null
  }
  disconnect = projectGuard.connect()
  await act(async () => root.render(<Harness />))
  return { session: () => current, main, disk, workspace }
}

test('an opened directory has a matching clean local play identity', async () => {
  const { session, disk, workspace } = await mountBoundProject()
  expect(session().hasDirectory).toBe(true)
  expect(session().dirty).toBe(false)
  expect(session().getLocalDirectory()).toBe(disk.dir)
  expect(session().playIdentity).toEqual({
    source: 'local',
    projectId: 'bound-project',
    workspaceId: workspace.workspaceId,
  })
  expect(session().playWorkspaceId).toBe(workspace.workspaceId)
  expect(session().notice).toBeUndefined()
})

test('rename updates the display name in one undoable edit and leaves disk identity alone', async () => {
  const { session, main, disk } = await mountBoundProject()
  const before = new Map(disk.files)
  vi.spyOn(window, 'prompt').mockReturnValue('  新名字  ')
  await act(async () => session().rename())
  expect(main.getState().manifest).toMatchObject({ name: '新名字', id: 'bound-project' })
  expect(main.getHistoryVersion()).toBe(1)
  expect(session().dirty).toBe(true)
  expect(disk.files).toEqual(before)
  await act(async () => {
    expect(main.undo()).toBe(true)
  })
  expect(main.getState().manifest.name).toBe('bound-project')
})

test('staying with the existing name creates no history', async () => {
  const { session, main } = await mountBoundProject()
  vi.spyOn(window, 'prompt').mockReturnValue(main.getState().manifest.name)
  await act(async () => session().rename())
  expect(main.getHistoryVersion()).toBe(0)
  expect(session().dirty).toBe(false)
})
