/**
 * 编辑器通过 ScriptProjectRuntime 运行作者脚本。画布只读取本次播放的临时世界和显示状态，
 * 切场先准备资源再提交。音乐、战斗和商店等未实演的操作写入预览日志。
 */
import type {
  AuthorSceneDef,
  AuthorScriptFlow,
  DialogueCue,
  EntityAddress,
  Facing,
  FadeColor,
  FlowCursor,
  GridPos,
  Locale,
  RuntimeSceneDef,
  SceneDef,
  TriggerActivation,
} from '@type-pal/content'
import { gridToPixel, pixelDeltaToGridDelta, resolveDialogueRowText } from '@type-pal/content'
import {
  areEntityPositionsNear,
  deriveStepCycle,
  executeScriptHostEffect,
  PartyPan,
  type ProjectScriptHostOptions,
  type RuntimeLeafCommand,
  type RuntimeScriptRunner,
  resolveEntityPoseTarget,
  resolveSceneSpawn,
  runtimeSceneView,
  type ScriptHost,
  ScriptProjectRuntime,
  sameGrid,
  scriptFacingToward,
} from '@type-pal/reforge'
import {
  advanceEntityStep,
  type EntityOverlay,
  PlaybackMotion,
  type PreviewLeader,
} from './playback-motion.js'
import { type CanonicalPlaybackOptions, preparePlaybackProject } from './playback-project.js'
import {
  type PreviewPlayerStart,
  previewEntityFrames,
  type ScriptPreviewState,
} from './script-preview-library.js'

export interface PlaybackView {
  entity: Map<string, EntityOverlay>
  player: PreviewLeader
  /** 脚本临时设置的队伍绘制层，不改变格坐标和高度。 */
  partyLayer?: number
  /** Use the game camera during a covered landing or after a scripted pan returns to the party. */
  followPartyCamera?: true
  dialog: { cue: DialogueCue; resolve: () => void } | null
  /** 对话关闭后紧随 confirm 时，保留问句供二选一框作底图。 */
  heldDialog?: DialogueCue
  confirm: { selectedYes: boolean; resolve: (accepted: boolean) => void } | null
  /** 0 透明 → 1 遮盖全画面。 */
  fadeBlack: number
  fadeColor: FadeColor
  fadeDirection: 'in' | 'out'
  logs: string[]
}

type Mode = 'idle' | 'running' | 'paused' | 'done'

/** 相机兴趣点:预览镜头该看谁。 */
type Poi = { kind: 'player' } | { kind: 'entity'; id: string }

interface PlaybackOptions {
  itemNames?: ReadonlyMap<string, string>
  locale?: Locale
  initialPlayer?: PreviewPlayerStart
  initialState?: ScriptPreviewState
  leaderSpriteId?: string
}

// 三帧行走序列的站姿出现两次，只有唯一的步相才能从触点续到脚本的第一步。
function initialWalkStep(
  pose: PreviewPlayerStart | undefined,
  landing: CanonicalPlaybackOptions['touchLanding'],
  initial: string,
  cursor?: FlowCursor,
): number | undefined {
  if (cursor && (cursor.kind !== 'stage' || cursor.stage !== initial)) return
  if (landing?.layout.kind !== 'directional' || landing.layout.framesPerDir !== 3) return
  if (
    pose?.frame === undefined ||
    !sameGrid(pose.pos, landing.position) ||
    pose.pos.height !== landing.position.height
  )
    return
  const cycle = deriveStepCycle(landing.layout.framesPerDir)
  const phase = cycle.indexOf(pose.frame)
  return phase >= 0 && phase === cycle.lastIndexOf(pose.frame) ? phase : undefined
}

export class Playback {
  view: PlaybackView
  mode: Mode = 'idle'
  speed = 1
  /** 状态和指令变化通知控件，帧内位置由画布直接读取。 */
  onUi?: () => void
  /** 诊断用执行路径，含步骤或被调用实体的前缀。结束后清空。 */
  activePath: string | null = null
  /** 本轮已进入的指令序号；纯状态/日志指令也给单步提供可见反馈。 */
  stepNumber = 0
  /** 起播优先定位显式玩家初态，其次是触发实体。镜头只跟随本场景的动作目标。 */
  poi: Poi | null = null

  /** Canvas resources are prepared without changing the visible scene; the returned commit is synchronous. */
  prepareScene?: (
    scene: SceneDef,
    source: AuthorSceneDef,
    signal: AbortSignal,
  ) => Promise<() => void>
  loadingScene: string | null = null
  error: string | null = null
  private activeScene: SceneDef
  private triggerFor?: (id: string) => TriggerActivation | undefined
  private sceneRevision = 0
  private sceneCommitPaused = false
  private sceneGate: (() => void) | null = null
  private switchScene: ScriptHost['loadScene'] | null = null
  private readonly sceneOverlays = new Map<string, Map<string, EntityOverlay>>()
  private readonly actorSprites = new Map<string, string>()
  private readonly leaderSpriteId?: string
  private party: readonly string[] = []
  private readonly initialScene: SceneDef
  private readonly initialView: PlaybackView
  readonly initialPlayer?: PreviewPlayerStart

  /** Author scene and completed results never determine the live canvas implicitly. */
  get presentation(): { scene: SceneDef; view: PlaybackView } {
    if (this.mode !== 'running' && this.mode !== 'paused')
      return { scene: this.initialScene, view: this.initialView }
    const view = this.view
    if (!this.partyPan.active) return { scene: this.activeScene, view }
    const player = { ...view.player, pos: this.partyPan.project(view.player.pos) }
    return { scene: this.activeScene, view: { ...view, player, followPartyCamera: true } }
  }

