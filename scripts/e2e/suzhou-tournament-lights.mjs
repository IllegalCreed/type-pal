import assert from 'node:assert/strict'
import { checkAmbientAction } from './suzhou-city-ambient.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { directions } from './suzhou-world-draws.mjs'

// L_35650..35653 have a distinct entry per light. Game advances only
// on eligible auto batches. Reforge has continuous page animations in
// the east chamber and hall. L_8659 disables the west lights explicitly,
// so those have automatic VM writes, also active during the dialogue.
export function lights(story, passes, source, commands, advances, restored = false) {
  const views = Array.from(passes, ([row, pass]) => ({ row, pass }))
  const scene = views[0].pass.scene
  const ids =
    scene === 's034'
      ? ['e579', 'e580']
      : scene === 's036'
        ? ['e604', 'e605', 'e606']
        : ['e625', 'e626']
  const results = {}
  for (const id of ids) {
    const actor = source.get(id)
    if (advances && scene === 's036') {
      const frames = story.causes.filter(
        (c) =>
          c.phase === 'command' &&
          c.occurrence?.self?.entity === id &&
          c.occurrence.timing === 'auto' &&
          c.occurrence.command.command?.kind === 'setEntityFrame',
      )
      const first = commands[Number(actor.autoLabel.slice(2))].operands[0]
      let count = 0,
        frame = actor.currentFrameNum
      for (const v of views) {
        while (frames[count]?.order < v.pass.order) {
          const event = frames[count]
          frame = ((first - 1 + count) % 3) + 1
          assert.equal(event.occurrence.command.command.frame, frame, `wrong lamp advance ${id}`)
          if (count) assert.equal(event.tick, frames[count - 1].tick + 1, `wrong lamp clock ${id}`)
          count++
        }
        checkPose(v, false, id, [actor.x, actor.y], count ? 0 : actor.direction, frame)
      }
      const control = story.events.filter((e) => e.kind === 'control' && e.scene === scene)
      const entry = control.find((e) => e.state).tick
      const exit = control.findLast((e) => !e.state).tick
      assert.deepEqual(
        [frames[0]?.tick, frames.at(-1)?.tick, count],
        [entry, exit - 1, exit - entry],
        `incomplete west lamp ${id}`,
      )
      results[id] = { commands: count, samples: views.length }
      continue
    }
    if (advances) {
      results[id] = checkAmbientAction(
        story,
        scene,
        id,
        { ...actor, direction: 0 },
        views,
        advances.get(id),
      )
      continue
    }
    const prior = restored ? suzhouEntry(story, true).payload.gs.allEventObjects[actor.id] : actor
    let ip = prior.autoCursor?.ip ?? Number(prior.autoLabel.slice(2))
    let frame = prior.scriptedFrame ?? 0
    let heading = restored ? directions.indexOf(prior.facing) : prior.direction
    const events = story.causes.filter(
      (e) =>
        e.scene === scene && e.phase === 'command' && e.channel === 'auto' && e.actor === actor.id,
    )
    const batches = story.causes.filter((e) => e.scene === scene && e.phase === 'auto-batch-start')
    const updates = events.filter((e) => e.command.op === 'raw')
    assert.deepEqual(
      updates.map((e) => e.tick),
      batches.map((e) => e.tick),
      `wrong light clock ${id}`,
    )
    let count = 0
    for (const view of views) {
      while (events[count]?.order < view.pass.order) {
        const event = events[count++]
        const op = commands[ip]
        assert.deepEqual([event.ip, event.command], [ip, op], `light ${id} at ${event.tick}`)
        if (op.op === 'goto') ip = Number(op.to.slice(2))
        else {
          assert.equal(op.opcode, 0x14)
          frame = op.operands[0]
          heading = 0
          ip++
        }
      }
      checkPose(view, true, id, [actor.x, actor.y], heading, frame)
    }
    assert(count > 0, `frozen light ${id}`)
    results[id] = { commands: count, samples: views.length }
  }
  return results
}
