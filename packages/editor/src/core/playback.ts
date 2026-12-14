/**
 * 演出预览控制器(v0:播放 / 单步 / 高亮 / 日志桩,从头播)。
 *
 * 复用不重写:直接实例化 @type-pal/reforge 的 ScriptRunner,注入**画布 host**——
 * 走位/显隐/朝向/定帧/换装/对话/淡幕做真可视化,音乐/战斗/商店等落日志桩；canonical 场景切换由资源宿主准备并提交。
 * 演出态全部写进 overlay(PlaybackView),**不触碰编辑器场景数据**;重置即丢弃。
 * 走位步进逻辑与引擎同源语义(半格步 + 像素轴朝向,见 reforge main.ts)。
 */
import type {
  ActorDef,
  AuthorSceneDef,
  AuthorScriptFlow,
  AuthorScriptLibrary,
  DialogueCue,
  EntityAddress,
  Facing,
  FadeColor,
  FlowCursor,
  GridPos,
  Locale,
  RuntimeSceneDef,
  RuntimeScriptFlow,
  RuntimeScriptLibrary,
  SceneDef,
  ScriptStage,
  SpriteLayout,
  WorldState,
} from '@type-pal/content'
import {
  type AcquisitionItems,
  buildEntityLifecycleReferenceIndex,
  emptyProjectedWorldScriptState,
  emptyWorldScriptState,
  pixelDeltaToGridDelta,
  resolveAuthorDialogueTree,
  resolveDialogueRowText,
} from '@type-pal/content'
import type {
  BaseRuntimeLeafCommand,
  ScriptHost,
  ScriptResolver,
  StepEvent,
} from '@type-pal/reforge'
import {
  areEntityPositionsNear,
  deriveStepCycle,
  executeScriptHostEffect,
  interactionFacingToward,
  type RuntimeScriptRunner,
  resolveEntityPoseTarget,
  resolveSceneSpawn,
  runtimeSceneView,
  ScriptProjectRuntime,
  ScriptRunner,
  sameGrid,
  settleWalkAnimation,
} from '@type-pal/reforge'
import {
  type PreviewPlayerStart,
  previewEntityFrames,
  previewScriptEntityStates,
  type ScriptPreviewState,
} from './script-preview-library.js'

export interface EntityOverlay {
  pos?: GridPos
  facing?: Facing
  hidden?: boolean
  /** 演出定帧(setEntityFrame;有值即优先 站立帧+frame)。 */
  frame?: number
  /** 走帧计数(移动/animEntity 推进)。 */
  anim?: number
}

export interface PlaybackView {
  entity: Map<string, EntityOverlay>
  player: {
    pos: GridPos
    facing: Facing
    gesture: number | null
    spriteId: string | null
    walkStep?: number
  }
  /** A fading scene entry or a covered teleport uses the game camera. */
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

const SPEED_MS: Record<string, number> = { slow: 200, normal: 130, fast: 100, run: 50 }

interface MoveJob {
  to: GridPos
  stepMs: number
  acc: number
  resolve: () => void
  target: { kind: 'party' } | { kind: 'entity'; id: string }
}

/** 每步半格 + 像素轴朝向(与引擎同语义)。返回是否到达。 */
function stepToward(
  pos: GridPos,
  to: GridPos,
): { pos: GridPos; facing?: Facing; arrived: boolean } {
  const dcol = to.col - pos.col
  const drow = to.row - pos.row
  if (dcol === 0 && drow === 0) return { pos: { ...to }, arrived: true }
  const dpx = dcol - drow
  const dpy = dcol + drow
  const facing: Facing = dpy < 0 ? (dpx < 0 ? 'left' : 'up') : dpx < 0 ? 'down' : 'right'
  if (Math.abs(dcol) < 0.26 && Math.abs(drow) < 0.26)
    return { pos: { ...to }, facing, arrived: true }
  const dc = Math.abs(dcol) >= 0.26 ? Math.sign(dcol) * 0.5 : 0
  const dr = Math.abs(drow) >= 0.26 ? Math.sign(drow) * 0.5 : 0
  const next = { col: pos.col + dc, row: pos.row + dr, height: pos.height }
  const arrived = Math.abs(to.col - next.col) < 0.26 && Math.abs(to.row - next.row) < 0.26
  return { pos: arrived ? { ...to } : next, facing, arrived }
}

/** 相机兴趣点:预览镜头该看谁。 */
export type Poi = { kind: 'player' } | { kind: 'entity'; id: string }

export class Playback {
  view: PlaybackView
  mode: Mode = 'idle'
  speed = 1
  /** 低频 UI 事件(mode/对话/日志/高亮变化)→ React setState。 */
  onUi?: () => void
  /** 当前命令路径(如 "0/12/then/3";null = 未在播)。 */
  activePath: string | null = null
  /** 本轮已进入的指令序号；纯状态/日志指令也给单步提供可见反馈。 */
  stepNumber = 0
  /**
   * 相机兴趣点(「命令即导演」):播放时初始 = 触发 owner 实体(onEnter = 玩家),
   * 之后跟随最后被命令作用的对象 —— 实体走位/转向/显隐 → 该实体;队伍走位/瞬移 →
   * 玩家;对话/音乐等不动镜头。null = 未播(画布按选中源 focus 定)。
   */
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
  private sceneRevision = 0
  private sceneCommitPaused = false
  private sceneGate: (() => void) | null = null
  private switchScene: ScriptHost['loadScene'] | null = null
  private sceneOverlays = new Map<string, Map<string, EntityOverlay>>()
  private readonly initialScene: SceneDef
  private readonly initialView: PlaybackView
  readonly initialPlayer?: PreviewPlayerStart

