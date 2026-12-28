import assert from 'node:assert/strict'
import { compareSide, inspectScene } from './baihe-side-evidence.mjs'
import { aping } from './capital-aping.mjs'
import { marketState } from './capital-market-evidence.mjs'
import { messenger } from './capital-messenger.mjs'
import { capitalResidents } from './capital-residents.mjs'
import { requestPages, requestSource } from './capital-return-pages.mjs'
import { streetCast, streetExtras, streetVisible } from './capital-street-cast.mjs'
import { compact } from './suzhou-world-draws.mjs'
import { fieldCast, partyAt } from './yangzhou-field-cast.mjs'

const stage = {
  scripts: [[20245, 20264, 's100']],
  scenes: ['s100', 's114'],
  ports: [15665],
  lengths: [4, 62],
  calls: [
    ['s100', 1808, 20245],
    ['s100', 1809, 15665],
    ['s114', null, 17192, 'legacy-001'],
  ],
  contacts: [
    ['s100', 'e1808', [65, 33, 0]],
    ['s100', 'e1809', [30, 6, 0]],
  ],
  input: [['summons', 4, 's100']],
}
function departure(save) {
  if (save.gs) {
    const npc = save.gs.allEventObjects[1808]
    assert.deepEqual(
      [npc.sState, npc.triggerMode, npc.triggerResume.ip, npc.autoLabel, npc.autoCursor.ip],
      [2, 2, 20262, 'L_20236', 20238],
    )
  } else {
    const state = save.world.script.behaviors.entities.s100.e1808
    assert.deepEqual(state.triggerActivation, { kind: 'use', value: { on: 'interact', range: 2 } })
    assert.deepEqual(state.trigger.cursor, {
      behavior: 'default',
      at: { kind: 'stage', stage: 'after-checkpoint' },
    })
    assert.deepEqual(state.auto.selection, { kind: 'use', value: 'legacy-001' })
    assert.equal(save.sceneRuntime.s100.entities.e1808.motion.move.to.col, 43)
  }
}
export const apingSource = () => requestSource(aping, stage)
export async function inspectAping(ctx, source) {
  const { r } = ctx,
    game = r.engine === 'game'
  const { painted, plain, runs } = await requestPages(ctx, source)
  return inspectScene({ ...ctx, rows: painted }, source, {
    ...stage,
    manualPages: plain,
    submissions: ctx.rows,
    lengths: [...stage.lengths, ...(ctx.fresh ? [1] : [])],
    transferLegs: [1],
    interactions: () => runs,
    track: 53,
    trackAt: (q) => (q.world.scene === 's114' ? 52 : 53),
    musicChanges: [['music-start', 52]],
    active(id) {
      return id === 'e1808' ? true : streetVisible(id)
    },
    special(c, src, views, actors) {
      fieldCast(views, actors, src, game, new Set(streetExtras))
      const residents = capitalResidents(c, src, views, actors)
      const street = streetCast(c, src, views, actors)
      const summons = messenger(c, src, views)
      assert(summons[0].seen > 0)
      const pose = views.flatMap((v) =>
        v.rooms.map((room) => compact(room, (x) => partyAt(x.row, [7, 2]))),
      )
      const state = marketState(c)
      assert.deepEqual(r.before, r.after)
      departure(c.save)
      return { shared: { pose, state }, street, residents, summons }
    },
  })
}
export const compareAping = async (g, r) => compareSide(g, r, await apingSource(), inspectAping)
