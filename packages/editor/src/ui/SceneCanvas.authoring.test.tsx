// @vitest-environment jsdom

import type { SceneDef } from '@type-pal/content'
import type { AssetBase, ProjectMap } from '@type-pal/reforge'
import { buildBlankProjectMap } from '@type-pal/reforge'
import { act, useState, useSyncExternalStore } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/bitmap-test-port.js'
import {
  installJsdomStageSemantics,
  pointerOn,
  wheelOn,
} from '../__tests__/canvas-stage-test-ports.js'
import { gatedFileSource } from '../__tests__/gated-file-source.js'
import { installReactActEnvironment, waitForReact } from '../__tests__/react-io-wait.js'
import { EditSession } from '../core/edit-session.js'
import { createEditorAssetReader, type EditorAssetReader } from '../core/editor-asset-reader.js'
import { AddEntityCommand, MoveEntityCommand } from '../core/entity-commands.js'
import { UpdateSceneCommand, UpsertSceneEntryCommand } from '../core/scene-commands.js'
import { loadLegalUiProject } from './__tests__/authoring-project-fixture.js'
import { loadLegalProjectWithDiskMaps } from './__tests__/scene-stage-project-fixture.js'
import { sceneGridClient } from './__tests__/stage-test-coordinates.js'
import { type SceneAnchorSelection, SceneCanvas } from './SceneCanvas.js'
import { fitStageView, mapBoxOf, type StageView } from './scene-stage.js'

const SCENE_ID = 'start'
const TILESET_ASSET = 'tileset.generated.starter'

interface AnchorMove {
  anchor: SceneAnchorSelection
  cell: { col: number; row: number }
}

interface Logs {
  selectAnchors: SceneAnchorSelection[]
  anchorMoves: AnchorMove[]
  selectEntities: string[]
  entityMoves: Array<{ id: string; cell: { col: number; row: number } }>
  adds: Array<{ col: number; row: number }>
  clears: number
}

let host: HTMLDivElement
let root: Root
let logs: Logs
let restoreDom: () => void
let restoreActEnvironment: () => void

beforeEach(() => {
  restoreActEnvironment = installReactActEnvironment()
  installBrowserHardwarePorts()
  restoreDom = installJsdomStageSemantics()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  logs = {
    selectAnchors: [],
    anchorMoves: [],
    selectEntities: [],
    entityMoves: [],
    adds: [],
    clears: 0,
  }
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
  restoreDom()
  restoreActEnvironment()
})

function canvas(): HTMLCanvasElement {
  const element = host.querySelector('canvas')
  expect(element, '场景画布').not.toBeNull()
  return element!
}

function noteText(): string {
  const text = host.querySelector('.canvas-note')?.textContent
  expect(text, '画布状态').toBeTruthy()
  return text!
}

function sceneView(map: { width: number; height: number }): StageView {
  return fitStageView(mapBoxOf(map, undefined), { w: 100, h: 100 }, 0.96)
}

