import assert from 'node:assert/strict'
import { hikeSprites, sceneryFrames } from './guiyin-hike-cast.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { directions, leader } from './suzhou-world-draws.mjs'

const strip = (id) => id === 'e3554' || id === 'e3555'
const child = (id) => id === 'e3557' || id === 'e3504'
const gate = [36133, 36136]
const facingAt = (ip, commands) => directions[commands[ip].operands[0]]

// L36132 and L36135 alternate two idle directions. The random branch
// changes the dwell time. Talking to the child can turn it independently
// without changing which branch will run next.
function incomingTurns(events, actor, commands, entry) {
  let cursor = entry?.autoCursor?.ip ?? 36132
  const turns = []
  const ticks = events.filter((e) => e.phase === 'auto-batch-start').map((e) => e.tick)
  const steps = events.filter((e) => e.phase === 'auto-step' && e.actor === actor.id)
  assert.deepEqual(
    steps.map((e) => e.tick),
    ticks,
  )
  for (const q of steps) {
    const ip = q.occurrence.ip
    assert.equal(q.before.ip, cursor)
    assert(ip === cursor || (gate.includes(cursor) && ip === commands[cursor].operands[1]))
    assert.deepEqual(q.occurrence.command, commands[ip])
    cursor = ip === 36138 ? 36132 : ip + 1
    assert.equal(q.after.ip, cursor)
    const look = ip === 36134 || ip === 36137 ? facingAt(ip, commands) : q.before.facing
    assert.equal(q.after.facing, look)
    if (ip === 36134 || ip === 36137) turns.push({ order: q.order, look })
  }
  return turns
}
function authoredTurns(events, id, commands) {
  const turns = []
  let branch
  const calls = events.filter((e) => e.phase === 'command' && e.occurrence?.self?.entity === id)
  const rates = gate.map((ip) => 101 - commands[ip].operands[0])
  for (const q of calls) {
    if (q.occurrence.timing !== 'auto') continue
    const cmd = q.occurrence.command
    const leaf = cmd.command
    if (cmd.kind === 'branch') {
      assert.equal(cmd.cond.kind, 'chance')
      const i = rates.indexOf(cmd.cond.percent)
      assert(i >= 0)
      if (branch != null) assert.equal(i, branch)
      branch = i
    }
    if (leaf?.kind === 'wait') assert.equal(leaf.ms, q.occurrence.path[3] === 9 ? 200 : 100)
    if (leaf?.kind !== 'setEntityFacing') continue
    assert.deepEqual(leaf.target, { entity: id, scene: q.scene })
    if (branch == null) branch = gate.findIndex((ip) => facingAt(ip + 1, commands) === leaf.facing)
    assert(branch >= 0)
    const look = facingAt(gate[branch] + 1, commands)
    assert.equal(leaf.facing, look)
    turns.push({ order: q.order, look })
    branch = 1 - branch
  }
  return turns
}

function watchChild(trace, room, id, actor, game, commands) {
  const { scene } = room[0].pass
  const visits = new Set(room.map((q) => q.pass.sceneVisit))
  const { payload } = suzhouEntry(trace, game)
  const saved = game
    ? payload.gs.allEventObjects[actor.id]
    : payload.sceneRuntime[scene]?.entities[id]
  assert.equal(actor.autoLabel, 'L_36132')
  const events = trace.causes.filter((e) => e.scene === scene && visits.has(e.sceneVisit))
  const turns = game
    ? incomingTurns(events, actor, commands, saved)
    : authoredTurns(events, id, commands)
  for (const run of interactiveRuns(trace, game)) {
    if (!visits.has(run.sceneVisit) || (game ? run.actor !== actor.id : run.self?.entity !== id))
      continue
    const before = room.findLast((q) => q.pass.order < run.order)
    const look = directions[(directions.indexOf(leader(before.row).facing) + 2) % 4]
    const event = game
      ? events.findLast((e) => e.order < run.order && e.phase === 'auto-explore-end')
      : events.find(
          (e) =>
            e.runId === run.runId &&
            e.phase === 'command' &&
            e.occurrence.command.command?.kind === 'faceEntityToParty',
        )
    assert(event, `${id} missing conversation turn`)
    turns.push({ order: event.order, look })
  }
  turns.sort((a, b) => a.order - b.order)
  let i = 0,
    look = saved?.facing ?? directions[actor.direction]
  const poses = []
  for (const view of room) {
    while (turns[i]?.order < view.pass.order) look = turns[i++].look
    const dir = directions.indexOf(look)
    assert(dir >= 0)
    if (
      checkPose(view, game, id, [actor.x, actor.y], dir, dir * actor.nSpriteFrames) &&
      poses.at(-1)?.[1] !== look
    )
      poses.push([view.row.id, look])
  }
  return { turns: turns.length, poses }
}
export function laneClocks(ctx, src, view, actors, trace, game) {
  const proofs = {}
  const streets = view.rooms.filter((r) => r[0].pass.scene === 's208')
  if (streets.length) {
    const config = { game, commands: src.commands, definitions: src.definitions }
    Object.assign(proofs, sceneryFrames(config, streets, trace, actors, hikeSprites(ctx), strip))
  }
  // A return through a shop doorway continues the same saved motion.
  for (const [scene, rooms] of Map.groupBy(view.rooms, (r) => r[0].pass.scene)) {
    for (const [id, actor] of actors.get(scene)) {
      if (!child(id)) continue
      proofs[id] = watchChild(trace, rooms.flat(), id, actor, game, src.commands)
    }
  }
  return proofs
}
