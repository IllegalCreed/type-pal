import { act, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { onTestFinished, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../../__tests__/bitmap-test-port.js'
import { unmountHost } from '../../__tests__/react-host-cleanup.js'
import { memoryAuthorDirectory } from '../../core/__tests__/author-save-fixture.js'
import { battleTrialProjectFiles } from '../../core/__tests__/battle-trial-project.js'
import { createEditorSessions } from '../../core/editor-sessions.js'
import { openLocalProject } from '../../core/open-local.js'
import {
  captureEditorSaveSnapshot,
  serializeEditorSaveSnapshot,
} from '../../core/project-save-snapshot.js'
import { createLocalWorkspaceContext } from '../../core/workspace-context.js'
import { App } from '../App.js'
import { editorNavigationStorageKey } from '../use-editor-navigation-session.js'
import { installWorkspacePorts } from './script-workspace-host.js'

/** Load the caller's content before mounting. No file handle is bound to the editor. */
export async function mountAppProject(
  route: string,
  content: Record<string, unknown> | ((files: Record<string, unknown>) => void | Promise<void>),
) {
  installWorkspacePorts()
  installBrowserHardwarePorts()
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  const { href } = window.location
  const { state } = window.history
  const { title } = document
  onTestFinished(() => {
    document.title = title
    window.history.replaceState(state, '', href)
  })
  window.history.replaceState({}, '', route)
  const files = await battleTrialProjectFiles()
  if (typeof content === 'function') await content(files)
  else Object.assign(files, content)
  const opened = await openLocalProject(memoryAuthorDirectory(files).dir)
  const { project, scenes, authorBaseline } = opened
  onTestFinished(() => project.source.dispose?.())
  const sessions = createEditorSessions(project, scenes, opened)
  onTestFinished(() => sessions.history.dispose())
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const workspace = createLocalWorkspaceContext(project.manifest.id, 'blank-project')
  const storageKey = editorNavigationStorageKey(workspace.workspaceId)
  onTestFinished(() => localStorage.removeItem(storageKey))
  onTestFinished(() => unmountHost({ host, root }))
  await act(async () =>
    root.render(
      <StrictMode>
        <App
          {...sessions}
          project={project}
          workspace={workspace}
          authorBaseline={authorBaseline}
        />
      </StrictMode>,
    ),
  )
  async function reopen() {
    const files = await serializeEditorSaveSnapshot(
      captureEditorSaveSnapshot(sessions.session, sessions.script.session),
      project.source,
    )
    const opened = await openLocalProject(memoryAuthorDirectory(files).dir)
    onTestFinished(() => opened.project.source.dispose?.())
    return opened
  }
  return {
    host,
    main: sessions.session,
    script: sessions.script.session,
    history: sessions.history,
    workspace,
    reopen,
  }
}
