// @vitest-environment jsdom

import { type AuthorSceneDef, validateSprites } from '@type-pal/content'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/bitmap-test-port.js'
import { installJsdomStageSemantics } from '../__tests__/canvas-stage-test-ports.js'
import { loadFixtureProjectMaps } from '../__tests__/project-map-fixtures.js'
import { installReactActEnvironment, waitForReact } from '../__tests__/react-io-wait.js'
import { memoryAuthorDirectory } from '../core/__tests__/author-save-fixture.js'
import { createEmptyAuthorDiskBaseline } from '../core/author-disk-baseline.js'
import { EditSession } from '../core/edit-session.js'
import { EditorHistoryCoordinator } from '../core/editor-history-coordinator.js'
import { openLocalProject } from '../core/open-local.js'
import { toEditorState } from '../core/project-io.js'
import {
  captureEditorSaveSnapshot,
  serializeEditorSaveSnapshot,
} from '../core/project-save-snapshot.js'
import { ScriptEditSession } from '../core/script-editor.js'
import { buildBlankProject } from '../core/seed.js'
import { createLocalWorkspaceContext } from '../core/workspace-context.js'
import { clickCheckboxByLabel, fieldControlByLabel } from './__tests__/dom-gestures.js'
import { App } from './App.js'

afterEach(() => vi.unstubAllGlobals())

const wave = { sprite: 'hero', action: 'wave', loop: false }
const stand = { sprite: 'hero', action: 'stand', loop: false }

test.each([
  'alternate authored page',
  'entity without pages',
] as const)('an action chosen through the App is preserved on reopen for an %s', async (kind) => {
  const restoreAct = installReactActEnvironment()
  installBrowserHardwarePorts()
  const restoreStage = installJsdomStageSemantics()
  class LayoutObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', LayoutObserver)
  vi.stubGlobal('IntersectionObserver', LayoutObserver)
  const previousUrl = location.href
  history.replaceState({}, '', '/?module=scene&page=workspace')
  const files = await buildBlankProject('scene-page-actions')
  const sprite = validateSprites(files['content/sprites.json'])[0]!
  files['content/sprites.json'] = [
    {
      ...sprite,
      poses: {
        wave: { label: '挥手', order: 0, steps: [{ frame: 0, durationMs: 200 }] },
        stand: { label: '站立', order: 1, steps: [{ frame: 1, durationMs: 200 }] },
      },
    },
  ]
  const entity: AuthorSceneDef['entities'][number] = {
    id: 'guide',
    label: '向导',
    sprite: 'hero',
    pos: { col: 12, row: 0, height: 0 },
    ...(kind === 'alternate authored page'
      ? {
          initialPage: 'day',
          pages: [
            { id: 'day', label: '白天', animation: stand },
            { id: 'night', label: '夜间' },
          ],
        }
      : {}),
  }
  files['content/scenes/start.json'] = {
    id: 'start',
    mapId: 'start',
    entry: { pos: { col: 12, row: 0, height: 0 }, facing: 'down' },
    entities: [entity],
  } satisfies AuthorSceneDef
  const opened = await openLocalProject(memoryAuthorDirectory(files).dir)
  const maps = await loadFixtureProjectMaps(opened.project)
  const state = toEditorState(opened.project, opened.scenes, maps, {}, opened.stamps)
  const main = new EditSession(state)
  const script = new ScriptEditSession({
    scenes: opened.scenes,
    items: opened.project.authorContent.items,
    sharedScripts: opened.project.authorContent.sharedScripts,
  })
  const timeline = new EditorHistoryCoordinator(main, script)
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  try {
    await act(async () => {
      root.render(
        <App
          project={opened.project}
          session={main}
          script={{ session: script }}
          history={timeline}
          workspace={createLocalWorkspaceContext(opened.project.manifest.id, 'blank-project')}
          authorBaseline={createEmptyAuthorDiskBaseline(opened.project.manifest.id)}
        />,
      )
    })
    await waitForReact(() => {
      expect(host.querySelector('.scene-entity-group button.node')?.textContent).toContain('向导')
    })
    await act(async () =>
      host.querySelector<HTMLButtonElement>('.scene-entity-group button.node')!.click(),
    )
    if (kind === 'alternate authored page') {
      const page = fieldControlByLabel<HTMLButtonElement>(host, '实体页')
      await act(async () => page.click())
      const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
        (candidate) => candidate.textContent?.includes('夜间'),
      )
      expect(option).toBeDefined()
      await act(async () => option?.click())
    }
    await clickCheckboxByLabel(host, '页面激活时播放预制动作')
    expect(host.querySelector('[aria-label="页面默认动作"]')?.textContent).toContain('挥手')

    expect(timeline.getUndoLabel()).toBe('编辑实体页预制动作')
    const readAuthorEntity = () =>
      script.getState().scenes[0]?.entities.find(({ id }) => id === entity.id)
    await act(async () => expect(timeline.undo()).toBe(true))
    expect(timeline.canUndo()).toBe(false)
    expect(readAuthorEntity()?.pages).toEqual(entity.pages)
    expect(readAuthorEntity()?.initialPage).toBe(entity.initialPage)
    await act(async () => expect(timeline.redo()).toBe(true))

    const output = await serializeEditorSaveSnapshot(
      captureEditorSaveSnapshot(main, script),
      opened.project.source,
    )
    const reopened = await openLocalProject(memoryAuthorDirectory(output).dir)
    const stored = reopened.scenes[0]?.entities.find(({ id }) => id === entity.id)
    if (kind === 'alternate authored page') {
      expect(stored?.pages?.find(({ id }) => id === 'day')?.animation).toEqual(stand)
      expect(stored?.pages?.find(({ id }) => id === 'night')?.animation).toEqual(wave)
    } else {
      expect(stored?.initialPage).toBe('default')
      expect(stored?.pages).toEqual([{ id: 'default', label: '默认模式', animation: wave }])
    }
    await waitForReact(() => expect(host.querySelector('.scene-entity-inspector')).not.toBeNull())
  } finally {
    await act(async () => root.unmount())
    host.remove()
    history.replaceState({}, '', previousUrl)
    restoreStage()
    restoreAct()
  }
})
