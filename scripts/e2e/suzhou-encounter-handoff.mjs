import assert from 'node:assert/strict'
import { sha256 } from './browser-journey.mjs'
import { crew } from './story-world-frames.mjs'
import { ambientPose, hasAmbientAction } from './suzhou-city-ambient.mjs'
import { inspectLayers, sceneActors } from './suzhou-world-draws.mjs'

// Only these automatic actors can change an on-screen pose at the chapter's
// control boundaries. Their full clocks are audited by the scene checks.
// A change here also needs its own command or animation advance before paint.
const moving = {
  s032: ['e547', 'e549'],
  s034: ['e580'],
  s038: ['e626'],
  s041: ['e682'],
  s044: ['e715', 'e716', 'e719'],
}

function handoff(row) {
  assert(row.lit && !row.fading && !row.effects.battle && !row.cinematic)
  assert(!row.slots.length && !row.marks.length && !row.dialogueWait, 'ink across control handoff')
  const { scene, map, camera, ambience, partyLayer, cover, coverOwners } = row.world
  assert(row.cast.some((actor) => actor.id === 'party'))
  // Frame-resource IDs are local to an observer. inspectDraws verifies
  // those resources against the source sprites before comparing either end.
  return {
    scene,
    map,
    camera,
    ambience,
    partyLayer,
    effects: row.effects,
    cover: sha256(JSON.stringify([cover, coverOwners])),
    cast: row.cast.map(({ id, asset, position, facing, frame, rect, drawOrder }) => [
      id,
      asset,
      position,
      facing,
      frame,
      rect,
      drawOrder,
    ]),
  }
}

function project(pose, scene, actions, game) {
  const [id, sprite, position, facing, frame] = pose
  let xy = position,
    index = frame
  for (const c of actions) {
    if (game) {
      if (c.phase !== 'auto-step' || id !== `e${c.actor}`) continue
      assert.deepEqual(
        [c.before.position, c.before.frame, c.before.facing],
        [xy, index, facing],
        id,
      )
      assert.equal(c.after.facing, facing)
      xy = c.after.position
      index = c.after.frame
    } else if (scene === 's032') {
      const cmd = c.occurrence?.command.command
      if (c.phase !== 'leaf-completed' || cmd?.target?.entity !== id) continue
      assert.deepEqual(
        [c.occurrence.timing, c.occurrence.self.entity, cmd.target.scene],
        ['auto', 'e547', scene],
      )
      if (cmd.kind === 'setEntityFrame') index = cmd.frame
      else if (cmd.kind === 'nudgeEntity') xy = [xy[0] + cmd.dx, xy[1] + cmd.dy]
      else if (cmd.kind === 'setEntityFacing') assert.equal(cmd.facing, facing)
    } else if (c.phase === 'action-advance-end' && c.entity === id) {
      assert.deepEqual(
        [c.state.source, c.state.binding.sprite, c.failed],
        ['automatic', `sprite-${sprite}`, false],
      )
      const step = c.state.stepIndex
      index = hasAmbientAction(id) ? ambientPose(id, step) : step
    }
  }
  return [id, sprite, xy, facing, index]
}

function compare(before, after, row, actions, game, actors) {
  const { cast: prior, ...world } = before
  const { cast, ...now } = after
  const key = `chapter handoff ${row.id}`
  assert.deepEqual(now, world, key)
  const animated = moving[now.scene]
  if (!animated) return assert.deepEqual(cast, prior, key)
  // A challenger can move through the queue. Verify the actual new depth
  // order and foot placement, preserving identity across a changed index.
  inspectLayers(row, actors, game)
  const actual = new Map(cast.map((p) => [p[0], p]))
  assert.equal(actual.size, prior.length, key)
  assert.equal(cast.length, prior.length, key)
  for (const pose of prior) {
    const id = pose[0]
    const next = actual.get(id)
    assert(next, `missing ${id} in ${key}`)
    if (crew(id) || !animated.includes(id))
      assert.deepEqual(next.slice(0, 6), pose.slice(0, 6), key)
    else
      assert.deepEqual(next.slice(0, 5), project(pose, now.scene, actions, game), `${id} in ${key}`)
  }
}

// The route's standing marker can be later than the first composite. Also
// keep any submissions between the semantic end and the native frame park.
// 'inspected' is the full interval already joined to the independent draw tap.
export function verifySuzhouHandoff(inspected, report, story, previous, source) {
  const { start, end } = report.markers
  const first = inspected[0]
  assert.equal(first.id, previous ? 0 : start.frameId)
  assert.equal(inspected.at(-1).id, first.id + inspected.length - 1)
  const head = previous ? inspected.slice(0, start.frameId + 1) : []
  const tail = inspected.slice(end.frameId - first.id)
  assert.equal(tail[0].id, end.frameId)
  if (previous) assert.equal(head.at(-1).id, start.frameId)
  const actors = source.scenes ? sceneActors(source.scenes) : null
  const frames = []
  function verify(rows, prior) {
    let lower = -1
    for (const row of rows) {
      const pass = story.worldRenders.findLast((e) => e.atMs <= row.atMs)
      const next = handoff(row)
      assert.equal(pass?.scene, next.scene)
      assert(pass.order >= lower)
      const actions =
        prior && moving[next.scene]
          ? story.causes.filter(
              (e) =>
                e.order > lower &&
                e.order < pass.order &&
                e.scene === pass.scene &&
                e.sceneVisit === pass.sceneVisit,
            )
          : []
      if (prior)
        compare(prior, next, row, actions, report.engine === 'game', actors?.get(next.scene))
      frames.push({
        frame: row.id,
        render: pass.renderId,
        tick: pass.tick,
        digest: sha256(JSON.stringify(next)),
      })
      prior = next
      lower = pass.order
    }
    return prior
  }
  if (previous) verify(head, previous)
  const last = verify(tail)
  return { handoff: last, ...(previous && { entry: handoff(first) }), handoffFrames: frames }
}