  get sceneSession(): number {
    return this.sceneRevision
  }
  private abort: AbortController | null = null
  private readonly motion = new PlaybackMotion()
  // The preview follows command targets while panned away. Count authored
  // pixels, including single steps expanded from a timeline, so a return
  // pan restores party framing even if another actor continues off screen.
  private readonly partyPan = new PartyPan()
  private panOffset = { x: 0, y: 0 }
  private fadeJob: { dir: 'in' | 'out'; ms: number; done: number; resolve: () => void } | null =
    null
  /** 纯表现层的 0x76 黑幕事务；不进入 scratch world，更不会写回项目。 */
  private screenHoldToken: string | null = null
  private gateQueue: (() => void)[] = []
  private stepRequested = false
  private commandInFlight = false
  private dialogTimeLeft = 0
  private timers: { left: number; resolve: () => void }[] = []
  private gameplayTime = 0

  private readonly itemNames: ReadonlyMap<string, string>
  private readonly locale: Locale
  private readonly initialState?: ScriptPreviewState

  constructor(scene: SceneDef, options: PlaybackOptions = {}) {
    const { initialPlayer, initialState, itemNames, locale } = options
    this.itemNames = itemNames ?? new Map()
    this.locale = locale ?? {}
    this.initialState = initialState
    this.leaderSpriteId = options.leaderSpriteId
    this.initialScene = scene
    this.activeScene = scene
    this.initialPlayer = initialPlayer && { ...initialPlayer, pos: { ...initialPlayer.pos } }
    this.view = this.freshView()
    this.initialView = this.freshView()
  }

  private freshView(): PlaybackView {
    const start = this.initialPlayer ?? this.initialScene.entry
    return {
      entity: this.initialSceneOverlay(this.initialScene.id),
      player: {
        pos: { ...start.pos },
        facing: start.facing,
        gesture: this.initialPlayer?.frame ?? null,
        spriteId: this.initialPlayer?.spriteId ?? null,
      },
      dialog: null,
      confirm: null,
      fadeBlack: 0,
      fadeColor: 'black',
      fadeDirection: 'out',
      logs: [],
    }
  }

  private initialSceneOverlay(sceneId: string): Map<string, EntityOverlay> {
    const slice = this.initialState?.scenes.find((candidate) => candidate.sceneId === sceneId)
    return new Map([...previewEntityFrames(slice)].map(([id, frame]) => [id, { frame }]))
  }

  /** 实体当前位(overlay 优先,基准 = 场景数据)。 */
  entityPos(id: string): GridPos | undefined {
    return (
      this.view.entity.get(id)?.pos ??
      this.activeScene.entities.find((entity) => entity.id === id)?.pos
    )
  }

  private overlayFor(id: string, sceneId = this.activeScene.id): EntityOverlay {
    let entities = this.sceneOverlays.get(sceneId)
    if (!entities) {
      entities =
        sceneId === this.activeScene.id ? this.view.entity : this.initialSceneOverlay(sceneId)
      this.sceneOverlays.set(sceneId, entities)
    }
    let overlay = entities.get(id)
    if (!overlay) {
      overlay = {}
      entities.set(id, overlay)
    }
    return overlay
  }

  private log(msg: string): void {
    this.view.logs.push(msg)
    this.onUi?.()
  }

  private itemLabel(itemId: string): string {
    const name = this.itemNames.get(itemId)
    return name ? `${name}（${itemId}）` : `未知物品（${itemId}）`
  }

  /** 只跟随当前场景的显式目标。self 等待运行时绑定，修改触发条件不移动镜头。 */
  private followCommand(command: RuntimeLeafCommand): void {
    switch (command.kind) {
      case 'moveParty':
      case 'nudgeParty':
      case 'teleportParty':
      case 'setPartyFacing':
      case 'loadScene':
        this.poi = { kind: 'player' }
        return
      case 'setEntityTriggerActivation':
        return
    }
    const address = 'target' in command ? command.target : undefined
    if (address && address !== 'self' && address.scene === this.activeScene.id)
      this.poi = { kind: 'entity', id: address.entity }
  }

  poiPos(): GridPos {
    const pos = this.poi?.kind === 'entity' ? this.entityPos(this.poi.id) : undefined
    return pos ?? this.view.player.pos
  }

  private begin(options: { paused?: boolean; ownerId?: string }): AbortController {
    this.stop()
    this.mode = options.paused ? 'paused' : 'running'
    this.poi =
      options.ownerId && !this.initialPlayer
        ? { kind: 'entity', id: options.ownerId }
        : { kind: 'player' }
    const ac = new AbortController()
    this.abort = ac
    return ac
  }

  /** 没有作者流程时仍完成一次空预览。重置或换源后原来的完成通知失效。 */
  playEmpty(paused: boolean, ownerId?: string): void {
    const ac = this.begin({ paused, ownerId })
    queueMicrotask(() => {
      if (this.abort === ac) this.finish()
    })
    this.onUi?.()
  }

  private waitForCommandGate(ac: AbortController): Promise<void> {
    if (ac.signal.aborted) return Promise.resolve()
    this.commandInFlight = false
    return new Promise<void>((resolve) => {
      const enter = (): void => {
        if (!ac.signal.aborted) {
          this.stepRequested = false
          this.commandInFlight = true
        }
        resolve()
      }
      if (this.mode === 'running' || this.stepRequested) enter()
      else this.gateQueue.push(enter)
    })
  }

