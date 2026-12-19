import type { TeleportOutPresentation } from '@type-pal/content'
import {
  type AuthorItemCoreMap,
  type BaseSceneDef,
  type BaseSceneEntity,
  type BehaviorCursor,
  type EntityAddress,
  type EntityLifecycleCommand,
  type EntityLifecycleReferenceIndex,
  emptyWorldScriptState,
  type FlowCursor,
  type RuntimeCommand,
  type RuntimeEntityBehavior,
  type RuntimeEntityDef,
  type RuntimeSceneDef,
  type RuntimeSceneHook,
  type RuntimeScriptFlow,
  type WorldScriptState,
  type WorldState,
} from '@type-pal/content'
import type { BattleResult } from './battle/battle-result.js'
import type { EntityActionTrackSnapshot } from './entity-action-player.js'
import {
  commitEntityLifecycleCommand,
  type EntityLifecycleCommandCommit,
} from './entity-lifecycle-command.js'
import type { LoadedCurrentProjectCore } from './project-loader.js'
import type { RuntimeLeafCommand } from './runtime-script-compiler.js'
import {
  compileRuntimeCommandRoot,
  compileRuntimeScriptFlow,
  RuntimeSharedScriptResolver,
} from './runtime-script-compiler.js'
import { RuntimeScriptRunner, type ScriptRuntimeHost } from './runtime-script-runner.js'
import type { StoredAutomaticChaseClaim } from './save/types.js'
import { readOwnEntry } from './scene-entity-values.js'
import type { SceneRuntimeState } from './scene-runtime-state.js'
import {
  registeredScriptActivityLease,
  withRegisteredScriptActivityLineage,
  withScriptActivityLineage,
} from './script-activity-lineage.js'
import type { BaseRuntimeLeafCommand } from './script-compiler-core.js'
import type { ScriptContinuationLocation } from './script-continuation.js'
import { ScriptExecutionBudgets } from './script-execution-budget.js'
import {
  type BaseProjectScriptHostOptions,
  BaseProjectScriptRuntimeHost,
  type ScriptEffectCommitControl,
} from './script-project-core.js'
import type {
  ScriptGateBoundary,
  ScriptRuntimeContext,
  ScriptStepEventLike,
} from './script-runner-core.js'
import { FlowRuntimeCoordinator, resolveEntityBehavior, resolveSceneHook } from './script-world.js'
import { chaseWaitMs } from './world-motion-timing.js'

export interface ProjectScriptHostOptions
  extends Omit<
    BaseProjectScriptHostOptions,
    'executeEffect' | 'worldChanged' | 'scene' | 'startBattle'
  > {
  lifecycleReferences: EntityLifecycleReferenceIndex
  /** The source describes a runner already holding the exact activity before this call. */
  startBattle(
    request: Parameters<ScriptRuntimeHost['startBattle']>[0],
    signal: AbortSignal,
    source?: 'script',
  ): Promise<BattleResult>
  executeEffect(
    command: RuntimeLeafCommand,
    context: Readonly<ScriptRuntimeContext>,
    signal: AbortSignal,
    commitControl?: ScriptEffectCommitControl,
  ): void | Promise<void>
  worldChanged?(
    command: RuntimeLeafCommand,
    context: Readonly<ScriptRuntimeContext>,
    lifecycleCommit: Readonly<EntityLifecycleCommandCommit> | undefined,
    signal: AbortSignal,
  ): void | Promise<void>
  scene(sceneId: string): RuntimeSceneDef | Promise<RuntimeSceneDef>
  /** 当前factory内部调用桥；直接基础/独立host不能把新leaf当日志效果吞掉。 */
  invokeEntityTrigger?(
    target: EntityAddress,
    context: Readonly<ScriptRuntimeContext>,
    signal: AbortSignal,
  ): Promise<void>
  /** 同runtime+exact signal的显式调用域，最终派发前同步复核。 */
  guardExecution?(signal: AbortSignal, kind?: string): void
  beforeStep?(
    event: ScriptStepEventLike<RuntimeLeafCommand>,
    owner?: EntityAddress,
  ): void | Promise<void>
  onStep?(event: ScriptStepEventLike<RuntimeLeafCommand>, owner?: EntityAddress): void
}

function isLifecycleCommand(command: RuntimeLeafCommand): command is EntityLifecycleCommand {
  return (
    command.kind === 'suspendEntity' ||
    command.kind === 'hideEntity' ||
    command.kind === 'restoreEntity' ||
    command.kind === 'removeEntity'
  )
}

/** 当前 loader 已验证基础 scene shape；基础 host 只读取行为选择，不执行 author command。 */
function validatedBaseScene(scene: RuntimeSceneDef): BaseSceneDef {
  return scene as unknown as BaseSceneDef
}

