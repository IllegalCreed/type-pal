import {
  type AuthorSceneDef,
  type AuthorScriptFlow,
  checkAuthorScriptFlow,
  type FlowCursor,
  type SceneDef,
  validateAuthorScenes,
  validateAuthorSharedScripts,
} from '@type-pal/content'
import type { FileSource } from '@type-pal/reforge'
import { act, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { onTestFinished, vi } from 'vitest'
import { createEditorAssetReader, type EditorAssetReader } from '../core/editor-asset-reader.js'
import { Playback } from '../core/playback.js'
import { type LegalProject, loadLegalUiProject } from '../ui/__tests__/authoring-project-fixture.js'
import { PreviewCanvas } from '../ui/PreviewCanvas.js'
import { installBrowserHardwarePorts } from './bitmap-test-port.js'
import { requireRealCanvas2d } from './canvas-pixels.js'
import { installJsdomStageSemantics } from './canvas-stage-test-ports.js'
import { pollUntil } from './preview-clock.js'
import { installReactActEnvironment } from './react-io-wait.js'

/** Register teardown before loading. Each subsequent mount unmounts before these ports are restored. */
export async function previewCanvasProject(name: string) {
  const restoreAct = installReactActEnvironment()
  onTestFinished(restoreAct)
  const restoreStage = installJsdomStageSemantics()
  onTestFinished(() => {
    if (vi.isFakeTimers()) vi.useRealTimers()
    vi.restoreAllMocks()
    restoreStage()
    vi.unstubAllGlobals()
  })
  installBrowserHardwarePorts()
  requireRealCanvas2d()
  const legal = await loadLegalUiProject(name)
  onTestFinished(() => legal.source.dispose?.())
  return legal
}

interface PreviewOptions {
  flow?: AuthorScriptFlow
  cursor?: FlowCursor
  hint?: string
  sceneFraming?: boolean
  focusEntityId?: string
}

function MountedCanvas(
  props: PreviewOptions & {
    legal: LegalProject
    playback: Playback
    scene: SceneDef
    source: AuthorSceneDef
    reader: EditorAssetReader
  },
) {
  const [, renderUi] = useState(0)
  useEffect(() => {
    const notify = () => renderUi((value) => value + 1)
    props.playback.onUi = notify
    return () => {
      if (props.playback.onUi === notify) props.playback.onUi = undefined
    }
  }, [props.playback])
  const { state } = props.legal
  const { flow, scene, source } = props
  const actorsById = useMemo(
    () => Object.fromEntries((state.actors ?? []).map((actor) => [actor.id, actor])),
    [state.actors],
  )
  const sharedScripts = useMemo(
    () => validateAuthorSharedScripts(state.sharedScripts ?? {}),
    [state.sharedScripts],
  )
  const startPlayback = flow
    ? (paused: boolean) => {
        props.playback.playCanonical('preview-fixture', flow, {
          scene: source,
          actorsById,
          sharedScripts,
          cursor: props.cursor,
          paused,
        })
      }
    : undefined
  return (
    <PreviewCanvas
      scene={scene}
      playIdentity={{
        projectId: state.manifest.id,
        workspaceId: '11111111-1111-4111-8111-111111111111',
        source: 'http',
      }}
      focusEntityId={props.focusEntityId}
      sprites={state.sprites ?? []}
      actorsById={actorsById}
      leaderSpriteId={undefined}
      assetBase={props.legal.assetBase}
      assetCatalog={state.assetCatalog}
      assetReader={props.reader}
      projectMaps={state.maps}
      mapIndex={state.mapIndex}
      tilesets={state.tilesets ?? []}
      locale={state.locale ?? {}}
      playback={props.playback}
      canonicalFlow={props.flow}
      canonicalCursor={props.cursor}
      canonicalSharedScripts={sharedScripts}
      startPlayback={startPlayback}
      hint={props.hint}
      sceneFraming={props.sceneFraming}
    />
  )
}

export async function mountPreviewCanvas(
  legal: LegalProject,
  input: PreviewOptions & { source?: FileSource } = {},
) {
  if (input.flow) checkAuthorScriptFlow(input.flow, 'preview.flow')
  function readScene() {
    const scene = structuredClone(legal.state.scenes[0])
    if (!scene) throw new Error('Preview fixture requires a projected scene')
    const source = validateAuthorScenes(legal.state.scenes).find(({ id }) => id === scene.id)
    if (!source) throw new Error('Preview fixture requires an authored scene')
    return { scene, source, playback: new Playback(scene, { locale: legal.state.locale }) }
  }
  let current = readScene()
  const host = document.createElement('div')
  host.style.width = '640px'
  host.style.height = '480px'
  document.body.append(host)
  const root = createRoot(host)
  let reader = createEditorAssetReader(input.source ?? legal.source, () => legal.state)
  let sceneFraming = input.sceneFraming
  const render = async (): Promise<void> => {
    await act(async () => {
      root.render(
        <MountedCanvas
          legal={legal}
          {...current}
          cursor={input.cursor}
          reader={reader}
          flow={input.flow}
          hint={input.hint}
          sceneFraming={sceneFraming}
          focusEntityId={input.focusEntityId}
        />,
      )
    })
  }
  let mounted = true
  const unmount = async () => {
    if (!mounted) return
    mounted = false
    try {
      await act(async () => root.unmount())
    } finally {
      host.remove()
      current.playback.stop()
    }
  }
  onTestFinished(unmount)
  await render()
  return {
    get sessionPlayback() {
      return current.playback
    },
    host,
    get scene() {
      return current.scene
    },
    render,
    async refreshScene() {
      const previous = current
      current = readScene()
      try {
        await render()
      } finally {
        previous.playback.stop()
      }
    },
    async changeSource(source: FileSource) {
      reader = createEditorAssetReader(source, () => legal.state)
      await render()
    },
    async frameScene(frame: boolean) {
      sceneFraming = frame
      await render()
    },
    canvas(): HTMLCanvasElement {
      const canvas = host.querySelector<HTMLCanvasElement>('canvas.preview-canvas--interactive')
      if (!canvas) throw new Error('PreviewCanvas 主画布未挂载')
      return canvas
    },
    unmount,
  }
}

export type MountedPreviewCanvas = Awaited<ReturnType<typeof mountPreviewCanvas>>

export async function pumpPreviewRaf(times = 4): Promise<void> {
  for (let frame = 0; frame < times; frame++) {
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    })
  }
}

export async function waitForPreviewAssets(session: MountedPreviewCanvas): Promise<void> {
  await pollUntil(
    () =>
      session.host.textContent?.includes('就绪') === true &&
      !session.host.querySelector('.preview-tip.err') &&
      !session.host.textContent.includes('加载资产'),
    'Preview canvas assets ready',
  )
}

/** Only asset lifecycle tests need to operate on a still-loading canvas. */
export async function readyPreviewCanvas(...args: Parameters<typeof mountPreviewCanvas>) {
  const session = await mountPreviewCanvas(...args)
  await waitForPreviewAssets(session)
  return session
}