  /** Author scene and completed results never determine the live canvas implicitly. */
  get presentation(): { scene: SceneDef; view: PlaybackView } {
    return this.mode === 'running' || this.mode === 'paused'
      ? { scene: this.activeScene, view: this.view }
      : { scene: this.initialScene, view: this.initialView }
  }

  get sceneSession(): number {
    return this.sceneRevision
  }
  private get scene(): SceneDef {
    return this.activeScene
  }
  private abort: AbortController | null = null
  private moves: MoveJob[] = []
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
  private partyStep = 0

  constructor(
    scene: SceneDef,
    private readonly resolver?: ScriptResolver,
    private readonly itemNames: ReadonlyMap<string, string> = new Map(),
    private readonly locale: Locale = {},
    initialPlayer?: PreviewPlayerStart,
    private readonly initialState?: ScriptPreviewState,
  ) {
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
    const ov = this.view.entity.get(id)
    if (ov?.pos) return ov.pos
    const e = this.scene.entities.find((x) => x.id === id)
    return e ? e.pos : undefined
  }

  private ov(id: string, sceneId = this.scene.id): EntityOverlay {
    let entities = this.sceneOverlays.get(sceneId)
    if (!entities) {
      entities = sceneId === this.scene.id ? this.view.entity : this.initialSceneOverlay(sceneId)
      this.sceneOverlays.set(sceneId, entities)
    }
    let o = entities.get(id)
    if (!o) {
      o = {}
      entities.set(id, o)
    }
    return o
  }

  private log(msg: string): void {
    this.view.logs.push(msg)
    this.onUi?.()
  }

  private itemLabel(itemId: string): string {
    const name = this.itemNames.get(itemId)
    return name ? `${name}（${itemId}）` : `未知物品（${itemId}）`
  }

  /** cmd → 镜头兴趣点(不涉及位置的命令返回 undefined = 镜头不动)。 */
  private poiOf(cmd: { kind: string; entity?: string; state?: number }): Poi | undefined {
    switch (cmd.kind) {
      case 'moveEntity':
      case 'stepEntity':
      case 'nudgeEntity':
      case 'animEntity':
      case 'setEntityFacing':
      case 'faceEntityToParty':
      case 'setEntityFrame':
      case 'playEntityAction':
      case 'stopEntityAction':
      case 'setEntityState':
        return cmd.entity ? { kind: 'entity', id: cmd.entity } : undefined
      case 'moveParty':
      case 'nudgeParty':
      case 'teleportParty':
      case 'setPartyFacing':
      case 'loadScene':
        return { kind: 'player' }
      default:
        return undefined
    }
  }

  /** 兴趣点世界格(entity 含演出 overlay;解析不到回退玩家)。 */
  poiPos(): GridPos {
    if (this.poi?.kind === 'entity') {
      const p = this.entityPos(this.poi.id)
      if (p) return this.view.entity.get(this.poi.id)?.pos ?? p
    }
    return this.view.player.pos
  }

