import type {
  EntityAddress,
  EntityLifecycleCommand,
  EntityLifecycleReferenceIndex,
  EntityLifecycleTable,
} from '@type-pal/content'
import { applyEntityLifecycleMutation, type EntityLifecycleMutation } from './entity-lifecycle.js'

export interface EntityLifecycleCommandCommit {
  table: EntityLifecycleTable
  /** 目标属于当前场景时，投影层据此将动作帧复位为 0。 */
  resetFrameTarget?: EntityAddress
}

function assertKnownTarget(target: EntityAddress, references: EntityLifecycleReferenceIndex): void {
  const entities = references.get(target.scene)
  if (!entities) throw new Error(`lifecycle command: 未知 scene "${target.scene}"`)
  if (!entities.has(target.entity))
    throw new Error(`lifecycle command: 未知 entity "${target.scene}/${target.entity}"`)
}

/**
 * 命令可以指向别的场景。先用工程索引确认完整地址，再交给只核非空键的状态归约函数。
 * 宿主提交新表后再通知场景，只有显式恢复需要独立的帧复位地址。
 */
export function commitEntityLifecycleCommand(
  table: EntityLifecycleTable | undefined,
  command: EntityLifecycleCommand,
  references: EntityLifecycleReferenceIndex,
): EntityLifecycleCommandCommit {
  assertKnownTarget(command.target, references)
  const mutation: EntityLifecycleMutation =
    command.kind === 'suspendEntity' || command.kind === 'hideEntity'
      ? {
          kind: command.kind,
          scene: command.target.scene,
          entity: command.target.entity,
          ticks: command.ticks,
        }
      : { kind: command.kind, scene: command.target.scene, entity: command.target.entity }
  const next = applyEntityLifecycleMutation(table ?? {}, mutation)
  return {
    table: next,
    ...(command.kind === 'restoreEntity'
      ? { resetFrameTarget: structuredClone(command.target) }
      : {}),
  }
}
