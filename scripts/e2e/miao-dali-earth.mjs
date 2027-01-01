import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { performance } from './miao-dali-cast.mjs'
import { checkLavaWaves, transferWave } from './miao-dali-wave.mjs'
import { existing, travelKit } from './miao-home-compare.mjs'
import { grid } from './miao-peach-jewel-compare.mjs'
import { foot, sprite } from './story-world-frames.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { caveTransfers } from './suzhou-cave-stage.mjs'

function proof(ctx, src, views, actors, _pages, menu) {
  const previous = JSON.parse(ctx.original)
  const before = travelKit(previous, [4, 0])
  assert.deepEqual(
    [ctx.r.before, ctx.r.after, travelKit(ctx.save, [4, 0])],
    [before, before, before],
  )
  assert.equal(before.inventory[267], 1)
  assert.deepEqual(heroes(previous, before.party, [4, 0]), heroes(ctx.save, before.party, [4, 0]))
  const { requests, sounds } = bindBattleSounds(ctx.recording.events)
  for (const list of [requests, sounds])
    assert.deepEqual(
      list.map((q) => q.asset),
      [45],
    )
  const visible = ctx.rows.find((q) => q.lit && q.world.scene === 's206')
  const [x, y] = foot(src.spec.end.position)
  assert.deepEqual(sprite(visible).position, [x, y])
  assert.deepEqual(sprite(visible, 'party-member-1').position, [x, y - 1])
  const { panels, tracks } = performance(ctx, src, views, actors)
  return { shared: { kit: before, panels }, menu, tracks }
}
export async function compareCaveJewel(spec, game, reforge) {
  const src = await sideSource(spec, [])
  assert.equal(src.commands[29952].op, 'end')
  const door = src.definitions[spec.start.scene].hooks.onTeleport.variants.default.flow.stages[0]
  assert.equal(door.body.length, 1)
  const [load] = door.body
  assert.deepEqual(
    [load.kind, load.scene, src.definitions.s206.entries[load.entryId].pos],
    ['loadScene', 's206', { col: 106, row: 2, height: 0 }],
  )
  return compareSide(game, reforge, src, (ctx, s) => {
    checkLavaWaves(ctx, spec)
    const previous = JSON.parse(ctx.original)
    return inspectScene(ctx, s, {
      lengths: ctx.fresh ? [1] : [],
      ports: [],
      contacts: [],
      track: 83,
      interactions: grid,
      active: (id, row, _p, i) => existing(i ? ctx.save : previous, s, id, row),
      transitions: (cfg, rows, scenes) =>
        caveTransfers(cfg, rows, scenes, [[29024, foot(spec.start.position)]]),
      waveAt: transferWave(ctx, spec),
      special: proof,
    })
  })
}
