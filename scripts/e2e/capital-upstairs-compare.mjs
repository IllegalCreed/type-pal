import assert from 'node:assert/strict'
import { compareSide, inspectScene } from './baihe-side-evidence.mjs'
import { checkStreet, contacts, streetActive, streetActors } from './capital-market-evidence.mjs'
import { questInputs } from './capital-quest-book.mjs'
import { attendant, hallCast } from './capital-quest-cast.mjs'
import { guestKit } from './capital-quest-compare.mjs'
import { guestParty, questCuts, stairs } from './capital-quest-scene.mjs'
import { capitalResidents, messengerPatrol } from './capital-residents.mjs'
import { streetCast, streetExtras, streetVisible } from './capital-street-cast.mjs'
import { lianSource, snowSource } from './capital-upstairs-book.mjs'
import { farGuest, welcome } from './capital-upstairs-cast.mjs'
import { objectState } from './mountain-dialogue.mjs'
import { actorDraws, fieldCast } from './yangzhou-field-cast.mjs'

function auditSave(ctx, snow) {
  const prior = guestKit(ctx, true, snow ? 2000 : 100)
  const changes = [
    [100, 1823, 0, 2],
    [100, 1808, snow ? 0 : 2, snow ? 0 : 2],
    [100, 1825, snow ? 0 : 2, snow ? 0 : 2],
    [131, 2292, 2, 2],
    [131, 2293, 2, 2],
    [133, 2316, 2, snow ? 0 : 2],
    [132, 2313, 2, 2],
    [133, 2315, 2, 2],
  ]
  for (const [s, n, before, after] of changes) {
    const read = (save) => objectState(save, `s${s}`, n, [1823, 1808, 1825].includes(n) ? 0 : 2)
    assert.deepEqual([read(prior), read(ctx.save)], [before, after], `e${n}`)
  }
  return { kit: ctx.r.after, changes }
}

function host(views, snow) {
  const floors = views.flatMap((v) => v.rooms.filter((r) => r[0].pass.scene === 's131'))
  const right = [864, 896, 'right', 9],
    down = [864, 896, 'down', 0],
    up = [864, 896, 'up', 6]
  const greeting = floors.map((r) => actorDraws(r, 'e2292'))
  assert.deepEqual(greeting, snow ? [[right, down], [down, up], [up]] : [[right]])
  if (!snow)
    for (const v of views)
      assert.deepEqual(actorDraws(v.rooms.at(-1), 'e2313'), [[1136, 1768, 'down', 0]])
  return greeting
}

export async function inspectUpstairs(ctx, source) {
  const snow = ctx.r.fragment === '098-snow',
    game = ctx.r.engine === 'game'
  const { runs, plan, asked, painted, plain } = await questInputs(ctx, source)
  const gone = snow
    ? ctx.story.causes.find(
        (q) =>
          q.phase === 'command' &&
          (game
            ? q.ip === 16046
            : q.occurrence?.command?.command?.kind === 'setEntityState' &&
              q.occurrence.command.command.target?.entity === 'e2316'),
      )
    : undefined
  if (snow) assert(gone)
  const result = inspectScene({ ...ctx, rows: painted }, source, {
    manualPages: plain,
    submissions: ctx.rows,
    heldAfter: snow ? [6] : [],
    interactions: () => runs,
    contacts: contacts(plan),
    track: 53,
    trackAt: (q) => (q.world.scene === 's132' ? 66 : 53),
    musicChanges: snow ? [] : [['music-start', 66]],
    lengths: snow ? [90, 11, 2, 2, 15, 26, 1] : [29, 11, 45, 1, 1],
    scenes: snow ? ['s100', 's130', 's131', 's133', 's131'] : ['s100', 's130', 's131', 's132'],
    ports: snow ? [15770, 15752, 15957, 15871] : [15770, 15752, 15883],
    transferLegs: snow ? [0, 1, 2, 4] : [0, 1, 2],
    transitions: questCuts,
    active(id, row, pass) {
      if (id === 'e1823') return !row.cast.some((a) => a.id === 'party-member-1')
      if (id === 'e2316') return pass.order < gone.order
      if (!snow && id === 'e1808') return true
      return snow ? streetActive(id) : streetVisible(id)
    },
    special(c, src, views, actors, pages) {
      const extra = new Set([
        ...streetActors,
        ...(!snow ? streetExtras : []),
        'e1805',
        'e1806',
        'e1807',
        'e1823',
        'e2267',
        'e2277',
        'e2293',
        'e2292',
        'e2315',
        'e2316',
        'e2309',
      ])
      const audit = fieldCast(views, actors, src, game, extra)
      const street = checkStreet(views[0].rooms[0], actors, game)
      const beggars = snow ? null : streetCast(c, src, views, actors)
      const residents = capitalResidents(c, src, views, actors)
      const girl = attendant(c, src, views, false)
      const servant = snow ? null : messengerPatrol(c, src, views, actors)
      const path = guestParty(views, true),
        stairPath = stairs(views[0].rooms)
      const { outside, dance, flash } = hallCast(views, src, game, true)
      const greeting = host(views, snow)
      const state = auditSave(c, snow)
      if (!snow) farGuest(c, src, views)
      const guest = snow ? welcome(views[0].rooms, src, game, pages, c.story) : null
      return {
        shared: { path, stairPath, outside, dance, greeting, state, guest },
        audit,
        street,
        beggars,
        residents,
        girl,
        servant,
        flash,
        runs,
      }
    },
  })
  result.side.witnesses.push(...asked)
  result.side.witnesses.sort((a, b) => a.frame - b.frame)
  return result
}
export const compareCapitalSnow = async (g, r) =>
  compareSide(g, r, await snowSource(), inspectUpstairs)
export const compareCapitalLian = async (g, r) =>
  compareSide(g, r, await lianSource(), inspectUpstairs)
