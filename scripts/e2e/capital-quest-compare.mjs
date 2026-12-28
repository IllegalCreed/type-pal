import assert from 'node:assert/strict'
import { compareSide, inspectScene } from './baihe-side-evidence.mjs'
import { butterflies, corridorCast, gardenCast } from './capital-garden.mjs'
import { contacts } from './capital-market-evidence.mjs'
import { mother } from './capital-mother.mjs'
import { questInputs, questSource } from './capital-quest-book.mjs'
import { household } from './capital-quest-cast.mjs'
import { guestParty, questCuts, stairs } from './capital-quest-scene.mjs'
import { capitalResidents } from './capital-residents.mjs'
import { streetCast, streetExtras, streetVisible } from './capital-street-cast.mjs'
import { yingying } from './capital-yingying.mjs'
import { money, objectState } from './mountain-dialogue.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { fieldCast } from './yangzhou-field-cast.mjs'

export function guestKit(ctx, first, price) {
  const { r, original, save, story, fresh } = ctx
  const prior = JSON.parse(original)
  const hero = (w, kit, two) => {
    const party = two ? ['lin-yueru', 'li-xiaoyao'] : ['li-xiaoyao']
    const li = heroes(w, party, two ? [2, 0] : [0]).at(-1)
    assert.deepEqual(kit, {
      party,
      money: money(w),
      skills: li.known.toSorted(),
      weapon: li.equipment.weapon,
      inventory: Object.fromEntries(stock(w).map(({ itemId, count }) => [itemId, count])),
    })
    return li
  }
  assert.deepEqual(hero(prior, r.before, first), hero(save, r.after, false))
  assert.deepEqual(r.after, {
    ...r.before,
    party: ['li-xiaoyao'],
    money: r.before.money - price,
  })
  assert.deepEqual([story.final.money, fresh.final.money], [r.after.money, r.after.money])
  return prior
}
function states(ctx, first) {
  const { r, save } = ctx
  const prior = guestKit(ctx, first, first ? 10 : 0)
  // The one-shot entry must leave both the ordinary doorway and
  // the route back downstairs with no pending arrival hook.
  if (r.engine === 'reforge')
    for (const at of [prior, save])
      assert.deepEqual(at.world.script.behaviors.scenes?.s130?.onEnter ?? {}, {})
  const control = [
    [100, 1823, 0, 2, 2],
    [131, 2293, 2, 2, 0],
    [131, 2294, 0, 2, 0],
    [134, 2318, 1, 0, 0],
    [134, 2319, 2, 2, 0],
    [134, 2320, 0, 0, 2],
    [134, 2321, 0, 0, 2],
  ]
  const switches = control.map(([s, id, initial, before, after]) => {
    const actual = [prior, save].map((w) => objectState(w, `s${s}`, id, initial))
    assert.deepEqual(actual, first ? [initial, before] : [before, after], `entity ${id}`)
    return [id, ...actual]
  })
  return { kit: r.after, switches }
}
async function inspect(ctx, source) {
  const { runs, plan, asked, painted, plain } = await questInputs(ctx, source)
  const first = source.spec === yingying,
    game = ctx.r.engine === 'game'
  const estate = ['s108', 's116', 's115', 's118', 's114']
  const emergence = first
    ? ctx.story.causes.find(
        (q) =>
          q.phase === 'command' &&
          (game
            ? q.ip === 17590
            : q.occurrence.command.command?.kind === 'setEntityState' &&
              q.occurrence.command.command.target.entity === 'e2294'),
      )
    : undefined
  const retirement = !first
    ? ctx.story.causes.find(
        (q) =>
          q.phase === 'command' &&
          (game
            ? q.ip === 17695
            : q.occurrence.command.command?.kind === 'setEntityState' &&
              q.occurrence.command.command.target.entity === 'e2293'),
      )
    : undefined
  assert(first ? emergence : retirement)
  const result = inspectScene({ ...ctx, rows: painted }, source, {
    manualPages: plain,
    submissions: ctx.rows,
    interactions: () => runs,
    contacts: contacts(plan),
    track: first ? 52 : 53,
    trackAt: (q) => (estate.includes(q.world.scene) ? 52 : 53),
    musicChanges: first ? [['music-start', 53]] : [],
    lengths: first
      ? [85, 80, 49, 25, 21, 25, 67, 11, 20, 54, 14, 16, 1]
      : [37, 11, 1, 63, 65, 11, 36, 10, 3, 1],
    scenes: first
      ? [...estate, 's100', 's130', 's131', 's134', 's131']
      : ['s131', 's130', 's100', 's130', 's131', 's134'],
    ports: first
      ? [15619, 15627, 15635, 15653, 15661, 15770, 15752, 15811, 15815]
      : [15748, 15755, 15776, 15752, 15811],
    transferLegs: first ? [0, 1, 2, 3, 4, 6, 7, 9, 11] : [0, 1, 4, 5, 6],
    transitions: questCuts,
    active(id, row, pass, i) {
      if (id === 'e2000') return true
      if (id === 'e1823') return !row.cast.some((a) => a.id === 'party-member-1')
      if (id === 'e2293')
        return first || (!i && pass.scene === 's131' && pass.order < retirement.order)
      if (id === 'e2294')
        return first
          ? Boolean(i || pass.order > emergence.order)
          : !i && pass.order < retirement.order
      if (id === 'e2318' || id === 'e2319') return first
      if (id === 'e2320' || id === 'e2321') return !first
      return streetVisible(id)
    },
    special(c, src, views, actors) {
      const extra = new Set([
        ...butterflies,
        'e2150',
        'e2164',
        'e2167',
        ...streetExtras,
        'e1823',
        'e2267',
        'e2277',
        'e2293',
        'e2294',
        'e2318',
        'e2319',
        'e2320',
        'e2321',
      ])
      const audit = fieldCast(views, actors, src, game, extra)
      const residents = capitalResidents(c, src, views, actors)
      const garden = first ? gardenCast(c, src, views, actors) : null
      const hall = first ? corridorCast(c, src, views, actors) : null
      const street = streetCast(c, src, views, actors)
      const path = guestParty(views, first)
      const stairPath = stairs(views[0].rooms)
      const { shared: cast, girl, flash } = household(c, src, views, first)
      const state = states(c, first)
      return {
        shared: { state, path, stairPath, cast },
        audit,
        girl,
        flash,
        garden,
        hall,
        street,
        residents,
        runs,
      }
    },
  })
  result.side.witnesses.push(...asked)
  result.side.witnesses.sort((a, b) => a.frame - b.frame)
  return result
}
export const inspectCapitalYingying = inspect
export const inspectCapitalMother = inspect
export const compareCapitalYingying = async (g, r) =>
  compareSide(g, r, await questSource(yingying), inspect)
export const compareCapitalMother = async (g, r) =>
  compareSide(g, r, await questSource(mother), inspect)
