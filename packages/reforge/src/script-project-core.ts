import type {
  BaseAuthorCommand,
  BaseSceneDef,
  BaseSceneEntity,
  BaseScriptLibrary,
  EntityAddress,
  GridPos,
  TeleportOutPresentation,
  WorldScriptState,
} from '@type-pal/content'
import type { BattleResult } from './battle/battle-result.js'
import {
  readOwnEntry,
  writeSceneEntityValue as writeEntityValue,
  writeOwnEntry,
} from './scene-entity-values.js'
import {
  registeredScriptActivityLease,
  withRegisteredScriptActivityLineage,
  withScriptActivityLineage,
} from './script-activity-lineage.js'
import type { BaseRuntimeLeafCommand } from './script-compiler-core.js'
import {
  BaseSharedScriptResolver,
  compileBaseCommandRoot,
  compileBaseScriptFlow,
} from './script-compiler-core.js'
import { evalAuthorCondition } from './script-conditions.js'
import { ScriptExecutionBudgets } from './script-execution-budget.js'
import { atScriptExecutionGate } from './script-execution-gate.js'
import {
  resolveEntityBehavior,
  resolveSceneHook,
  selectBaseEntityPage,
  selectBaseSceneHooks,
  selectEntityBehavior,
  setEntityTriggerActivation,
} from './script-flow-bindings.js'
import type {
  BaseScriptRuntimeHost,
  ScriptGateBoundary,
  ScriptRuntimeContext,
} from './script-runner-core.js'
import { ScriptRunnerCore } from './script-runner-core.js'
import { FlowRuntimeCoordinator, type PersistentFlowOwner } from './script-world.js'

type RuntimeHostServices = Omit<BaseScriptRuntimeHost, 'execute' | 'evalCondition'>

/**
 * Private host/runtime handshake for moveEntity's linearization point. The scene adapter invokes
 * this only after the live endpoint is accepted, before touch/encounter side effects run.
 */
export interface MoveEntityCommitControl {
  readonly kind: 'moveEntity'
  commitMoveEntityEndpoint(): void
  readonly moveEntityEndpointCommitted: boolean
}

/** Only canonical state is written here; the map host installs prepared live fields in the same stack. */
export interface SceneMapCommitControl {
  readonly kind: 'sceneMap'
  commitSceneMapOverride(): void
}

export type ScriptEffectCommitControl = MoveEntityCommitControl | SceneMapCommitControl

type EntityStateWrite = Extract<
  BaseRuntimeLeafCommand,
  {
    kind: 'setEntityState' | 'setMultiEntityState'
  }
>

export interface BaseProjectScriptHostOptions extends RuntimeHostServices {
  /** A real host presentation can defer this write before both canonical state and projection. */
  beforeEntityStateChange?(
    command: EntityStateWrite,
    context: Readonly<ScriptRuntimeContext>,
    signal: AbortSignal,
  ): void | Promise<void>
  /** Synchronous projection notification after a successful completion cursor CAS. */
  flowCompleted?(owner: PersistentFlowOwner): void
  /** 画面/音频/战斗等宿主副作用；需预载的原子操作通过commitControl在准备完成后提交。 */
  executeEffect(
    command: BaseRuntimeLeafCommand,
    context: Readonly<ScriptRuntimeContext>,
    signal: AbortSignal,
    commitControl?: ScriptEffectCommitControl,
  ): void | Promise<void>
  /** canonical 写入和宿主 effect 均成功后的投影刷新点。 */
  worldChanged?(
    command: BaseRuntimeLeafCommand,
    context: Readonly<ScriptRuntimeContext>,
    signal: AbortSignal,
  ): void | Promise<void>
  scene(sceneId: string): BaseSceneDef | Promise<BaseSceneDef>
  currentSceneId(): string
  /**
   * 当前场景实例/世界会话的稳定身份；同 ID 重载、离开后返回或 world replacement 必须变化。
   * 未提供时仅回退到 scene id，方便无异步换场景的独立宿主。
   */
  currentSceneSessionId?(): string | number
  /** 0x12 相对队伍摆位在宿主坐标系求值后，返回应持久化的绝对格。 */
  entityPosRelativeToParty?(target: EntityAddress, dcol: number, drow: number): GridPos
  query: {
    hasItem(itemId: string, atLeast: number): boolean
    ownsItem(itemId: string, atLeast: number): boolean
    itemEquipped(itemId: string, atLeast: number): boolean
    allFullHp(): boolean
    money(): number
    inParty(actorId: string): boolean
    entityInScene(target: EntityAddress): boolean
    entitiesNear(from: EntityAddress, to: EntityAddress, range: number): boolean
    facingEntity(target: EntityAddress, range: number): boolean
  }
  random?: () => number
}

