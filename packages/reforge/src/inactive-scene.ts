import type { RuntimeLeafCommand } from './runtime-script-compiler.js'
import { readOwnEntry } from './scene-entity-values.js'
import type { SceneRuntimeState } from './scene-runtime-state.js'

function forgetOwnedMotion(saved: SceneRuntimeState, owner: string): void {
  for (const [id, { motion }] of Object.entries(saved.entities)) {
    if (id === owner || motion.move?.owner === owner || motion.gait?.owner === owner) {
      delete motion.gait
      delete motion.move
    }
  }
}

function forgetOwnedActions(
  saved: SceneRuntimeState,
  owner: string,
  kind: 'selectEntityPage' | 'selectEntityBehavior' | 'hideEntity' | 'removeEntity',
): void {
  for (const action of saved.actions) {
    // Hidden targets can resume tracks from other owners. Removed targets cannot.
    const removed = action.entity === owner && kind === 'removeEntity'
    if (action.entity === owner && kind === 'selectEntityPage') delete action.base
    if (removed || action.override?.owner === owner) delete action.override
    if (action.completed) {
      action.completed = action.completed.filter((track) => !removed && track.owner !== owner)
      if (!action.completed.length) delete action.completed
    }
  }
  saved.actions = saved.actions.filter(
    (action) => action.base || action.override || action.completed?.length,
  )
}

/** A remote commit changes what can resume when we next visit the target scene. */
export function invalidateInactiveEntity(
  saved: SceneRuntimeState,
  id: string,
  command: RuntimeLeafCommand,
  resetFrameEntity: string | undefined,
): void {
  const pose = readOwnEntry(saved.entities, id)
  if (pose && resetFrameEntity === id) delete pose.fixedFrame
  if ((command.kind === 'setEntityPos' || command.kind === 'nudgeEntity') && pose) {
    delete pose.motion.gait
    delete pose.motion.move
  }
  const unavailable = command.kind === 'hideEntity' || command.kind === 'removeEntity'
  if (
    !unavailable &&
    command.kind !== 'selectEntityPage' &&
    !(command.kind === 'selectEntityBehavior' && command.channel === 'auto')
  )
    return

  delete saved.automatic[id]
  forgetOwnedMotion(saved, id)
  saved.chaseClaims = saved.chaseClaims.filter(
    (claim) => claim.owner.entity !== id && !(unavailable && claim.target.entity === id),
  )
  forgetOwnedActions(saved, id, command.kind)
}
