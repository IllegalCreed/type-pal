/**
 * The canvas owns the camera, hit testing and gesture preview. Its caller owns
 * selection and author commands. Sprite rendering and anchors use Reforge.
 */

import type {
  ActorDef,
  GridPos,
  Locale,
  MapIndexV1,
  SceneDef,
  SpriteDef,
  TriggerActivation,
} from '@type-pal/content'
import { gridToPixel, pixelToGrid, resolveEntitySpriteId, spriteScreenY } from '@type-pal/content'
import type { AssetBase, ProjectMap, SpriteDraw } from '@type-pal/reforge'
import {
  actualFrameIndex,
  idleFrameIndex,
  renderSceneFrame,
  spriteBlitRect,
} from '@type-pal/reforge'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { entityDisplayLabel } from '../core/entity-display.js'
import {
  drawGridBlocked,
  drawTriggerHighlight,
  fitStageView,
  mapBoxOf,
  type StageAssets,
  useSceneAssets,
  useStageSize,
  useViewZoomPan,
} from './scene-stage.js'

const WORLD_SCALE = 4
const PAN_DRAG_THRESHOLD_PX = 3

export type SceneAnchorSelection = { kind: 'default' } | { kind: 'named'; id: string }

type SceneCanvasCursor = 'crosshair' | 'grab' | 'grabbing' | 'move'
type ScenePointerEvent = React.PointerEvent<HTMLCanvasElement>

type HitTarget = { kind: 'entity'; id: string } | { kind: 'anchor'; anchor: SceneAnchorSelection }

interface HitRect {
  target: HitTarget
  x: number
  y: number
  w: number
  h: number
}
type SceneCell = Pick<GridPos, 'col' | 'row'>

type SceneDrag = SceneCell & { target: HitTarget }

type SceneCanvasGesture = { sceneId: string; mapId: string } & (
  | { kind: 'placement'; pointerId: number }
  | {
      kind: 'move'
      pointerId: number
      target: HitTarget
      offset: SceneCell
      destination: SceneCell | null
    }
  | {
      kind: 'pan'
      pointerId: number
      startX: number
      startY: number
      panX: number
      panY: number
      moved: boolean
    }
)

function releaseCapture(canvas: HTMLCanvasElement | null, pointerId: number): void {
  if (canvas?.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId)
}

function sameAnchor(
  left: SceneAnchorSelection | null | undefined,
  right: SceneAnchorSelection | null | undefined,
): boolean {
  if (!left || !right || left.kind !== right.kind) return false
  return left.kind === 'default' || (right.kind === 'named' && left.id === right.id)
}

