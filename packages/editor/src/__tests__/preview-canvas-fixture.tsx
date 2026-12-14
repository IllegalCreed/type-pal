import {
  type AuthorSceneDef,
  type AuthorScriptFlow,
  type SceneDef,
  validateAuthorScenes,
  validateAuthorSharedScripts,
} from '@type-pal/content'
import type { FileSource } from '@type-pal/reforge'
import { act, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createEditorAssetReader, type EditorAssetReader } from '../core/editor-asset-reader.js'
import { Playback } from '../core/playback.js'
import { PreviewCanvas } from '../ui/PreviewCanvas.js'
import type { LegalProject } from './cursor-asset-r1/kit.js'

function MountedCanvas(props: {
  legal: LegalProject
  playback: Playback
  scene: SceneDef
  source: AuthorSceneDef
  reader: EditorAssetReader
  flow?: AuthorScriptFlow
  hint?: string
  sceneFraming?: boolean
  focusEntityId?: string
}) {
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
          paused,
        })
      }
    : undefined
  return (
    <PreviewCanvas
      scene={scene}
      stages={[]}
      sourceKey={`scene:${source.id}:preview`}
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
      canonicalSharedScripts={sharedScripts}
      startPlayback={startPlayback}
      hint={props.hint}
      sceneFraming={props.sceneFraming}
    />
  )
}

export async function mountPreviewCanvas(
  legal: LegalProject,
  input: {
    flow?: AuthorScriptFlow
    source?: FileSource
    hint?: string
    sceneFraming?: boolean
    focusEntityId?: string
  } = {},
) {
  const scene = structuredClone(legal.state.scenes?.[0])
  if (!scene) throw new Error('Preview fixture requires a projected scene')
  const source = validateAuthorScenes(legal.state.scenes ?? []).find(({ id }) => id === scene.id)
  if (!source) throw new Error('Preview fixture requires an authored scene')
  const playback = new Playback(scene, undefined, undefined, legal.state.locale)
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
          playback={playback}
          scene={scene}
          source={source}
          reader={reader}
          flow={input.flow}
          hint={input.hint}
          sceneFraming={sceneFraming}
          focusEntityId={input.focusEntityId}
        />,
      )
    })
  }
  const unmount = async () => {
    await act(async () => {
      root.unmount()
      playback.stop()
    })
    host.remove()
  }
  try {
    await render()
  } catch (error) {
    await unmount()
    throw error
  }
  return {
    sessionPlayback: playback,
    host,
    scene,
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