function entityAt(scene: BaseSceneDef, target: EntityAddress): BaseSceneEntity {
  if (scene.id !== target.scene)
    throw new Error(`script target scene 不匹配: ${target.scene} / ${scene.id}`)
  const entity = scene.entities.find((candidate) => candidate.id === target.entity)
  if (!entity) throw new Error(`script entity 不存在: ${target.scene}/${target.entity}`)
  return entity
}

/**
 * Canonical world-state authority. ScriptRunnerCore only负责控制流；所有持久 script 字段都在这里写，
 * 普通叶先提交；需要准备资源的操作由宿主在同步安装现场时调用本层的窄提交控制。
 */
export class BaseProjectScriptRuntimeHost implements BaseScriptRuntimeHost {
  constructor(
    private readonly world: WorldScriptState,
    private readonly coordinator: FlowRuntimeCoordinator,
    private readonly options: BaseProjectScriptHostOptions,
  ) {}

  currentSceneId(): string {
    return this.options.currentSceneId()
  }

  currentSceneSessionId(): string | number {
    return this.options.currentSceneSessionId?.() ?? this.options.currentSceneId()
  }

  gate(
    signal: AbortSignal,
    boundary?: ScriptGateBoundary,
  ): ReturnType<NonNullable<BaseScriptRuntimeHost['gate']>> {
    return this.options.gate?.(signal, boundary)
  }

  gateOpen(signal: AbortSignal, boundary?: ScriptGateBoundary): boolean {
    return this.options.gateOpen?.(signal, boundary) ?? true
  }