  /**
   * 从选定入口执行作者流程，单步门与画布都绑定本次播放。
   * 所有 world 写入只落到每次播放新建的 scratch world。
   */
  playCanonical(key: string, flow: AuthorScriptFlow, options: CanonicalPlaybackOptions): void {
    const ac = this.begin(options)
    void this.runCanonical(ac, key, flow, options)
      .then(() => {
        if (this.abort === ac) this.finish()
      })
      .catch((error: unknown) => {
        // A read may itself fail with AbortError. Only the playback owner can cancel this run.
        if (ac.signal.aborted || this.abort !== ac) return
        const message = error instanceof Error ? error.message : String(error)
        this.finalizeScreenHold()
        this.log(`⚠ 预览中断：${message}`)
        this.error = message
        this.finish()
      })
    this.onUi?.()
  }

  // 具备场景地址的实体效果写入对应场景的预览层。其余指令由两端共用的宿主适配器处理。
  private readonly executeEffect: ProjectScriptHostOptions['executeEffect'] = (
    command,
    context,
    signal,
    commitControl,
  ) => {
    if (command.kind === 'setEntityPos') {
      this.overlayFor(command.target.entity, command.target.scene).pos = { ...command.pos }
      return
    }
    if (command.kind === 'setEntityState' || command.kind === 'setMultiEntityState') {
      const targets = command.kind === 'setMultiEntityState' ? command.targets : [command.target]
      for (const target of targets)
        this.overlayFor(target.entity, target.scene).hidden = command.state <= 0
      return
    }
    if (command.kind === 'setEntityFacing' || command.kind === 'setEntityFrame') {
      const target = resolveEntityPoseTarget(command.target, context.self)
      if (!target || (command.target === 'self' && target.scene !== this.activeScene.id)) return
      const overlay = this.overlayFor(target.entity, target.scene)
      if (command.kind === 'setEntityFacing') overlay.facing = command.facing
      else overlay.frame = command.frame
      if (command.target === 'self') this.poi = { kind: 'entity', id: target.entity }
      return
    }
    if (
      command.kind === 'suspendEntity' ||
      command.kind === 'hideEntity' ||
      command.kind === 'restoreEntity' ||
      command.kind === 'removeEntity'
    ) {
      const overlay = this.overlayFor(command.target.entity, command.target.scene)
      if (command.kind === 'hideEntity' || command.kind === 'removeEntity') overlay.hidden = true
      else if (command.kind === 'restoreEntity') {
        overlay.hidden = false
        overlay.frame = 0
      }
      return
    }
    return executeScriptHostEffect(this.host, command, context, signal, {
      currentSceneId: () => this.activeScene.id,
      ...(commitControl ? { commitControl } : {}),
    })
  }

