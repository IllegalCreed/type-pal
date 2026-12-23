import type {
  BaseSceneDef,
  BaseSceneEntity,
  EntityAddress,
  GridPos,
  TeleportOutPresentation,
  WorldScriptState,
} from '@type-pal/content'
import { pixelDeltaToGridDelta } from '@type-pal/content'
import type { BattleResult } from './battle/battle-result.js'
import {
  readOwnEntry,
  writeSceneEntityValue as writeEntityValue,
  writeOwnEntry,
} from './scene-entity-values.js'
import { withScriptActivityLineage } from './script-activity-lineage.js'
import type { BaseRuntimeLeafCommand } from './script-compiler-core.js'
import { evalAuthorCondition } from './script-conditions.js'
import { atScriptExecutionGate } from './script-execution-gate.js'
import {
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
import { scriptWorkIO } from './script-work-queue.js'
import type { FlowRuntimeCoordinator, PersistentFlowOwner } from './script-world.js'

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
  /** 刷新已提交的状态。普通叶子在效果成功后通知，换图在提交后的失败路径也必须通知。 */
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
 * 普通指令在通知画面前提交脚本状态。移动端点与当前场景换图须等宿主完成准备，
 * 由宿主在安装现场的同一调用栈里提交。实体生命周期和执行游标各有独立写入方。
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
          const change = this.mapChange(sceneId, command.mapId, signal)
          try {
            await this.options.executeEffect(command, context, signal, change.control)
            if (!change.accepted()) throw new Error('setSceneMapOverride host 未完成同步提交')
          } finally {
            change.close()
            // A post-commit failure cannot roll back the accepted map.
            if (change.accepted()) await this.options.worldChanged?.(command, context, signal)
          }
          signal.throwIfAborted()
          return
        }
        this.world.mapOverride ??= {}
        this.world.mapOverride[sceneId] = command.mapId
        break
      }
      case 'nudgeEntity':
      case 'selectEntityBehavior':
      case 'selectEntityPage':
      case 'setEntityTriggerActivation':
      case 'selectSceneHooks': {
        const sourceSceneId = this.currentSceneId()
        // The active projection already commits its own sub-tile displacement.
        if (command.kind === 'nudgeEntity' && command.target.scene === sourceSceneId) break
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
          if (command.kind === 'nudgeEntity') this.commitInactiveNudge(scene, command)
          else this.commitSelection(scene, command)
        })
        break
      }
    }
    await this.options.executeEffect(command, context, signal)
    await this.options.worldChanged?.(command, context, signal)
  }

  private mapChange(sceneId: string, mapId: string, signal: AbortSignal) {
    const sceneSessionId = this.currentSceneSessionId()
    let state: 'pending' | 'accepted' | 'expired' = 'pending'
    const control: SceneMapCommitControl = {
      kind: 'sceneMap',
      commitSceneMapOverride: () => {
        if (state === 'accepted') return
        if (state === 'expired') throw new Error('setSceneMapOverride effect 已结束')
        signal.throwIfAborted()
        if (this.currentSceneId() !== sceneId || this.currentSceneSessionId() !== sceneSessionId)
          throw new DOMException('setSceneMapOverride source session changed', 'AbortError')
        this.world.mapOverride ??= {}
        this.world.mapOverride[sceneId] = mapId
        state = 'accepted'
      },
    }
    return {
      control,
      accepted: () => state === 'accepted',
      close: () => {
        if (state === 'pending') state = 'expired'
      },
    }
  }

  private commitInactiveNudge(
    scene: BaseSceneDef,
    command: Extract<BaseRuntimeLeafCommand, { kind: 'nudgeEntity' }>,
  ): void {
    const { target, dx, dy } = command
    const entity = entityAt(scene, target)
    this.world.entityPos ??= {}
    const positions = this.world.entityPos
    const pos = readOwnEntry(readOwnEntry(positions, target.scene), target.entity) ?? entity.pos
    const { dcol, drow } = pixelDeltaToGridDelta(dx, dy)
    writeEntityValue(positions, target, { ...pos, col: pos.col + dcol, row: pos.row + drow })
  }

  private commitSelection(
    scene: BaseSceneDef,
    command: Extract<
      BaseRuntimeLeafCommand,
      {
        kind:
          | 'selectEntityBehavior'
          | 'selectEntityPage'
          | 'setEntityTriggerActivation'
          | 'selectSceneHooks'
      }
    >,
  ) {
    if (command.kind === 'selectSceneHooks') {
      selectBaseSceneHooks(this.world, scene, command.selection, this.coordinator)
      return
    }
    const entity = entityAt(scene, command.target)
    switch (command.kind) {
      case 'selectEntityBehavior':
        selectEntityBehavior(
          this.world,
          entity,
          command.target,
          command.channel,
          command.selection,
          this.coordinator,
        )
        break
      case 'selectEntityPage':
        selectBaseEntityPage(
          this.world,
          entity,
          command.target,
          command.selection,
          this.coordinator,
        )
        break
      case 'setEntityTriggerActivation':
        setEntityTriggerActivation(this.world, entity, command.target, command.selection)
        break
    }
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