  async execute(
    command: BaseRuntimeLeafCommand,
    context: Readonly<ScriptRuntimeContext>,
    signal: AbortSignal,
  ): Promise<void> {
    switch (command.kind) {
      case 'runEntityTrigger':
        throw new Error(
          'runEntityTrigger 需要当前 ScriptProjectRuntime 调用桥，不能由基础 host 透传',
        )
      case 'setFlag':
        writeOwnEntry(this.world.flags, command.flag, command.value)
        break
      case 'setVar':
        writeOwnEntry(this.world.vars, command.var, command.value)
        break
      case 'addVar':
        writeOwnEntry(
          this.world.vars,
          command.var,
          (readOwnEntry(this.world.vars, command.var) ?? 0) + command.delta,
        )
        break
      case 'setScreenWave':
        this.world.vars['sys:screenWave'] = command.level
        this.world.vars['sys:waveProgression'] = command.progression
        break
      case 'setEntityState':
      case 'setMultiEntityState': {
        const beforeChange = this.options.beforeEntityStateChange?.(command, context, signal)
        if (beforeChange) {
          const sceneSession = this.currentSceneSessionId()
          await beforeChange
          signal.throwIfAborted()
          if (this.currentSceneSessionId() !== sceneSession)
            throw new DOMException(
              'entity state source scene changed before its write',
              'AbortError',
            )
        }
        const targets = command.kind === 'setEntityState' ? [command.target] : command.targets
        for (const target of targets)
          writeEntityValue(this.world.entityState, target, command.state)
        break
      }
      case 'setEntityPos':
        this.world.entityPos ??= {}
        writeEntityValue(this.world.entityPos, command.target, command.pos)
        break
      case 'moveEntity': {
        const sceneSessionId = this.currentSceneSessionId()
        let committed = false
        let projection = Promise.resolve()
        const commitControl: MoveEntityCommitControl = {
          kind: 'moveEntity',
          commitMoveEntityEndpoint: (): void => {
            if (committed) return
            signal.throwIfAborted()
            if (
              this.options.currentSceneId() !== command.target.scene ||
              this.currentSceneSessionId() !== sceneSessionId
            )
              throw new DOMException('moveEntity scene session changed', 'AbortError')
            this.world.entityPos ??= {}
            writeEntityValue(this.world.entityPos, command.target, command.to)
            committed = true
            projection = Promise.resolve(this.options.worldChanged?.(command, context, signal))
          },
          get moveEntityEndpointCommitted(): boolean {
            return committed
          },
        }
        await this.options.executeEffect(command, context, signal, commitControl)
        if (!committed) commitControl.commitMoveEntityEndpoint()
        await projection
        // A post-commit abort stops subsequent commands but cannot roll back the accepted endpoint.
        signal.throwIfAborted()
        return
      }
      case 'setEntityPosRelParty': {
        const pos = this.options.entityPosRelativeToParty?.(
          command.target,
          command.dcol,
          command.drow,
        )
        if (!pos)
          throw new Error(
            `setEntityPosRelParty 缺绝对坐标解析器: ${command.target.scene}/${command.target.entity}`,
          )
        this.world.entityPos ??= {}
        writeEntityValue(this.world.entityPos, command.target, pos)
        break
      }
      case 'setEntityLayer':
        this.world.entityLayer ??= {}
        writeEntityValue(this.world.entityLayer, command.target, command.layer)
        break
      case 'setFollowers':
        await this.options.executeEffect(command, context, signal)
        await atScriptExecutionGate(this, signal, undefined, () => {
          this.world.followers = command.sprites.length ? [...command.sprites] : undefined
          return this.options.worldChanged?.(command, context, signal)
        })
        return
      case 'setSceneMapOverride': {
        const sceneId = command.scene ?? this.options.currentSceneId()
        if (!sceneId) throw new Error('setSceneMapOverride 无当前 scene')
        if (command.scene === undefined) {
          const sceneSessionId = this.currentSceneSessionId()
          let committed = false
          let accepting = true
          const control: SceneMapCommitControl = {
            kind: 'sceneMap',
            commitSceneMapOverride: () => {
              if (committed) return
              if (!accepting) throw new Error('setSceneMapOverride effect 已结束')
              signal.throwIfAborted()
              if (
                this.currentSceneId() !== sceneId ||
                this.currentSceneSessionId() !== sceneSessionId
              )
                throw new DOMException('setSceneMapOverride source session changed', 'AbortError')
              this.world.mapOverride ??= {}
              this.world.mapOverride[sceneId] = command.mapId
              committed = true
            },
          }
          try {
            await this.options.executeEffect(command, context, signal, control)
            if (!committed) throw new Error('setSceneMapOverride host 未完成同步提交')
          } finally {
            accepting = false
            // Even a post-commit rejection must publish the accepted state. Never roll back a newer map.
            if (committed) await this.options.worldChanged?.(command, context, signal)
          }
          signal.throwIfAborted()
          return
        }
        this.world.mapOverride ??= {}
        this.world.mapOverride[sceneId] = command.mapId
        break
      }
      case 'selectEntityBehavior':
      case 'selectEntityPage':
      case 'setEntityTriggerActivation':
      case 'selectSceneHooks': {
        const sourceSceneId = this.currentSceneId()
        const sourceSessionId = this.currentSceneSessionId()
        const scene = await scriptWorkIO(
          Promise.resolve(
            this.options.scene(
              command.kind === 'selectSceneHooks' ? command.scene : command.target.scene,
            ),
          ),
          signal,
        )
        await atScriptExecutionGate(this, signal, undefined, () => {
          // This check belongs after the leaf's final await, not inside an awaited resolver helper.
          signal.throwIfAborted()
          if (
            this.currentSceneId() !== sourceSceneId ||
            this.currentSceneSessionId() !== sourceSessionId
          )
            throw new DOMException('selection source session changed', 'AbortError')
          if (command.kind === 'selectEntityBehavior')
            selectEntityBehavior(
              this.world,
              entityAt(scene, command.target),
              command.target,
              command.channel,
              command.selection,
              this.coordinator,
            )
          else if (command.kind === 'selectEntityPage')
            selectBaseEntityPage(
              this.world,
              entityAt(scene, command.target),
              command.target,
              command.selection,
              this.coordinator,
            )
          else if (command.kind === 'setEntityTriggerActivation')
            setEntityTriggerActivation(
              this.world,
              entityAt(scene, command.target),
              command.target,
              command.selection,
            )
          else selectBaseSceneHooks(this.world, scene, command.selection, this.coordinator)
        })
        break
      }
    }
    await this.options.executeEffect(command, context, signal)
    await this.options.worldChanged?.(command, context, signal)
  }

  evalCondition(
    condition: Parameters<BaseScriptRuntimeHost['evalCondition']>[0],
    _context: Readonly<ScriptRuntimeContext>,
  ): boolean {
    return evalAuthorCondition(condition, {
      world: this.world,
      currentSceneId: this.options.currentSceneId,
      query: this.options.query,
      random: this.options.random,
    })
  }

