import assert from 'node:assert/strict'
import { compareSide, inspectScene } from './baihe-side-evidence.mjs'
import { butterflies, gardenCast } from './capital-garden.mjs'
import { rescue } from './capital-rescue.mjs'
import { inspectBank } from './capital-rescue-cast.mjs'
import { capitalResidents } from './capital-residents.mjs'
import { requestPages, requestSource } from './capital-return-pages.mjs'
import { estateScenes, outside } from './capital-rumor-compare.mjs'
import { sleepActors, sleepEffects } from './capital-sleep-effects.mjs'
import { streetCast, streetExtras, streetVisible } from './capital-street-cast.mjs'
import { forestHealing } from './mountain-aftermath.mjs'
import { money } from './mountain-dialogue.mjs'
import { cameraAt } from './story-world-frames.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { destination } from './suzhou-city-paths.mjs'
import { inspectCurtain } from './suzhou-curtain.mjs'
import { blackoutWindows, compact } from './suzhou-world-draws.mjs'
import { fieldCast, partyAt } from './yangzhou-field-cast.mjs'

const stage = {
  answers: { 20360: { yes: true } },
  scripts: [[20360, 20519, 's100']],
  scenes: estateScenes,
  ports: [15619, 15627, 15635, 15653, 15661],
  prompts: [20363],
  heldAfter: [2],
  calls: [
    ['s108', 1997, 15619],
    ['s116', null, 19792, 'legacy-001'],
    ['s116', 2149, 15627],
    ['s115', null, 19792, 'legacy-001'],
    ['s115', 2135, 15635],
    ['s118', null, 19792, 'legacy-002'],
    ['s118', 2162, 15653],
    ['s114', null, 19792, 'legacy-002'],
    ['s114', 2123, 15661],
    ['s100', null, 17886, 'default', 'legacy-002'],
    ['s100', 1837, 20360],
  ],
  contacts: [...outside, ['s100', 'e1837', [38, 15, 0]]],
  input: [
    ['inspect-river', 0, 's100', 1837, 'pull-ashore'],
    ['reunion', 26, 's100'],
  ],
}
export const rescueSource = () => requestSource(rescue, stage)
function riverCuts({ game, commands }, rows, scenes, ports) {
  const cuts = blackoutWindows(rows),
    masked = new Set()
  assert.equal(cuts.length, 6)
  const fades = cuts.map((cut, i) => {
    const same = i === 5
    const [ip, point] = same ? [20377, [368, 424]] : ports[i]
    assert.equal(commands[ip].opcode, 70)
    if (same) assert.equal(commands[20369].opcode, 80)
    else {
      assert.equal(commands[ip - 1].sceneId, Number(scenes[i + 1].slice(1)) + 1)
      assert.equal(commands[ip + 1].opcode, 80)
    }
    return inspectCurtain({
      game,
      rows,
      cut,
      ip,
      masked,
      scenes: [scenes[i], same ? scenes[i] : scenes[i + 1]],
      hold: same,
      departing: cameraAt(point),
      incoming: cameraAt(destination(commands[ip].operands)),
    })
  })
  return { fades, masked }
}
function order(ctx) {
  const { r, save, fresh, original, story } = ctx
  const inspect = (w, kit, swapped) => {
    const ids = ['li-xiaoyao', 'lin-yueru']
    if (!swapped) ids.reverse()
    const team = heroes(w, ids, swapped ? [0, 2] : [2, 0])
    if (!swapped) team.reverse()
    const [li] = team
    assert.deepEqual(kit, {
      party: ids,
      money: money(w),
      skills: li.known.toSorted(),
      weapon: li.equipment.weapon,
      inventory: Object.fromEntries(stock(w).map(({ itemId, count }) => [itemId, count])),
    })
    return team
  }
  const team = inspect(JSON.parse(original), r.before, false)
  assert.deepEqual(inspect(save, r.after, true), team)
  assert.deepEqual(r.after, { ...r.before, party: ['li-xiaoyao', 'lin-yueru'] })
  assert.equal(story.final.money, r.after.money)
  if (fresh) assert.equal(fresh.final.money, r.after.money)
  return { kit: r.after, team: forestHealing(team, r.engine) }
}
export async function inspectRescue(ctx, source) {
  const { painted, plain, asked, runs } = await requestPages(ctx, source)
  const watching = sleepEffects(ctx, source)
  const game = ctx.r.engine === 'game'
  const result = inspectScene({ ...ctx, rows: painted }, source, {
    ...stage,
    heldAfter: [1],
    manualPages: plain,
    submissions: ctx.rows,
    lengths: [91, 80, 49, 25, 21, 14, ...(ctx.fresh ? [1] : [])],
    track: 32,
    trackAt: (q) => (q.world.scene === 's100' ? 53 : 32),
    musicChanges: [['music-start', 53]],
    waveAt: watching.waveAt,
    transitions: riverCuts,
    interactions: () => runs,
    active(id, ...args) {
      return watching.active(id, ...args) ?? streetVisible(id)
    },
    special(c, src, views, actors, pages) {
      const excluded = new Set([
        ...butterflies,
        ...streetExtras,
        ...sleepActors,
        'e1815',
        'e1834',
        'e1835',
        'e1836',
        'e1837',
        'e1838',
      ])
      const audit = fieldCast(views, actors, src, game, excluded)
      const residents = capitalResidents(c, src, views, actors)
      const garden = gardenCast(c, src, views, actors)
      const street = streetCast(c, src, views, actors)
      const effects = watching.audit(views, actors)
      const state = order(c)
      const at = blackoutWindows(c.rows).at(-1).end
      const path = views.map((view, i) =>
        view.rooms.map((room) =>
          compact(room, ({ row }) => partyAt(row, i || row.id > c.rows[at].id ? [2, 7] : [7, 2])),
        ),
      )
      const bank = inspectBank(c, src, views, pages)
      return {
        shared: { path, state, bank },
        audit,
        garden,
        street,
        effects,
        residents,
        runs,
        asked,
      }
    },
  })
  for (const p of asked) result.side.witnesses.push({ id: `question-${p.ids[0]}`, frame: p.frame })
  result.side.witnesses.sort((a, b) => a.frame - b.frame)
  return result
}
export const compareRescue = async (g, r) => compareSide(g, r, await rescueSource(), inspectRescue)
