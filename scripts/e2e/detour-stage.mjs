import assert from 'node:assert/strict'
import { compact, foot, hasInk, sprite } from './story-world-frames.mjs'
import { caveBattles } from './suzhou-cave-returns.mjs'
import { caveTransfers, explicitDissolves } from './suzhou-cave-stage.mjs'
import { sceneActors } from './suzhou-world-draws.mjs'
import { towerStages } from './tower-world.mjs'

export function detourDoors(spec) {
  const doors = spec.rows.filter((row) => row.how === 'touch')
  const sceneOrder = [spec.start.scene, ...doors.map((t) => t.end.scene)]
  const ports = doors.map((t) => [t.ip + 1, foot(t.foot.position)])
  if (spec.exit) {
    sceneOrder.push(spec.end.scene)
    ports.push([22656, foot(spec.start.position)])
  }
  assert.deepEqual(new Set(sceneOrder), new Set(Object.keys(spec.maps)))
  return { ports, sceneOrder }
}

// Only the first interruption uses the 72-step dissolve. The second
// redraws immediately. Both dismissals restore the folded book.
function scholar(ctx, src, dialogue) {
  const { r, rows } = ctx,
    { spec } = src
  const layer = rows.filter((q) => !q.effects.battle && q.effects.dither != null)
  if (spec.fragment !== '139-reading') {
    assert.equal(layer.length, 0)
    return
  }
  const head = layer[0],
    game = r.engine === 'game'
  const tail = game ? layer.at(-1) : explicitDissolves(ctx, [layer], 720)[0]
  assert(head && head.id + layer.length - 1 === layer.at(-1).id)
  assert.equal(head.effects.dither, 0)
  assert(head.atMs >= dialogue.searches[0].at && tail.id < dialogue.pages[0].frame)
  if (game) assert(tail.effects.dither >= 69 && tail.effects.dither <= 72)
  assert(Math.abs(tail.atMs - head.atMs - 720) < 85)
  for (const [i, q] of layer.entries()) {
    assert(q.lit && !q.fading && !q.backdropBlack && !hasInk(q))
    assert.deepEqual([q.world.scene, sprite(q).position], ['s154', foot(spec.end.position)])
    if (i) assert(q.effects.dither >= layer[i - 1].effects.dither)
    if (game) assert.equal(q.effects.caller, 23809)
  }
  const visible = rows.filter((q) => q.lit && q.world.scene === 's154' && sprite(q, 'e2493'))
  const pose = (q) => sprite(q, 'e2493').frame
  assert.deepEqual(compact(visible.map(pose)), [0, 1, 0, 1, 0])
  const at = (frame) => pose(visible.find((q) => q.id === frame))
  assert.deepEqual(
    dialogue.pages.map((p) => at(p.frame)),
    [1, 1, 0, 0],
  )
  assert.deepEqual(
    dialogue.searches.map((p) => at(p.origin)),
    [0, 0, 0, 0],
  )
  return { first: head.id, last: tail.id, elapsed: tail.atMs - head.atMs }
}
export function detourStage(ctx, src, battle, dialogue) {
  const { r, story, rows, recording } = ctx
  const game = r.engine === 'game'
  const { hidden, fights } = caveBattles(
    { game, story, report: r },
    rows,
    recording.events,
    sceneActors(src.scenes),
  )
  assert.deepEqual(
    fights.map((f) => f.id),
    battle.fights.map((f) => f.id),
  )
  const field = rows.filter((q) => !hidden.has(q))
  const { fades, masked } = caveTransfers(
    { commands: src.commands, game },
    field,
    src.sceneOrder,
    src.ports,
  )
  for (const q of field) if (q.black || q.fading) assert(masked.has(q))
  const dissolve = scholar(ctx, src, dialogue)
  return {
    ...towerStages(ctx, src, battle, dialogue),
    fades,
    dissolve,
    returns: fights.map(({ actor, ...rest }) => ({ owner: actor.id, ...rest })),
  }
}