  gameplayNow(): number {
    return this.options.gameplayNow?.() ?? 0
  }

  confirm(signal: AbortSignal, reportInteraction?: () => void): Promise<boolean> {
    return this.options.confirm(signal, reportInteraction)
  }

  async startBattle(
    request: Parameters<BaseScriptRuntimeHost['startBattle']>[0],
    signal: AbortSignal,
  ): Promise<BattleResult> {
    return await withScriptActivityLineage(this, this.coordinator, signal, () =>
      this.options.startBattle(request, signal),
    )
  }

  teleportOut(signal: AbortSignal, presentation?: TeleportOutPresentation): Promise<boolean> {
    return this.options.teleportOut(signal, presentation)
  }

  revealSceneEntry(
    reveal: Parameters<NonNullable<BaseScriptRuntimeHost['revealSceneEntry']>>[0],
    signal: AbortSignal,
  ): Promise<void> {
    if (!this.options.revealSceneEntry)
      return Promise.reject(new Error('script host 未实现 revealSceneEntry'))
    return this.options.revealSceneEntry(reveal, signal)
  }

  wait(ms: number, signal: AbortSignal): Promise<void> {
    return this.options.wait(ms, signal)
  }

  waitWorldTick(signal: AbortSignal): Promise<void> {
    return this.options.waitWorldTick(signal)
  }

  yieldMacroTask(signal: AbortSignal): Promise<void> {
    return this.options.yieldMacroTask(signal)
  }
}

export interface RunBaseProjectFlowOptions {
  signal: AbortSignal
  runSceneEntry?: boolean
}

export interface RunBaseProjectCommandsOptions {
  signal: AbortSignal
  self?: EntityAddress
  timing?: 'auto' | 'interactive'
}

type SynchronousSnapshot<T> = T extends PromiseLike<unknown> ? never : T

export class BaseScriptProjectRuntime {
  private readonly executionBudgets = new ScriptExecutionBudgets()
  readonly coordinator: FlowRuntimeCoordinator
  readonly host: BaseProjectScriptRuntimeHost
  private readonly shared: BaseSharedScriptResolver

  constructor(
    readonly project: { sharedScripts: BaseScriptLibrary },
    readonly world: WorldScriptState,
    readonly canonicalContentDigest: string,
    host: BaseProjectScriptHostOptions,
  ) {
    if (!/^[a-f0-9]{64}$/.test(canonicalContentDigest))
      throw new Error('BaseScriptProjectRuntime: canonicalContentDigest 非法')
    this.coordinator = new FlowRuntimeCoordinator(host.flowCompleted)
    this.host = new BaseProjectScriptRuntimeHost(world, this.coordinator, host)
    this.shared = new BaseSharedScriptResolver(project.sharedScripts, canonicalContentDigest)
  }

  async runEntityBehavior(
    scene: BaseSceneDef,
    entityId: string,
    channel: 'trigger' | 'auto',
    options: RunBaseProjectFlowOptions,
  ): Promise<boolean> {
    options.signal.throwIfAborted()
    const target = { scene: scene.id, entity: entityId }
    const entity = entityAt(scene, target)
    const sceneSessionId = this.host.currentSceneSessionId()
    if (this.host.currentSceneId() !== scene.id) return false
    const resolved = resolveEntityBehavior(entity, this.world, target, channel)
    if (!resolved || resolved.cursor.kind === 'completed') return false
    const parent = registeredScriptActivityLease(this.host, this.coordinator, options.signal)
    let active = this.coordinator.beginEntityBehavior(this.world, entity, target, channel, parent)
    while (!active && !parent && this.coordinator.gateClosed()) {
      await this.coordinator.waitForActivationGate(options.signal)
      options.signal.throwIfAborted()
      if (
        this.host.currentSceneId() !== scene.id ||
        this.host.currentSceneSessionId() !== sceneSessionId
      )
        return false
      active = this.coordinator.beginEntityBehavior(this.world, entity, target, channel)
    }
    if (!active) return false
    const runner = new ScriptRunnerCore(
      this.host,
      options.signal,
      this.shared,
      channel === 'auto'
        ? this.executionBudgets.forAutomatic(sceneSessionId, scene.id, entityId, options.signal)
        : this.executionBudgets.forSignal(options.signal),
    )
    try {
      await withRegisteredScriptActivityLineage(
        this.host,
        this.coordinator,
        options.signal,
        active.lease,
        () =>
          runner.runFlow(
            compileBaseScriptFlow(active.behavior.flow, {
              canonicalContentDigest: this.canonicalContentDigest,
              timing: channel === 'auto' ? 'auto' : 'interactive',
            }),
            {
              cursor: active.cursor,
              ...(active.resume ? { resume: active.resume } : {}),
              cursorController: active.lease,
              self: target,
            },
          ),
      )
      active.lease.discardContinuation()
      return true
    } finally {
      active.lease.close()
    }
  }

