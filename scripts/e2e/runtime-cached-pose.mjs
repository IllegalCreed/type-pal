import assert from 'node:assert/strict'

// executeProjectScriptEffect writes these two foreground commands to the
// destination cache. Both scene and page restoration must see that same edit.
export function cachedPoseCommands() {
  const pendingPoses = new Map()
  function observe(event) {
    const command = event.occurrence?.command?.command
    const poseWrite =
      event.occurrence?.timing !== 'auto' &&
      ['setEntityFacing', 'setEntityFrame'].includes(command?.kind) &&
      command.target?.scene &&
      command.target.scene !== event.scene
    if (!poseWrite) return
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
      return { writer, command }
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
  const pose = Object.hasOwn(saved.entities, id)
    ? structuredClone(saved.entities[id])
    : { motion: {} }
  if (command.kind === 'setEntityFacing') pose.facing = command.facing
  else {
    pose.fixedFrame = command.frame
    pose.motion.explicitAnimation = command.frame
    delete pose.motion.gait
  }
  return { ...saved, entities: { ...saved.entities, [id]: pose } }
}