  private async runCanonical(
    ac: AbortController,
    key: string,
    flow: AuthorScriptFlow,
    options: CanonicalPlaybackOptions,
  ): Promise<void> {
    // 预览现场从不参与游戏存读档，运行时所需的摘要只在这次播放内使用。
    const digest = 'e'.repeat(64)
    const {
      runtimeFlow,
      runtimeSharedScripts,
      scratch,
      sourceScene,
      resolveScene,
      lifecycleReferences,
    } = preparePlaybackProject(flow, options, this.initialState)
    for (const actor of Object.values(options.actorsById)) {
      this.actorSprites.set(actor.id, actor.spriteId)
    }
    const party = this.initialState?.party ?? []
    for (const id of party) {
      if (!this.actorSprites.has(id)) throw new Error(`预览队伍引用了不存在的角色 ${id}`)
    }
    this.party = party
    let landingStep = initialWalkStep(
      this.initialPlayer,
      options.touchLanding,
      runtimeFlow.initial,
      options.cursor,
    )
    const pending: { onEnter: RuntimeSceneDef | null } = { onEnter: null }
    let enteringScene: string | null = null
    this.sceneOverlays.set(this.activeScene.id, this.view.entity)
    // 初始预览保留作者页。转向时按本次播放现场解析当前页和触发覆盖。
    this.triggerFor = (id) => {
      const scene = runtimeSceneView(resolveScene(this.activeScene.id), scratch.script)
      return scene.entities.find((e) => e.id === id)?.pages?.[0]?.trigger
    }
    this.switchScene = async (sceneId, spawn, signal, transition) => {
      const assertCurrent = (): void => {
        ac.signal.throwIfAborted()
        signal?.throwIfAborted()
        if (this.abort !== ac) throw new DOMException('preview replaced', 'AbortError')
      }
      assertCurrent()
      const definition = resolveScene(sceneId)
      const source = sourceScene(sceneId)
      const target = runtimeSceneView(definition, scratch.script)
      const mapOverrides = scratch.script.mapOverride
      if (mapOverrides && Object.hasOwn(mapOverrides, sceneId)) {
        target.mapId = mapOverrides[sceneId] ?? target.mapId
      }
      const landing = resolveSceneSpawn(sceneId, target, {
        ...spawn,
        inheritFacing: this.view.player.facing,
        currentPosition: this.view.player.pos,
      })
      this.loadingScene = sceneId
      this.onUi?.()
      const commitResources = await this.prepareScene?.(target, source, ac.signal)
      assertCurrent()
      await this.waitForSceneCommit(ac)
      assertCurrent()
      this.finalizeScreenHold()
      this.host.clearDialog()
      const entry = target.onEnter?.[0]?.entry
      await this.host.fade(
        'out',
        entry?.reveal.kind === 'fade' ? entry.reveal.outMs : entry ? 0 : (transition?.outMs ?? 260),
        'black',
        ac.signal,
      )
      assertCurrent()
      await this.waitForSceneCommit(ac)
      assertCurrent()
      commitResources?.()
      this.activeScene = target
      this.sceneRevision++
      this.view.entity = this.sceneOverlays.get(sceneId) ?? this.initialSceneOverlay(sceneId)
      this.sceneOverlays.set(sceneId, this.view.entity)
      this.view.player.pos = landing.pos
      this.view.player.facing = landing.facing
      this.view.player.gesture = null
      delete this.view.player.walkStep
      delete this.view.partyLayer
      this.motion.setPartyStep(0)
      const sourceCurtain =
        !entry && transition?.kind === 'source' && (transition.outMs > 0 || transition.inMs > 0)
      this.partyPan.reset()
      this.panOffset = { x: 0, y: 0 }
      this.view.followPartyCamera =
        entry?.reveal.kind === 'fade' || sourceCurtain ? true : undefined
      this.poi = { kind: 'player' }
      this.loadingScene = null
      pending.onEnter = definition
      this.log(`切场景 ${sceneId}`)
      if (!entry) {
        await this.host.fade('in', transition?.inMs ?? 260, 'black', ac.signal)
        assertCurrent()
      } else if (entry.reveal.kind !== 'fade') this.view.fadeBlack = 0
    }
    const runtime = new ScriptProjectRuntime(
      { sharedScripts: runtimeSharedScripts },
      scratch,
      digest,
      {
        lifecycleReferences,
        beforeStep: () => this.waitForCommandGate(ac),
        onStep: (event, owner) => recordStep(event, owner),
        executeEffect: this.executeEffect,
        scene: resolveScene,
        currentSceneId: () => this.activeScene.id,
        currentSceneSessionId: () => `${key}:${this.sceneRevision}`,
        gameplayNow: () => this.gameplayTime,
        entityPosRelativeToParty: (target, dcol, drow) => {
          if (target.scene !== this.activeScene.id)
            throw new Error(`预览相对摆位不属于当前场景: ${target.scene}/${target.entity}`)
          const entity = this.activeScene.entities.find(
            (candidate) => candidate.id === target.entity,
          )
          return {
            col: this.view.player.pos.col + dcol,
            row: this.view.player.pos.row + drow,
            height: entity?.pos.height ?? 0,
          }
        },
        query: {
          hasItem: (itemId, atLeast) => this.host.query.hasItem(itemId, atLeast),
          ownsItem: (itemId, atLeast) => this.host.query.ownsItem(itemId, atLeast),
          itemEquipped: (itemId, atLeast) => this.host.query.itemEquipped(itemId, atLeast),
          allFullHp: () => this.host.query.allFullHp(),
          money: () => this.host.query.money(),
          inParty: (actorId) => this.host.query.inParty(actorId),
          entityInScene: (target) =>
            target.scene === this.activeScene.id && this.host.query.entityInScene(target.entity),
          entitiesNear: (from, to, range) =>
            from.scene === this.activeScene.id &&
            to.scene === this.activeScene.id &&
            this.host.query.entitiesNear(from.entity, to.entity, range),
          facingEntity: (target, range) =>
            target.scene === this.activeScene.id &&
            this.host.query.facingEntity(target.entity, range),
        },
        confirm: (signal, reportInteraction) => this.requestConfirm(signal, reportInteraction),
        startBattle: (request, signal) =>
          this.host.startBattle(
            request.enemyTeamId,
            {
              auto: request.auto,
              boss: request.boss,
              fieldId: request.fieldId,
              ...(request.music !== undefined ? { music: request.music } : {}),
              ...(request.choreography ? { choreography: [...request.choreography] } : {}),
            },
            signal,
          ),
        teleportOut: (signal, presentation) => this.host.teleportOut(signal, presentation),
        revealSceneEntry: (reveal, signal) =>
          this.host.revealSceneEntry?.(reveal, signal) ?? Promise.resolve(),
        wait: (ms, signal) => this.host.wait(ms, signal),
        waitWorldTick: (signal) => this.host.wait(100, signal),
        yieldMacroTask: (signal) =>
          new Promise<void>((resolve, reject) => {
            const abort = (): void => {
              clearTimeout(timer)
              reject(new DOMException('preview aborted', 'AbortError'))
            }
            const timer = setTimeout(() => {
              signal.removeEventListener('abort', abort)
              resolve()
            }, 0)
            signal.addEventListener('abort', abort, { once: true })
            if (signal.aborted) abort()
          }),
      },
    )
    const recordStep = (
      event: Parameters<NonNullable<RuntimeScriptRunner['onStep']>>[0],
      owner?: EntityAddress,
    ): void => {
      this.stepNumber++
      const child =
        owner && (owner.scene !== options.self?.scene || owner.entity !== options.self?.entity)
      const prefix = enteringScene
        ? `scene:${enteringScene}/`
        : child
          ? `entity:${owner.scene}/${owner.entity}/`
          : ''
      this.activePath = prefix + event.path.join('/')
      const command = event.command.kind === 'leaf' ? event.command.command : event.command
      // A field landing may flow straight into the first scripted stair nudge.
      if (landingStep !== undefined && command.kind !== 'repeat') {
        if (
          command.kind === 'nudgeParty' &&
          (command.dx !== 0 || command.dy !== 0) &&
          (command.facing === undefined || command.facing === this.view.player.facing)
        ) {
          this.motion.setPartyStep(landingStep)
        }
        landingStep = undefined
      }
      if (event.command.kind === 'leaf') this.followCommand(event.command.command)
      this.onUi?.()
    }
    const { cursor } = options
    if (options.allowSceneEntry && options.runSceneEntry && cursor?.kind !== 'completed') {
      const stageId = cursor?.stage ?? runtimeFlow.initial
      const stage = runtimeFlow.stages.find(({ id }) => id === stageId)
      // An independently opened entry starts its preparation under the incoming curtain.
      if (stage?.entry?.reveal.kind === 'fade') {
        this.view.followPartyCamera = true
        await this.host.fade('out', 0, 'black', ac.signal)
      }
    }
    if (options.onEnterHook !== undefined) {
      await runtime.runSceneHook(resolveScene(options.scene.id), 'onEnter', { signal: ac.signal })
    } else {
      await runtime.runPreviewFlow(runtimeFlow, {
        signal: ac.signal,
        cursor: options.cursor,
        self: options.self,
        timing: options.timing,
        allowSceneEntry: options.allowSceneEntry,
        runSceneEntry: options.runSceneEntry,
      })
    }

    while (pending.onEnter) {
      ac.signal.throwIfAborted()
      const target = pending.onEnter
      pending.onEnter = null
      enteringScene = target.id
      await runtime.runSceneHook(target, 'onEnter', { signal: ac.signal })
    }
  }

