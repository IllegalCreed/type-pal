import assert from 'node:assert/strict'
import { stripGame } from './baihe-pool-clocks.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { verifyStreetReceipts } from './suzhou-street-receipts.mjs'
import { pageFrames } from './suzhou-xiaohui-entrance.mjs'

const scene = 's156'

// Each ripple runs at 10 Hz from its own phase. Free world beats and
// unpaused action time can differ between engines or after a restore.
// Prove each clock and submitted frame before comparing the origins.
export function bridgeRipples(config, trace, room) {
  const { game, commands } = config
  const cave = config.definitions[scene]
  const original = config.scenes[scene].eventObjects.filter((a) => a.spriteNum === 272)
  assert.equal(original.length, 55)
  assert.deepEqual([commands[35627].opcode, commands[35628].to], [0x87, 'L_35627'])
  const records = trace.causes.filter((c) => c.scene === scene)
  const batches = records.filter((q) => q.phase === 'auto-batch-start').map((q) => q.tick)
  const updates = Map.groupBy(
    records.filter((q) => q.phase === 'auto-step'),
    (q) => q.actor,
  )
  const actions = game ? null : verifyStreetReceipts(trace)
  const entry = suzhouEntry(trace, game).payload
  const phases = new Map()
  let draws = 0
  for (const actor of original) {
    const id = `e${actor.id}`
    const origin = actor.currentFrameNum
    assert.deepEqual([actor.autoLabel, actor.direction, actor.nSpriteFrames], ['L_35627', 0, 0])
    const current = game
      ? stripGame(
          actor,
          entry.gs.allEventObjects[actor.id],
          updates.get(actor.id) ?? [],
          batches,
          commands,
        )
      : pageFrames({ ...config, cave }, trace, actions, id, actor, 24, scene, origin)
    for (const view of room) {
      const frame = current(view.pass)
      if (checkPose(view, game, id, [actor.x, actor.y], 0, frame)) {
        const paint = view.row.cast.find((q) => q.id === id)
        assert.equal(paint.asset, actor.spriteNum)
        draws++
      }
    }
    phases.set(id, origin)
  }
  return { phases, draws }
}
