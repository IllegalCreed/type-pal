import type {
  ActorDef,
  AuthorSceneDef,
  AuthorScriptFlow,
  AuthorScriptLibrary,
  FlowCursor,
  Locale,
  MapIndexV1,
  SceneDef,
  SceneIndexV1,
  SpriteDef,
  TriggerActivation,
} from '@type-pal/content'
import { gridToPixel, lookupText, parseRichText, resolveDialogueRowText } from '@type-pal/content'
import type { AssetBase, ProjectMap } from '@type-pal/reforge'
import { dialogColorRgb, drawScriptFade, renderSceneFrame, WorldCamera } from '@type-pal/reforge'
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { entityDisplayLabel } from '../core/entity-display.js'
import { type EditorPlayIdentity, playProjectQuery } from '../core/play-url.js'
import type { Playback } from '../core/playback.js'
import { previewFlowCursor, previewStepLabel } from '../core/script-flow-preview.js'
import {
  collectScriptMovementPreview,
  type ScriptMovementPreview,
} from '../core/script-movement-preview.js'
import { DsButton, DsSelect, DsTag, DsToolbar } from './design-system/index.js'
import {
  DEFAULT_PREVIEW_ZOOM,
  drawScriptMovementPreview,
  fitScriptMovementPreview,
  ROUTE_COLORS,
} from './preview-movement.js'
import { previewSpriteAssets, previewSpriteDraws } from './preview-sprites.js'
import {
  drawGridBlocked,
  drawTriggerHighlight,
  mapBoxOf,
  prepareSceneAssets,
  type StageAssets,
  type StageView,
  useSceneAssets,
  useStageDrag,
  useStageSize,
  useViewZoomPan,
} from './scene-stage.js'