  private waitForSceneCommit(ac: AbortController): Promise<void> {
    if (ac.signal.aborted || !this.sceneCommitPaused) return Promise.resolve()
    this.commandInFlight = false
    return new Promise((resolve) => {
      this.sceneGate = resolve
    })
  }

  private finish(): void {
    const result = { ...this.view }
    const steps = this.stepNumber
    const error = this.error
    this.stop()
    this.view = { ...result, dialog: null, confirm: null, heldDialog: undefined }
    this.stepNumber = steps
    this.error = error
    this.mode = 'done'
    this.onUi?.()
  }

  /** 暂停阻止后续指令和对白自动翻页。已开始的走位照常结束，切场等待显式放行。 */
  pause(): void {
    if (this.mode === 'running') {
      this.mode = 'paused'
      if (this.loadingScene) this.sceneCommitPaused = true
      this.onUi?.()
    }
  }

  /** 放行待提交的场景及排队的脚本指令，确认选项仍须由用户提交。 */
  resume(): void {
    if (this.mode !== 'paused') return
    this.mode = 'running'
    this.sceneCommitPaused = false
    this.sceneGate?.()
    this.sceneGate = null
    this.stepRequested = false
    for (const r of this.gateQueue.splice(0)) r()
    this.onUi?.()
  }

  /** 单步进入暂停模式；确认当前句后放行一条命令，不积攒连点、不代选。 */
  step(): void {
    if (this.mode === 'idle' || this.mode === 'done') return
    this.mode = 'paused'
    if (this.sceneCommitPaused) {
      this.sceneCommitPaused = false
      this.sceneGate?.()
      this.sceneGate = null
      return
    }
    if (this.view.confirm) {
      this.onUi?.()
      return
    }
    if (this.view.dialog) this.confirmDialog()
    else if (this.commandInFlight) {
      this.onUi?.()
      return
    }
    const enter = this.gateQueue.shift()
    if (enter) enter()
    else this.stepRequested = true
    this.onUi?.()
  }

  /** 对话「继续」。 */
  confirmDialog(): void {
    const d = this.view.dialog
    if (!d) return
    this.dialogTimeLeft = 0
    this.view.dialog = null
    this.view.heldDialog = d.cue
    d.resolve()
    this.onUi?.()
  }

  toggleConfirm(): void {
    const prompt = this.view.confirm
    if (!prompt) return
    prompt.selectedYes = !prompt.selectedYes
    this.onUi?.()
  }

  answerConfirm(accepted: boolean): void {
    const prompt = this.view.confirm
    if (!prompt) return
    this.view.confirm = null
    this.view.heldDialog = undefined
    prompt.resolve(accepted)
    this.onUi?.()
  }

  submitConfirm(): void {
    const prompt = this.view.confirm
    if (prompt) this.answerConfirm(prompt.selectedYes)
  }

  private requestConfirm(signal?: AbortSignal, reportInteraction?: () => void): Promise<boolean> {
    if (signal?.aborted) return Promise.reject(new DOMException('preview aborted', 'AbortError'))
    return new Promise<boolean>((resolve, reject) => {
      let settled = false
      const finish = (accepted: boolean): void => {
        if (settled) return
        settled = true
        signal?.removeEventListener('abort', abort)
        reportInteraction?.()
        resolve(accepted)
      }
      const abort = (): void => {
        if (settled) return
        settled = true
        signal?.removeEventListener('abort', abort)
        if (this.view.confirm?.resolve === finish) this.view.confirm = null
        this.view.heldDialog = undefined
        reject(new DOMException('preview aborted', 'AbortError'))
        this.onUi?.()
      }
      this.view.confirm = { selectedYes: false, resolve: finish }
      signal?.addEventListener('abort', abort, { once: true })
      if (signal?.aborted) abort()
      this.onUi?.()
    })
  }

  /** 异常、切场景或停止预览时统一丢弃临时黑幕，避免污染下一次预览。 */
  private finalizeScreenHold(): void {
    if (this.screenHoldToken === null) return
    this.screenHoldToken = null
    this.fadeJob?.resolve()
    this.fadeJob = null
    this.view.fadeBlack = 0
    this.onUi?.()
  }