/** 生命周期叶由当前 host 单独提交；其余叶可交给共享基础 host。 */
function retainedBaseCommand(command: RuntimeLeafCommand): BaseRuntimeLeafCommand {
  if (isLifecycleCommand(command))
    throw new Error(`lifecycle command ${command.kind} 不得进入基础 host`)
  return command as unknown as BaseRuntimeLeafCommand
}

function runtimeCommand(command: BaseRuntimeLeafCommand): RuntimeLeafCommand {
  if (command.kind === 'vanishEntity') throw new Error('当前 runtime 禁止 vanishEntity')
  return command as unknown as RuntimeLeafCommand
}

/** Persistence object key order is immaterial; continuation frames and control values are not. */
function sameBehaviorCursor(left: BehaviorCursor, right: BehaviorCursor | undefined): boolean {
  if (!right || left.behavior !== right.behavior || left.at?.kind !== right.at.kind) return false
  if (left.at.kind === 'stage' && right.at.kind === 'stage' && left.at.stage !== right.at.stage)
    return false
  if (!left.resume || !right.resume) return left.resume === right.resume
  if (
    left.resume.digest !== right.resume.digest ||
    left.resume.frames.length !== right.resume.frames.length
  )
    return false
  return left.resume.frames.every((frame, index) => {
    const other = right.resume?.frames[index]
    if (!other || frame.index !== other.index) return false
    if (!frame.control || !other.control) return frame.control === other.control
    const entries = Object.entries(frame.control),
      otherEntries = Object.entries(other.control)
    return (
      entries.length === otherEntries.length &&
      entries.every(([key, value]) =>
        otherEntries.some(([otherKey, otherValue]) => key === otherKey && value === otherValue),
      )
    )
  })
}

/**
 * 当前 canonical world authority。基础 script 字段由共享 host 维护；四个 lifecycle leaf
 * 在同一 execute commit point 原子替换 world.entityLifecycles，再通知画面投影刷新。
 */
export class ProjectScriptRuntimeHost implements ScriptRuntimeHost {
  private readonly retainedHost: BaseProjectScriptRuntimeHost

  constructor(
    private readonly world: WorldState,
    private readonly coordinator: FlowRuntimeCoordinator,
    private readonly options: ProjectScriptHostOptions,
  ) {
    if (!world.script) world.script = emptyWorldScriptState()
    const script = world.script
    const {
      lifecycleReferences: _lifecycleReferences,
      executeEffect: _executeEffect,
      worldChanged,
      scene,
      invokeEntityTrigger: _invoke,
      guardExecution: _guard,
      beforeStep: _beforeStep,
      onStep: _onStep,
      ...retainedOptions
    } = options
    this.retainedHost = new BaseProjectScriptRuntimeHost(script, coordinator, {
      ...retainedOptions,
      scene: async (sceneId) => validatedBaseScene(await scene(sceneId)),
      executeEffect: (command, context, signal, commitControl) =>
        options.executeEffect(runtimeCommand(command), context, signal, commitControl),
      ...(worldChanged
        ? {
            worldChanged: (command, context, signal) =>
              worldChanged(runtimeCommand(command), context, undefined, signal),
          }
        : {}),
    })
  }

  currentSceneId(): string {
    return this.retainedHost.currentSceneId()
  }

  currentSceneSessionId(): string | number {
    return this.retainedHost.currentSceneSessionId()
  }

  gate(
    signal: AbortSignal,
    boundary?: ScriptGateBoundary,
  ): ReturnType<NonNullable<ScriptRuntimeHost['gate']>> {
    return this.retainedHost.gate(signal, boundary)
  }

  gateOpen(signal: AbortSignal, boundary?: ScriptGateBoundary): boolean {
    return this.retainedHost.gateOpen(signal, boundary)
  }

  async execute(
    command: RuntimeLeafCommand,
    context: Readonly<ScriptRuntimeContext>,
    signal: AbortSignal,
  ): Promise<void> {
    signal.throwIfAborted()
    this.options.guardExecution?.(signal, command.kind)
    if (command.kind === 'runEntityTrigger') {
      if (context.timing !== 'interactive')
        throw new Error('runEntityTrigger 仅允许 interactive 执行')
      if (!this.options.invokeEntityTrigger)
        throw new Error('runEntityTrigger 缺少当前project runtime调用桥')
      await this.options.invokeEntityTrigger(command.target, context, signal)
      return
    }
    if (!isLifecycleCommand(command)) {
      await this.retainedHost.execute(retainedBaseCommand(command), context, signal)
      return
    }
    const committed = commitEntityLifecycleCommand(
      this.world.entityLifecycles,
      command,
      this.options.lifecycleReferences,
    )
    this.world.entityLifecycles = committed.table
    // Canonical lifecycle state is already durable. Its live projection is the other half of the
    // same commit and must run even when executeEffect observes a post-commit abort/rejection.
    try {
      await this.options.executeEffect(command, context, signal)
    } finally {
      await this.options.worldChanged?.(command, context, committed, signal)
    }
    signal.throwIfAborted()
  }