/** Wire the canvas callbacks to the same author commands as the App scene workspace. */
function Harness(props: {
  session: EditSession
  reader: EditorAssetReader
  assetBase: AssetBase
  placing: boolean
}) {
  useSyncExternalStore(
    (callback) => props.session.subscribe(callback),
    () => props.session.getVersion(),
  )
  const state = props.session.getState()
  const scene = state.scenes.find((candidate) => candidate.id === SCENE_ID) as SceneDef
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null)
  const [selectedAnchor, setSelectedAnchor] = useState<SceneAnchorSelection | null>(null)
  return (
    <SceneCanvas
      scene={scene}
      sprites={state.sprites ?? []}
      actorsById={Object.fromEntries((state.actors ?? []).map((actor) => [actor.id, actor]))}
      leaderSpriteId={undefined}
      assetBase={props.assetBase}
      assetCatalog={state.assetCatalog}
      assetReader={props.reader}
      projectMaps={state.maps}
      mapIndex={state.mapIndex}
      tilesets={state.tilesets ?? []}
      selectedEntityId={selectedEntityId}
      selectedAnchor={selectedAnchor}
      placingEntity={props.placing}
      layers={{
        base: true,
        cover: true,
        entities: true,
        grid: false,
        blocked: false,
        entries: true,
        ghosts: true,
      }}
      onSelectEntity={(id) => {
        logs.selectEntities.push(id)
        setSelectedEntityId(id)
      }}
      onMoveEntity={(id, cell) => {
        logs.entityMoves.push({ id, cell })
        const entity = scene.entities.find((candidate) => candidate.id === id)
        if (entity)
          props.session.dispatch(
            new MoveEntityCommand(SCENE_ID, id, {
              col: cell.col,
              row: cell.row,
              height: entity.pos.height,
            }),
          )
      }}
      onSelectAnchor={(anchor) => {
        logs.selectAnchors.push(anchor)
        setSelectedAnchor(anchor)
      }}
      onMoveAnchor={(anchor, cell) => {
        logs.anchorMoves.push({ anchor, cell })
        if (anchor.kind === 'default') {
          props.session.dispatch(
            new UpdateSceneCommand(SCENE_ID, {
              entry: { pos: { ...scene.entry.pos, ...cell }, facing: scene.entry.facing },
            }),
          )
          return
        }
        const entry = scene.entries?.[anchor.id]
        if (entry)
          props.session.dispatch(
            new UpsertSceneEntryCommand(SCENE_ID, anchor.id, {
              ...entry,
              pos: { ...entry.pos, ...cell },
            }),
          )
      }}
      onAddAt={(cell) => logs.adds.push(cell)}
      onClearSelection={() => {
        logs.clears += 1
        setSelectedEntityId(null)
        setSelectedAnchor(null)
      }}
    />
  )
}

interface Mounted {
  session: EditSession
  reader: EditorAssetReader
  assetBase: AssetBase
  map: ProjectMap
}

async function mount(options: { placing?: boolean; seedActor?: boolean } = {}): Promise<Mounted> {
  const legal = await loadLegalUiProject('scene-canvas-authoring')
  const session = new EditSession(legal.state)
  if (options.seedActor)
    session.dispatch(
      new AddEntityCommand(SCENE_ID, {
        id: 'guard',
        actor: 'hero',
        pos: { col: 4, row: 4, height: 0 },
        facing: 'down',
      }),
    )
  const reader = createEditorAssetReader(legal.source, () => session.getState())
  const map = session.getState().maps[SCENE_ID]!
  await act(async () => {
    root.render(
      <Harness
        session={session}
        reader={reader}
        assetBase={legal.assetBase}
        placing={options.placing ?? false}
      />,
    )
  })
  const expected = `${Math.round(sceneView(map).zoom * 100)}%`
  await waitForReact(() => {
    expect(noteText()).toContain(expected)
    expect(noteText()).not.toContain('载入中')
  })
  return { session, reader, assetBase: legal.assetBase, map }
}

async function rerenderPlacing(mounted: Mounted, placing: boolean): Promise<void> {
  await act(async () => {
    root.render(
      <Harness
        session={mounted.session}
        reader={mounted.reader}
        assetBase={mounted.assetBase}
        placing={placing}
      />,
    )
  })
}

async function pointerAt(
  type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel',
  at: { clientX: number; clientY: number },
  init: PointerEventInit = {},
): Promise<void> {
  await act(async () => {
    pointerOn(canvas(), type, { ...at, ...init })
  })
}

function sceneEntry(session: EditSession): SceneDef['entry'] {
  return (session.getState().scenes.find((candidate) => candidate.id === SCENE_ID) as SceneDef)
    .entry
}

function sceneOf(session: EditSession): SceneDef {
  return session.getState().scenes.find((candidate) => candidate.id === SCENE_ID) as SceneDef
}