  /** 停止并丢弃演出态(overlay 清空 → 画布回编辑器静态)。 */
  stop(): void {
    this.abort?.abort()
    this.abort = null
    this.switchScene = null
    this.triggerFor = undefined
    this.sceneCommitPaused = false
    this.sceneGate?.()
    this.sceneGate = null
    this.loadingScene = null
    this.error = null
    this.activeScene = this.initialScene
    this.sceneOverlays.clear()
    this.actorSprites.clear()
    this.party = []
    this.sceneRevision++
    this.stepRequested = false
    this.commandInFlight = false
    this.dialogTimeLeft = 0
    this.finalizeScreenHold()
    for (const r of this.gateQueue.splice(0)) r()
    this.motion.stop()
    this.partyPan.reset()
    this.panOffset = { x: 0, y: 0 }
    for (const t of this.timers.splice(0)) t.resolve()
    this.fadeJob?.resolve()
    this.fadeJob = null
    const d = this.view.dialog
    this.view.dialog = null
    d?.resolve()
    this.view.confirm = null
    this.view.heldDialog = undefined
    this.view = this.freshView()
    this.mode = 'idle'
    this.activePath = null
    this.stepNumber = 0
    this.poi = null
    this.onUi?.()
  }

  get movingParty(): boolean {
    return this.motion.movingParty
  }

  /** 帧间隔按毫秒计。返回推进前是否有活动中的计时或位移。 */
  tick(dt: number, clock: 'elapsed' | 'canvas' = 'elapsed'): boolean {
    const d = dt * this.speed
    const autoDialogue = this.mode === 'running' && this.view.dialog !== null
    const active =
      this.motion.active || this.fadeJob !== null || this.timers.length > 0 || autoDialogue
    if (active && d > 0) this.gameplayTime += d
    if (autoDialogue) {
      this.dialogTimeLeft -= d
      if (this.dialogTimeLeft <= 0) this.confirmDialog()
    }
    if (this.motion.active)
      this.motion.tick(
        d,
        this.view.player,
        (id) => this.entityPos(id),
        (id) => this.overlayFor(id),
        clock === 'canvas' && this.speed <= 1,
      )
    // 淡幕
    if (this.fadeJob) {
      const f = this.fadeJob
      f.done += d
      const t = Math.min(1, f.done / f.ms)
      this.view.fadeBlack = f.dir === 'out' ? t : 1 - t
      if (t >= 1) {
        this.fadeJob = null
        f.resolve()
      }
    }
    // 计时(wait)
    for (const t of [...this.timers]) {
      t.left -= d
      if (t.left <= 0) {
        this.timers.splice(this.timers.indexOf(t), 1)
        t.resolve()
      }
    }
    return active
  }