  evalCondition(
    condition: Parameters<ScriptRuntimeHost['evalCondition']>[0],
    context: Readonly<ScriptRuntimeContext>,
  ): boolean {
    return this.retainedHost.evalCondition(condition, context)
  }

  gameplayNow(): number {
    return this.retainedHost.gameplayNow()
  }

  confirm(signal: AbortSignal, reportInteraction?: () => void): Promise<boolean> {
    return this.retainedHost.confirm(signal, reportInteraction)
  }

  async startBattle(
    request: Parameters<ScriptRuntimeHost['startBattle']>[0],
    signal: AbortSignal,
  ): Promise<BattleResult> {
    this.options.guardExecution?.(signal, 'startBattle')
    const source = registeredScriptActivityLease(this, this.coordinator, signal)
      ? 'script'
      : undefined
    return await withScriptActivityLineage(this, this.coordinator, signal, () =>
      this.options.startBattle(request, signal, source),
    )
  }

  teleportOut(signal: AbortSignal, presentation?: TeleportOutPresentation): Promise<boolean> {
    this.options.guardExecution?.(signal, 'teleportOut')
    return this.retainedHost.teleportOut(signal, presentation)
  }

  revealSceneEntry(
    reveal: Parameters<NonNullable<ScriptRuntimeHost['revealSceneEntry']>>[0],
    signal: AbortSignal,
  ): Promise<void> {
    return this.retainedHost.revealSceneEntry(reveal, signal)
  }

  wait(ms: number, signal: AbortSignal): Promise<void> {
    return this.retainedHost.wait(ms, signal)
  }

  waitWorldTick(signal: AbortSignal): Promise<void> {
    return this.retainedHost.waitWorldTick(signal)
  }

  yieldMacroTask(signal: AbortSignal): Promise<void> {
    return this.retainedHost.yieldMacroTask(signal)
  }
}

function entityAt(
  scene: RuntimeSceneDef,
  target: { scene: string; entity: string },
): RuntimeEntityDef {
  if (scene.id !== target.scene)
    throw new Error(`script target scene 不匹配: ${target.scene} / ${scene.id}`)
  const entity = scene.entities.find((candidate) => candidate.id === target.entity)
  if (!entity) throw new Error(`script entity 不存在: ${target.scene}/${target.entity}`)
  return entity
}

interface ResolvedRuntimeEntityBehavior {
  behaviorId: string
  behavior: RuntimeEntityBehavior
  cursor: import('@type-pal/content').FlowCursor
}

interface ResolvedRuntimeSceneHook {
  hookId: string
  hook: RuntimeSceneHook
  cursor: import('@type-pal/content').FlowCursor
}

/** 当前 validator 已闭合递归 command 结构；行为选择/游标复用基础 coordinator。 */
function resolveRuntimeEntityBehavior(
  entity: RuntimeEntityDef,
  world: WorldScriptState,
  target: { scene: string; entity: string },
  channel: 'trigger' | 'auto',
): ResolvedRuntimeEntityBehavior | undefined {
  return resolveEntityBehavior(
    entity as unknown as BaseSceneEntity,
    world,
    target,
    channel,
  ) as unknown as ResolvedRuntimeEntityBehavior | undefined
}

function resolveRuntimeSceneHook(
  scene: RuntimeSceneDef,
  world: WorldScriptState,
  slot: 'onEnter' | 'onTeleport',
): ResolvedRuntimeSceneHook | undefined {
  return resolveSceneHook(
    scene as unknown as import('@type-pal/content').BaseSceneDef,
    world,
    slot,
  ) as unknown as ResolvedRuntimeSceneHook | undefined
}

export interface RunProjectFlowOptions {
  signal: AbortSignal
  runSceneEntry?: boolean
}

export interface RunProjectCommandsOptions {
  signal: AbortSignal
  self?: { scene: string; entity: string }
  timing?: 'auto' | 'interactive'
}

type SynchronousSnapshot<T> = T extends PromiseLike<unknown> ? never : T

