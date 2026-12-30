import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { beat, poses, walkPoses } from './capital-motion.mjs'
import { forestHealing } from './mountain-aftermath.mjs'
import { confirm, runOrder, travel } from './mountain-dialogue.mjs'
import { gate } from './shushan-gate.mjs'
import { hasInk } from './story-world-frames.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { walkEvents } from './suzhou-city-paths.mjs'
import { compact, leader, pixel } from './suzhou-world-draws.mjs'
import { fieldCast, partyAt } from './yangzhou-field-cast.mjs'

const retired = new Set(['e2517', 'e2519'])
function master(ctx, source, views, actors) {
  const { r, recording, save } = ctx
  const game = r.engine === 'game'
  runOrder(ctx, [
    ['s155', 2518, 22546],
    ['s155', 2520, 22607],
  ])
  const sound = bindBattleSounds(recording.events)
  assert.deepEqual([sound.requests, sound.sounds], [[], []])
  fieldCast(views, actors, source, game, new Set([...retired, 'e2518']))
  const [steps, yard] = views[0].rooms
  // L22562 takes only even Game ticks. The walk keeps its own phase in
  // Reforge. The return trip must finish the remaining half tiles.
  const moves = walkEvents(ctx.story, 'e2518')
  const count = moves.length
  const at = (n) => [1552 + 8 * n, 1336 - 4 * n]
  assert(count === 3 || count === 4)
  for (const [i, v] of moves.entries()) {
    if (game) assert.equal(v.tick % 2, 0)
    assert.equal(v.tick, moves[0].tick + 2 * i)
    assert.deepEqual(pixel(v.state.position, game), at(i + 1))
  }
  const actor = game ? save.gs.allEventObjects[2518] : save.world.script.entityPos.s155.e2518
  assert.deepEqual(
    game ? [actor.x, actor.y] : [actor.col, actor.row],
    game ? at(count) : [132, 35 - count / 2],
  )
  const motion = poses(steps, game, 'e2518', [
    [1552, 1336, 0, 0],
    ...walkPoses(count, 1552, 1336, 8, -4, 2),
  ])
  const blank = steps.find(({ row }) => row.id > r.pages.at(-1).readyFrame && !hasInk(row))
  assert(blank && blank.row.id < motion[1].id, 'clear both portraits before the master moves')
  for (const { row } of steps)
    if (row.id >= blank.row.id) assert(!hasInk(row), 'dialogue reappeared after the warning')
  if (game) {
    const first = blank.pass.tick + (blank.pass.tick % 2 ? 1 : 2)
    assert.equal(moves[0].tick, first)
    assert.equal(count, first === blank.pass.tick + 1 ? 4 : 3)
  }
  beat(motion, 1, count, 200)
  const start = steps.find(({ row }) => leader(row).position[0] > 1488).row
  assert(Math.abs(start.atMs - blank.row.atMs - 500) < 100, 'four beats before the approach')
  assert.deepEqual(
    [yard[0].row.world.camera, leader(yard[0].row).position],
    [
      [416, 1552],
      [576, 1664],
    ],
  )
  if (game) assert.equal(save.gs.allEventObjects[2518].triggerMode, 0)
  else
    assert.deepEqual(save.world.script.behaviors.entities.s155.e2518.triggerActivation, {
      kind: 'disabled',
    })
  const team = heroes(save)
  assert.deepEqual(team, heroes(JSON.parse(ctx.original)))
  return {
    shared: {
      kit: travel(ctx),
      team: forestHealing(team, r.engine),
      path: views.flatMap((v) => v.rooms.map((room) => compact(room, ({ row }) => partyAt(row)))),
    },
    departure: motion.slice(1).map((q) => q.id),
    clear: blank.row.id,
  }
}

export async function compareGate(game, reforge) {
  const source = await sideSource(gate, [[22548, 22558, 's155']])
  // The colour quoted across L22550–55 survives the page break.
  const yellow = ['1b15469e', '7287473f', 'f98d93fd', 'f3c9b62a', '235b30b2']
  for (const g of source.groups) {
    if (g.speaker === '酒剑仙') g.speakerKey = 'name.jiu-jianxian'
    for (const row of g.rows) {
      const suffix = yellow[row.ip - 22551]
      if (!suffix) continue
      row.id = `${row.id}.v-${suffix}`
      assert.equal(source.locale[row.id], `<yellow>${row.text}</yellow>`)
    }
  }
  return compareSide(game, reforge, source, (ctx, src) =>
    inspectScene(ctx, src, {
      inputs: Array(3).fill(['warning', confirm]),
      lengths: [29, 3, ...(ctx.fresh ? [1] : [])],
      contacts: [
        ['s155', 'e2518', [132, 39, 0]],
        ['s155', 'e2520', [132, 36, 0]],
      ],
      track: 69,
      chapterEntry: true,
      ports: [22607],
      transferLegs: [1],
      active: (id) => (retired.has(id) ? false : undefined),
      special: master,
    }),
  )
}
