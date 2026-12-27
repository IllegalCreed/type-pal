import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { fieldSounds } from './mountain-audio.mjs'
import { confirm, objectState, runOrder, travel } from './mountain-dialogue.mjs'
import { compact } from './suzhou-world-draws.mjs'
import { innTrack } from './yangzhou-descent.mjs'
import { actorDraws, partyAt } from './yangzhou-field-cast.mjs'
import { pearl, upperPassage } from './yangzhou-pearl.mjs'

const paths = (views) =>
  views.flatMap((v) => v.rooms.map((room) => compact(room, ({ row }) => partyAt(row))))
function post(ctx, source, views) {
  const { spec, commands } = source
  const upper = spec === upperPassage
  runOrder(ctx, [
    ['s103', 1910, 21552],
    ...(upper ? [['s103', 1910, 21558, 'default', 'legacy-002']] : []),
    ['s103', upper ? 1906 : 1905, upper ? 21410 : 21402],
    ['s104', null, 21565],
  ])
  assert.deepEqual(
    [commands[21556].itemId, commands[21556].op, commands[21552].operands],
    [262, 'giveItem', [1910, 0, 2]],
  )
  const before = JSON.parse(ctx.original)
  for (const w of [before, ctx.save]) {
    assert.equal(objectState(w, 's103', 1908, 1), 0)
    for (let n = 1909; n <= 1917; n++) assert.equal(objectState(w, 's103', n, 0), 2)
  }
  const stages = actorDraws(views[0].rooms[0], 'e1909')
  assert.deepEqual(stages, [
    [816, 888, 'down', 1],
    [816, 888, 'down', 2],
  ])
  if (ctx.save.gs) {
    const actor = ctx.save.gs.allEventObjects
    assert.deepEqual([actor[1909].scriptedFrame, actor[1910].triggerResume?.ip], [2, 21558])
    assert.deepEqual([ctx.save.gs.wNumBattleMusic, ctx.save.gs.wNumBattleField], [37, 37])
  } else {
    const trigger = ctx.save.world.script.behaviors.entities.s103.e1910.trigger
    assert.deepEqual(trigger.cursor.at, { kind: 'stage', stage: 'legacy-002' })
  }
  const state = travel(ctx, 0, '262')
  return { ambient: fieldSounds(ctx, source), shared: { state, stages, party: paths(views) } }
}
async function compare(spec, g, r) {
  const source = await sideSource(
    spec,
    spec.visits.map((v) => [v.first, v.last, v.scene]),
  )
  const upper = spec === upperPassage
  return compareSide(g, r, source, (ctx, src) =>
    inspectScene(ctx, src, {
      inputs: spec.visits.flatMap((v) => [
        ['venom-pearl', 'ask e1910'],
        [v.id, confirm],
      ]),
      lengths: [4, upper ? 13 : 11, ...(ctx.fresh ? [1] : [])],
      contacts: [
        ...spec.visits.map(() => ['s103', 'e1910', [82, 29, 0]]),
        ['s103', upper ? 'e1906' : 'e1905', upper ? [74, 24, 0] : [74, 30, 0]],
      ],
      track: 82,
      ports: [upper ? 21410 : 21402],
      transferLegs: [1],
      active: (id) => (id === 'e1909' ? true : id === 'e1908' ? false : undefined),
      special: post,
    }),
  )
}
export const comparePearl = (g, r) => compare(pearl, g, r)
export const compareUpperPassage = (g, r) => compare(upperPassage, g, r)

export async function compareInnTrack(g, r) {
  const source = await sideSource(innTrack, [])
  return compareSide(g, r, source, (ctx, src) =>
    inspectScene(ctx, src, {
      inputs: [],
      lengths: [80, ...(ctx.fresh ? [1] : [])],
      contacts: [],
      track: 12,
      ports: [],
      active: () => undefined,
      special(ctx, _source, views) {
        runOrder(ctx, [])
        const party = paths(views)
        assert.equal(party[0].length, 81)
        assert.deepEqual(party[0].at(-1)[0], [880, 1064, 'left'])
        for (let id = 1971; id <= 1989; id++) assert.equal(objectState(ctx.save, 's106', id, 0), 0)
        return { shared: { party, state: travel(ctx) } }
      },
    }),
  )
}
