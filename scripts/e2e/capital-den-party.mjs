import assert from 'node:assert/strict'
import { asset, sprite } from './story-world-frames.mjs'
import { caveBeats, clocks } from './suzhou-cave-party.mjs'
import { cycle, settle } from './suzhou-party-clock.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { clippedActor, compact, directions, escort, pixel } from './suzhou-world-draws.mjs'

// Carry the actual save or live handoff through both walks. Only field
// idles may invert the next foot. The scene change preserves that phase.
function entrance({ story, steps }, game, pass) {
  const clock = clocks(story, game, caveBeats(story, game, []))
  const poses = [0]
  const forest = story.worldRenders.find((p) => p.scene === 's139')
  for (const [i, first] of [forest, pass].entries()) {
    const actions = clock.actions(first)
    assert.deepEqual(
      actions.filter((a) => a.move).map((a) => a.order),
      steps.walks[i].map((s) => s.order),
    )
    for (const a of actions) {
      clock.phase = a.move ? (clock.phase + 1) % 4 : settle(clock.phase)
      if (i && a.move) poses.push(clock.phase)
    }
  }
  assert.equal(poses.length, 9)
  return { poses, phase: clock.phase }
}

// L21694, L21776–78 and L21833 each settle on their final step.
// L21779–80 turn the pair to the left before control passes to battle.
function path({ phase, poses }, commands) {
  assert.deepEqual(
    commands.slice(21779, 21781).map((q) => [q.opcode, ...q.operands]),
    [
      [21, 1, 0, 0],
      [21, 1, 0, 1],
    ],
  )
  assert.deepEqual([commands[21802].opcode, ...commands[21802].operands], [117, 1, 3, 0])
  const legs = [
    [21694, 123, 42, 83, 0, 9, 13],
    [21776, 123, 43, 81, 1, 49, 50],
    [21777, 123, 41, 79, 0, 51, 54],
    [21778, 123, 43, 76, 1, 55, 59],
    [21833, 112, 43, 76, 0, 80, 83],
  ]
  for (const [ip, opcode, x, y, h, start, end] of legs) {
    assert.deepEqual([commands[ip].opcode, ...commands[ip].operands], [opcode, x, y, h])
    for (let i = start; i <= end; i++) {
      phase = (phase + 1) % 4
      if (i === end) phase = settle(phase)
      poses[i] = phase
    }
  }
  return poses
}

// Reforge's foot anchor is three pixels lower. At camera [1184,1108]
// only the top two rows of Li's sprite intersect Game's viewport.
// Require a native clipped draw for each actor outside either viewport.
function pair(v, game, after, i, lift, common) {
  const hidden = i >= 60 && i < 79
  const clipped = hidden || i === 40 || (!game && i === 39)
  const { row, pass } = v
  const front = pass.actors.get('party')
  const key = `party at frame ${row.id}`
  const pos = pixel(front.position, game)
  const facing = directions.indexOf(front.facing)
  assert.equal(front.frame, facing * 3 + lift, key)
  const view = checkPose(v, game, 'party', pos, facing, facing * 3 + lift)
  assert.equal(view, !hidden, key)
  if (!view) clippedActor(row, pass, 'party', game)
  const back = row.world.clippedCompanions ?? []
  assert.deepEqual(
    back.map((a) => a.id),
    clipped ? [escort] : [],
    key,
  )
  const actor = sprite(row, escort) ?? back[0]
  if (clipped) clippedActor(row, pass, escort, game)
  const rear = directions.indexOf(actor.facing)
  assert.equal(actor.frame, 3 * rear + lift, key)
  const assets = [asset(front.resourceAssetId ?? front.assetId), asset(actor.asset)]
  assert.deepEqual(assets, after ? [2, 7] : [7, 2], key)
  if (view) assert.equal(sprite(row).asset, assets[0], key)
  if (i >= 13 && i <= 48)
    assert.deepEqual(
      [pos, front.facing, actor.position, actor.facing],
      [[1344, 1328], 'left', [1392, 1352], 'left'],
      key,
    )
  if (i >= 59 && i <= 79)
    assert.deepEqual(
      [pos, front.facing, actor.position, actor.facing],
      [[1392, 1224], 'left', [1344, 1248], 'left'],
      key,
    )
  // Compare the matched steps in a common phase only after proving
  // the submitted frames from the native clock and the scripted stops.
  return {
    positions: [
      [...pos, front.facing],
      [...actor.position, actor.facing],
    ],
    stance: [
      [assets[0], front.frame - lift + common],
      [assets[1], actor.frame - lift + common],
    ],
  }
}

export function denParty(ctx, source, room, order) {
  const game = ctx.r.engine === 'game'
  const phases = path(entrance(ctx, game, room[0].pass), source.commands)
  const expected = path(
    { phase: 0, poses: Array.from({ length: 9 }, (_, i) => i % 4) },
    source.commands,
  )
  const fight = ctx.r.battlePages.at(-1).readyFrame
  let i = 0
  const steps = room.map((v) => {
    if (v.row.id === order[i + 1]?.id) i++
    return pair(v, game, v.row.id > fight, i, cycle[phases[i] ?? 0], cycle[expected[i] ?? 0])
  })
  return {
    exitPhase: phases[83],
    positions: compact(steps, (s) => s.positions),
    stance: compact(steps, (s) => s.stance),
  }
}
