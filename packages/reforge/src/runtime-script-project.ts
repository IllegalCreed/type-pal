import type { TeleportOutPresentation } from '@type-pal/content'
import {
  type AuthorItemCoreMap,
  type EntityAddress,
  type EntityLifecycleCommand,
  type EntityLifecycleReferenceIndex,
  emptyWorldScriptState,
  type FlowCursor,
  type RuntimeCommand,
  type RuntimeSceneDef,
  type RuntimeScriptFlow,
  type WorldScriptState,
  type WorldState,
} from '@type-pal/content'
import type { BattleResult } from './battle/battle-result.js'
import {
  commitEntityLifecycleCommand,
  type EntityLifecycleCommandCommit,
} from './entity-lifecycle-command.js'
import type { LoadedCurrentProjectCore } from './project-loader.js'
import { entityAt, validatedBaseEntity, validatedBaseScene } from './runtime-scene-bindings.js'
import type { RuntimeLeafCommand } from './runtime-script-compiler.js'
import {
  compileRuntimeCommandRoot,
  compileRuntimeScriptFlow,
  RuntimeSharedScriptResolver,
} from './runtime-script-compiler.js'
import { AutomaticScriptPreflight } from './runtime-script-preflight.js'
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

export interface ProjectScriptHostOptions
  extends Omit<
    BaseProjectScriptHostOptions,
    'executeEffect' | 'worldChanged' | 'scene' | 'startBattle'
  > {
  lifecycleReferences: EntityLifecycleReferenceIndex
  prefetchSceneVisuals?(id: string, signal: AbortSignal): Promise<void>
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

/** 生命周期叶由当前 host 单独提交；其余叶可交给共享基础 host。 */
function retainedBaseCommand(command: RuntimeLeafCommand): BaseRuntimeLeafCommand {
  if (isLifecycleCommand(command))
    throw new Error(`lifecycle command ${command.kind} 不得进入基础 host`)
  return command
}

function runtimeCommand(command: BaseRuntimeLeafCommand): RuntimeLeafCommand {
  if (command.kind === 'vanishEntity') throw new Error('当前 runtime 禁止 vanishEntity')
  return command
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

export function dialogueDestination(body: readonly RuntimeCommand[]): string | undefined {
  if (body[0]?.kind !== 'dialog') return
  for (const step of body) {
    if (step.kind === 'loadScene') return step.scene
    if (
      step.kind !== 'dialog' &&
      step.kind !== 'clearDialog' &&
      step.kind !== 'wait' &&
      step.kind !== 'setPartyFacing'
    )
      return
  }
  return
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
  private readonly preflight: AutomaticScriptPreflight
  private readonly prefetchSceneVisuals: ProjectScriptHostOptions['prefetchSceneVisuals']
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
    this.prefetchSceneVisuals = host.prefetchSceneVisuals
    this.observers = { beforeStep: host.beforeStep, onStep: host.onStep }
    this.host = new ProjectScriptRuntimeHost(world, this.coordinator, {
      ...host,
      guardExecution: (signal, kind) => this.guardInvocation(signal, kind),
      invokeEntityTrigger: (target, context, signal) =>
        this.invokeEntityTrigger(target, context, signal),
    })
    this.shared = new RuntimeSharedScriptResolver(project.sharedScripts, canonicalContentDigest)
    this.hostScene = (id) => host.scene(id)
    this.preflight = new AutomaticScriptPreflight(
      this.hostScene,
      this.shared,
      canonicalContentDigest,
    )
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
    const resolved = resolveEntityBehavior(
      validatedBaseEntity(entity),
      this.script,
      target,
      'trigger',
    )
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
    const baseEntity = validatedBaseEntity(entity)
    const beforeActivation = resolveEntityBehavior(baseEntity, this.script, target, channel)
    if (!beforeActivation || beforeActivation.cursor.kind === 'completed') return false
    const parent = registeredScriptActivityLease(this.host, this.coordinator, options.signal)
    let active = this.coordinator.beginEntityBehavior(
      this.script,
      baseEntity,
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
        baseEntity,
        target,
        channel,
        undefined,
        () => this.guardInvocation(options.signal),
      )
    }
    if (!active) return false
    const resolved = active
    const behavior = readOwnEntry(entity.behaviors?.[channel], resolved.behaviorId)
    if (!behavior) {
      resolved.lease.close()
      throw new Error(`script behavior 在激活后消失: ${scene.id}/${entityId}/${channel}`)
    }
    const runner = this.runner(options.signal, target, channel === 'auto')
    const releaseScope = this.inheritInvocationScope(options.signal)
    try {
      // Inspect only the selected stage. Never speculate across a branch,
      // a call or a suspended command. The real load still owns all errors.
      const cursor = resolved.cursor
      if (
        channel === 'trigger' &&
        !resolved.resume &&
        cursor.kind === 'stage' &&
        this.prefetchSceneVisuals
      ) {
        const stage = behavior.flow.stages.find((s) => s.id === cursor.stage)
        const targetScene = stage && dialogueDestination(stage.body)
        if (targetScene) {
          void this.prefetchSceneVisuals(targetScene, options.signal).catch(() => {
            // Resource readers release failed entries for the authoritative request.
          })
        }
      }
      await withRegisteredScriptActivityLineage(
        this.host,
        this.coordinator,
        options.signal,
        resolved.lease,
        () =>
          runner.runFlow(
            compileRuntimeScriptFlow(behavior.flow, {
              canonicalContentDigest: this.canonicalContentDigest,
              timing: channel === 'auto' ? 'auto' : 'interactive',
            }),
            {
              cursor: resolved.cursor,
              ...(resolved.resume ? { resume: resolved.resume } : {}),
              cursorController: resolved.lease,
              self: target,
            },
          ),
      )
      resolved.lease.discardContinuation()
      return true
    } finally {
      resolved.lease.close()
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
    const baseScene = validatedBaseScene(scene)
    const beforeActivation = resolveSceneHook(baseScene, this.script, slot)
    if (!beforeActivation || beforeActivation.cursor.kind === 'completed') return false
    const parent = registeredScriptActivityLease(this.host, this.coordinator, options.signal)
    let active = this.coordinator.beginSceneHook(this.script, baseScene, slot, parent, () =>
      this.guardInvocation(options.signal),
    )
    while (!active && !parent && this.coordinator.gateClosed()) {
      await this.coordinator.waitForActivationGate(options.signal)
      options.signal.throwIfAborted()
      if (
        this.host.currentSceneId() !== scene.id ||
        this.host.currentSceneSessionId() !== sceneSessionId
      )
        return false
      active = this.coordinator.beginSceneHook(this.script, baseScene, slot, undefined, () =>
        this.guardInvocation(options.signal),
      )
    }
    if (!active) return false
    const resolved = active
    const hook = readOwnEntry(scene.hooks?.[slot]?.variants, resolved.hookId)
    if (!hook) {
      resolved.lease.close()
      throw new Error(`script scene hook 在激活后消失: ${scene.id}/${slot}`)
    }
    const runner = this.runner(options.signal)
    const releaseScope = this.inheritInvocationScope(options.signal)
    try {
      await withRegisteredScriptActivityLineage(
        this.host,
        this.coordinator,
        options.signal,
        resolved.lease,
        () =>
          runner.runFlow(
            compileRuntimeScriptFlow(hook.flow, {
              canonicalContentDigest: this.canonicalContentDigest,
              timing: 'interactive',
              allowSceneEntry: slot === 'onEnter',
            }),
            {
              cursor: resolved.cursor,
              cursorController: resolved.lease,
              allowSceneEntry: slot === 'onEnter',
              runSceneEntry: options.runSceneEntry ?? slot === 'onEnter',
            },
          ),
      )
      return true
    } finally {
      resolved.lease.close()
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
    const effect = readOwnEntry(items, itemId)?.use?.effects.find(
      (effect) => effect.kind === 'itemPrivateScript' && effect.script.id === scriptId,
    )
    if (effect?.kind !== 'itemPrivateScript')
      throw new Error(`item private script 不存在: ${itemId}/${scriptId}`)
    const { script } = effect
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

  validateAutomaticContinuations(
    world: WorldState,
    signal: AbortSignal,
    claims: readonly StoredAutomaticChaseClaim[] = [],
    restoredScene = this.host.currentSceneId(),
  ): Promise<void> {
    return this.preflight.validateAutomaticContinuations(world, signal, claims, restoredScene)
  }

  validateSceneRuntimeContinuations(
    world: WorldState,
    signal: AbortSignal,
    sceneId: string,
    savedScene: SceneRuntimeState,
  ): Promise<void> {
    return this.preflight.validateSceneRuntimeContinuations(world, signal, sceneId, savedScene)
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
      barrier.release()
      return value
    } catch (error) {
      barrier.cancel(error)
      throw error
    } finally {
      if (timer !== undefined) clearTimeout(timer)
    }
  }
}
