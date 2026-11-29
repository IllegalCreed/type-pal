// @vitest-environment jsdom

import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/bitmap-test-port.js'
import { installJsdomStageSemantics, pointerOn } from '../__tests__/canvas-stage-test-ports.js'
import { installReactActEnvironment, waitForReact } from '../__tests__/react-io-wait.js'
import { EditSession } from '../core/edit-session.js'
import { createEditorAssetReader } from '../core/editor-asset-reader.js'
import { AddEntityCommand } from '../core/entity-commands.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import { type LegalProject, loadLegalUiProject } from './__tests__/authoring-project-fixture.js'
import { SceneCanvas } from './SceneCanvas.js'

const ZONE = { clientX: 9, clientY: 32 }
const OPEN_SPACE = { clientX: 80, clientY: 80 }

let host: HTMLDivElement
let root: Root
let restoreDom: () => void
let restoreActEnvironment: () => void
const moveEntity = vi.fn<(id: string, cell: { col: number; row: number }) => void>()
const addEntity = vi.fn<(cell: { col: number; row: number }) => void>()
const selectEntity = vi.fn<(id: string) => void>()
const clearSelection = vi.fn()

beforeEach(() => {
  restoreActEnvironment = installReactActEnvironment()
  installBrowserHardwarePorts()
  restoreDom = installJsdomStageSemantics()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  vi.clearAllMocks()
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  restoreDom()
  vi.unstubAllGlobals()
  restoreActEnvironment()
})

function Harness(props: {
  project: LegalProject
  session: EditSession
  reader: ReturnType<typeof createEditorAssetReader>
  placing: boolean
}) {
  const [selected, select] = useState<string | null>('zone-a')
  const state = props.session.getState()
  return (
    <SceneCanvas
      scene={state.scenes[0]!}
      sprites={state.sprites ?? []}
      actorsById={Object.fromEntries((state.actors ?? []).map((actor) => [actor.id, actor]))}
      leaderSpriteId={undefined}
      assetBase={props.project.assetBase}
      assetCatalog={state.assetCatalog}
      assetReader={props.reader}
      projectMaps={state.maps}
      mapIndex={state.mapIndex}
      tilesets={state.tilesets ?? []}
      selectedEntityId={selected}
      selectedAnchor={null}
      placingEntity={props.placing}
      layers={{
        base: true,
        cover: true,
        entities: true,
        grid: false,
        blocked: false,
        entries: false,
        ghosts: true,
      }}
      onSelectEntity={(id) => {
        selectEntity(id)
        select(id)
      }}
      onMoveEntity={moveEntity}
      onSelectAnchor={() => undefined}
      onMoveAnchor={() => undefined}
      onAddAt={addEntity}
      onClearSelection={() => {
        select(null)
        clearSelection()
      }}
    />
  )
}

async function mount(name = '进门触发区') {
  const project = await loadLegalUiProject('scene-canvas-presentation')
  const session = new EditSession(project.state)
  session.dispatch(
    new AddEntityCommand('start', {
      id: 'zone-a',
      zone: true,
      label: name,
      pos: { col: 0, row: 0, height: 0 },
    }),
  )
  assertProjectSaveValid(session.getState())
  const reader = createEditorAssetReader(project.source, () => session.getState())
  async function render(placing = false): Promise<void> {
    await act(async () => root.render(<Harness {...{ project, session, reader, placing }} />))
  }
  await render()
  // The blank 12×12 map fits the 100px test viewport at 21%.
  await waitForReact(() =>
    expect(host.querySelector('.canvas-note')?.textContent).toMatch(/ · 21%$/),
  )
  const canvas = host.querySelector('canvas')!
  async function pointer(type: Parameters<typeof pointerOn>[1], at = OPEN_SPACE): Promise<void> {
    await act(async () => pointerOn(canvas, type, at))
  }
  return { canvas, pointer, render }
}

describe('SceneCanvas selection and pointer presentation', () => {
  test.each([
    '进门触发区',
    '厨房触发区',
  ])('shows the zone label %s and its stable ID', async (name) => {
    const { pointer } = await mount(name)
    await pointer('pointerdown', ZONE)
    await pointer('pointerup', ZONE)
    expect(host.querySelector('[aria-label="地图选中实体"]')?.textContent).toBe(
      `${name} · zone-a · `,
    )
    expect(selectEntity.mock.calls).toEqual([['zone-a']])
    expect(moveEntity).not.toHaveBeenCalled()
    expect(clearSelection).not.toHaveBeenCalled()
  })

  test('empty clicks clear selection while empty drags retain it', async () => {
    const { pointer } = await mount()
    await pointer('pointerdown', ZONE)
    await pointer('pointerup', ZONE)
    await pointer('pointerdown')
    await pointer('pointermove', { clientX: 90, clientY: 80 })
    await pointer('pointerup', { clientX: 90, clientY: 80 })
    expect(host.querySelector('[aria-label="地图选中实体"]')).not.toBeNull()
    expect(clearSelection).not.toHaveBeenCalled()

    await pointer('pointerdown')
    await pointer('pointerup')
    expect(host.querySelector('[aria-label="地图选中实体"]')).toBeNull()
    expect(clearSelection).toHaveBeenCalledOnce()
  })

  test('moving an unpainted zone reaches the precise authoring callback', async () => {
    const { pointer } = await mount()
    const target = { clientX: 12, clientY: 37 }
    await pointer('pointerdown', ZONE)
    await pointer('pointermove', target)
    await pointer('pointerup', target)
    expect(moveEntity.mock.calls).toEqual([['zone-a', { col: 2, row: 1 }]])
    expect(clearSelection).not.toHaveBeenCalled()
  })

  test('hover, pan, cancel and placement expose matching cursor states', async () => {
    const { canvas, pointer, render } = await mount()
    expect(canvas.style.cursor).toBe('grab')
    await pointer('pointermove', ZONE)
    expect(canvas.style.cursor).toBe('move')
    await pointer('pointerdown')
    expect(canvas.style.cursor).toBe('grabbing')
    await pointer('pointercancel')
    expect(canvas.style.cursor).toBe('grab')

    await render(true)
    expect(canvas.style.cursor).toBe('crosshair')
    await pointer('pointerdown')
    await pointer('pointerup')
    expect(addEntity).toHaveBeenCalledOnce()

    await render()
    await pointer('pointerleave')
    expect(canvas.style.cursor).toBe('grab')
  })
})
