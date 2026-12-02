// @vitest-environment jsdom

import { act, type ComponentProps, useState } from 'react'
import type { Root } from 'react-dom/client'
import { expect, onTestFinished, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './core/__tests__/author-save-fixture.js'
import { RenameProjectCommand } from './core/commands.js'
import type { Opened } from './core/open-actions.js'
import { openLocalProject } from './core/open-local.js'
import { buildBlankProject } from './core/seed.js'
import { createLocalWorkspaceContext } from './core/workspace-context.js'
import type { App } from './ui/App.js'

const host = vi.hoisted(() => ({
  root: undefined as Root | undefined,
  openFromPicker: undefined as ((opened: Opened) => void) | undefined,
  app: undefined as ComponentProps<typeof App> | undefined,
}))

vi.mock('react-dom/client', async (original) => {
  const client = await original<typeof import('react-dom/client')>()
  return {
    ...client,
    createRoot(...args: Parameters<typeof client.createRoot>) {
      const root = client.createRoot(...args)
      host.root = root
      return root
    },
  }
})

vi.mock('./ui/ProjectPicker.js', () => ({
  ProjectPicker({ onOpened }: { onOpened: (opened: Opened) => void }) {
    host.openFromPicker = onOpened
    return null
  },
}))

vi.mock('./ui/App.js', () => ({
  App(props: ComponentProps<typeof App>) {
    host.app = props
    const [draft, setDraft] = useState('新会话')
    return (
      <button type="button" onClick={() => setDraft('旧会话草稿')}>
        {draft}
      </button>
    )
  },
}))

test('reopening a workspace remounts its editor with fresh author sessions', async () => {
  const { Blob } = await vi.importActual<{ Blob: typeof globalThis.Blob }>('node:buffer')
  const originalUrl = window.location.href
  const originalHistoryState = window.history.state
  const container = document.createElement('div')
  container.id = 'root'
  document.body.append(container)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('Blob', Blob)
  window.history.replaceState({}, '', '/?picker')
  onTestFinished(async () => {
    await act(async () => host.root?.unmount())
    container.remove()
    window.history.replaceState(originalHistoryState, '', originalUrl)
    vi.unstubAllGlobals()
    host.root = undefined
    host.openFromPicker = undefined
    host.app = undefined
  })

  const directory = memoryAuthorDirectory(await buildBlankProject('workspace-reopen'))
  const firstOpen = await openLocalProject(directory.dir)
  const workspace = createLocalWorkspaceContext(firstOpen.project.manifest.id, 'local-directory')
  onTestFinished(() => firstOpen.project.source.dispose?.())

  await act(async () => {
    await import('./main.js')
  })
  const open = host.openFromPicker
  if (!open) throw new Error('The mounted startup screen did not expose its open callback')
  await act(async () => open({ ...firstOpen, dir: directory.dir, workspace }))
  const first = host.app
  if (!first) throw new Error('Opening the project did not mount the editor')

  expect(first.authorBaseline).toBe(firstOpen.authorBaseline)
  await act(async () => {
    first.session.dispatch(new RenameProjectCommand('未保存的项目名'))
    container.querySelector('button')!.click()
  })
  expect(container.textContent).toBe('旧会话草稿')
  expect(first.history.canUndo()).toBe(true)

  const secondOpen = await openLocalProject(directory.dir)
  onTestFinished(() => secondOpen.project.source.dispose?.())
  const reopen = first.onOpened
  if (!reopen) throw new Error('The editor did not expose its reopen callback')
  await act(async () => reopen({ ...secondOpen, dir: directory.dir, workspace }))
  const second = host.app
  if (!second) throw new Error('Reopening the project did not mount the editor')

  expect(container.textContent).toBe('新会话')
  expect(second.workspace.workspaceId).toBe(first.workspace.workspaceId)
  expect(second.authorBaseline).toBe(secondOpen.authorBaseline)
  expect(second.authorBaseline).not.toBe(first.authorBaseline)
  expect(second.session).not.toBe(first.session)
  expect(second.script.session).not.toBe(first.script.session)
  expect(second.history).not.toBe(first.history)
  expect(second.history.canUndo()).toBe(false)
  expect(second.history.canRedo()).toBe(false)
  expect(second.session.getState().manifest.name).toBe('workspace-reopen')
  second.history.assertSessions(second.session, second.script.session)
  expect(first.history.canUndo()).toBe(true)
})
