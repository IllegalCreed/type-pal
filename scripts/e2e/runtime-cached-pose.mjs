import assert from 'node:assert/strict'

// Foreground pose commands may create a pose in an unvisited scene.
// refreshRuntimeProjection can also invalidate fields of an existing pose.
export function cachedPoseCommands() {
  const pendingPoses = new Map()
  function observe(event) {
    const command = event.occurrence?.command?.command
    if (!command?.target?.scene || command.target.scene === event.scene) return
    const writesPose =
      event.occurrence.timing !== 'auto' &&
      ['setEntityFacing', 'setEntityFrame'].includes(command.kind)
    if (!writesPose && command.kind !== 'setEntityPos' && command.kind !== 'restoreEntity') return
    const identity = `${event.runId}/${event.occurrence.id}`
    if (event.phase === 'command') {
      assert(!pendingPoses.has(identity), 'cached pose command repeated')
      pendingPoses.set(identity, event)
    }
    if (event.phase === 'leaf-completed') {
      const writer = pendingPoses.get(identity)
      assert(
        writer &&
          writer.scene === event.scene &&
          writer.sceneVisit === event.sceneVisit &&
          writer.runnerId === event.runnerId &&
          writer.order < event.order,
        'cached pose lacks its actual command',
      )
      assert.deepEqual(
        event.occurrence,
        writer.occurrence,
        'cached pose command changed before completion',
      )
      pendingPoses.delete(identity)
      return { writer, command, writesPose }
    }
  }
  function verifyComplete() {
    assert(!pendingPoses.size, 'cached pose command lacks its actual completion')
  }
  return { observe, verifyComplete }
}

export function applyCachedPose(saved, command) {
  const id = command.target.entity
  // Only copy the addressed pose. An authored ID can also be a property
  // inherited by every ordinary JavaScript object.
  const present = Object.hasOwn(saved.entities, id)
  const pose = present ? structuredClone(saved.entities[id]) : { motion: {} }
  if (command.kind === 'setEntityPos') {
    if (!present) return saved
    delete pose.motion.move
    delete pose.motion.gait
  } else if (command.kind === 'restoreEntity') {
    if (!present) return saved
    delete pose.fixedFrame
  } else if (command.kind === 'setEntityFacing') pose.facing = command.facing
  else {
    assert.equal(command.kind, 'setEntityFrame', 'unknown cached pose command')
    pose.fixedFrame = command.frame
    pose.motion.explicitAnimation = command.frame
    delete pose.motion.gait
  }
  return { ...saved, entities: { ...saved.entities, [id]: pose } }
}