  /** 从头播一个脚本源。paused=true 起手即暂停;ownerId = 触发实体(初始镜头对准它)。 */
  play(
    key: string,
    stages: readonly ScriptStage[],
    opts?: { paused?: boolean; ownerId?: string },
  ): void {
    this.stop()
    this.mode = opts?.paused ? 'paused' : 'running'
    this.view = this.freshView()
    this.activePath = null
    this.poi =
      opts?.ownerId && !this.initialPlayer
        ? { kind: 'entity', id: opts.ownerId }
        : { kind: 'player' }
    const ac = new AbortController()
    this.abort = ac
    const runner = new ScriptRunner(
      this.host,
      emptyProjectedWorldScriptState(),
      ac.signal,
      Math.random,
      this.resolver,
    )
    runner.onStep = (ev: StepEvent) => {
      this.stepNumber++
      this.activePath = ev.path.join('/')
      const p = this.poiOf(ev.cmd as { kind: string; entity?: string })
      if (p) this.poi = p
      this.onUi?.()
    }
    runner.gate = () => this.waitForCommandGate(ac)
    void runner
      .runStages(key, stages, {
        allowSceneEntry: key === '__onEnter__' || key.startsWith('s:'),
      })
      .then(() => {
        if (this.abort === ac) {
          this.finish()
        }
      })
      .catch((error: unknown) => {
        if (
          ac.signal.aborted ||
          (typeof error === 'object' &&
            error !== null &&
            'name' in error &&
            error.name === 'AbortError')
        )
          return
        if (this.abort === ac) {
          this.finalizeScreenHold()
          this.log(`⚠ 预览中断：${error instanceof Error ? error.message : String(error)}`)
          this.error = error instanceof Error ? error.message : String(error)
          this.finish()
        }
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
   * Canonical Script 预览：直接编译/运行作者 flow，不经过渲染宿主的空 stages 投影。
   * 所有 world 写入只落到每次播放新建的 scratch world。
   */
  playCanonical(
    key: string,
    flow: AuthorScriptFlow,
    options: {
      scene: AuthorSceneDef
      /** 起播时一次投影的独立定义；切场景不重新应用初态。 */
      scenes?: readonly AuthorSceneDef[]
      items?: AcquisitionItems
      sharedScripts: AuthorScriptLibrary
      actorsById: Readonly<Record<string, ActorDef>>
      self?: EntityAddress
      timing?: 'auto' | 'interactive'
      allowSceneEntry?: boolean
      runSceneEntry?: boolean
      paused?: boolean
      ownerId?: string
      cursor?: FlowCursor
      touchLanding?: { position: GridPos; layout: SpriteLayout }
    },
  ): void {
    this.stop()
    this.mode = options.paused ? 'paused' : 'running'
    this.view = this.freshView()
    this.activePath = null
    this.poi =
      options.ownerId && !this.initialPlayer
        ? { kind: 'entity', id: options.ownerId }
        : { kind: 'player' }
    const ac = new AbortController()
    this.abort = ac
    const digest = 'e'.repeat(64)
    const runtimeFlow = resolveAuthorDialogueTree(flow, options.actorsById, 'preview.flow', {
      items: options.items,
      self: options.self,
    }) as RuntimeScriptFlow
    const landing = options.touchLanding
    const pose = this.initialPlayer
    let landingStep: number | undefined
    if (
      runtimeFlow.kind === 'stages' &&
      (options.cursor === undefined ||
        (options.cursor.kind === 'stage' && options.cursor.stage === runtimeFlow.initial)) &&
      landing?.layout.kind === 'directional' &&
      landing.layout.framesPerDir === 3 &&
      pose?.frame !== undefined &&
      sameGrid(pose.pos, landing.position) &&
      pose.pos.height === landing.position.height
    ) {
      const cycle = deriveStepCycle(landing.layout.framesPerDir)
      const phase = cycle.indexOf(pose.frame)
      if (phase >= 0 && phase === cycle.lastIndexOf(pose.frame)) landingStep = phase
    }
    const runtimeScene = resolveAuthorDialogueTree(
      options.scene,
      options.actorsById,
      'preview.scene',
      { items: options.items },
    ) as RuntimeSceneDef
    const runtimeSharedScripts = resolveAuthorDialogueTree(
      options.sharedScripts,
      options.actorsById,
      'preview.sharedScripts',
      { items: options.items },
    ) as RuntimeScriptLibrary
    const scratch: WorldState = {
      party: [],
      money: 0,
      learnedSkills: {},
      inventory: [],
      entityLifecycles: {},
      script: {
        ...emptyWorldScriptState(),
        entityState: previewScriptEntityStates(this.initialState),
      },
    }
    const sceneDefinitions = new Map((options.scenes ?? []).map((scene) => [scene.id, scene]))
    sceneDefinitions.set(options.scene.id, options.scene)
    const resolvedScenes = new Map([[runtimeScene.id, runtimeScene]])
    const resolveScene = (sceneId: string): RuntimeSceneDef => {
      const cached = resolvedScenes.get(sceneId)
      if (cached) return cached
      const source = sceneDefinitions.get(sceneId)
      if (!source) throw new Error(`预览没有作者场景定义 ${sceneId}，无法解析绑定`)
      const resolved = resolveAuthorDialogueTree(
        source,
        options.actorsById,
        `preview.scene.${sceneId}`,
        { items: options.items },
      )
      resolvedScenes.set(sceneId, resolved)
      return resolved
    }
    const pending: { onEnter: RuntimeSceneDef | null } = { onEnter: null }
    let enteringScene: string | null = null
    this.sceneOverlays.set(this.scene.id, this.view.entity)
    this.switchScene = async (sceneId, spawn, signal, transition) => {
      const assertCurrent = (): void => {
        ac.signal.throwIfAborted()
        signal?.throwIfAborted()
        if (this.abort !== ac) throw new DOMException('preview replaced', 'AbortError')
      }
      assertCurrent()
      const definition = resolveScene(sceneId)
      const source = sceneDefinitions.get(sceneId)!
      const target = runtimeSceneView(definition, scratch.script!)
      const mapOverrides = scratch.script?.mapOverride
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
      this.partyStep = 0
      const sourceCurtain =
        !entry && transition?.kind === 'source' && (transition.outMs > 0 || transition.inMs > 0)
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
        lifecycleReferences: buildEntityLifecycleReferenceIndex([...sceneDefinitions.values()]),
        beforeStep: () => this.waitForCommandGate(ac),
        onStep: (event, owner) => recordStep(event, owner),
        executeEffect: (command, context, signal, commitControl) => {
          if (command.kind === 'setEntityPos') {
            this.ov(command.target.entity, command.target.scene).pos = { ...command.pos }
            return
          }
          if (command.kind === 'setEntityState' || command.kind === 'setMultiEntityState') {
            const targets =
              command.kind === 'setMultiEntityState' ? command.targets : [command.target]
            for (const target of targets)
              this.ov(target.entity, target.scene).hidden = command.state <= 0
            return
          }
          if (command.kind === 'setEntityFacing' || command.kind === 'setEntityFrame') {
            const target = resolveEntityPoseTarget(command.target, context.self)
            if (!target || (command.target === 'self' && target.scene !== this.scene.id)) return
            const overlay = this.ov(target.entity, target.scene)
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
            const overlay = this.ov(command.target.entity, command.target.scene)
            if (command.kind === 'hideEntity' || command.kind === 'removeEntity')
              overlay.hidden = true
            else if (command.kind === 'restoreEntity') {
              overlay.hidden = false
              overlay.frame = 0
            }
            return
          }
          return executeScriptHostEffect(
            this.host,
            command as unknown as BaseRuntimeLeafCommand,
            context,
            signal,
            { currentSceneId: () => this.scene.id, ...(commitControl ? { commitControl } : {}) },
          )
        },
        scene: resolveScene,
        currentSceneId: () => this.scene.id,
        currentSceneSessionId: () => `${key}:${this.sceneRevision}`,
        gameplayNow: () => this.gameplayTime,
        entityPosRelativeToParty: (target, dcol, drow) => {
          if (target.scene !== this.scene.id)
            throw new Error(`预览相对摆位不属于当前场景: ${target.scene}/${target.entity}`)
          const entity = this.scene.entities.find((candidate) => candidate.id === target.entity)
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
            target.scene === this.scene.id && this.host.query.entityInScene(target.entity),
          entitiesNear: (from, to, range) =>
            from.scene === this.scene.id &&
            to.scene === this.scene.id &&
            this.host.query.entitiesNear(from.entity, to.entity, range),
          facingEntity: (target, range) =>
            target.scene === this.scene.id && this.host.query.facingEntity(target.entity, range),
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
      this.activePath = `${enteringScene ? `scene:${enteringScene}/` : child ? `entity:${owner.scene}/${owner.entity}/` : ''}${event.path.join('/')}`
      const command =
        event.command.kind === 'leaf' ? event.command.command : { kind: event.command.kind }
      // A field landing may flow straight into the first scripted stair nudge.
      if (landingStep !== undefined && command.kind !== 'repeat') {
        if (
          command.kind === 'nudgeParty' &&
          (command.dx !== 0 || command.dy !== 0) &&
          (command.facing === undefined || command.facing === this.view.player.facing)
        ) {
          this.partyStep = landingStep
        }
        landingStep = undefined
      }
      const target = this.poiOf(command)
      const address =
        command.kind !== 'setEntityTriggerActivation' && 'target' in command
          ? command.target
          : undefined
      if (address && address !== 'self' && address.scene === this.scene.id)
        this.poi = { kind: 'entity', id: address.entity }
      if (target) this.poi = target
      this.onUi?.()
    }
    void (async () => {
      const { cursor } = options
      if (
        options.allowSceneEntry &&
        options.runSceneEntry &&
        runtimeFlow.kind === 'stages' &&
        cursor?.kind !== 'completed'
      ) {
        const stageId = cursor?.stage ?? runtimeFlow.initial
        const stage = runtimeFlow.stages.find(({ id }) => id === stageId)
        // An independently opened entry starts its preparation under the incoming curtain.
        if (stage?.entry?.reveal.kind === 'fade') {
          this.view.followPartyCamera = true
          await this.host.fade('out', 0, 'black', ac.signal)
        }
      }
      await runtime.runPreviewFlow(runtimeFlow, {
        signal: ac.signal,
        cursor: options.cursor,
        self: options.self,
        timing: options.timing,
        allowSceneEntry: options.allowSceneEntry,
        runSceneEntry: options.runSceneEntry,
      })

      while (pending.onEnter) {
        ac.signal.throwIfAborted()
        const target = pending.onEnter
        pending.onEnter = null
        enteringScene = target.id
        await runtime.runSceneHook(target, 'onEnter', { signal: ac.signal })
      }
    })()
      .then(() => {
        if (this.abort === ac) {
          this.finish()
        }
      })
      .catch((error: unknown) => {
        if (
          ac.signal.aborted ||
          (typeof error === 'object' &&
            error !== null &&
            'name' in error &&
            error.name === 'AbortError')
        )
          return
        if (this.abort === ac) {
          this.finalizeScreenHold()
          this.log(`⚠ 预览中断：${error instanceof Error ? error.message : String(error)}`)
          this.error = error instanceof Error ? error.message : String(error)
          this.finish()
        }
      })
    this.onUi?.()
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

  /** 暂停(命令间生效;命令内阻塞项播完当前命令)。 */
  pause(): void {
    if (this.mode === 'running') {
      this.mode = 'paused'
      if (this.loadingScene) this.sceneCommitPaused = true
      this.onUi?.()
    }
  }

  /** 继续连播:放行所有排队门。 */
  resume(): void {
    if (this.mode !== 'paused') return
    this.mode = 'running'
    this.sceneCommitPaused = false
    this.sceneGate?.()
    this.sceneGate = null
    this.stepRequested = false
    for (const r of this.gateQueue.splice(0)) r()
    // 普通对话从剩余阅读时间继续；二选一仍只能由明确选择提交。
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
    this.sceneCommitPaused = false
    this.sceneGate?.()
    this.sceneGate = null
    this.loadingScene = null
    this.error = null
    this.activeScene = this.initialScene
    this.sceneOverlays.clear()
    this.sceneRevision++
    this.stepRequested = false
    this.commandInFlight = false
    this.dialogTimeLeft = 0
    this.partyStep = 0
    this.finalizeScreenHold()
    for (const r of this.gateQueue.splice(0)) r()
    for (const m of this.moves.splice(0)) m.resolve()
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

  private advancePartyGait(): void {
    this.partyStep = (this.partyStep + 1) % 4
    this.view.player.gesture = null
    this.view.player.walkStep = this.partyStep
  }

  /** rAF 驱动:推进走位/淡幕/计时。返回是否有活动(需要重绘)。 */
  tick(dt: number): boolean {
    const d = dt * this.speed
    const autoDialogue = this.mode === 'running' && this.view.dialog !== null
    const active =
      this.moves.length > 0 || this.fadeJob !== null || this.timers.length > 0 || autoDialogue
    if (active && d > 0) this.gameplayTime += d
    if (autoDialogue) {
      this.dialogTimeLeft -= d
      if (this.dialogTimeLeft <= 0) this.confirmDialog()
    }
    // 走位
    for (const mv of [...this.moves]) {
      mv.acc += d
      while (mv.acc >= mv.stepMs) {
        mv.acc -= mv.stepMs
        if (mv.target.kind === 'party') {
          const player = this.view.player
          const from = player.pos
          const r = stepToward(from, mv.to)
          player.pos = r.pos
          if (r.facing) player.facing = r.facing
          player.gesture = null
          if (r.arrived) {
            delete player.walkStep
            this.moves.splice(this.moves.indexOf(mv), 1)
            mv.resolve()
            break
          }
          if (from.col !== r.pos.col || from.row !== r.pos.row) this.advancePartyGait()
        } else {
          const id = mv.target.id
          const o = this.ov(id)
          const base = this.entityPos(id)
          if (!base) {
            this.moves.splice(this.moves.indexOf(mv), 1)
            mv.resolve()
            break
          }
          const r = stepToward(o.pos ?? base, mv.to)
          o.pos = r.pos
          if (r.facing) o.facing = r.facing
          o.frame = undefined // 走位重算帧(引擎同语义:覆盖演出定帧)
          o.anim = (o.anim ?? 0) + 1
          if (r.arrived) {
            this.moves.splice(this.moves.indexOf(mv), 1)
            mv.resolve()
            break
          }
        }
      }
    }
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

  // ── 画布 host(可视化 + 日志桩)──
  private host: ScriptHost = {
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
    clearDialog: () => {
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
      this.view.player.spriteId = spriteId
      this.log(`🎭 ${actorId} 换精灵 ${spriteId}`)
    },
    setActorAppearance: async (actorId, patch) => {
      // 单角色大世界预览沿用换精灵 overlay；不修改作者角色或模拟立绘/战斗外观。
      if (patch.spriteId !== undefined) await this.host.setActorSprite(actorId, patch.spriteId)
    },
    setEntityState: (id, state) => {
      const o = this.ov(id)
      o.hidden = state <= 0
    },
    setEntityFacing: (id, fc) => {
      this.ov(id).facing = fc
    },
    faceEntityToParty: (id) => {
      const from = this.entityPos(id)
      const to = this.view.player.pos
      if (from && (from.col !== to.col || from.row !== to.row))
        this.ov(id).facing = interactionFacingToward(from, to)
    },
    setEntityFrame: (id, frame) => {
      this.ov(id).frame = frame
    },
    playEntityAction: async (id, binding) => {
      this.ov(id).frame = undefined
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
    setParty: async (members) => this.log(`👥 队伍变更 → ${members.join(', ')}`),
    applyActorCondition: async (actor, condition) =>
      this.log(`🩺 ${actor} 施加状态 ${condition.kind}`),
    clearActorCondition: async (actor, condition) =>
      this.log(`🩹 ${actor} 清除状态 ${condition.kind}`),
    setFollowers: async (sprites) => this.log(`👣 编外跟随者 → ${sprites.join(', ') || '(清空)'}`),
    mountParty: (id) => this.log(`🛶 挂载队伍 → ${id}`),
    unmountParty: () => this.log('🚶 下载具'),
    ride: async (id, to) => this.log(`🛶 骑行 ${id} → (${to.col},${to.row})`),
    releaseEntity: (id) => this.log(`🔓 归还 ${id ?? '(全部)'}`),
    moveEntity: (id, to, speed) =>
      new Promise<void>((resolve) => {
        this.moves.push({
          target: { kind: 'entity', id },
          to,
          stepMs: SPEED_MS[speed] ?? 130,
          acc: 0,
          resolve,
        })
      }),
    stepEntity: (id, dir) => {
      const o = this.ov(id)
      const base = this.entityPos(id)
      if (!base) return
      const cur = o.pos ?? base
      const D: Record<Facing, [number, number]> = {
        down: [0, 1],
        left: [-1, 0],
        up: [0, -1],
        right: [1, 0],
      }
      const [dc, dr] = D[dir]
      o.facing = dir
      o.pos = { col: cur.col + dc * 0.5, row: cur.row + dr * 0.5, height: cur.height }
      o.frame = undefined
      o.anim = (o.anim ?? 0) + 1
    },
    animEntity: (id) => {
      const o = this.ov(id)
      o.anim = (o.frame ?? o.anim ?? 0) + 1
      o.frame = undefined
    },
    nudgeEntity: (id, dx, dy) => {
      const o = this.ov(id)
      const base = this.entityPos(id)
      if (!base) return
      const cur = o.pos ?? base
      const d = pixelDeltaToGridDelta(dx, dy)
      o.pos = { col: cur.col + d.dcol, row: cur.row + d.drow, height: cur.height }
    },
    moveParty: (to, speed) =>
      new Promise<void>((resolve) => {
        this.moves.push({
          target: { kind: 'party' },
          to,
          stepMs: SPEED_MS[speed] ?? 130,
          acc: 0,
          resolve,
        })
      }),
    nudgeParty: (dx, dy, _layer, facing) => {
      const p = this.view.player
      const d = pixelDeltaToGridDelta(dx, dy)
      p.pos = { col: p.pos.col + d.dcol, row: p.pos.row + d.drow, height: p.pos.height }
      if (facing !== undefined && facing !== p.facing) {
        this.partyStep = settleWalkAnimation({
          walking: p.walkStep !== undefined,
          stepFrame: this.partyStep,
        }).stepFrame
        delete p.walkStep
        p.facing = facing
      }
      if (dx !== 0 || dy !== 0) this.advancePartyGait()
    },
    cameraPan: async (dx, dy, frames, _signal, startImmediately) => {
      this.view.followPartyCamera = undefined
      this.log(`🎥 镜头平移 (${dx},${dy})×${frames}${startImmediately ? ' 同帧起步' : ''}`)
    },
    cameraSnap: (to) => {
      this.view.followPartyCamera = undefined
      this.log(to ? `🎥 镜头定位 (${to.col},${to.row})` : '🎥 镜头回正')
    },
    setEntityAuto: (id, script) =>
      this.log(
        Array.isArray(script)
          ? `🔁 ${id} 换巡逻脚本(${script.length} 段)`
          : `🔁 ${id} 换巡逻脚本(${script.id})`,
      ),
    setEntityTrigger: (id, script) =>
      this.log(
        Array.isArray(script)
          ? `🔗 ${id} 换触发脚本(${script.length} 段)`
          : `🔗 ${id} 换触发脚本(${script.id})`,
      ),
    setEntityTriggerMode: (id, on, range) =>
      this.log(`🔗 ${id} 触发方式 ${on ?? '关'}${range ?? ''}`),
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
      inParty: () => false,
      allFullHp: () => true,
      itemEquipped: () => false,
      entityInScene: (id) => this.scene.entities.some((entity) => entity.id === id),
      entitiesNear: (from, to, range) =>
        areEntityPositionsNear(this.entityPos(from), this.entityPos(to), range),
      facingEntity: () => false,
    },
    report: (msg) => this.log(`⚠ ${msg}`),
    // B8 遇敌(预览语义:追逐记日志;消失走 overlay;读档/战败不真执行)
    chaseStep: async (entityId) => {
      this.log(`👣 ${entityId} 追逐玩家一步`)
      await this.host.wait(160)
    },
    vanishEntity: (entityId, seconds) => {
      this.ov(entityId).hidden = true
      this.log(`⊘ ${entityId} 消失 ${seconds}s(重生)`)
    },
    loadLastSave: async () => this.log('📂 读最近存档(预览不执行)'),
    gameOver: async () => this.log('💀 战败流程:渐红 + 文案 + 读档(预览不执行)'),
  }
}