describe('SceneCanvas authoring gestures', () => {
  test('only the touch that began an anchor drag can update or commit it', async () => {
    const { session, map } = await mount()
    const original = sceneEntry(session).pos
    const start = sceneGridClient(original, sceneView(map))
    const destination = sceneGridClient({ col: 13, row: 1 }, sceneView(map))
    const otherCell = sceneGridClient({ col: 14, row: 2 }, sceneView(map))
    const history = session.getHistoryVersion()
    const owner = { pointerId: 4, pointerType: 'touch', isPrimary: true }
    const other = { pointerId: 9, pointerType: 'touch', isPrimary: false }

    await pointerAt('pointerdown', start, owner)
    await pointerAt('pointerdown', start, other)
    await pointerAt('pointermove', destination, owner)
    await pointerAt('pointermove', otherCell, other)
    await pointerAt('pointerup', otherCell, other)
    expect(sceneEntry(session).pos).toEqual(original)
    expect(session.getHistoryVersion()).toBe(history)
    expect(canvas().hasPointerCapture(owner.pointerId)).toBe(true)

    await pointerAt('pointerup', destination, owner)
    expect(sceneEntry(session).pos).toEqual({ col: 13, row: 1, height: 0 })
    expect(session.getHistoryVersion()).toBe(history + 1)
    await act(async () => expect(session.undo()).toBe(true))
    expect(sceneEntry(session).pos).toEqual(original)
  })

  test('losing pointer capture discards the drag and a fresh drag can still commit', async () => {
    const { session, map } = await mount()
    const original = sceneEntry(session).pos
    const start = sceneGridClient(original, sceneView(map))
    const destination = sceneGridClient({ col: 13, row: 1 }, sceneView(map))
    const history = session.getHistoryVersion()
    const owner = { pointerId: 4 }
    const surface = canvas()

    await pointerAt('pointerdown', start, owner)
    await pointerAt('pointermove', destination, owner)
    expect(surface.hasPointerCapture(owner.pointerId)).toBe(true)
    await act(async () => surface.releasePointerCapture(owner.pointerId))
    await pointerAt('pointerup', destination, owner)
    expect(sceneEntry(session).pos).toEqual(original)
    expect(session.getHistoryVersion()).toBe(history)

    await pointerAt('pointerdown', start, owner)
    await act(async () => {
      pointerOn(surface, 'pointermove', { ...destination, ...owner })
      pointerOn(surface, 'pointerup', { ...destination, ...owner })
    })
    expect(sceneEntry(session).pos).toEqual({ col: 13, row: 1, height: 0 })
    expect(session.getHistoryVersion()).toBe(history + 1)
  })

  test('a release from before entering placement mode cannot add an entity', async () => {
    const mounted = await mount()
    const view = sceneView(mounted.map)
    const start = sceneGridClient({ col: 12, row: 0 }, view)
    const destination = sceneGridClient({ col: 13, row: 1 }, view)

    await pointerAt('pointerdown', start)
    await rerenderPlacing(mounted, true)
    await pointerAt('pointerup', destination)
    expect(logs.adds).toEqual([])
    expect(canvas().hasPointerCapture(7)).toBe(false)

    await pointerAt('pointerdown', destination)
    await pointerAt('pointerup', destination)
    expect(logs.adds).toEqual([{ col: 13, row: 1 }])
  })

  test('默认/命名落点：画布点选、拖动提交到真实命令并可撤销；拖动在途取消零提交', async () => {
    const mounted = await mount()
    // 命名落点经真实命令播种（生产构造器，App 同款 UpsertSceneEntryCommand）。
    await act(async () => {
      mounted.session.dispatch(
        new UpsertSceneEntryCommand(SCENE_ID, 'back', {
          label: '后门',
          pos: { col: 2, row: 2, height: 0 },
          facing: 'up',
        }),
      )
    })
    expect(sceneOf(mounted.session).entries?.back?.pos).toMatchObject({ col: 2, row: 2 })
    const afterSeed = structuredClone(sceneOf(mounted.session))
    const view = sceneView(mounted.map)
    const entryAt = sceneGridClient({ col: 12, row: 0 }, view)
    const entryTarget = sceneGridClient({ col: 13, row: 1 }, view)
    const backAt = sceneGridClient({ col: 2, row: 2 }, view)
    const backTarget = sceneGridClient({ col: 3, row: 3 }, view)

    // 点选默认落点（单击不提交移动）。
    await pointerAt('pointerdown', entryAt)
    await pointerAt('pointerup', entryAt)
    expect(logs.selectAnchors).toEqual([{ kind: 'default' }])
    expect(logs.anchorMoves).toEqual([])
    expect(sceneEntry(mounted.session).pos).toMatchObject({ col: 12, row: 0, height: 0 })

    // 拖动默认落点到 (13,1)：公开 callback → UpdateSceneCommand → 会话真实变化，undo 还原。
    await pointerAt('pointerdown', entryAt)
    await pointerAt('pointermove', entryTarget)
    await pointerAt('pointerup', entryTarget)
    expect(logs.anchorMoves).toEqual([{ anchor: { kind: 'default' }, cell: { col: 13, row: 1 } }])
    expect(sceneEntry(mounted.session).pos).toMatchObject({ col: 13, row: 1, height: 0 })
    await act(async () => expect(mounted.session.undo()).toBe(true))
    expect(sceneEntry(mounted.session).pos).toMatchObject({ col: 12, row: 0, height: 0 })

    // 命名落点：点选传出 {kind:'named',id:'back'}，拖到 (3,3) 经 UpsertSceneEntryCommand 落账。
    await pointerAt('pointerdown', backAt)
    await pointerAt('pointerup', backAt)
    expect(logs.selectAnchors.at(-1)).toEqual({ kind: 'named', id: 'back' })
    await pointerAt('pointerdown', backAt)
    await pointerAt('pointermove', backTarget)
    await pointerAt('pointerup', backTarget)
    expect(logs.anchorMoves.at(-1)).toEqual({
      anchor: { kind: 'named', id: 'back' },
      cell: { col: 3, row: 3 },
    })
    expect(sceneOf(mounted.session).entries?.back?.pos).toMatchObject({ col: 3, row: 3 })
    await act(async () => expect(mounted.session.undo()).toBe(true))
    expect(sceneOf(mounted.session).entries?.back?.pos).toMatchObject({ col: 2, row: 2 })

    // 取消侧：默认落点拖动在途 pointercancel → 零提交、cursor 复位、后续 pointerup 不补交。
    const anchorMoveCount = logs.anchorMoves.length
    await pointerAt('pointerdown', entryAt)
    await pointerAt('pointermove', entryTarget)
    await pointerAt('pointercancel', entryTarget)
    expect(canvas().style.cursor).toBe('grab')
    await pointerAt('pointerup', entryTarget)
    expect(logs.anchorMoves).toHaveLength(anchorMoveCount)
    expect(sceneEntry(mounted.session).pos).toMatchObject({ col: 12, row: 0, height: 0 })
    expect(sceneOf(mounted.session)).toEqual(afterSeed)
  })

  test('真实解码精灵帧命中 actor 实体：拖动提交 MoveEntityCommand 可撤销，拖动在途取消零提交', async () => {
    const mounted = await mount({ seedActor: true })
    const view = sceneView(mounted.map)
    // The hero's 18×26 starter image is anchored at world (0,64). Grab sixteen
    // pixels above its feet, at diamond cell (3,3), leaving a (1,1) grab offset.
    const hit = {
      clientX: (0 - view.panX) * view.zoom,
      clientY: (48 - view.panY) * view.zoom,
    }

    // 点选实体：真实帧命中盒 → onSelectEntity('guard')。
    await pointerAt('pointerdown', hit)
    await pointerAt('pointerup', hit)
    expect(logs.selectEntities).toEqual(['guard'])
    expect(logs.entityMoves).toEqual([])

    // A pointer drop at (6,6) preserves the initial grab offset.
    const targetPointer = sceneGridClient({ col: 6, row: 6 }, view)
    await pointerAt('pointerdown', hit)
    await pointerAt('pointermove', targetPointer)
    await pointerAt('pointerup', targetPointer)
    const expectedCell = { col: 7, row: 7 }
    expect(logs.entityMoves).toEqual([{ id: 'guard', cell: expectedCell }])
    expect(sceneOf(mounted.session).entities[0]?.pos).toMatchObject(expectedCell)
    await act(async () => expect(mounted.session.undo()).toBe(true))
    expect(sceneOf(mounted.session).entities[0]?.pos).toMatchObject({ col: 4, row: 4, height: 0 })

    // 取消侧：拖动在途 pointercancel → 零提交，实体格不动。
    await pointerAt('pointerdown', hit)
    await pointerAt('pointermove', targetPointer)
    await pointerAt('pointercancel', targetPointer)
    await pointerAt('pointerup', targetPointer)
    expect(logs.entityMoves).toHaveLength(1)
    expect(sceneOf(mounted.session).entities[0]?.pos).toMatchObject({ col: 4, row: 4, height: 0 })
  })

  test('滚轮缩放保持光标锚格不变，平移后放置坐标精确；缩放下限夹回', async () => {
    const mounted = await mount({ placing: true })
    const view = sceneView(mounted.map)
    const anchorPoint = sceneGridClient({ col: 13, row: 1 }, view)

    // 光标锚不变式：在 (13,1) 格像素点上滚轮放大，同一点落下仍是 (13,1)。
    await act(async () => {
      wheelOn(canvas(), {
        deltaY: -100,
        clientX: anchorPoint.clientX,
        clientY: anchorPoint.clientY,
      })
    })
    await waitForReact(() => {
      expect(noteText()).toContain(`${Math.round(view.zoom * 1.12 * 100)}%`)
    })
    await pointerAt('pointerdown', anchorPoint)
    await pointerAt('pointerup', anchorPoint)
    expect(logs.adds).toEqual([{ col: 13, row: 1 }])

    // 连续缩小到 0.04 下限并夹回（每次滚轮独立 act：监听器读 viewRef，渲染拍间才推进）。
    await act(async () => {
      wheelOn(canvas(), {
        deltaY: 2400,
        clientX: anchorPoint.clientX,
        clientY: anchorPoint.clientY,
      })
    })
    for (let index = 0; index < 19; index += 1)
      await act(async () => {
        wheelOn(canvas(), {
          deltaY: 2400,
          clientX: anchorPoint.clientX,
          clientY: anchorPoint.clientY,
        })
      })
    await waitForReact(() => {
      expect(noteText()).toContain('4%')
    })
    await act(async () => {
      wheelOn(canvas(), {
        deltaY: 2400,
        clientX: anchorPoint.clientX,
        clientY: anchorPoint.clientY,
      })
    })
    expect(noteText()).toContain('4%')
    // 锚定不变式全程成立：(13,1) 的世界像素仍停在原光标点 → 视图可解析。
    const floored = {
      zoom: 0.04,
      panX: 192 - anchorPoint.clientX / 0.04,
      panY: 112 - anchorPoint.clientY / 0.04,
    }

    // 空白拖拽平移（放置关）：(95,10) → (65,30)，不移交清选择。
    await rerenderPlacing(mounted, false)
    await pointerAt('pointerdown', { clientX: 95, clientY: 10 })
    await pointerAt('pointermove', { clientX: 65, clientY: 30 })
    await pointerAt('pointerup', { clientX: 65, clientY: 30 })
    expect(logs.clears).toBe(0)
    const panned = {
      zoom: floored.zoom,
      panX: floored.panX - (65 - 95) / floored.zoom,
      panY: floored.panY - (30 - 10) / floored.zoom,
    }

    // 平移+下限缩放后的放置坐标：选定 (60,10)，其像素落点必在可视区内。
    await rerenderPlacing(mounted, true)
    const target = sceneGridClient({ col: 60, row: 10 }, panned)
    expect(target.clientX).toBeGreaterThan(0)
    expect(target.clientX).toBeLessThan(100)
    expect(target.clientY).toBeGreaterThan(0)
    expect(target.clientY).toBeLessThan(100)
    await pointerAt('pointerdown', target)
    await pointerAt('pointerup', target)
    expect(logs.adds.at(-1)).toEqual({ col: 60, row: 10 })
  })

  test('磁盘回退迟到归属：切图在途的 tileset 解码完成也不覆盖当前场景资源', async () => {
    const legal = await loadLegalProjectWithDiskMaps('scene-canvas-late-tileset', [
      { id: 'map-b', map: buildBlankProjectMap(8, 8, 'starter') },
    ])
    const gate = gatedFileSource(legal.source)
    const session = new EditSession(legal.state)
    const reader = createEditorAssetReader(gate.source, () => session.getState())
    const tilesetPath = session.getState().assetCatalog.assets[TILESET_ASSET]!.path
    const sceneA = session
      .getState()
      .scenes.find((candidate) => candidate.id === SCENE_ID) as SceneDef
    const sceneB: SceneDef = { ...sceneA, id: 'scene-b', mapId: 'map-b' }
    const zoomA = `${Math.round(sceneView({ width: 12, height: 12 }).zoom * 100)}%`
    const zoomB = `${Math.round(sceneView({ width: 8, height: 8 }).zoom * 100)}%`
    expect(zoomA).toBe('21%')
    expect(zoomB).toBe('30%')

    const renderScene = async (scene: SceneDef): Promise<void> => {
      const state = session.getState()
      await act(async () => {
        root.render(
          <SceneCanvas
            scene={scene}
            sprites={state.sprites ?? []}
            actorsById={Object.fromEntries((state.actors ?? []).map((actor) => [actor.id, actor]))}
            leaderSpriteId={undefined}
            assetBase={legal.assetBase}
            assetCatalog={state.assetCatalog}
            assetReader={reader}
            projectMaps={{}}
            mapIndex={state.mapIndex}
            tilesets={state.tilesets ?? []}
            selectedEntityId={null}
            selectedAnchor={null}
            placingEntity={false}
            layers={{
              base: true,
              cover: true,
              entities: true,
              grid: false,
              blocked: false,
              entries: false,
              ghosts: true,
            }}
            onSelectEntity={() => undefined}
            onMoveEntity={() => undefined}
            onSelectAnchor={() => undefined}
            onMoveAnchor={() => undefined}
            onAddAt={() => undefined}
            onClearSelection={() => undefined}
          />,
        )
      })
    }

    // 首轮磁盘回退真实读图：start 12×12 → 21%。
    await renderScene(sceneA)
    await waitForReact(() => {
      expect(noteText()).toContain(zoomA)
      expect(noteText()).not.toContain('载入中')
    })
    expect(gate.calls).toEqual([tilesetPath])
    expect(gate.completed).toEqual([tilesetPath])

    // 切到 map-b：tileset 字节读取进闸门（未开始/在途可区分），状态进入载入中。
    const hold = gate.gate(tilesetPath)
    try {
      await renderScene(sceneB)
      await waitForReact(() => {
        expect(gate.calls.length).toBe(2)
      })
      expect(noteText()).toContain('载入中')
      expect(gate.completed).toEqual([tilesetPath])

      // 在途时切回 start：同一 tileset 读取也被闸住（第三进入、仍零完成增量）。
      await renderScene(sceneA)
      await waitForReact(() => {
        expect(gate.calls.length).toBe(3)
      })
      expect(gate.completed).toEqual([tilesetPath])
    } finally {
      hold.resolve()
    }

    // 放行后两条读取都真实完成；当前归属是 start（21%），迟到的 map-b（8×8 → 30%）不得覆盖。
    await waitForReact(() => {
      expect(noteText()).not.toContain('载入中')
    })
    expect(gate.completed).toEqual([tilesetPath, tilesetPath, tilesetPath])
    expect(noteText()).toContain(zoomA)
    expect(noteText()).not.toContain(zoomB)
  })
})
