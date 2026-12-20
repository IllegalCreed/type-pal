// @vitest-environment jsdom
import { validateAuthorScenes } from '@type-pal/content'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/bitmap-test-port.js'
import { installJsdomStageSemantics } from '../__tests__/canvas-stage-test-ports.js'
import { flowOf, settle } from '../core/__tests__/playback-canonical-fixtures.js'
import { createEditorAssetReader } from '../core/editor-asset-reader.js'
import { Playback } from '../core/playback.js'
import { loadLegalUiProject } from './__tests__/authoring-project-fixture.js'
import { CanonicalSceneScriptWorkspace } from './SceneScriptWorkspace.js'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('卸载工作区会停下正在等待的那次画布预览', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  installBrowserHardwarePorts()
  const project = await loadLegalUiProject('preview-unmount')
  const { state } = project
  const scene = state.scenes[0]
  if (!scene) throw new Error('missing scene')
  const scenes = validateAuthorScenes(state.scenes)
  const source = scenes[0]
  if (!source) throw new Error('missing author scene')
  source.hooks = {
    onEnter: {
      initial: 'arrival',
      variants: {
        arrival: {
          label: '进场',
          order: 0,
          flow: flowOf([
            { kind: 'wait', ms: 10000 },
            { kind: 'setPartyFacing', facing: 'left' },
          ]),
        },
      },
    },
  }
  validateAuthorScenes(scenes)
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  const restore = installJsdomStageSemantics()
  const start = vi.spyOn(Playback.prototype, 'playCanonical')
  const stop = vi.spyOn(Playback.prototype, 'stop')
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  let mounted = true
  try {
    await act(async () => {
      root.render(
        <CanonicalSceneScriptWorkspace
          scene={scene}
          state={{ scenes, items: [], sharedScripts: {} }}
          selectedEntityId={null}
          locale={state.locale}
          sprites={state.sprites}
          actorsById={Object.fromEntries(state.actors.map((actor) => [actor.id, actor]))}
          leaderSpriteId={undefined}
          assetBase={project.assetBase}
          projectMaps={state.maps}
          mapIndex={state.mapIndex}
          tilesets={state.tilesets ?? []}
          assetCatalog={state.assetCatalog}
          assetReader={createEditorAssetReader(project.source, state)}
          playIdentity={{
            projectId: state.manifest.id,
            workspaceId: '11111111-1111-4111-8111-111111111111',
            source: 'http',
          }}
          referenceStatus="current"
          onDispatch={() => {}}
        />,
      )
    })
    const play = host.querySelector<HTMLButtonElement>('button[aria-label="播放"]')
    if (!play) throw new Error('missing play button')
    await act(async () => {
      play.click()
      await settle()
    })
    const instance = start.mock.contexts[0]
    if (!(instance instanceof Playback)) throw new Error('preview did not start')
    expect(instance.mode).toBe('running')
    expect(instance.activePath).toBe('main/0')
    // 启动前也会 stop，单独观察卸载对同一个实例的清理。
    stop.mockClear()
    await act(async () => root.unmount())
    mounted = false
    expect(stop.mock.contexts).toContain(instance)
    expect(instance.mode).toBe('idle')
    expect(instance.activePath).toBeNull()
  } finally {
    if (mounted) await act(async () => root.unmount())
    host.remove()
    restore()
  }
})
