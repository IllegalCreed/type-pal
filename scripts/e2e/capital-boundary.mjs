import assert from 'node:assert/strict'
import { gardenBoundary, manorWaveBoundary, mobileBoundary } from './capital-garden-boundary.mjs'
import { capitalResidents, resident } from './capital-residents.mjs'
import { actorRenderPasses } from './native-actor-passes.mjs'
import { displayRows } from './story-world-frames.mjs'
import { caveStage } from './suzhou-cave-stage.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { verifyStreetReceipts } from './suzhou-street-receipts.mjs'
import { renderPasses, sceneActors } from './suzhou-world-draws.mjs'

// L36140 runs at both docks. The quay boat uses a page animation in
// Reforge and the city mooring runs its own VM. Audit the native clock
// before projecting a change of frame; all geometry stays comparable.
function mooring(rows, report, story, source, inspected) {
  const scene = rows[0].world.scene
  const id = scene === 's111' ? 'e2072' : 'e1800'
  if (!rows.some((q) => q.cast.some((a) => a.id === id))) return []
  const game = report.engine === 'game'
  const actor = sceneActors(source.scenes).get(scene).get(id)
  assert.equal(actor.autoLabel, 'L_36140')
  const pass = renderPasses(story)
  // On a resumed page the input marker can be the very first paint.
  // Require the full dock clock, including that paint and subsequent
  // advances, without inventing a tick at the handoff.
  const dock =
    scene === 's111'
      ? inspected.filter((q) => q.world?.scene === scene && q.painted && !q.effects.held)
      : rows
  for (const row of rows) assert(dock.includes(row))
  const views = dock.map((row) => ({ row, pass: pass(row) }))
  const start = suzhouEntry(story, game).payload
  const advances = !game && scene === 's111' ? verifyStreetReceipts(story) : undefined
  resident({ game, scene, story, start, commands: source.commands, advances }, id, actor, [], views)
  return rows.map((row) => {
    const boat = row.cast.find((a) => a.id === id)
    assert(boat && boat.asset === 196 && [0, 1].includes(boat.frame))
    return [row.id, new Map([[id, boat.frame]])]
  })
}

function diningRoom(rows, report, story, source) {
  const game = report.engine === 'game'
  const actors = sceneActors(source.scenes)
  const stage = caveStage(
    { ...source, game, report, story },
    story,
    [rows],
    actors,
    () => undefined,
  )
  const original = JSON.stringify(suzhouEntry(story, game).payload)
  const [clerk] = capitalResidents({ r: report, story, original }, source, [stage], actors)
  assert.equal(clerk.id, 'e2223')
  return mobileBoundary(rows, report, story, { ...stage, sources: actors }, ['e2223'])
}

// L17487 returns Caiyi to L35636. If Game parked before that automatic
// turn, prove the resumed native update before comparing the two draws.
function bedsideTurn(first, story) {
  const { payload, previousTrace, previousPresentation, startTick } = suzhouEntry(story, true)
  const actor = payload.gs.npcs.find((a) => a.id === 2207)
  const prior = displayRows(previousPresentation)
    .at(-1)
    .cast.find((a) => a.id === 'e2207')
  assert.equal(actor.facing, prior.facing)
  if (prior.facing === 'left') return []
  assert.deepEqual(
    [actor.x, actor.y, actor.spriteNum, actor.autoLabel, actor.autoCursor.ip, actor.facing],
    [912, 568, 23, 'L_35636', 35636, 'down'],
  )
  const resume = previousTrace.causes.findLast((c) => c.phase === 'command' && c.ip === 17487)
  assert.deepEqual(
    [resume.scene, resume.tick, resume.channel, resume.command.opcode, resume.command.operands],
    ['s124', startTick, 'trigger', 36, [2208, 35636, 0]],
  )
  const render = story.worldRenders[0]
  assert(render.atMs <= first.atMs && render.scene === 's124')
  const steps = story.causes.filter(
    (c) => c.phase === 'auto-step' && c.actor === 2207 && c.order < render.order,
  )
  assert.equal(steps.length, 1)
  const [step] = steps
  const command = story.causes.find(
    (c) => c.phase === 'command' && c.occurrence?.id === step.occurrence.id,
  )
  assert(Number.isSafeInteger(step.autoCallId))
  assert(command.order < step.order && command.autoCallId === step.autoCallId)
  for (const c of [command, step])
    assert.deepEqual(
      [c.tick, c.scene, c.sceneVisit, c.actor],
      [startTick + 1, 's124', render.sceneVisit, 2207],
    )
  assert.deepEqual(
    [command.channel, command.ip, command.command.opcode, command.command.operands],
    ['auto', 35636, 15, [1, 0, 0]],
  )
  const standing = { idle: 0, frame: 0, position: [912, 568], layout: 3, autoFrames: 12 }
  assert.deepEqual(step.before, { ...standing, ip: 35636, facing: 'down' })
  assert.deepEqual(step.after, { ...standing, ip: 35637, facing: 'left' })
  const pending = new Set(
    story.worldRenders.filter((r) => r.atMs <= first.atMs).map((r) => r.renderId),
  )
  const current = first.cast.find((a) => a.id === prior.id)
  for (const [id, e] of actorRenderPasses(story)) {
    if (e.id !== prior.id || !pending.has(id)) continue
    const s = e.state
    assert.deepEqual(
      [s.drawStatus, s.position, s.assetId, s.facing, s.frame, s.geometry.worldRect],
      ['drawn', prior.position, 23, 'left', 3, current.rect],
    )
    pending.delete(id)
  }
  assert.equal(pending.size, 0)
  assert.deepEqual([prior.frame, current.facing, current.frame], [0, 'left', 3])
  // Only direction, pose and its sprite rectangle change. Keep the new
  // position, asset, draw slot, covers, camera and every other actor.
  const cast = first.cast.map((a) =>
    a === current ? { ...a, facing: prior.facing, frame: prior.frame, rect: prior.rect } : a,
  )
  return [[first.id, { frames: new Map(), beforeArrival: () => ({ ...first, cast }) }]]
}

export function capitalBoundary(head, report, story, source, _pool, tail, inspected) {
  const project = (rows) => {
    switch (rows[0].world.scene) {
      case 's124':
        return rows === head && report.fragment === '103' && report.engine === 'game'
          ? bedsideTurn(rows[0], story)
          : []
      case 's108':
        return gardenBoundary(rows, report, story, source, rows === head)
      case 's119':
        return manorWaveBoundary(rows, report, story)
      case 's127':
        return diningRoom(rows, report, story, source)
      case 's100':
      case 's111':
        return mooring(rows, report, story, source, inspected)
      default:
        return []
    }
  }
  return new Map([...project(head), ...project(tail)])
}