/** 当前 project runtime；只在 current validator/loader 已通过后可构造。 */
export class ScriptProjectRuntime {
  private readonly executionBudgets = new ScriptExecutionBudgets()
  readonly coordinator: FlowRuntimeCoordinator
  readonly host: ProjectScriptRuntimeHost
  private readonly shared: RuntimeSharedScriptResolver
  private readonly script: WorldScriptState
  private readonly hostScene: ProjectScriptHostOptions['scene']
  private readonly observers: Pick<ProjectScriptHostOptions, 'beforeStep' | 'onStep'>
  private readonly invocationScopes = new WeakMap<
    AbortSignal,
    Set<{ scene: string; session: string | number }>
  >()

  constructor(
    readonly project: Pick<LoadedCurrentProjectCore, 'sharedScripts'>,
    readonly world: WorldState,
    readonly canonicalContentDigest: string,
    host: ProjectScriptHostOptions,
  ) {
    if (!/^[a-f0-9]{64}$/.test(canonicalContentDigest))
      throw new Error('ScriptProjectRuntime: canonicalContentDigest 非法')
    this.coordinator = new FlowRuntimeCoordinator(host.flowCompleted)
    if (!world.script) world.script = emptyWorldScriptState()
    this.script = world.script
    this.observers = { beforeStep: host.beforeStep, onStep: host.onStep }
    this.host = new ProjectScriptRuntimeHost(world, this.coordinator, {
      ...host,
      guardExecution: (signal, kind) => this.guardInvocation(signal, kind),
      invokeEntityTrigger: (target, context, signal) =>
        this.invokeEntityTrigger(target, context, signal),
    })
    this.shared = new RuntimeSharedScriptResolver(project.sharedScripts, canonicalContentDigest)
    this.hostScene = (id) => host.scene(id)
  }

  private guardInvocation(signal: AbortSignal, kind?: string): void {
    const scopes = this.invocationScopes.get(signal)
    if (!scopes?.size) return
    signal.throwIfAborted()
    for (const scope of scopes)
      if (
        this.host.currentSceneId() !== scope.scene ||
        this.host.currentSceneSessionId() !== scope.session
      )
        throw new DOMException('runEntityTrigger 当前场景会话已替换', 'AbortError')
    if (
      kind &&
      [
        'loadScene',
        'loadLastSave',
        'quitToTitle',
        'gameOver',
        'teleportOut',
        'startBattle',
      ].includes(kind)
    )
      throw new Error(`runEntityTrigger 当前场景演出禁止 ${kind}；切场、战斗请在调用返回后编排`)
  }

  private registerInvocationScope(
    signal: AbortSignal,
    scope: { scene: string; session: string | number },
  ): () => void {
    const scopes = this.invocationScopes.get(signal) ?? new Set()
    const registration = { ...scope }
    scopes.add(registration)
    this.invocationScopes.set(signal, scopes)
    return () => {
      scopes.delete(registration)
      if (scopes.size === 0) this.invocationScopes.delete(signal)
    }
  }

  private inheritInvocationScope(signal: AbortSignal): () => void {
    const scope = this.invocationScopes.get(signal)?.values().next().value
    return scope ? this.registerInvocationScope(signal, scope) : () => {}
  }

  private runner(
    signal: AbortSignal,
    owner?: EntityAddress,
    automatic = false,
  ): RuntimeScriptRunner {
    const budget =
      automatic && owner
        ? this.executionBudgets.forAutomatic(
            this.host.currentSceneSessionId(),
            owner.scene,
            owner.entity,
            signal,
          )
        : this.executionBudgets.forSignal(signal)
    const runner = new RuntimeScriptRunner(this.host, signal, this.shared, budget)
    const kind = (event: ScriptStepEventLike<RuntimeLeafCommand>): string =>
      event.command.kind === 'leaf' ? event.command.command.kind : event.command.kind
    if (this.invocationScopes.has(signal) || this.observers.beforeStep)
      runner.beforeStep = async (event) => {
        this.guardInvocation(signal, kind(event))
        await this.observers.beforeStep?.(event, owner)
        this.guardInvocation(signal, kind(event))
      }
    // onStep is synchronous after the runner's gate/checkpoint awaits, including control nodes.
    runner.onStep = (event) => {
      this.guardInvocation(signal, kind(event))
      // Shared calls retain their original entry path; forbid only this new foreground leaf.
      const prepare = [1, 2].some(
        (index) => event.path[index] === 'entry' && event.path[index + 1] === 'prepare',
      )
      if (kind(event) === 'runEntityTrigger' && prepare)
        throw new Error('scene-entry prepare 禁止 runEntityTrigger，仅允许呈现后的 interactive')
      this.observers.onStep?.(event, owner)
      this.guardInvocation(signal, kind(event))
    }
    return runner
  }