export function SceneCanvas(props: {
  scene: SceneDef
  entityPreviewFrames?: ReadonlyMap<string, number>
  sprites: SpriteDef[]
  actorsById: Record<string, ActorDef>
  locale?: Locale
  /** 进场点预览用的玩家精灵(party[0] → ActorDef.spriteId;App 解析)。 */
  leaderSpriteId: string | undefined
  assetBase: AssetBase
  assetCatalog: import('@type-pal/content').AssetCatalogV1
  assetReader: import('../core/editor-asset-reader.js').EditorAssetReader
  /** 自有地图实时副本(键 = 稳定 map id);own 场景从此渲染(不落磁盘)。 */
  projectMaps: Record<string, ProjectMap>
  mapIndex: MapIndexV1
  /** tileset 注册表。 */
  tilesets: readonly import('@type-pal/reforge').TilesetDef[]
  selectedEntityId: string | null
  /** Explicit region selection, e.g. a different preview state; property edits keep the camera. */
  focusRegion?: { key: string; positions: readonly GridPos[] }
  /** 当前 canonical 实体页的静态触发方式；画布只消费作者真值，不从旧投影猜测。 */
  selectedTriggerActivation?: TriggerActivation
  selectedAnchor?: SceneAnchorSelection | null
  placingEntity: boolean
  /** 图层显隐(布置模式左栏开关):base 地板 / cover 高物 / entities 实体 / grid 网格 / blocked 禁入格。 */
  layers: {
    base: boolean
    cover: boolean
    entities: boolean
    grid: boolean
    blocked: boolean
    /** 默认落点与命名落点锚点。 */
    entries: boolean
    /** 显隐透视:初始隐藏实体画半透明幽灵(可点选编排;剧情后期才出场的 NPC 全靠它可见)。 */
    ghosts: boolean
  }
  onSelectEntity: (id: string) => void
  onMoveEntity: (id: string, cell: { col: number; row: number }) => void
  onSelectAnchor: (anchor: SceneAnchorSelection) => void
  onMoveAnchor: (anchor: SceneAnchorSelection, cell: { col: number; row: number }) => void
  onAddAt: (cell: { col: number; row: number }) => void
  onClearSelection: () => void
}) {
  const {
    scene,
    entityPreviewFrames,
    sprites,
    actorsById,
    leaderSpriteId,
    assetBase,
    assetCatalog,
    assetReader,
    projectMaps,
    mapIndex,
    tilesets,
    selectedEntityId,
    selectedTriggerActivation,
    selectedAnchor,
    placingEntity,
    layers,
    onSelectEntity,
    onMoveEntity,
    onSelectAnchor,
    onMoveAnchor,
    onAddAt,
    onClearSelection,
  } = props
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const hitsRef = useRef<HitRect[]>([])
  const gestureRef = useRef<SceneCanvasGesture | null>(null)
  const [drag, setDrag] = useState<SceneDrag | null>(null)
  const [cursor, setCursor] = useState<SceneCanvasCursor>(placingEntity ? 'crosshair' : 'grab')
  const size = useStageSize(wrapRef)
  const { view, viewRef, setView } = useViewZoomPan({
    canvasRef,
    initial: { zoom: WORLD_SCALE, panX: 0, panY: 0 },
  })

  const { id: sceneId, mapId } = scene
  useLayoutEffect(() => {
    const canvas = canvasRef.current
    setDrag(null)
    setCursor(placingEntity ? 'crosshair' : 'grab')
    return () => {
      const gesture = gestureRef.current
      if (gesture?.sceneId !== sceneId || gesture.mapId !== mapId) return
      gestureRef.current = null
      releaseCapture(canvas, gesture.pointerId)
    }
  }, [sceneId, mapId, placingEntity])

  // 地图像素包围盒(菱形投影 AABB;room 缺省 = 整图)。
  const mapBox = (map: StageAssets['map']) => mapBoxOf(map, undefined)
  /** fit 整图到容器；统一消费 scene-stage 的视图公式。 */
  const fitView = (map: StageAssets['map']): void => {
    setView(fitStageView(mapBox(map), size, 0.96))
  }

  const spriteById = new Map(sprites.map((s) => [s.id, s]))
  /** 实体 → SpriteDef(actor⊕sprite 统一解析;解析不到 undefined,画布跳过该实体)。 */
  const entitySpriteDef = (e: SceneDef['entities'][number]): SpriteDef | undefined => {
    const sid = resolveEntitySpriteId(e, actorsById)
    return sid ? spriteById.get(sid) : undefined
  }
  const leaderDef = leaderSpriteId ? spriteById.get(leaderSpriteId) : undefined
  const spriteAssets = [
    ...new Set(
      [
        layers.entries ? leaderDef?.asset : undefined,
        // 全量含 hidden:显隐透视要画幽灵 —— 曾 filter(!hidden) 致幽灵素材未载、画了个寂寞
        ...scene.entities.map((e) => entitySpriteDef(e)?.asset),
      ].filter((asset): asset is string => asset != null),
    ),
  ]
  const { status, err, loadedRef } = useSceneAssets({
    canvasRef,
    assetBase,
    mapId: scene.mapId,
    spriteAssets,
    projectMaps,
    mapIndex,
    tilesets,
    assetCatalog,
    assetReader,
  })

  // biome-ignore lint/correctness/useExhaustiveDependencies: canvas 重绘由列出的状态触发；ref 与派生值始终读取当前值。
  useEffect(() => {
    if (status !== 'ready') return
    const loaded = loadedRef.current
    const ctx = canvasRef.current?.getContext('2d')
    if (!loaded || !ctx) return
    const { renderer, map, spritesByAsset } = loaded

    // M2a:视窗可选 —— 缺省整张图(迁移场景无 room;demo 保留)。整图编辑:room 决定 tile
    // 遍历范围,相机(camera)= 用户平移,worldScale = 用户缩放(renderScene 不夹相机)。
    const room = { col: 0, row: 0, cols: map.width, rows: map.height }
    const { zoom, panX, panY } = viewRef.current
    const camera = { x: panX, y: panY }

    const anchorDefs = layers.entries
      ? [
          { selection: { kind: 'default' } as const, entry: scene.entry },
          ...Object.entries(scene.entries ?? {}).map(([id, entry]) => ({
            selection: { kind: 'named', id } as const,
            entry,
          })),
        ]
      : []
    const anchorCell = (
      selection: SceneAnchorSelection,
      base: SceneDef['entry'] | NonNullable<SceneDef['entries']>[string],
    ) =>
      drag?.target.kind === 'anchor' && sameAnchor(drag.target.anchor, selection)
        ? { ...base.pos, col: drag.col, row: drag.row }
        : base.pos

    const physRect = (
      wx: number,
      wy: number,
      ax: number,
      ay: number,
      fw: number,
      fh: number,
    ): Omit<HitRect, 'target'> => {
      // 与引擎同一 blit 矩形(spriteBlitRect = +7 资产下沉唯一收口;曾手写漏 +7 致选框偏高)
      const r = spriteBlitRect({
        worldX: wx,
        worldY: wy,
        anchorX: ax,
        anchorY: ay,
        frame: { width: fw, height: fh },
      })
      return { x: (r.x - panX) * zoom, y: (r.y - panY) * zoom, w: r.w * zoom, h: r.h * zoom }
    }

    const draws: SpriteDraw[] = []
    const hits: HitRect[] = []
    let selectedZoneHit: HitRect | null = null

    for (const { selection, entry } of anchorDefs) {
      const cell = anchorCell(selection, entry)
      const point = gridToPixel(cell)
      hits.push({
        target: { kind: 'anchor', anchor: selection },
        x: (point.x - panX - 16) * zoom,
        y: (point.y - panY - 10) * zoom,
        w: 32 * zoom,
        h: 20 * zoom,
      })
    }

    // 默认落点额外画半透明玩家身高参照；命名落点只画轻量锚点，避免误认成实体。
    const defaultCell = anchorCell({ kind: 'default' }, scene.entry)
    const defaultPoint = gridToPixel(defaultCell)
    const ps = leaderDef ? spritesByAsset.get(leaderDef.asset) : undefined
    const pf = leaderDef
      ? ps?.frames[idleFrameIndex(leaderDef.layout, scene.entry.facing, ps.frames.length)]
      : undefined
    if (layers.entries && ps && pf) {
      // 每帧自锚(sdlpal 按当前帧宽高 blit;引擎侧同款,防变尺寸帧组错位)
      draws.push({
        frame: pf,
        worldX: defaultPoint.x,
        worldY: spriteScreenY(defaultCell),
        anchorX: Math.floor(pf.width / 2),
        anchorY: pf.height,
        alpha: 0.55,
      })
      hits.push({
        target: { kind: 'anchor', anchor: { kind: 'default' } },
        ...physRect(
          defaultPoint.x,
          spriteScreenY(defaultCell),
          Math.floor(pf.width / 2),
          pf.height,
          pf.width,
          pf.height,
        ),
      })
    }
    // 各实体的静态姿势及命中盒。实体图层关时跳过绘制和命中。
    for (const e of layers.entities ? scene.entities : []) {
      const ghost = e.hidden === true
      if (ghost && !layers.ghosts) continue // 透视关:同引擎不渲染
      const pos =
        drag?.target.kind === 'entity' && drag.target.id === e.id
          ? { ...e.pos, col: drag.col, row: drag.row }
          : e.pos
      if ('zone' in e) {
        if (e.id === selectedEntityId) {
          const p = gridToPixel(pos)
          selectedZoneHit = {
            target: { kind: 'entity', id: e.id },
            x: (p.x - panX - 16) * zoom,
            y: (p.y - panY - 8) * zoom,
            w: 32 * zoom,
            h: 16 * zoom,
          }
        }
        continue
      }
      const def = entitySpriteDef(e)
      const sp = def ? spritesByAsset.get(def.asset) : undefined
      if (!def || !sp) continue
      const idle = idleFrameIndex(def.layout, e.facing ?? 'down', sp.frames.length)
      const offset = entityPreviewFrames?.get(e.id) ?? 0
      const f = sp.frames[actualFrameIndex(idle + offset, sp.frames.length)]
      if (!f) continue
      const p = gridToPixel(pos)
      const wy = spriteScreenY(pos)
      const ax = Math.floor(f.width / 2) // 每帧自锚(同引擎;命中盒同款防错位)
      const ay = f.height
      draws.push({
        frame: f,
        worldX: p.x,
        worldY: wy,
        anchorX: ax,
        anchorY: ay,
        baseYBias: e.zBias,
        ...(ghost ? { alpha: 0.45 } : {}),
      })
      hits.push({
        target: { kind: 'entity', id: e.id },
        ...physRect(p.x, wy, ax, ay, f.width, f.height),
      })
    }
    if (selectedZoneHit) hits.push(selectedZoneHit)
    hitsRef.current = hits

    renderSceneFrame(ctx, renderer, {
      map,
      room,
      camera,
      sprites: draws,
      worldScale: zoom,
      layers: {
        hiddenLayerIds: [
          ...(!layers.base && map.layers[0] ? [map.layers[0].id] : []),
          ...(!layers.cover ? map.layers.slice(1).map((layer) => layer.id) : []),
        ],
      },
    })

    // 叠加层:网格/禁入(共享层;预览/W7 同一套)
    drawGridBlocked(
      ctx,
      map,
      room,
      { zoom, panX, panY },
      {
        grid: layers.grid,
        blocked: layers.blocked,
      },
    )
    const selectedZoneBase = scene.entities.find((e) => e.id === selectedEntityId && 'zone' in e)
    const selectedZone =
      selectedZoneBase && drag?.target.kind === 'entity' && drag.target.id === selectedZoneBase.id
        ? {
            ...selectedZoneBase,
            pos: { ...selectedZoneBase.pos, col: drag.col, row: drag.row },
          }
        : selectedZoneBase
    if (layers.entities && selectedZone && (!selectedZone.hidden || layers.ghosts)) {
      drawTriggerHighlight(ctx, selectedZone, camera, zoom, performance.now(), {
        activation: selectedTriggerActivation,
        ghost: selectedZone.hidden === true,
        ownerDashed: true,
      })
    }
    // 空间锚点叠加层：默认落点为实线金菱形，命名落点为较小的蓝色虚线菱形。
    for (const { selection, entry } of anchorDefs) {
      const point = gridToPixel(anchorCell(selection, entry))
      const sx = (point.x - panX) * zoom
      const sy = (point.y - panY) * zoom
      const named = selection.kind === 'named'
      const selected = sameAnchor(selectedAnchor, selection)
      const halfWidth = (named ? 11 : 16) * zoom
      const halfHeight = (named ? 6 : 8) * zoom
      ctx.save()
      ctx.strokeStyle = selected
        ? 'rgba(255, 244, 200, 1)'
        : named
          ? 'rgba(93, 195, 255, 0.95)'
          : 'rgba(255, 214, 90, 0.95)'
      ctx.fillStyle = selected
        ? 'rgba(255, 214, 90, 0.2)'
        : named
          ? 'rgba(93, 195, 255, 0.12)'
          : 'rgba(255, 214, 90, 0.1)'
      ctx.lineWidth = selected ? 3 : named ? 1.5 : 2
      if (named) ctx.setLineDash([4, 3])
      ctx.beginPath()
      ctx.moveTo(sx, sy - halfHeight)
      ctx.lineTo(sx + halfWidth, sy)
      ctx.lineTo(sx, sy + halfHeight)
      ctx.lineTo(sx - halfWidth, sy)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      const ARROW: Record<string, [number, number]> = {
        up: [16, -8],
        down: [-16, 8],
        left: [-16, -8],
        right: [16, 8],
      }
      if (entry.facing) {
        const [adx, ady] = ARROW[entry.facing] ?? [0, 8]
        ctx.setLineDash([])
        ctx.strokeStyle = selected
          ? 'rgba(255, 244, 200, 1)'
          : named
            ? 'rgba(145, 218, 255, 0.9)'
            : 'rgba(255, 235, 170, 0.9)'
        ctx.beginPath()
        ctx.moveTo(sx, sy)
        ctx.lineTo(sx + adx * zoom * 0.8, sy + ady * zoom * 0.8)
        ctx.stroke()
      }
      if (selected) {
        const label =
          selection.kind === 'default'
            ? '默认落点'
            : ('label' in entry && entry.label) || selection.id
        ctx.setLineDash([])
        ctx.font = '11px ui-sans-serif, system-ui, sans-serif'
        const width = ctx.measureText(label).width + 10
        const labelX = sx - width / 2
        const labelY = sy - halfHeight - 22
        ctx.fillStyle = 'rgba(13, 17, 25, 0.88)'
        ctx.fillRect(labelX, labelY, width, 18)
        ctx.fillStyle = '#f5f7fb'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(label, sx, labelY + 9)
      }
      ctx.restore()
    }

    const sel = selectedZone
      ? undefined
      : hits.find((hit) => hit.target.kind === 'entity' && hit.target.id === selectedEntityId)
    if (sel) {
      ctx.save()
      ctx.strokeStyle = '#4c9aff'
      ctx.lineWidth = 2
      ctx.setLineDash([6, 4])
      ctx.strokeRect(sel.x - 2, sel.y - 2, sel.w + 4, sel.h + 4)
      ctx.restore()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    status,
    scene,
    entityPreviewFrames,
    selectedEntityId,
    selectedTriggerActivation,
    selectedAnchor,
    drag,
    actorsById,
    leaderSpriteId,
    view,
    size,
    layers,
    tilesets,
  ])

  // —— 坐标 + 命中 ——（画布像素 = CSS 像素 1:1;world = screen/zoom + pan）
  const screenToCell = ({
    currentTarget: canvas,
    clientX,
    clientY,
  }: ScenePointerEvent): SceneCell => {
    const r = canvas.getBoundingClientRect()
    const sx = (clientX - r.left) * (canvas.width / r.width)
    const sy = (clientY - r.top) * (canvas.height / r.height)
    const { zoom, panX, panY } = viewRef.current
    return pixelToGrid(sx / zoom + panX, sy / zoom + panY)
  }
  const targetAt = ({
    currentTarget: canvas,
    clientX,
    clientY,
  }: ScenePointerEvent): HitTarget | null => {
    const r = canvas.getBoundingClientRect()
    const cx = ((clientX - r.left) / r.width) * canvas.width
    const cy = ((clientY - r.top) / r.height) * canvas.height
    let target: HitTarget | null = null
    for (const h of hitsRef.current) {
      if (cx >= h.x && cx <= h.x + h.w && cy >= h.y && cy <= h.y + h.h) target = h.target // 取最上(后者覆盖)
    }
    return target
  }

  const onPointerDown = (event: ScenePointerEvent): void => {
    if (gestureRef.current) return
    const { pointerId, clientX, clientY } = event
    const binding = { sceneId, mapId }
    if (placingEntity) {
      gestureRef.current = { kind: 'placement', pointerId, ...binding }
      setCursor('crosshair')
      return
    }

    const hit = targetAt(event)
    if (hit) {
      const position =
        hit.kind === 'entity'
          ? scene.entities.find(({ id }) => id === hit.id)?.pos
          : hit.anchor.kind === 'default'
            ? scene.entry.pos
            : scene.entries?.[hit.anchor.id]?.pos
      if (!position) return
      const cell = screenToCell(event)
      gestureRef.current = {
        kind: 'move',
        pointerId,
        ...binding,
        target: hit,
        offset: { col: position.col - cell.col, row: position.row - cell.row },
        destination: null,
      }
      setCursor('move')
      pickFromCanvasRef.current = true
      if (hit.kind === 'anchor') onSelectAnchor(hit.anchor)
      else onSelectEntity(hit.id)
    } else {
      const { panX, panY } = viewRef.current
      gestureRef.current = {
        kind: 'pan',
        pointerId,
        ...binding,
        startX: clientX,
        startY: clientY,
        panX,
        panY,
        moved: false,
      }
      setCursor('grabbing')
    }
    try {
      event.currentTarget.setPointerCapture(pointerId)
    } catch {
      // Keep in-canvas dragging available if the browser rejects capture.
    }
  }

  const onPointerMove = (event: ScenePointerEvent): void => {
    const gesture = gestureRef.current
    if (gesture && gesture.pointerId !== event.pointerId) return
    if (!gesture || gesture.kind === 'placement') {
      setCursor(placingEntity ? 'crosshair' : targetAt(event) ? 'move' : 'grab')
      return
    }
    if (gesture.kind === 'pan') {
      const dx = event.clientX - gesture.startX
      const dy = event.clientY - gesture.startY
      if (!gesture.moved && dx * dx + dy * dy < PAN_DRAG_THRESHOLD_PX ** 2) return
      gesture.moved = true
      const { zoom } = viewRef.current
      setView((current) => ({
        ...current,
        panX: gesture.panX - dx / zoom,
        panY: gesture.panY - dy / zoom,
      }))
      return
    }

    const cell = screenToCell(event)
    const destination = { col: cell.col + gesture.offset.col, row: cell.row + gesture.offset.row }
    gesture.destination = destination
    setDrag({ target: gesture.target, ...destination })
  }

  const finishGesture = (event: ScenePointerEvent): SceneCanvasGesture | null => {
    const gesture = gestureRef.current
    if (!gesture || gesture.pointerId !== event.pointerId) return null
    gestureRef.current = null
    releaseCapture(event.currentTarget, gesture.pointerId)
    setDrag(null)
    return gesture
  }

  const onPointerUp = (event: ScenePointerEvent): void => {
    const gesture = finishGesture(event)
    if (!gesture) return
    setCursor(placingEntity ? 'crosshair' : targetAt(event) ? 'move' : 'grab')
    if (gesture.kind === 'placement') {
      onAddAt(screenToCell(event))
    } else if (gesture.kind === 'pan') {
      if (!gesture.moved) onClearSelection()
    } else if (gesture.destination) {
      const { target, destination } = gesture
      if (target.kind === 'anchor') onMoveAnchor(target.anchor, destination)
      else onMoveEntity(target.id, destination)
    }
  }

  const onPointerCancel = (event: ScenePointerEvent): void => {
    if (finishGesture(event)) setCursor(placingEntity ? 'crosshair' : 'grab')
  }

  const onPointerLeave = (event: ScenePointerEvent): void => {
    if (!gestureRef.current) setCursor(placingEntity ? 'crosshair' : 'grab')
    else if (!event.currentTarget.hasPointerCapture(event.pointerId)) onPointerCancel(event)
  }

  // 选中即定位(仅左树/外部点选;画布点选不动镜头):不在视野内 **或缩放小到看不清** →
  // 平移居中 + 提到 ≥1.5×。隐藏实体多停在房间外虚空(原版把待出场 NPC 藏场景外),
  // 没有这条根本找不到它们(作者:不能直观在地图上看到)。
  const pickFromCanvasRef = useRef(false)
  // biome-ignore lint/correctness/useExhaustiveDependencies: 只在外部选中变化时定位，视口或尺寸变化不能抢回用户镜头。
  useEffect(() => {
    const fromCanvas = pickFromCanvasRef.current
    pickFromCanvasRef.current = false
    if (fromCanvas) return
    const selectedPos = selectedEntityId
      ? scene.entities.find((entity) => entity.id === selectedEntityId)?.pos
      : selectedAnchor?.kind === 'default'
        ? scene.entry.pos
        : selectedAnchor?.kind === 'named'
          ? scene.entries?.[selectedAnchor.id]?.pos
          : undefined
    if (!selectedPos) return
    const p = gridToPixel(selectedPos)
    const { zoom, panX, panY } = viewRef.current
    const vw = size.w / zoom
    const vh = size.h / zoom
    const inView =
      p.x > panX + vw * 0.08 &&
      p.x < panX + vw * 0.92 &&
      p.y > panY + vh * 0.08 &&
      p.y < panY + vh * 0.92
    if (!inView || zoom < 1.5) {
      const nz = Math.max(zoom, 1.5)
      setView({ zoom: nz, panX: p.x - size.w / nz / 2, panY: p.y - size.h / nz / 2 })
    }
  }, [selectedEntityId, selectedAnchor])

  // fit 整图:首次就绪 / 切场景 / 容器尺寸变 → 重新 fit(用户缩放平移不触发)。
  // biome-ignore lint/correctness/useExhaustiveDependencies: 场景和容器尺寸是刻意的 fit 触发器，ref 读取当前载入结果。
  useEffect(() => {
    if (status !== 'ready') return
    const loaded = loadedRef.current
    if (loaded) fitView(loaded.map)
  }, [status, scene.id, size.w, size.h])

  const focusRegionRef = useRef(props.focusRegion)
  focusRegionRef.current = props.focusRegion
  const focusRegionKey = props.focusRegion?.key
  useEffect(() => {
    if (status !== 'ready' || !focusRegionKey) return
    const points = focusRegionRef.current?.positions.map(gridToPixel) ?? []
    if (!points.length) return
    setView(
      fitStageView(
        {
          minX: Math.min(...points.map((p) => p.x)) - 90,
          maxX: Math.max(...points.map((p) => p.x)) + 90,
          minY: Math.min(...points.map((p) => p.y)) - 100,
          maxY: Math.max(...points.map((p) => p.y)) + 60,
        },
        { w: size.w, h: size.h },
      ),
    )
  }, [focusRegionKey, status, size.w, size.h, setView])

  return (
    <div className="viewport" ref={wrapRef}>
      <div className="canvas-note">
        {selectedEntityId && scene.entities.some((entity) => entity.id === selectedEntityId) ? (
          <span role="status" aria-label="地图选中实体">
            {entityDisplayLabel(
              scene.entities.find((entity) => entity.id === selectedEntityId)!,
              actorsById,
              props.locale,
            )}{' '}
            ·{' '}
          </span>
        ) : null}
        整图 · 滚轮缩放 · 拖空白平移 · {Math.round(view.zoom * 100)}%
        {status === 'loading' ? ' · 载入中…' : ''}
      </div>
      {status === 'error' && (
        <div className="boot">
          <div className="err">场景渲染失败: {err}</div>
        </div>
      )}
      <canvas
        ref={canvasRef}
        width={size.w}
        height={size.h}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onPointerCancel}
        onPointerLeave={onPointerLeave}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
          cursor,
          touchAction: 'none',
        }}
      />
    </div>
  )
}