  async runSceneHook(
    scene: BaseSceneDef,
    slot: 'onEnter' | 'onTeleport',
    options: RunBaseProjectFlowOptions,
  ): Promise<boolean> {
    options.signal.throwIfAborted()
    const sceneSessionId = this.host.currentSceneSessionId()
    if (this.host.currentSceneId() !== scene.id) return false
    const resolved = resolveSceneHook(scene, this.world, slot)
    if (!resolved || resolved.cursor.kind === 'completed') return false
    const parent = registeredScriptActivityLease(this.host, this.coordinator, options.signal)
    let active = this.coordinator.beginSceneHook(this.world, scene, slot, parent)
    while (!active && !parent && this.coordinator.gateClosed()) {
      await this.coordinator.waitForActivationGate(options.signal)
      options.signal.throwIfAborted()
      if (
        this.host.currentSceneId() !== scene.id ||
        this.host.currentSceneSessionId() !== sceneSessionId
      )
        return false
      active = this.coordinator.beginSceneHook(this.world, scene, slot)
    }
    if (!active) return false
    const runner = new ScriptRunnerCore(
      this.host,
      options.signal,
      this.shared,
      this.executionBudgets.forSignal(options.signal),
    )
    try {
      await withRegisteredScriptActivityLineage(
        this.host,
        this.coordinator,
        options.signal,
        active.lease,
        () =>
          runner.runFlow(
            compileBaseScriptFlow(active.hook.flow, {
              canonicalContentDigest: this.canonicalContentDigest,
              timing: 'interactive',
              allowSceneEntry: slot === 'onEnter',
            }),
            {
              cursor: active.cursor,
              cursorController: active.lease,
              allowSceneEntry: slot === 'onEnter',
              runSceneEntry: options.runSceneEntry ?? slot === 'onEnter',
            },
          ),
      )
      return true
    } finally {
      active.lease.close()
    }
  }

  async runCommands(
    commands: readonly BaseAuthorCommand[],
    options: RunBaseProjectCommandsOptions,
  ): Promise<void> {
    await withScriptActivityLineage(this.host, this.coordinator, options.signal, async () => {
      const runner = new ScriptRunnerCore(
        this.host,
        options.signal,
        this.shared,
        this.executionBudgets.forSignal(options.signal),
      )
      await runner.runFlow(
        compileBaseCommandRoot(commands, {
          canonicalContentDigest: this.canonicalContentDigest,
          timing: options.timing ?? 'interactive',
        }),
        {
          cursor: { kind: 'stage', stage: '__script' },
          cursorController: { reachSafePoint: () => 'continue' },
          ...(options.self ? { self: structuredClone(options.self) } : {}),
        },
      )
    })
  }

  async runSharedScript(script: string, options: RunBaseProjectCommandsOptions): Promise<void> {
    await this.runCommands(
      [
        {
          kind: 'callScript',
          script,
          ...(options.self ? { self: structuredClone(options.self) } : {}),
        },
      ],
      options,
    )
  }

  async withSaveBarrier<T>(snapshot: () => SynchronousSnapshot<T>, timeoutMs = 10_000): Promise<T> {
    const barrier = this.coordinator.requestSaveBarrier()
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      await Promise.race([
        barrier.ready,
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error(`script save barrier 超时 ${timeoutMs}ms`)),
            timeoutMs,
          )
        }),
      ])
      const value = snapshot()
      if (
        typeof value === 'object' &&
        value !== null &&
        'then' in value &&
        typeof value.then === 'function'
      )
        throw new Error('script save barrier 只允许同步快照，异步持久化必须在 release 后执行')
      return value as T
    } catch (error) {
      barrier.cancel(error)
      throw error
    } finally {
      if (timer !== undefined) clearTimeout(timer)
      try {
        barrier.release()
      } catch {
        // cancel/timeout 后 handle 已失效；成功路径才需要 release。
      }
    }
  }
}

import { scriptWorkIO } from './script-work-queue.js'