  isEntityTriggerActive(target: EntityAddress): boolean {
    return this.coordinator.isOwnerActive({ kind: 'entity-behavior', target, channel: 'trigger' })
  }

  private async invokeEntityTrigger(
    target: EntityAddress,
    context: Readonly<ScriptRuntimeContext>,
    signal: AbortSignal,
  ): Promise<void> {
    signal.throwIfAborted()
    if (context.timing !== 'interactive')
      throw new Error('runEntityTrigger 仅允许 interactive 执行')
    const sceneId = this.host.currentSceneId()
    const session = this.host.currentSceneSessionId()
    if (target.scene !== sceneId)
      throw new Error(`runEntityTrigger 目标不属于当前场景：${target.scene}/${target.entity}`)
    if (this.isEntityTriggerActive(target))
      throw new Error(`runEntityTrigger busy/重入：${target.scene}/${target.entity}`)
    const scene = await this.hostScene(target.scene)
    signal.throwIfAborted()
    if (this.host.currentSceneId() !== sceneId || this.host.currentSceneSessionId() !== session)
      throw new DOMException('runEntityTrigger 解析期间场景会话已替换', 'AbortError')
    const entity = entityAt(scene, target)
    if (this.world.entityLifecycles?.[target.scene]?.[target.entity]?.phase === 'removed')
      throw new Error(`runEntityTrigger 目标已永久removed：${target.scene}/${target.entity}`)
    if (this.isEntityTriggerActive(target))
      throw new Error(`runEntityTrigger busy/重入：${target.scene}/${target.entity}`)
    const resolved = resolveRuntimeEntityBehavior(entity, this.script, target, 'trigger')
    if (!resolved || resolved.cursor.kind === 'completed') return
    if (!registeredScriptActivityLease(this.host, this.coordinator, signal))
      throw new Error('runEntityTrigger 缺少同host/exact signal的父activity lineage')
    const releaseScope = this.registerInvocationScope(signal, { scene: sceneId, session })
    try {
      this.guardInvocation(signal)
      const ran = await this.runEntityBehavior(scene, target.entity, 'trigger', { signal })
      this.guardInvocation(signal)
      if (!ran)
        throw new Error(
          `runEntityTrigger 无法取得目标owner（busy）：${target.scene}/${target.entity}`,
        )
    } finally {
      releaseScope()
    }
  }

