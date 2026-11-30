// @vitest-environment jsdom

import { afterEach, expect, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './core/__tests__/author-save-fixture.js'
import { memoryWorkspaceRecords } from './core/__tests__/workspace-record-test-port.js'
import { saveWorkspaceHandle } from './core/handle-store.js'
import { createLocalWorkspaceContext } from './core/workspace-context.js'

const { load } = vi.hoisted(() => ({ load: vi.fn() }))
vi.mock('./core/load-play-project.js', () => ({ loadPlayProject: load }))

afterEach(() => {
  document.body.replaceChildren()
  history.replaceState(null, '', '/')
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('local play reports a permission request error without reading the project', async () => {
  memoryWorkspaceRecords().install()
  const disk = memoryAuthorDirectory()
  const rejection = new DOMException('目录授权请求被浏览器拒绝', 'SecurityError')
  const handle = Object.assign(disk.dir, {
    queryPermission: async () => 'prompt',
    requestPermission: async () => {
      throw rejection
    },
  })
  const workspace = createLocalWorkspaceContext('pal', 'local-directory')
  await saveWorkspaceHandle(workspace, disk.dir.name, handle)
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  document.body.innerHTML =
    '<div id="gate" hidden><button id="gate-btn">授权</button><p id="gate-hint"></p></div>'
  history.replaceState(null, '', `/play.html?project=pal&workspace=${workspace.workspaceId}`)
  await import('./play.js')
  await vi.waitFor(() => expect(document.getElementById('gate')?.hidden).toBe(false))

  document.getElementById('gate-btn')!.click()
  const message = `${rejection.message}。请从编辑器重新打开试玩页。`
  await vi.waitFor(() =>
    expect(document.querySelector('#gate-hint.err')?.textContent).toBe(message),
  )
  expect(document.getElementById('gate-btn')).toMatchObject({ hidden: true, onclick: null })
  expect(log).toHaveBeenCalledExactlyOnceWith('[play]', message)
  expect(load).not.toHaveBeenCalled()
})
