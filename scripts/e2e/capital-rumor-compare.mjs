import assert from 'node:assert/strict'
import { compareSide, inspectScene } from './baihe-side-evidence.mjs'
import { butterflies, corridorCast, gardenCast } from './capital-garden.mjs'
import { estateWalk } from './capital-hall.mjs'
import { marketState } from './capital-market-evidence.mjs'
import { messenger } from './capital-messenger.mjs'
import { capitalResidents } from './capital-residents.mjs'
import { requestPages, requestSource } from './capital-return-pages.mjs'
import { rumor } from './capital-rumor.mjs'
import { streetCast, streetExtras, streetVisible } from './capital-street-cast.mjs'
import { objectState } from './mountain-dialogue.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { fieldCast } from './yangzhou-field-cast.mjs'
export const outward = [
  ['s108', 1997, 15619],
  ['s116', 2149, 15627],
  ['s115', 2135, 15635],
  ['s118', null, 17327, 'default', 'legacy-002'],
  ['s118', 2162, 15653],
  ['s114', null, 17192, 'legacy-001'],
  ['s114', 2123, 15661],
  ['s100', null, 17886, 'default', 'legacy-002'],
]
export const outside = [
  ['s108', 'e1997', [138, 96, 0]],
  ['s116', 'e2149', [168, 57, 0]],
  ['s115', 'e2135', [92, 27, 0]],
  ['s118', 'e2162', [77, 7, 0]],
  ['s114', 'e2123', [128, 26, 0]],
]
export const estateScenes = ['s108', 's116', 's115', 's118', 's114', 's100']
const stage = {
  answers: { 17723: { yes: true } },
  scripts: [[17723, 17784, 's100']],
  scenes: estateScenes,
  ports: outside.map(([scene, id]) => outward.find((t) => t[0] === scene && `e${t[1]}` === id)[2]),
  lengths: [85, 80, 49, 25, 21, 65],
  prompts: [17725, 17740],
  calls: [...outward, ['s100', 1825, 17723]],
  contacts: [...outside, ['s100', 'e1825', [69, 33, 0]]],
  input: [
    ['beggar', 0, 's100', 1825, 'give-alms'],
    ['secret', 2, 's100', null, 'buy-secret'],
    ['gossip', 10, 's100'],
  ],
}
export const rumorSource = () => requestSource(rumor, stage)
export async function inspectRumor(ctx, source) {
  const { r, story } = ctx,
    game = r.engine === 'game'
  const { painted, plain, asked, runs } = await requestPages(ctx, source)
  const show = story.causes.findLast(
    (c) =>
      c.phase === 'command' &&
      (game
        ? c.ip === 17742
        : c.occurrence?.command?.command?.target?.entity === 'e1808' &&
          c.occurrence.command.command.kind === 'setEntityState'),
  )
  assert(show)
  const result = inspectScene({ ...ctx, rows: painted }, source, {
    ...stage,
    manualPages: plain,
    submissions: ctx.rows,
    lengths: [...stage.lengths, ...(ctx.fresh ? [1] : [])],
    transferLegs: [0, 1, 2, 3, 4],
    interactions: () => runs,
    track: 52,
    trackAt: (q) => (q.world.scene === 's100' ? 53 : 52),
    musicChanges: [['music-start', 53]],
    active(id, _row, pass, i) {
      if (id === 'e2000') return true
      if (id === 'e1808') return Boolean(i || pass.order > show.order)
      return streetVisible(id)
    },
    special(c, src, views, actors, _pages) {
      const extra = new Set([...butterflies, 'e2150', 'e2164', 'e2167', ...streetExtras])
      fieldCast(views, actors, src, game, extra)
      const residents = capitalResidents(c, src, views, actors)
      const garden = gardenCast(c, src, views, actors)
      const hall = corridorCast(c, src, views, actors)
      const pose = views.flatMap((v) => v.rooms.map((room) => estateWalk(c, src, room)))
      for (const q of views[0].rooms[0]) checkPose(q, game, 'e2000', [800, 1408], 3, 9)
      const street = streetCast(c, src, views, actors)
      const summons = messenger(c, src, views)
      const state = marketState(c)
      const start = JSON.parse(c.original),
        save = c.save
      const [prev, after] = [start, save].map((w) => objectState(w, 's100', 1808, 0))
      assert.deepEqual([prev, after], [0, 2])
      assert.deepEqual(r.after, { ...r.before, money: Math.floor(r.before.money / 2) })
      if (game) {
        assert.equal(save.gs.sceneOnEnterOverride['119'], 18261)
        assert.equal(save.gs.npcs.find((a) => a.id === 1825).triggerResume.ip, 17785)
      } else {
        const { scenes, entities } = save.world.script.behaviors
        assert.deepEqual(scenes.s118.onEnter.selection, { kind: 'use', value: 'legacy-001' })
        assert.deepEqual(entities.s100.e1825.trigger.cursor, {
          behavior: 'default',
          at: { kind: 'stage', stage: 'legacy-002' },
        })
      }
      return { shared: { pose, state }, garden, hall, street, residents, asked, summons }
    },
  })
  for (const p of asked) result.side.witnesses.push({ id: `question-${p.ids[0]}`, frame: p.frame })
  result.side.witnesses.sort((a, b) => a.frame - b.frame)
  return result
}
export const compareRumor = async (g, r) => compareSide(g, r, await rumorSource(), inspectRumor)