  async runEntityBehavior(
    scene: RuntimeSceneDef,
    entityId: string,
    channel: 'trigger' | 'auto',
    options: RunProjectFlowOptions,
  ): Promise<boolean> {
    options.signal.throwIfAborted()
    const target = { scene: scene.id, entity: entityId }
    const entity = entityAt(scene, target)
    const sceneSessionId = this.host.currentSceneSessionId()
    if (this.host.currentSceneId() !== scene.id) return false
    const beforeActivation = resolveRuntimeEntityBehavior(entity, this.script, target, channel)
    if (!beforeActivation || beforeActivation.cursor.kind === 'completed') return false
    const parent = registeredScriptActivityLease(this.host, this.coordinator, options.signal)
    let active = this.coordinator.beginEntityBehavior(
      this.script,
      entity as unknown as BaseSceneEntity,
      target,
      channel,
      parent,
      () => this.guardInvocation(options.signal),
    )
    while (!active && !parent && this.coordinator.gateClosed()) {
      await this.coordinator.waitForActivationGate(options.signal)
      options.signal.throwIfAborted()
      if (
        this.host.currentSceneId() !== scene.id ||
        this.host.currentSceneSessionId() !== sceneSessionId
      )
        return false
      active = this.coordinator.beginEntityBehavior(
        this.script,
        entity as unknown as BaseSceneEntity,
        target,
        channel,
        undefined,
        () => this.guardInvocation(options.signal),
      )
    }
    if (!active) return false
    const resolved = resolveRuntimeEntityBehavior(entity, this.script, target, channel)
    if (!resolved) {
      active.lease.close()
      throw new Error(`script behavior 在激活后消失: ${scene.id}/${entityId}/${channel}`)
    }
    const runner = this.runner(options.signal, target, channel === 'auto')
    const releaseScope = this.inheritInvocationScope(options.signal)
    try {
      await withRegisteredScriptActivityLineage(
        this.host,
        this.coordinator,
        options.signal,
        active.lease,
        () =>
          runner.runFlow(
            compileRuntimeScriptFlow(resolved.behavior.flow, {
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
      releaseScope()
    }
  }

  async runSceneHook(
    scene: RuntimeSceneDef,
    slot: 'onEnter' | 'onTeleport',
    options: RunProjectFlowOptions,
  ): Promise<boolean> {
    options.signal.throwIfAborted()
    const sceneSessionId = this.host.currentSceneSessionId()
    if (this.host.currentSceneId() !== scene.id) return false
    const beforeActivation = resolveRuntimeSceneHook(scene, this.script, slot)
    if (!beforeActivation || beforeActivation.cursor.kind === 'completed') return false
    const parent = registeredScriptActivityLease(this.host, this.coordinator, options.signal)
    let active = this.coordinator.beginSceneHook(
      this.script,
      scene as unknown as import('@type-pal/content').BaseSceneDef,
      slot,
      parent,
      () => this.guardInvocation(options.signal),
    )
    while (!active && !parent && this.coordinator.gateClosed()) {
      await this.coordinator.waitForActivationGate(options.signal)
      options.signal.throwIfAborted()
      if (
        this.host.currentSceneId() !== scene.id ||
        this.host.currentSceneSessionId() !== sceneSessionId
      )
        return false
      active = this.coordinator.beginSceneHook(
        this.script,
        scene as unknown as import('@type-pal/content').BaseSceneDef,
        slot,
        undefined,
        () => this.guardInvocation(options.signal),
      )
    }
    if (!active) return false
    const resolved = resolveRuntimeSceneHook(scene, this.script, slot)
    if (!resolved) {
      active.lease.close()
      throw new Error(`script scene hook 在激活后消失: ${scene.id}/${slot}`)
    }
    const runner = this.runner(options.signal)
    const releaseScope = this.inheritInvocationScope(options.signal)
    try {
      await withRegisteredScriptActivityLineage(
        this.host,
        this.coordinator,
        options.signal,
        active.lease,
        () =>
          runner.runFlow(
            compileRuntimeScriptFlow(resolved.hook.flow, {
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
      releaseScope()
    }
  }

  async runCommands(
    commands: readonly RuntimeCommand[],
    options: RunProjectCommandsOptions,
  ): Promise<void> {
    const releaseScope = this.inheritInvocationScope(options.signal)
    try {
      await withScriptActivityLineage(this.host, this.coordinator, options.signal, async () => {
        const runner = this.runner(options.signal, options.self)
        await runner.runFlow(
          compileRuntimeCommandRoot(commands, {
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
    } finally {
      releaseScope()
    }
  }

  async runSharedScript(script: string, options: RunProjectCommandsOptions): Promise<void> {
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

  async runItemPrivateScript(
    items: AuthorItemCoreMap,
    itemId: string,
    scriptId: 'use',
    options: RunProjectCommandsOptions,
  ): Promise<void> {
    const script = items[itemId]?.use?.effects
      .filter((effect) => effect.kind === 'itemPrivateScript')
      .find((effect) => effect.script.id === scriptId)?.script
    if (!script) throw new Error(`item private script 不存在: ${itemId}/${scriptId}`)
    await this.runCommands(script.body, options)
  }

  /** 编辑器仅在scratch factory调用；选中flow/cursor不改实际绑定，owner仍参与真实重入保护。 */
  async runPreviewFlow(
    flow: RuntimeScriptFlow,
    options: RunProjectCommandsOptions & {
      cursor?: FlowCursor
      allowSceneEntry?: boolean
      runSceneEntry?: boolean
    },
  ): Promise<void> {
    options.signal.throwIfAborted()
    const lease = options.self
      ? this.coordinator.begin(
          {
            kind: 'entity-behavior',
            target: options.self,
            channel: options.timing === 'auto' ? 'auto' : 'trigger',
          },
          () => {},
        )
      : this.coordinator.beginActivity()
    if (!lease) throw new Error('preview flow owner busy')
    const releaseScope = this.inheritInvocationScope(options.signal)
    try {
      await withRegisteredScriptActivityLineage(
        this.host,
        this.coordinator,
        options.signal,
        lease,
        () =>
          this.runner(options.signal, options.self).runFlow(
            compileRuntimeScriptFlow(flow, {
              canonicalContentDigest: this.canonicalContentDigest,
              timing: options.timing ?? 'interactive',
              allowSceneEntry: options.allowSceneEntry,
            }),
            {
              cursorController: { reachSafePoint: () => 'continue' },
              ...(options.cursor ? { cursor: structuredClone(options.cursor) } : {}),
              ...(options.self ? { self: structuredClone(options.self) } : {}),
              allowSceneEntry: options.allowSceneEntry,
              runSceneEntry: options.runSceneEntry,
            },
          ),
      )
    } finally {
      lease.close()
      releaseScope()
    }
  }

  /** Restore preflight: validate every saved auto address before replacing the live world. */
  async validateAutomaticContinuations(
    world: WorldState,
    signal: AbortSignal,
    claims: readonly StoredAutomaticChaseClaim[] = [],
    restoredScene = this.host.currentSceneId(),
  ): Promise<void> {
    const offstage = (target: EntityAddress): boolean => {
      const phase = world.entityLifecycles?.[target.scene]?.[target.entity]?.phase
      return phase === 'despawned' || phase === 'awaitingExit' || phase === 'removed'
    }
    for (const [sceneId, entities] of Object.entries(world.script?.behaviors.entities ?? {})) {
      for (const [entityId, state] of Object.entries(entities)) {
        const saved = state.auto?.cursor
        if (!saved?.resume) continue
        const scene = await this.hostScene(sceneId)
        if (scene.id !== sceneId) throw new Error('auto resume: scene地址不匹配')
        const entity = scene.entities.find((value) => value.id === entityId)
        if (!entity || !world.script)
          throw new Error(`auto resume: 实体不存在 ${sceneId}/${entityId}`)
        // A dormant cursor can belong to a previous page/selection. Validate its owning code,
        // not the currently active page; normal activation only resumes matching behavior IDs.
        const behavior = readOwnEntry(entity.behaviors?.auto, saved.behavior)
        if (!behavior) throw new Error('auto resume: 所属behavior不存在')
        const owner = { scene: sceneId, entity: entityId }
        const location = await new RuntimeScriptRunner(
          this.host,
          signal,
          this.shared,
        ).validateContinuation(
          compileRuntimeScriptFlow(behavior.flow, {
            canonicalContentDigest: this.canonicalContentDigest,
            timing: 'auto',
          }),
          saved.at,
          saved.resume,
          owner,
        )
        const active = resolveRuntimeEntityBehavior(entity, world.script, owner, 'auto')
        if (
          owner.scene === restoredScene &&
          active?.behaviorId === saved.behavior &&
          location.leaf?.kind === 'chasePlayer' &&
          location.self &&
          !offstage(owner) &&
          !offstage(location.self) &&
          location.control?.kind === 'leaf' &&
          location.control.phase === 'continuation' &&
          !claims.some(
            (claim) =>
              claim.owner.scene === owner.scene &&
              claim.owner.entity === owner.entity &&
              claim.behavior === saved.behavior &&
              claim.target.scene === location.self?.scene &&
              claim.target.entity === location.self?.entity,
          )
        )
          throw new Error('auto resume: 缺少已提交追逐认领')
      }
    }
    for (const claim of claims) {
      signal.throwIfAborted()
      if (claim.owner.scene !== restoredScene || claim.target.scene !== restoredScene)
        throw new Error('auto chase claim: 不属于保存场景')
      const scene = await this.hostScene(restoredScene)
      const owner = entityAt(scene, claim.owner)
      entityAt(scene, claim.target)
      const active = world.script
        ? resolveRuntimeEntityBehavior(owner, world.script, claim.owner, 'auto')
        : undefined
      if (active?.behaviorId !== claim.behavior)
        throw new Error('auto chase claim: owner方案未选中')
      if (offstage(claim.owner)) throw new Error('auto chase claim: owner已离场')
    }
  }

  /** Restore preflight for the transient resources retained by an inactive scene. */
  async validateSceneRuntimeContinuations(
    world: WorldState,
    signal: AbortSignal,
    sceneId: string,
    savedScene: SceneRuntimeState,
  ): Promise<void> {
    signal.throwIfAborted()
    const scene = await this.hostScene(sceneId)
    signal.throwIfAborted()
    if (scene.id !== sceneId) throw new Error('scene runtime: scene地址不匹配')
    for (const [id, saved] of Object.entries(savedScene.automatic)) {
      entityAt(scene, { scene: sceneId, entity: id })
      if (
        !sameBehaviorCursor(
          saved.cursor,
          world.script?.behaviors.entities?.[sceneId]?.[id]?.auto?.cursor,
        )
      )
        throw new Error(`scene runtime: ${sceneId}/${id} cursor与world不一致`)
    }
    const owners = new Map<
      string,
      {
        cursor: BehaviorCursor
        location: ScriptContinuationLocation<RuntimeLeafCommand>
      }
    >()
    const ownerAt = async (id: string | undefined, incomplete: boolean) => {
      signal.throwIfAborted()
      if (!id) throw new Error('scene runtime: 缺少automatic owner')
      let state = owners.get(id)
      if (!state) {
        const target = { scene: sceneId, entity: id }
        const entity = entityAt(scene, target)
        const saved = readOwnEntry(savedScene.automatic, id)
        if (!saved || !world.script) throw new Error('scene runtime: owner没有保存cursor')
        const active = resolveRuntimeEntityBehavior(entity, world.script, target, 'auto')
        if (active?.behaviorId !== saved.cursor.behavior)
          throw new Error('scene runtime: owner方案未选中')
        const phase = world.entityLifecycles?.[sceneId]?.[id]?.phase
        if (phase === 'despawned' || phase === 'awaitingExit' || phase === 'removed')
          throw new Error('scene runtime: owner已离场')
        const location = saved.cursor.resume
          ? await new RuntimeScriptRunner(this.host, signal, this.shared).validateContinuation(
              compileRuntimeScriptFlow(active.behavior.flow, {
                canonicalContentDigest: this.canonicalContentDigest,
                timing: 'auto',
              }),
              saved.cursor.at,
              saved.cursor.resume,
              target,
            )
          : {}
        state = { cursor: saved.cursor, location }
        owners.set(id, state)
      }
      if (incomplete && state.cursor.at.kind === 'completed')
        throw new Error('scene runtime: completed owner不能保留未完成进度')
      return state.location
    }
    for (const [id, pose] of Object.entries(savedScene.entities)) {
      entityAt(scene, { scene: sceneId, entity: id })
      const { move, gait } = pose.motion
      if (gait?.source === 'auto') await ownerAt(gait.owner, true)
      if (!move) continue
      const { leaf } = await ownerAt(move.owner, true)
      if (
        leaf?.kind !== 'moveEntity' ||
        leaf.target.scene !== sceneId ||
        leaf.target.entity !== id ||
        leaf.speed !== move.speed ||
        leaf.to.col !== move.to.col ||
        leaf.to.row !== move.to.row ||
        leaf.to.height !== move.to.height
      )
        throw new Error('scene runtime: move与当前moveEntity命令不一致')
    }
    for (const [id, saved] of Object.entries(savedScene.automatic)) {
      const wait = saved.wait
      if (!wait) continue
      const { leaf, control, self } = await ownerAt(id, true)
      if (wait.kind === 'command') {
        if (leaf?.kind !== 'wait' || leaf.ms !== wait.durationMs)
          throw new Error('scene runtime: wait与当前wait命令不一致')
        continue
      }
      if (
        leaf?.kind !== 'chasePlayer' ||
        control?.kind !== 'leaf' ||
        !self ||
        self.scene !== sceneId
      )
        throw new Error('scene runtime: chase等待没有对应的已提交追逐命令')
      entityAt(scene, self)
      // World-step pursuit only pauses for authority after the attempt has settled.
      // Ordinary pursuit also paces a committed move awaiting its continuation.
      const mayContinue = wait.kind === 'chase-pacing' && !leaf.worldStep
      if (
        wait.durationMs !== chaseWaitMs(wait.kind, leaf.speed, leaf.worldStep) ||
        (!mayContinue && control.phase !== 'done')
      )
        throw new Error('scene runtime: chase等待类型/时长与命令相位不一致')
    }
    const actionAt = async (id: string, track: EntityActionTrackSnapshot, receipt: boolean) => {
      if (track.source !== 'automatic') return
      if (track.awaited && track.binding.loop)
        throw new Error('scene runtime: 循环动作不能保留awaited进度')
      if (receipt && !track.awaited)
        throw new Error('scene runtime: completed动作收据必须属于awaited命令')
      const { leaf } = await ownerAt(track.owner, track.awaited)
      // Background actions outlive their invoking leaf (and possibly the whole behavior).
      if (!track.awaited) return
      if (
        leaf?.kind !== 'playEntityAction' ||
        leaf.target.scene !== sceneId ||
        leaf.target.entity !== id ||
        !(leaf.wait ?? !leaf.loop) ||
        leaf.sprite !== track.binding.sprite ||
        leaf.action !== track.binding.action ||
        leaf.loop !== track.binding.loop ||
        (leaf.startAtMs ?? 0) !== (track.binding.startAtMs ?? 0)
      )
        throw new Error('scene runtime: action与当前playEntityAction命令不一致')
    }
    for (const action of savedScene.actions) {
      entityAt(scene, { scene: sceneId, entity: action.entity })
      // The page's base track has no script continuation or behavior owner.
      if (action.override) await actionAt(action.entity, action.override, false)
      for (const receipt of action.completed ?? []) await actionAt(action.entity, receipt, true)
    }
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
        throw new Error('script save barrier 只允许同步快照')
      return value as T
    } catch (error) {
      barrier.cancel(error)
      throw error
    } finally {
      if (timer !== undefined) clearTimeout(timer)
      try {
        barrier.release()
      } catch {
        // cancel/timeout 后 handle 已失效。
      }
    }
  }
}