  // 支持画面投影的动作只写当前视图，其余效果留在诊断日志。
  private readonly host: ScriptHost = {
    dialog: (cue) =>
      new Promise<void>((resolve) => {
        this.view.heldDialog = undefined
        const characters = cue.rows.reduce(
          (count, row) => count + Array.from(resolveDialogueRowText(row, this.locale)).length,
          0,
        )
        this.dialogTimeLeft = Math.min(8000, 1200 + characters * 80)
        this.view.dialog = { cue, resolve }
        this.onUi?.()
      }),
    clearDialog: (settleParty) => {
      if (settleParty) delete this.view.player.walkStep
      const d = this.view.dialog
      this.view.dialog = null
      this.dialogTimeLeft = 0
      this.view.heldDialog = undefined
      d?.resolve()
      this.onUi?.()
    },
    fade: (dir, ms, color = 'black', signal) =>
      new Promise<void>((resolve, reject) => {
        signal?.throwIfAborted()
        this.fadeJob?.resolve()
        this.fadeJob = null
        this.view.fadeColor = color
        this.view.fadeDirection = dir
        if (ms <= 0) {
          this.view.fadeBlack = dir === 'out' ? 1 : 0
          resolve()
          return
        }
        const abort = () => {
          if (this.fadeJob === job) this.fadeJob = null
          signal?.removeEventListener('abort', abort)
          reject(new DOMException('preview aborted', 'AbortError'))
        }
        const job = {
          dir,
          ms,
          done: 0,
          resolve: () => {
            signal?.removeEventListener('abort', abort)
            resolve()
          },
        }
        this.fadeJob = job
        signal?.addEventListener('abort', abort, { once: true })
      }),
    holdScreen: async (color, token, signal) => {
      if (signal?.aborted) throw new DOMException('preview aborted', 'AbortError')
      this.fadeJob?.resolve()
      this.fadeJob = null
      this.screenHoldToken = token
      this.view.fadeBlack = 1
      this.view.fadeColor = color
      this.view.fadeDirection = 'out'
      this.log(`⬛ 保持${color === 'black' ? '黑屏' : color}（${token}）`)
    },
    revealScreen: (token, signal, ditherMs) => {
      if (signal?.aborted) return Promise.reject(new DOMException('preview aborted', 'AbortError'))
      if (this.screenHoldToken !== token)
        return Promise.reject(new Error(`黑屏恢复 token 不匹配: ${token}`))
      this.screenHoldToken = null
      return new Promise<void>((resolve) => {
        this.fadeJob?.resolve()
        if (ditherMs !== undefined) {
          this.view.fadeBlack = 0
          this.timers.push({ left: ditherMs, resolve })
          this.log(`逐像素恢复画面 ${ditherMs}ms（${token}）`)
          return
        }
        this.fadeJob = { dir: 'in', ms: 260, done: 0, resolve }
        this.log(`🌅 恢复画面（${token}）`)
      })
    },
    ditherScreen: (ms) =>
      new Promise<void>((resolve) => {
        this.log(`逐像素渐变 ${ms}ms（编辑器预览只模拟时长）`)
        this.timers.push({ left: ms, resolve })
      }),
    revealSceneEntry: (reveal) => {
      switch (reveal.kind) {
        case 'dither':
          return new Promise<void>((resolve) => {
            this.log(`入场呈现：逐像素渐变 ${reveal.ms}ms（预览只模拟时长）`)
            this.timers.push({ left: reveal.ms, resolve })
          })
        case 'fade':
          this.view.fadeBlack = 1
          this.view.fadeColor = 'black'
          this.view.fadeDirection = 'in'
          return new Promise<void>((resolve) => {
            this.log(`入场呈现：淡入 ${reveal.inMs}ms`)
            this.fadeJob?.resolve()
            this.fadeJob = { dir: 'in', ms: reveal.inMs, done: 0, resolve }
          })
        case 'cut':
          this.log('入场呈现：直接切换')
          return Promise.resolve()
      }
    },
    wait: (ms) =>
      new Promise<void>((resolve) => {
        this.timers.push({ left: ms, resolve })
      }),
    teleportParty: (pos, fc) => {
      this.partyPan.reset()
      this.view.player.pos = { ...pos }
      if (fc) this.view.player.facing = fc
      delete this.view.player.walkStep
      if (this.view.fadeBlack === 1) {
        const { fadeColor } = this.view
        if (
          fadeColor === 'black' ||
          (typeof fadeColor !== 'string' && fadeColor.every((channel) => channel === 0))
        )
          this.view.followPartyCamera = true
      }
    },
    loadScene: async (sceneId, spawn, signal, transition) => {
      if (!this.switchScene) throw new Error(`切场景 ${sceneId} 缺少 canonical 预览场景定义`)
      await this.switchScene(sceneId, spawn, signal, transition)
    },
    setPartyFacing: (fc, gesture, member) => {
      // This preview has only a leader; a follower command must not pose it.
      if (member) return
      this.view.player.facing = fc
      this.view.player.gesture = gesture ?? null
      delete this.view.player.walkStep
    },
    fleeBattle: () => {
      this.log('🏃 敌人逃离战场(战斗演出命令,预览记日志)')
    },
    setActorSprite: async (actorId, spriteId) => {
      this.actorSprites.set(actorId, spriteId)
      if (!this.party[0] || this.party[0] === actorId) this.view.player.spriteId = spriteId
      this.log(`🎭 ${actorId} 换精灵 ${spriteId}`)
    },
    setActorAppearance: async (actorId, patch) => {
      // 单角色大世界预览沿用换精灵 overlay；不修改作者角色或模拟立绘/战斗外观。
      if (patch.spriteId !== undefined) await this.host.setActorSprite(actorId, patch.spriteId)
    },
    setEntityState: (id, state) => {
      const overlay = this.overlayFor(id)
      overlay.hidden = state <= 0
    },
    setEntityFacing: (id, fc) => {
      this.overlayFor(id).facing = fc
    },
    faceEntityToParty: (id, interactiveSelf) => {
      const from = this.entityPos(id)
      const { pos: to, facing } = this.view.player
      if (!from || (from.col === to.col && from.row === to.row)) return
      const trigger = interactiveSelf ? this.triggerFor?.(id) : undefined
      const search = trigger?.on === 'interact' ? { facing, range: trigger.range } : undefined
      this.overlayFor(id).facing = scriptFacingToward(from, to, search)
    },
    setEntityFrame: (id, frame) => {
      this.overlayFor(id).frame = frame
    },
    playEntityAction: async (id, binding) => {
      this.overlayFor(id).frame = undefined
      this.log(
        `▶ ${id} 播放动作 ${binding.sprite}/${binding.action}${binding.loop ? '（循环）' : '（单次）'}`,
      )
    },
    stopEntityAction: (id, reset) => {
      this.log(`■ ${id} 停止动作${reset ? '并重置默认动作' : ''}`)
    },
    giveItem: (itemId, count) => this.log(`🎁 得 ${this.itemLabel(itemId)} ×${count}`),
    loseItem: (itemId, count) => this.log(`📤 失 ${this.itemLabel(itemId)} ×${count}`),
    giveMoney: (delta) => this.log(`💰 ${delta >= 0 ? '+' : ''}${delta} 钱`),
    playSound: (id) => this.log(`🔊 音效 ${id}`),
    playMusic: (id) => this.log(`🎵 音乐 ${id}`),
    stopMusic: () => this.log('停止音乐'),
    setAmbience: (id) => this.log(`🌗 切氛围 ${id}`), // 预览画布不染(创作视图恒白天);要看夜色走引擎试玩
    takeEntity: (id) => this.log(`🔒 接管 ${id}`),
    setParty: async (members) => {
      const leader = members[0]
      const previous = this.party[0]
      this.party = members
      if (leader && leader !== previous) {
        const sprite = this.actorSprites.get(leader)
        // A preset can pose the default canvas sprite without naming it.
        const visible = this.view.player.spriteId ?? this.leaderSpriteId
        if (sprite && visible !== sprite) {
          this.view.player.spriteId = sprite
          this.view.player.gesture = null
          delete this.view.player.walkStep
        }
      }
      this.log(`👥 队伍变更 → ${members.join(', ')}`)
    },
    applyActorCondition: async (actor, condition) =>
      this.log(`🩺 ${actor} 施加状态 ${condition.kind}`),
    clearActorCondition: async (actor, condition) =>
      this.log(`🩹 ${actor} 清除状态 ${condition.kind}`),
    setFollowers: async (sprites) => this.log(`👣 编外跟随者 → ${sprites.join(', ') || '(清空)'}`),
    mountParty: (id) => this.log(`🛶 挂载队伍 → ${id}`),
    unmountParty: () => this.log('🚶 下载具'),
    ride: async (id, to) => this.log(`🛶 骑行 ${id} → (${to.col},${to.row})`),
    releaseEntity: (id) => this.log(`🔓 归还 ${id ?? '(全部)'}`),
    moveEntity: (id, to, speed) => this.motion.move({ kind: 'entity', id }, to, speed),
    stepEntity: (id, dir) => {
      const overlay = this.overlayFor(id)
      const base = this.entityPos(id)
      if (!base) return
      const D: Record<Facing, [number, number]> = {
        down: [0, 1],
        left: [-1, 0],
        up: [0, -1],
        right: [1, 0],
      }
      const [dc, dr] = D[dir]
      overlay.facing = dir
      overlay.pos = { col: base.col + dc * 0.5, row: base.row + dr * 0.5, height: base.height }
      advanceEntityStep(overlay)
    },
    animEntity: (id) => {
      const overlay = this.overlayFor(id)
      overlay.anim = (overlay.frame ?? overlay.anim ?? overlay.walkStep ?? 0) + 1
      delete overlay.walkStep
      overlay.frame = undefined
    },
    nudgeEntity: (id, dx, dy) => {
      const overlay = this.overlayFor(id)
      const base = this.entityPos(id)
      if (!base) return
      const d = pixelDeltaToGridDelta(dx, dy)
      overlay.pos = { col: base.col + d.dcol, row: base.row + d.drow, height: base.height }
    },
    moveParty: (to, speed, _signal, walkStart) => {
      const immediate = walkStart === 'corner' || (walkStart === 'regroup' && this.party.length > 1)
      return this.motion.walkParty(this.view.player, to, speed, immediate)
    },
    nudgeParty: (dx, dy, layer, facing) => {
      // A stationary nudge can change depth alone. Zero restores the ordinary preview.
      if (layer === 0) delete this.view.partyLayer
      else this.view.partyLayer = layer
      this.motion.nudgeParty(this.view.player, dx, dy, facing)
    },
    cameraPan: async ({ dx, dy, frames, startImmediately, carryParty }, signal) => {
      if (carryParty) {
        for (let i = 0; i < frames; i++) {
          if (i > 0 || !startImmediately) await this.host.wait(100, signal)
          if (signal?.aborted) return
          this.partyPan.step(dx, dy)
        }
      }
      this.panOffset.x += dx * frames
      this.panOffset.y += dy * frames
      this.view.followPartyCamera =
        this.panOffset.x === 0 && this.panOffset.y === 0 ? true : undefined
      this.log(
        `🎥 镜头平移 (${dx},${dy})×${frames}${startImmediately ? ' 同帧起步' : ''}${carryParty ? ' 携带队伍' : ''}`,
      )
    },
    cameraSnap: (to) => {
      this.partyPan.reset()
      const party = gridToPixel(this.view.player.pos)
      const anchor = to ? gridToPixel(to) : party
      this.panOffset = { x: anchor.x - party.x, y: anchor.y - party.y }
      this.view.followPartyCamera = undefined
      this.log(to ? `🎥 镜头定位 (${to.col},${to.row})` : '🎥 镜头回正')
    },
    startBattle: async (team) => {
      this.log(`⚔ 战斗 敌队 ${team} → 按胜利继续`)
      return 'victory'
    },
    teleportOut: async () => {
      this.log('🌀 传送出口(引路蜂)→ 编辑器预览按「不灵」')
      return false
    },
    playVideo: async (asset) => this.log(`🎬 过场视频 ${asset}(编辑器预览桩)`),
    playFrameAnimation: async (asset, opts) =>
      this.log(
        `🎞 帧动画 ${asset}` +
          (opts
            ? ` (${opts.startFrame ?? 0}..${opts.endFrame ?? '末帧'}${opts.frameRate ? ` @ ${opts.frameRate}fps` : ''})`
            : '') +
          '(编辑器预览桩)',
      ),
    clearFrameAnimation: () => this.log('🧹 清除帧动画画面'),
    openShop: async (shop, mode) => this.log(`🏪 商店 #${shop}(${mode === 'buy' ? '买' : '卖'})`),
    confirm: (signal) => this.requestConfirm(signal),
    query: {
      hasItem: () => false,
      ownsItem: () => false,
      money: () => 0,
      inParty: (actorId) => this.party.includes(actorId),
      allFullHp: () => true,
      itemEquipped: () => false,
      entityInScene: (id) => this.activeScene.entities.some((entity) => entity.id === id),
      entitiesNear: (from, to, range) =>
        areEntityPositionsNear(this.entityPos(from), this.entityPos(to), range),
      facingEntity: () => false,
    },
    report: (msg) => this.log(`⚠ ${msg}`),
    // 预览只记录追逐、读档和战败请求，不访问游戏存档。
    chaseStep: async (entityId) => {
      this.log(`👣 ${entityId} 追逐玩家一步`)
      await this.host.wait(160)
    },
    vanishEntity: (entityId, seconds) => {
      this.overlayFor(entityId).hidden = true
      this.log(`⊘ ${entityId} 消失 ${seconds}s(重生)`)
    },
    loadLastSave: async () => this.log('📂 读最近存档(预览不执行)'),
    gameOver: async () => this.log('💀 战败流程:渐红 + 文案 + 读档(预览不执行)'),
  }
}
