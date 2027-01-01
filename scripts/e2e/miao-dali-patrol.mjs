import assert from 'node:assert/strict'
import { checkPassageChase } from './baihe-passage-hunt.mjs'
import { batches, tombRank, tombSidestep } from './baihe-tomb-chase.mjs'
import { caveBeats } from './suzhou-cave-party.mjs'
import { renderPasses, sceneActors } from './suzhou-world-draws.mjs'

// The strip for sprite 460 has two frames despite lacking directional
// rows. Sprite 471 uses four frames per direction and resets at L41109.
function patrolClock(source, trace, game, fights) {
  return {
    ...source,
    trace,
    game,
    fights,
    stripFrames: new Map([[460, 2]]),
    scriptTicks: game ? batches(trace, true) : caveBeats(trace, false, fights),
    scriptedObjects: true,
  }
}

export function checkLavaPatrols(src, trace, game, fights, rooms, actors, active, changed) {
  const scene = src.spec.start.scene
  const passes = new Map(rooms.flat().map(({ row, pass }) => [row.id, pass]))
  const births = new Map()
  for (const [id, edges] of changed) {
    const event = edges.find((q) => q.before && !q.before.visible && q.state.visible)
    if (event) births.set(id, event)
  }
  const proof = checkPassageChase(
    {
      ...patrolClock(src, trace, game, fights),
      births,
      detour: game ? undefined : tombSidestep,
      rank: game ? undefined : tombRank,
    },
    rooms,
    actors,
    (id, row) => active(id, row, passes.get(row.id)),
  )
  const { beats, tracks } = proof[scene]
  return { beats, hunts: Object.entries(tracks).map(([id, points]) => [id, points.length]) }
}

// Some patrols remain on screen outside their pursuit radius when a leg
// ends. Their gait still advances. Replay the dormant script up to each
// submitted pose, and project only its frame in the handoff comparison.
export function parkedPatrols(rows, report, trace, source, claims) {
  const visible = new Set(
    rows.flatMap((q) => q.cast.filter((a) => a.id.startsWith('e')).map((a) => a.id)),
  )
  if (!visible.size) return
  const scene = rows[0].world.scene
  const actors = new Map(
    [...sceneActors(source.scenes).get(scene)].filter(([id, a]) => visible.has(id) && a.autoLabel),
  )
  if (!actors.size) return
  const game = report.engine === 'game'
  const next = renderPasses(trace)
  const room = rows.map((row) => ({ row, pass: next(row) }))
  const { sceneVisit } = room[0].pass
  const locks = new Set(
    trace.events
      .filter(
        (e) =>
          e.kind === 'control' &&
          e.source === 'commit:hostile-ownership' &&
          !e.state &&
          e.sceneVisit === sceneVisit,
      )
      .map((e) => e.order),
  )
  const preempt = game
    ? []
    : trace.causes
        .filter(
          (q) => q.phase === 'cadence' && q.sceneVisit === sceneVisit && locks.has(q.order + 1),
        )
        .map((q) => ({ visit: sceneVisit, tick: q.after.tick, preempt: true }))
  const { tracks } = checkPassageChase(
    {
      ...patrolClock(source, trace, game, preempt),
      onChasePose(frame, id, pose) {
        claims.get(frame)?.frames.set(id, pose)
      },
    },
    [room],
    new Map([[scene, actors]]),
    () => true,
  )[scene]
  for (const [id, path] of Object.entries(tracks))
    assert.equal(path.length, 0, `${id} moving at handoff`)
}
