import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { existing, travelKit } from './miao-home-compare.mjs'
import { notice, objectState, runOrder } from './mountain-dialogue.mjs'
import { actorStage, checkProgram } from './shushan-pillar-script.mjs'
import { addStock } from './shushan-pillar-visits.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { compact } from './suzhou-world-draws.mjs'
import { partyAt } from './yangzhou-field-cast.mjs'

const paths = {
  2914: [51],
  2887: [28, 16, 5, 20],
  2888: [62, 16, 5, 5, 4, 1, 22],
  2889: [42, 16, 1, 3, 9, 23],
  2890: [82, 14, 3, 8, 15, 9, 5, 4, 14],
  2891: [60, 14, 1, 2, 6, 19],
}
export function housePlan(source) {
  const { spec, groups, commands } = source
  assert.equal(groups.length, spec.visits.length)
  for (const [i, v] of spec.visits.entries()) {
    const { scene, owner, first, item, text } = v
    const q = groups[i].rows[0]
    const actor = source.scenes[scene].eventObjects.find((a) => a.id === owner)
    assert.deepEqual(
      [actor.spriteNum, actor.triggerLabel, q.text, q.ip],
      [0, `L_${first}`, text, first + 2],
    )
    assert.deepEqual(commands[first].operands, [78, 0, 0])
    assert.deepEqual(commands[first + 3], {
      op: 'giveItem',
      itemId: item,
      count: 0,
      _item: text.slice(2),
    })
    assert.deepEqual(commands[first + 4].operands, [65535, 0, 0])
    const stage = actorStage(source, [scene, owner, first])
    const cue = {
      identity: { kind: 'narration' },
      slot: 'narration',
      rows: [{ text: q.id }],
      autoAdvance: 1400,
    }
    assert.deepEqual(stage.body, [
      { kind: 'playSound', asset: 'sound.pal.078' },
      { kind: 'dialog', cue },
      { kind: 'giveItem', itemId: String(item) },
      { kind: 'setEntityState', target: { scene, entity: `e${owner}` }, state: 0 },
    ])
  }
}
// The same text may appear two or three times. Partition at the
// delivered search key so one pickup cannot certify its neighbours.
function notices(ctx, source) {
  const { rows, steps, recording } = ctx
  const actions = [...steps.delivered]
    .filter(([a]) => a.phase !== 'terminal-save')
    .map(([, k]) => k.atMs)
  assert.equal(actions.length, source.groups.length)
  const cues = bindBattleSounds(recording.events)
  for (const events of [cues.requests, cues.sounds])
    assert.deepEqual(
      events.map((e) => e.asset),
      actions.map(() => 78),
    )
  return source.groups.map((g, i) => {
    const start = actions[i],
      end = actions[i + 1] ?? Infinity
    const window = rows.filter((r) => r.atMs >= start && r.atMs < end)
    const page = notice({ ...ctx, rows: window }, g)
    const clear = window.find((r) => r.id === page.clear)
    const emitted = cues.requests[i].atMs,
      sounded = cues.sounds[i].atMs
    assert(start <= emitted && emitted <= sounded && sounded < clear.atMs)
    return page
  })
}
function review(ctx, source, views) {
  const { spec } = source
  const { program } = spec.home
  const runs = runOrder(ctx, program)
  checkProgram(ctx, source, runs, program)
  const prior = JSON.parse(ctx.original)
  const roles = [0, 4]
  const start = travelKit(prior, roles)
  let kit = start
  assert.deepEqual(ctx.r.before, start)
  assert.equal(ctx.r.searches.length, spec.visits.length)
  for (const [i, v] of spec.visits.entries()) {
    const { scene, owner } = v
    const actor = source.scenes[scene].eventObjects.find((a) => a.id === owner)
    assert(actor.sState > 0)
    assert.deepEqual(
      [prior, ctx.save].map((w) => objectState(w, scene, owner, actor.sState)),
      [actor.sState, 0],
    )
    const after = addStock(kit, [v])
    assert.deepEqual(ctx.r.searches[i], { owner, before: kit, after })
    kit = after
  }
  assert.deepEqual([ctx.r.after, travelKit(ctx.save, roles)], [kit, kit])
  assert.deepEqual(heroes(ctx.save, start.party, roles), heroes(prior, start.party, roles))
  const path = views.flatMap((view) =>
    view.rooms.map((room) =>
      compact(room, ({ row }) => [
        partyAt(row, [2, 5]),
        row.cast
          .filter((a) => a.id.startsWith('e'))
          .map((a) => [a.id, a.asset, ...a.position, a.facing, a.frame]),
      ]),
    ),
  )
  return { shared: { path, kit }, searches: ctx.r.searches }
}
export async function compareHouse(spec, game, reforge) {
  const source = await sideSource(
    spec,
    spec.visits.map((v) => [v.first, v.last, v.scene]),
  )
  housePlan(source)
  const { program, ports } = spec.home
  const lengths = paths[program[0][1]]
  const contacts = program
    .filter(([, owner]) => owner)
    .map(([scene, owner], i) => [
      scene,
      `e${owner}`,
      fixedRoutePlan('reforge', spec.walks[i]).steps.at(-1).to,
    ])
  return compareSide(game, reforge, source, (ctx, src) => {
    const prior = JSON.parse(ctx.original)
    return inspectScene(ctx, src, {
      lengths: [...lengths, ...(ctx.fresh ? [1] : [])],
      contacts,
      ports,
      transferLegs: [0, lengths.length - 1],
      inputs: spec.visits.map((v) => [v.id, `ask e${v.owner}`]),
      timedNotices: notices,
      scenes: ports.length ? ['s175', 's191', 's175'] : ['s175'],
      track: 56,
      active: (id, row, _p, i) => existing(i ? ctx.save : prior, src, id, row),
      special: review,
    })
  })
}
