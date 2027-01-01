import assert from 'node:assert/strict'
import { readLongEvidenceArtifact } from './long-evidence.mjs'

export const eavesOwners = { s085: 'e1623', s087: 'e1645', s086: 'e1634' }
export const mountainOwners = { s102: 1881, s101: 1848, s103: 1907, s104: 1928 }

export const forestOwners = {
  s176: 'e2930',
  s179: 'e2956',
  s185: 'e3110',
  s186: 'e3137',
  s192: 'e3305',
}

function owner(scene) {
  return (
    forestOwners[scene] ??
    eavesOwners[scene] ??
    (mountainOwners[scene] && `e${mountainOwners[scene]}`)
  )
}

// Run IDs span same-page handoffs, whereas sceneVisit restarts with each
// trace. Resolve in execution order so a later start cannot explain an
// earlier sound. Retain only the identity of a live environmental task.
export function ambientTasks(story, previous) {
  const active = new Map(previous)
  const callers = new Map()
  for (const q of story.causes) {
    const { runId, runnerId, activityId, author, scene } = q
    if (q.phase === 'run-started') {
      assert(!active.has(runId), 'ambient run ID reused while active')
      if (author?.channel !== 'auto' || !owner(scene) || author.entity !== owner(scene)) continue
      const { sceneSession } = author
      assert([runId, runnerId, activityId].every(Number.isInteger) && sceneSession)
      assert.deepEqual(
        [author.scene, author.kind, author.behavior, q.lifecycle.sceneSession],
        [scene, 'entity-behavior', 'default', sceneSession],
      )
      active.set(runId, { scene, entity: author.entity, sceneSession, runnerId, activityId })
    } else if (q.phase === 'run-ended') {
      active.delete(runId)
    } else if (q.phase === 'command' && q.occurrence?.command?.command?.kind === 'playSound') {
      callers.set(q, active.get(runId))
    }
  }
  return {
    active,
    verify(q, entity) {
      const caller = callers.get(q)
      assert(caller, 'ambient sound without live run')
      assert.deepEqual(caller, {
        scene: q.scene,
        entity,
        sceneSession: q.lifecycle.sceneSession,
        runnerId: q.runnerId,
        activityId: q.activityId,
      })
      assert.equal(q.occurrence.timing, 'auto')
      // A shared sound script with self:none must still have a live entity caller.
      if (forestOwners[q.scene]) {
        assert.deepEqual(q.occurrence.path.slice(0, 3), [
          'ambient',
          0,
          'call:environment-sound-varied',
        ])
        assert.equal(q.occurrence.self, null)
      } else assert.deepEqual(q.occurrence.self, { scene: q.scene, entity })
    },
  }
}

// Called only for a passed same-document predecessor. The comparison
// receipt stays immutable, and a standalone restore never receives this map.
export async function carryAmbience(directory, report, previous) {
  if (!owner(report.endWorld.scene)) return
  const { value, binding } = await readLongEvidenceArtifact(directory, report.contextTraces[0])
  assert.equal(binding.status, 'verified')
  const { active } = ambientTasks(value, previous)
  for (const [id, task] of active) if (task.scene !== report.endWorld.scene) active.delete(id)
  return active
}
