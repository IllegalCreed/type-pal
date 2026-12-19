import type { BehaviorCursor, EntityAddress, RuntimeSceneDef, WorldState } from '@type-pal/content'
import type { EntityActionTrackSnapshot } from './entity-action-player.js'
import { entityAt, validatedBaseEntity } from './runtime-scene-bindings.js'
import {
  compileRuntimeScriptFlow,
  type RuntimeLeafCommand,
  type RuntimeSharedScriptResolver,
} from './runtime-script-compiler.js'
import type { StoredAutomaticChaseClaim } from './save/types.js'
import { readOwnEntry } from './scene-entity-values.js'
import type { SceneRuntimeState } from './scene-runtime-state.js'
import {
  type ScriptContinuationLocation,
  validateScriptContinuation,
} from './script-continuation.js'
import { resolveEntityBehavior } from './script-flow-bindings.js'
import { chaseWaitMs } from './world-motion-timing.js'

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

function sameAddress(a: EntityAddress, b: EntityAddress) {
  return a.scene === b.scene && a.entity === b.entity
}

function committedChaseTarget({
  leaf,
  control,
  self,
}: ScriptContinuationLocation<RuntimeLeafCommand>) {
  if (leaf?.kind === 'chasePlayer' && control?.kind === 'leaf' && control.phase === 'continuation')
    return self
}

function offstage(world: WorldState, target: EntityAddress): boolean {
  const phase = readOwnEntry(
    readOwnEntry(world.entityLifecycles, target.scene),
    target.entity,
  )?.phase
  return phase === 'despawned' || phase === 'awaitingExit' || phase === 'removed'
}

/** Read only the proposed world and compiled definitions. No live host or activation lease. */
export class AutomaticScriptPreflight {
  constructor(
    private readonly hostScene: (id: string) => RuntimeSceneDef | Promise<RuntimeSceneDef>,
    private readonly shared: RuntimeSharedScriptResolver,
    private readonly canonicalContentDigest: string,
  ) {}

  /** Restore preflight: validate every saved auto address before replacing the live world. */
  async validateAutomaticContinuations(
    world: WorldState,
    signal: AbortSignal,
    claims: readonly StoredAutomaticChaseClaim[],
    restoredScene: string,
  ): Promise<void> {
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
        const location = await validateScriptContinuation(
          compileRuntimeScriptFlow(behavior.flow, {
            canonicalContentDigest: this.canonicalContentDigest,
            timing: 'auto',
          }),
          saved.at,
          saved.resume,
          this.shared,
          signal,
          owner,
        )
        const active = resolveEntityBehavior(
          validatedBaseEntity(entity),
          world.script,
          owner,
          'auto',
        )
        if (owner.scene !== restoredScene || active?.behaviorId !== saved.behavior) continue
        const target = committedChaseTarget(location)
        if (!target || offstage(world, owner) || offstage(world, target)) continue
        if (
          !claims.some(
            (claim) =>
              sameAddress(claim.owner, owner) &&
              claim.behavior === saved.behavior &&
              sameAddress(claim.target, target),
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
        ? resolveEntityBehavior(validatedBaseEntity(owner), world.script, claim.owner, 'auto')
        : undefined
      if (active?.behaviorId !== claim.behavior)
        throw new Error('auto chase claim: owner方案未选中')
      if (offstage(world, claim.owner)) throw new Error('auto chase claim: owner已离场')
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
          readOwnEntry(readOwnEntry(world.script?.behaviors.entities, sceneId), id)?.auto?.cursor,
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
        const active = resolveEntityBehavior(
          validatedBaseEntity(entity),
          world.script,
          target,
          'auto',
        )
        const behavior = readOwnEntry(entity.behaviors?.auto, saved.cursor.behavior)
        if (!behavior || active?.behaviorId !== saved.cursor.behavior)
          throw new Error('scene runtime: owner方案未选中')
        if (offstage(world, target)) throw new Error('scene runtime: owner已离场')
        const location = saved.cursor.resume
          ? await validateScriptContinuation(
              compileRuntimeScriptFlow(behavior.flow, {
                canonicalContentDigest: this.canonicalContentDigest,
                timing: 'auto',
              }),
              saved.cursor.at,
              saved.cursor.resume,
              this.shared,
              signal,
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
}