/** 宿主按 Playback.onUi 更新控件，逐帧绘制只读本次预览投影，不写作者场景。 */
export function PreviewCanvas(props: {
  scene: SceneDef
  sceneIndex?: SceneIndexV1
  /** Content transport and workspace save identity are supplied together, never guessed here. */
  playIdentity: EditorPlayIdentity
  /** 当前源的触发实体。预览未指定玩家起点时，待机镜头对准此实体。 */
  focusEntityId: string | undefined
  /** 焦点实体当前 canonical 页的静态触发方式，用于共享黄色范围高亮。 */
  focusTriggerActivation?: TriggerActivation
  sprites: SpriteDef[]
  actorsById: Record<string, ActorDef>
  leaderSpriteId: string | undefined
  assetBase: AssetBase
  assetCatalog: import('@type-pal/content').AssetCatalogV1
  assetReader: import('../core/editor-asset-reader.js').EditorAssetReader
  /** 自有地图实时副本(键 = 稳定 map id);own 场景从此渲染(不落磁盘)。 */
  projectMaps: Record<string, ProjectMap>
  mapIndex: MapIndexV1
  /** tileset 注册表。 */
  tilesets: readonly import('@type-pal/reforge').TilesetDef[]
  locale: Locale
  playback: Playback
  /** 缺少可播放的作者流程时，播放与单步只重置预览状态。 */
  startPlayback?: (paused: boolean) => void
  initialStateControl?: ReactNode
  canonicalScene?: AuthorSceneDef
  canonicalFlow?: AuthorScriptFlow
  canonicalCursor?: FlowCursor
  canonicalSceneEntry?: boolean
  canonicalSharedScripts?: AuthorScriptLibrary
  /** 网格/禁入/透视叠加(与布置模式同一开关;共享层绘制)。 */
  layers?: { grid: boolean; blocked: boolean; ghosts?: boolean }
  /** 无活动脚本源时的底部提示(地图仍照常渲染;缺省 = 不显示)。 */
  hint?: string
  /** 纯浏览(无活动源)时相机框住场景内容而非玩家 —— 进场点可能在空区(s119),别对着黑。 */
  sceneFraming?: boolean
}) {
  const {
    scene,
    playIdentity,
    focusEntityId,
    focusTriggerActivation,
    sprites,
    actorsById,
    leaderSpriteId,
    assetBase,
    assetCatalog,
    assetReader,
    projectMaps,
    mapIndex,
    tilesets,
    locale,
    playback,
    startPlayback,
    canonicalScene,
    canonicalFlow,
    canonicalCursor,
    canonicalSceneEntry,
    canonicalSharedScripts,
    layers,
    hint,
    sceneFraming,
  } = props
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const confirmNoRef = useRef<HTMLButtonElement>(null)
  // Playback 是可变控制器，speed 本身不发 React 更新；选择器用本地视图态保持受控值同步。
  const [previewSpeed, setPreviewSpeed] = useState(playback.speed)
  useEffect(() => setPreviewSpeed(playback.speed), [playback])
  // 平移量相对于导演相机，拖动按当前缩放换算到世界像素。
  const size = useStageSize(wrapRef, 80)
  const { view, viewRef, setView } = useViewZoomPan({
    canvasRef,
    initial: { zoom: DEFAULT_PREVIEW_ZOOM, panX: 0, panY: 0 },
    centerAnchor: true,
  })
  const sceneSession = playback.sceneSession
  const presenting = playback.mode === 'running' || playback.mode === 'paused'
  const presentation = playback.presentation
  const displayScene = presentation.scene
  const displaySceneName =
    props.sceneIndex?.scenes.find((entry) => entry.id === displayScene.id)?.name ?? displayScene.id
  const previewAssets = useRef<{ scene: SceneDef; assets: StageAssets } | null>(null)
  const savedView = useRef<{ view: StageView; route?: ScriptMovementPreview } | null>(null)
  const panHandlers = useStageDrag(
    () => viewRef.current,
    (origin, dx, dy) =>
      setView((view) => ({
        ...view,
        panX: origin.panX - dx / view.zoom,
        panY: origin.panY - dy / view.zoom,
      })),
  )
  const movementPreview = useMemo(
    () =>
      canonicalFlow
        ? collectScriptMovementPreview({
            scene,
            flow: canonicalFlow,
            cursor: canonicalCursor,
            sceneEntry: canonicalSceneEntry,
            sharedScripts: canonicalSharedScripts,
            self: focusEntityId ? { scene: scene.id, entity: focusEntityId } : undefined,
            playerStart: playback.initialPlayer?.pos,
          })
        : { tracks: [], notes: [] },
    [
      scene,
      canonicalFlow,
      canonicalCursor,
      canonicalSceneEntry,
      canonicalSharedScripts,
      focusEntityId,
      playback.initialPlayer,
    ],
  )
  const [framedMovement, setFramedMovement] = useState<ScriptMovementPreview>()
  const routeFramed = framedMovement === movementPreview
  const routeFrame = useMemo(
    () => fitScriptMovementPreview(movementPreview, size),
    [movementPreview, size],
  )
  const movementStepLabel = canonicalFlow
    ? previewStepLabel(canonicalFlow, previewFlowCursor(canonicalFlow, canonicalCursor))
    : '当前步骤'
  const hasConditionalRoute = movementPreview.tracks.some((track) =>
    track.nodes.some((node) => node.conditional),
  )
  const hasTeleportRoute = movementPreview.tracks.some((track) =>
    track.nodes.some((node) => node.kind === 'teleport'),
  )
  const movementDescription = [
    '编排参考，非避障路径。节点编号为编排顺序，起点取当前预览初始状态。',
    ...(hasConditionalRoute ? ['虚线表示条件、循环或动态路径。'] : []),
    ...movementPreview.notes,
  ].join('\n')

  useLayoutEffect(() => {
    void sceneSession
    if (!presenting && savedView.current) {
      setView(savedView.current.view)
      setFramedMovement(savedView.current.route)
      savedView.current = null
      previewAssets.current = null
    }
  }, [presenting, sceneSession, setView])
  const start = (paused: boolean): void => {
    savedView.current = { view: { ...viewRef.current }, route: framedMovement }
    setFramedMovement(undefined)
    setView({ zoom: viewRef.current.zoom, panX: 0, panY: 0 })
    if (startPlayback) startPlayback(paused)
    else playback.playEmpty(paused, focusEntityId)
  }

  const spriteById = useMemo(() => new Map(sprites.map((s) => [s.id, s])), [sprites])
  const previewSpriteId = playback.initialPlayer?.spriteId
  const spriteAssets = useMemo(
    () => [
      ...previewSpriteAssets(
        scene,
        actorsById,
        spriteById,
        [leaderSpriteId, previewSpriteId],
        canonicalFlow ? [canonicalFlow] : [],
        canonicalSharedScripts,
        canonicalScene,
      ),
    ],
    [
      canonicalScene,
      canonicalFlow,
      canonicalSharedScripts,
      scene,
      spriteById,
      actorsById,
      leaderSpriteId,
      previewSpriteId,
    ],
  )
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

  useEffect(() => {
    const prepare: NonNullable<Playback['prepareScene']> = async (target, source, signal) => {
      const ctx = canvasRef.current?.getContext('2d')
      if (!ctx) throw new Error('预览画布不可用')
      const flows = [
        ...Object.values(source.hooks ?? {}).flatMap((slot) =>
          Object.values(slot?.variants ?? {}).map((hook) => hook.flow),
        ),
        ...source.entities.flatMap((entity) =>
          [
            ...Object.values(entity.behaviors?.trigger ?? {}),
            ...Object.values(entity.behaviors?.auto ?? {}),
          ].map((behavior) => behavior.flow),
        ),
      ]
      const needed = previewSpriteAssets(
        target,
        actorsById,
        spriteById,
        [playback.view.player.spriteId ?? undefined],
        flows,
        canonicalSharedScripts,
      )
      // 起播脚本可跨场继续，仍可能引用原场景预载的换装。
      for (const id of spriteAssets) needed.add(id)
      const assets = await prepareSceneAssets(
        {
          assetBase,
          mapId: target.mapId,
          spriteAssets: [...needed],
          projectMaps,
          mapIndex,
          tilesets,
          assetCatalog,
          assetReader,
        },
        ctx,
        signal,
      )
      return () => {
        previewAssets.current = { scene: target, assets }
      }
    }
    playback.prepareScene = prepare
    return () => {
      if (playback.prepareScene === prepare) playback.prepareScene = undefined
    }
  }, [
    playback,
    spriteAssets,
    spriteById,
    actorsById,
    canonicalSharedScripts,
    assetBase,
    projectMaps,
    mapIndex,
    tilesets,
    assetCatalog,
    assetReader,
  ])

  // 帧循环持有当前场景和演员表。切换时取消上一轮，平移缩放从 viewRef 读取。
  useEffect(() => {
    if (status !== 'ready') return
    const scene = displayScene
    const loaded =
      previewAssets.current?.scene === scene ? previewAssets.current.assets : loadedRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!loaded || !canvas || !ctx) return
    const { renderer, map, spritesByAsset } = loaded
    let raf = 0
    let last = performance.now()
    const leadDef = leaderSpriteId ? spriteById.get(leaderSpriteId) : undefined
    // 相机中心(世界像素):向兴趣点平滑趋近;首帧直达(免开场长飘)
    let cam: { x: number; y: number } | null = null
    const bounds = mapBoxOf(map, undefined)
    const gameCamera = new WorldCamera(
      () => playback.presentation.view.player.pos,
      () => bounds,
    )

    /** 镜头目标:播放中 = Playback.poi(命令即导演);未播 = 选中源的触发实体(看得见主体)。 */
    const camTarget = (): { x: number; y: number } => {
      if (!presenting && routeFramed && routeFrame) return routeFrame.center
      const v = playback.presentation.view
      if (!presenting && playback.initialPlayer) return gridToPixel(v.player.pos)
      if (playback.poi) {
        const g = playback.poiPos()
        return gridToPixel(g)
      }
      if (!presenting && focusEntityId) {
        const e = scene.entities.find((x) => x.id === focusEntityId)
        if (e) return gridToPixel(e.pos)
      }
      // s119 的入口远离建筑。浏览时优先对准实体质心，无实体时才取地图中心。
      if (sceneFraming) {
        const es = scene.entities
        if (es.length) {
          let sc = 0
          let sr = 0
          for (const e of es) {
            sc += e.pos.col
            sr += e.pos.row
          }
          return gridToPixel({ col: sc / es.length, row: sr / es.length, height: 0 })
        }
        return gridToPixel({
          col: map.width / 2,
          row: map.height / 2,
          height: 0,
        })
      }
      return gridToPixel(v.player.pos)
    }

    const frame = (now: number): void => {
      // 首帧时间戳可能早于 effect 采样，计时和镜头都只能向前推进。
      const dt = Math.max(0, Math.min(100, now - last))
      last = now
      playback.tick(dt)
      // The controller commits synchronously; React installs the matching map on its next render.
      if (playback.presentation.scene !== scene) {
        raf = requestAnimationFrame(frame)
        return
      }
      const v = playback.presentation.view

      const draws = previewSpriteDraws(
        scene,
        v,
        actorsById,
        spriteById,
        spritesByAsset,
        leadDef,
        layers?.ghosts ?? false,
      )
      // 相机 = 导演(POI 平滑趋近)+ 用户偏移(拖拽/缩放,共享视图态);首帧直达
      if (presenting && v.followPartyCamera) {
        gameCamera.update()
        cam = gameCamera.center
      } else {
        const target = camTarget()
        if (!cam) cam = { ...target }
        else {
          const k = 1 - Math.exp(-dt / 160)
          cam.x += (target.x - cam.x) * k
          cam.y += (target.y - cam.y) * k
        }
      }
      const { zoom, panX, panY } = viewRef.current
      const camera = {
        x: cam.x - size.w / zoom / 2 + panX,
        y: cam.y - size.h / zoom / 2 + panY,
      }
      const room = { col: 0, row: 0, cols: map.width, rows: map.height }
      renderSceneFrame(ctx, renderer, {
        map,
        room,
        camera,
        sprites: draws,
        worldScale: zoom,
      })
      // 网格/禁入叠加(与布置模式同开关同画法;共享层)
      if (layers) drawGridBlocked(ctx, map, room, { zoom, panX: camera.x, panY: camera.y }, layers)
      // 触发点/面高亮:选中事件的 owner 格描边 + 触发范围面(range 切比雪夫盒,引擎 findTrigger 同源)。
      // zone 实体无精灵,这是它在预览里唯一的可见形态。
      if (!presenting && focusEntityId) {
        const e = scene.entities.find((x) => x.id === focusEntityId)
        if (e)
          drawTriggerHighlight(ctx, e, camera, zoom, now, {
            activation: focusTriggerActivation,
            ghost: v.entity.get(e.id)?.hidden ?? e.hidden ?? false,
          })
      }
      if (!presenting) drawScriptMovementPreview(ctx, movementPreview, camera, zoom)
      // 淡幕
      drawScriptFade(ctx, v.fadeBlack, v.fadeColor, v.fadeDirection)
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [
    status,
    displayScene,
    presenting,
    size.w,
    size.h,
    playback,
    spriteById,
    leaderSpriteId,
    focusEntityId,
    focusTriggerActivation,
    layers,
    sceneFraming,
    actorsById,
    viewRef,
    loadedRef,
    movementPreview,
    routeFramed,
    routeFrame,
  ])

  const v = playback.presentation.view
  const mode = playback.mode
  const dlg = v.dialog
  const activeConfirm = v.confirm
  const shownCue = dlg?.cue ?? (activeConfirm ? v.heldDialog : undefined)
  const speaker = shownCue?.speaker ? lookupText(shownCue.speaker, locale) : null
  const text = shownCue
    ? shownCue.rows.map((row) => resolveDialogueRowText(row, locale)).join('\n')
    : null
  useEffect(() => {
    if (activeConfirm) confirmNoRef.current?.focus()
  }, [activeConfirm])
  const handleConfirmKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (!activeConfirm) return
    if (
      event.key === 'ArrowUp' ||
      event.key === 'ArrowDown' ||
      event.key === 'ArrowLeft' ||
      event.key === 'ArrowRight'
    ) {
      event.preventDefault()
      playback.toggleConfirm()
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      playback.submitConfirm()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      playback.answerConfirm(false)
    }
  }
  const openEngineTrial = (): void => {
    // 落点:触发实体邻格(下方一格 —— touch range≥1 走近即触发,interact 面对面按空格);
    // onEnter 源无实体 → 不带 pos,走场景入口。
    const entity = focusEntityId
      ? scene.entities.find((candidate) => candidate.id === focusEntityId)
      : undefined
    const pos = entity ? `&pos=${entity.pos.col},${entity.pos.row + 1}&facing=up` : ''
    window.open(
      `play.html?${playProjectQuery(playIdentity)}&scene=${encodeURIComponent(scene.id)}${pos}`,
      '_blank',
    )
  }

  return (
    <div className="preview-wrap">
      <DsToolbar
        label="演出预览控制"
        size="compact"
        groups={[
          [
            {
              id: 'preview-play',
              label: mode === 'running' ? '暂停' : mode === 'paused' ? '恢复播放' : '播放',
              icon: mode === 'running' ? 'pause' : 'play',
              execute: () => {
                if (mode === 'running') playback.pause()
                else if (mode === 'paused') playback.resume()
                else start(false)
              },
            },
            {
              id: 'preview-step',
              label: '单步',
              icon: 'skip-forward',
              disabled: playback.view.confirm !== null,
              disabledReason: playback.view.confirm ? '请先选择“是”或“否”' : undefined,
              execute: () => {
                if (mode === 'idle' || mode === 'done') {
                  start(true)
                }
                playback.step()
              },
            },
            {
              id: 'preview-reset',
              label: '重置',
              icon: 'stop',
              disabled: mode === 'idle',
              disabledReason: mode === 'idle' ? '尚未开始播放' : undefined,
              execute: () => playback.stop(),
            },
            {
              id: 'preview-engine-trial',
              label: '引擎试玩',
              icon: 'open',
              execute: openEngineTrial,
            },
          ],
        ]}
        trailing={
          <div className="preview-toolbar__trailing">
            {props.initialStateControl}
            {!presenting && routeFrame ? (
              <DsButton
                size="compact"
                variant="secondary"
                onClick={() => {
                  setFramedMovement(movementPreview)
                  setView({ zoom: routeFrame.zoom, panX: 0, panY: 0 })
                }}
              >
                显示完整轨迹
              </DsButton>
            ) : null}
            {routeFramed ||
            view.zoom !== DEFAULT_PREVIEW_ZOOM ||
            view.panX !== 0 ||
            view.panY !== 0 ? (
              <DsButton
                size="compact"
                variant="secondary"
                aria-label="回正视图"
                title="恢复跟随镜头与默认缩放"
                onClick={() => {
                  setFramedMovement(undefined)
                  setView({ zoom: DEFAULT_PREVIEW_ZOOM, panX: 0, panY: 0 })
                }}
              >
                回正 {Math.round((view.zoom / DEFAULT_PREVIEW_ZOOM) * 100)}%
              </DsButton>
            ) : null}
            <div className="preview-toolbar__speed">
              <DsSelect
                aria-label="预览速度"
                size="compact"
                value={String(previewSpeed)}
                options={[
                  { value: '0.5', label: '0.5×' },
                  { value: '1', label: '1×' },
                  { value: '2', label: '2×' },
                  { value: '4', label: '4×' },
                ]}
                onValueChange={(value) => {
                  const nextSpeed = Number(value)
                  playback.speed = nextSpeed
                  setPreviewSpeed(nextSpeed)
                }}
              />
            </div>
            {presenting ? <DsTag tone="neutral">预览场景：{displaySceneName}</DsTag> : null}
            <DsTag tone="neutral">
              {playback.error
                ? '预览中断'
                : playback.view.confirm
                  ? '等待选择'
                  : mode === 'running'
                    ? '播放中'
                    : mode === 'paused'
                      ? '已暂停'
                      : mode === 'done'
                        ? '播放完毕'
                        : '就绪'}
            </DsTag>
            {playback.stepNumber > 0 && (
              <DsTag tone="neutral">
                {mode === 'done'
                  ? `共执行 ${playback.stepNumber} 条`
                  : `当前第 ${playback.stepNumber} 条指令`}
              </DsTag>
            )}
          </div>
        }
      />
      <div ref={wrapRef} className="preview-stage">
        <canvas
          ref={canvasRef}
          width={size.w}
          height={size.h}
          className="preview-canvas--interactive"
          aria-label={`场景预览：${displaySceneName}`}
          onPointerDown={panHandlers.onPointerDown}
          onPointerMove={panHandlers.onPointerMove}
          onPointerUp={panHandlers.onPointerUp}
          onPointerCancel={panHandlers.onPointerCancel}
          onLostPointerCapture={panHandlers.onLostPointerCapture}
        />
        {!presenting && (movementPreview.tracks.length > 0 || movementPreview.notes.length > 0) ? (
          <div
            className="preview-route-legend"
            role="note"
            aria-label="移动轨迹"
            title={movementDescription}
          >
            <span>轨迹 · {movementStepLabel}</span>
            <div className="preview-route-targets">
              {movementPreview.tracks.map((track, index) => {
                const target = track.target
                const entity =
                  target.kind === 'entity'
                    ? scene.entities.find((candidate) => candidate.id === target.address.entity)
                    : undefined
                const label =
                  track.target.kind === 'party'
                    ? '主角队伍'
                    : entity
                      ? entityDisplayLabel(entity, actorsById, locale)
                      : track.target.address.entity
                return (
                  <span key={index} style={{ color: ROUTE_COLORS[index % ROUTE_COLORS.length] }}>
                    ● {label}
                  </span>
                )
              })}
              {hasConditionalRoute ? <span>┄ 条件/动态</span> : null}
              {hasTeleportRoute ? <span>◇ 瞬移</span> : null}
            </div>
          </div>
        ) : null}
        {status === 'loading' || playback.loadingScene ? (
          <div className="preview-tip" role="status">
            加载资产{playback.loadingScene ? `：${playback.loadingScene}` : ''}…
          </div>
        ) : null}
        {playback.error ? (
          <div className="preview-tip err" role="alert">
            {playback.error}
          </div>
        ) : null}
        {status === 'error' ? <div className="preview-tip err">{err}</div> : null}
        {status === 'ready' && hint ? <div className="preview-tip hint">{hint}</div> : null}
        {shownCue || v.confirm ? (
          <div className="preview-dialog">
            {speaker ? <span className="spk">{speaker}</span> : null}
            {text ? (
              <span className="txt">
                {parseRichText(text).map((span, index) =>
                  span.color ? (
                    <span
                      key={index}
                      style={{ color: `rgb(${dialogColorRgb(span.color).join(', ')})` }}
                    >
                      {span.text}
                    </span>
                  ) : (
                    span.text
                  ),
                )}
              </span>
            ) : null}
            {v.confirm ? (
              <fieldset className="preview-confirm-actions">
                <legend className="visually-hidden">脚本二选一</legend>
                <DsButton
                  ref={confirmNoRef}
                  size="compact"
                  variant={v.confirm.selectedYes ? 'secondary' : 'primary'}
                  onKeyDown={handleConfirmKeyDown}
                  onClick={() => playback.answerConfirm(false)}
                >
                  否
                </DsButton>
                <DsButton
                  size="compact"
                  variant={v.confirm.selectedYes ? 'primary' : 'secondary'}
                  onKeyDown={handleConfirmKeyDown}
                  onClick={() => playback.answerConfirm(true)}
                >
                  是
                </DsButton>
              </fieldset>
            ) : (
              <DsButton
                size="compact"
                variant="secondary"
                onClick={() => {
                  if (mode === 'paused') playback.step()
                  else playback.confirmDialog()
                }}
              >
                下一句
              </DsButton>
            )}
          </div>
        ) : null}
      </div>
    </div>
  )
}
