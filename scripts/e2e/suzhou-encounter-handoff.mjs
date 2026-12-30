import assert from 'node:assert/strict'
import { poolBoundaryFrames, waveBeforeFirstComposite } from './baihe-pool-clocks.mjs'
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
  s052: ['e897'],
  s058: ['e946', 'e947', 'e948', 'e949', 'e950', 'e951', 'e952'],
  s159: Array.from({ length: 18 }, (_, i) => `e${2656 + i}`),
}

function handoff(row) {
  assert(row.lit && !row.fading && !row.effects.battle && !row.cinematic)
  assert(!row.slots.length && !row.marks.length && !row.dialogueWait, 'ink across control handoff')
  // A fragment with a film observer records null between frames. Without
  // the observer the key is absent. A movie submission at either end of
  // free control is always a failure, even on two otherwise identical cuts.
  const { film, ...effects } = row.effects
  assert(film == null && !effects.filmWrite, 'film across control handoff')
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
    effects,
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
      if (scene === 's159') {
        const next = (index % 3) + 1
        assert.equal(c.before.ip, 35650 + index)
        assert.deepEqual([c.after.ip, c.after.frame], [35650 + next, next])
      }
      xy = c.after.position
      index = c.after.frame
    } else if (scene === 's052') {
      if (c.phase !== 'command' || c.occurrence?.self?.entity !== id) continue
      const command = c.occurrence.command.command
      assert.equal(c.occurrence.timing, 'auto')
      if (command.kind === 'animEntity') index = (index + 1) % 2
      else assert.equal(command.kind, 'wait')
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
    } else if (scene === 's159' && c.phase === 'action-advance-start' && c.entity === id) {
      // The scene check verifies every start/end pair and its elapsed
      // time. Also bind its incoming phase to the last submitted pose.
      assert.equal(c.state.stepIndex, index, id)
    } else if (c.phase === 'action-advance-end' && c.entity === id) {
      assert.deepEqual(
        [c.state.source, c.state.binding.sprite, c.failed],
        ['automatic', `sprite-${sprite}`, false],
      )
      const step = c.state.stepIndex
      if (scene === 's058' || scene === 's159') {
        assert.equal(c.state.binding.action, 'pal-auto-v1-06f5a00e1f6d5d04')
        assert([1, 2, 3].includes(step))
      }
      index = hasAmbientAction(id) ? ambientPose(id, step) : step
    }
  }
  return [id, sprite, xy, facing, index]
}

function compare(before, after, row, actions, game, actors, hashes, entry, intervening) {
  const entryFrames = entry?.frames ?? entry
  const { cast: prior, ...world } = before
  // The complete current draw was verified independently. Rebuild the
  // preceding queue before the patrol entered and compare its full digest.
  const earlier = entry?.beforeArrival?.(new Set(prior.map(([id]) => id)))
  const { cast, ...now } = earlier ? handoff(earlier) : after
  const key = `chapter handoff ${row.id}`
  if (entryFrames && world.scene === 's059') {
    // The current composition advances only the following phase.
    const [level, phase, advance] = world.effects.fieldMotion.wave
    const wave = now.effects.fieldMotion.wave
    assert(level === 2 && Number.isInteger(phase) && phase >= 0 && phase < 32)
    assert.equal(typeof advance, 'boolean')
    assert.equal(typeof wave[2], 'boolean')
    assert.deepEqual(wave, [level, (phase + Number(advance) + intervening) % 32, wave[2]], key)
    assert.deepEqual(
      now,
      {
        ...world,
        effects: { ...world.effects, fieldMotion: { ...world.effects.fieldMotion, wave } },
      },
      key,
    )
  } else assert.deepEqual(now, world, key)
  if (entryFrames) {
    // The preceding frame and the resumed frame still have to agree on
    // identity, asset, foot, facing, geometry and the entire draw queue.
    const projected = prior.map((p) =>
      entryFrames.has(p[0]) ? p.with(4, entryFrames.get(p[0])) : p,
    )
    return assert.deepEqual(cast, projected, key)
  }
  const animated = moving[now.scene]
  if (!animated) return assert.deepEqual(cast, prior, key)
  if (now.scene === 's159') {
    // The lamps can advance before the first resumed composite. Their
    // positions, footprints and draw slots must remain exactly fixed.
    const expected = prior.map((pose) => {
      if (!animated.includes(pose[0])) return pose
      const next = project(pose, now.scene, actions, game)
      assert.deepEqual(next.slice(0, 4), pose.slice(0, 4), key)
      return pose.with(4, next[4])
    })
    return assert.deepEqual(cast, expected, key)
  }
  // A challenger can move through the queue. Verify the actual new depth
  // order and foot placement, preserving identity across a changed index.
  inspectLayers(row, actors, game, hashes)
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
export function verifySuzhouHandoff(
  inspected,
  report,
  story,
  previous,
  source,
  projectEntryFrames,
) {
  const { start, end } = report.markers
  const first = inspected[0]
  // The Baihe dock records from the first restored paint. Reforge can
  // paint before the initial input marker. Verify that entire prefix too.
  // Only the first Suzhou entry excludes its dock pre-roll in audit().
  const checkHead = previous || report.fragment !== '025'
  assert.equal(first.id, checkHead ? 0 : start.frameId)
  assert.equal(inspected.at(-1).id, first.id + inspected.length - 1)
  const head = checkHead ? inspected.slice(0, start.frameId + 1) : []
  const tail = inspected.slice(end.frameId - first.id)
  assert.equal(tail[0].id, end.frameId)
  if (checkHead) assert.equal(head.at(-1).id, start.frameId)
  const actors = source.scenes ? sceneActors(source.scenes) : null
  const frames = []
  function verify(rows, prior, framesById) {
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
        compare(
          prior,
          next,
          row,
          actions,
          report.engine === 'game',
          actors?.get(next.scene),
          report.hashes,
          framesById?.get(row.id),
          row.id === 0 && next.scene === 's059'
            ? waveBeforeFirstComposite(story, report, row, pass)
            : 0,
        )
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
  const poolRows = [...head, ...tail].filter((row) => row.world?.scene === 's059')
  const pool = poolRows.length
    ? poolBoundaryFrames(poolRows, report, story, source, actors.get('s059'))
    : undefined
  // A parked frame can contain another advance after the end marker.
  // Keep the pool's separate wave clock for its tail as before.
  const framesById = checkHead
    ? projectEntryFrames?.(head, report, story, source, pool, tail, inspected)
    : undefined
  if (checkHead) verify(head, previous, framesById ?? pool)
  const last = verify(tail, undefined, pool ?? framesById)
  return { handoff: last, ...(previous && { entry: handoff(first) }), handoffFrames: frames }
}
