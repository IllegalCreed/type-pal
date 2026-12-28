import assert from 'node:assert/strict'
import { compareSide, inspectScene } from './baihe-side-evidence.mjs'
import { capitalResidents } from './capital-residents.mjs'
import { requestPages, requestSource } from './capital-return-pages.mjs'
import { sleepActors, sleepEffects } from './capital-sleep-effects.mjs'
import { chamberSteps } from './capital-stairs.mjs'
import { streetCast, streetExtras, streetVisible } from './capital-street-cast.mjs'
import { supplies } from './capital-supplies.mjs'
import { forestHealing } from './mountain-aftermath.mjs'
import { money } from './mountain-dialogue.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { caveTransfers } from './suzhou-cave-stage.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { compact } from './suzhou-world-draws.mjs'
import { fieldCast, partyAt } from './yangzhou-field-cast.mjs'

const stage = {
  scripts: [
    [19985, 19989, 's119'],
    [19990, 19993, 's119'],
    [19994, 20011, 's119'],
    [20874, 20879, 's119'],
    [20881, 20885, 's119'],
  ],
  ports: [15665, 15657, 15644],
  repeats: { 15643: [3] },
  calls: [
    ['s100', 1809, 15665],
    ['s114', null, 19792, 'legacy-002'],
    ['s114', 2122, 15657],
    ['s118', null, 19792, 'legacy-002'],
    ['s118', 2161, 15643],
    ['s119', null, 19792, 'legacy-002'],
    ['s119', 2185, 19985],
    ['s119', 2185, 19990, 'default', 'legacy-002'],
    ['s119', 2185, 19994, 'default', 'legacy-003'],
    ['s119', 2186, 20874],
    ['s119', 2187, 20881],
  ],
  contacts: [
    ['s100', 'e1809', [30, 6, 0]],
    ['s114', 'e2122', [105, 27, 0]],
    ['s118', 'e2161', [57, -7, 0]],
    ['s119', 'e2185', [56, 18, 0]],
    ['s119', 'e2185', [53, 20, 0]],
    ['s119', 'e2185', [53, 20, 0]],
    ['s119', 'e2186', [65, 33, 0]],
    ['s119', 'e2187', [53, 17, 0]],
  ],
  sounds: [78, 78],
  input: [
    ['aunts-bed', 1, 's119'],
    ['wake-aunt', 1, 's119', 2185],
    ['aunt-still-asleep', 4, 's119', 2185],
    ['incense-and-candles', 0, 's119', 2186],
    ['paper-charm', 0, 's119', 2187],
  ],
}
export async function suppliesSource() {
  const src = await requestSource(supplies, stage)
  // The touch and the two searches are separate script invocations.
  for (const g of src.ordered) {
    const [first] = stage.scripts.find(([a, b]) => g.rows[0].ip >= a && g.rows.at(-1).ip <= b)
    g.visit = first
  }
  return src
}

export function collectOfferings({ r, original, save }) {
  const collecting = r.fragment === '115'
  const read = (w, kit, solo) => {
    const team = solo ? heroes(w, ['li-xiaoyao'], [0]) : heroes(w)
    const [li] = team
    assert.deepEqual(kit, {
      party: team.map((t) => t.id),
      money: money(w),
      skills: li.known.toSorted(),
      weapon: li.equipment.weapon,
      inventory: Object.fromEntries(stock(w).map(({ itemId, count }) => [itemId, count])),
    })
    return team
  }
  const before = read(JSON.parse(original), r.before, false)
  assert.deepEqual(read(save, r.after, !collecting), collecting ? before : before.slice(0, 1))
  const expected = structuredClone(r.before)
  if (!collecting) expected.party.pop()
  for (const id of collecting ? [81, 82, 83] : [81, 82, 83, 86]) {
    const count = (expected.inventory[id] ?? 0) + (collecting ? 1 : -1)
    assert(count >= 0)
    if (count) expected.inventory[id] = count
    else delete expected.inventory[id]
  }
  assert.deepEqual(r.after, expected)
  return { kit: r.after, team: forestHealing(before, r.engine) }
}
const required = ['e2186', 'e2187']
export function chestCast(views, game, at) {
  const openings = []
  for (const [i, v] of views.entries()) {
    for (const room of v.rooms) {
      if (room[0].row.world.scene !== 's119') continue
      for (const [j, id] of required.entries()) {
        const q = room.filter((x) => x.row.cast.some((a) => a.id === id && a.frame === 1))
        const first = q[0]?.row
        if (!i && at) {
          assert(first && first.id <= at[j].frame)
          openings.push(first.id)
        }
        for (const x of room) {
          const opened = !at || i || x.row.id >= first.id
          checkPose(x, game, id, j ? [560, 552] : [496, 776], 0, Number(opened))
        }
      }
    }
  }
  return openings
}
export const sleepingCast = new Set([
  ...streetExtras,
  ...sleepActors,
  ...required,
  'e1815',
  'e1834',
  'e1835',
  'e1836',
  'e1837',
  'e1838',
])
export function sleepingRoom(watch) {
  return (id, ...args) => watch.active(id, ...args) ?? streetVisible(id)
}
export async function inspectSupplies(ctx, source) {
  const { timed, plain, runs } = await requestPages(ctx, source)
  const watch = sleepEffects(ctx, source)
  const game = ctx.r.engine === 'game'
  const result = inspectScene(ctx, source, {
    ...stage,
    transitions: (opts, rows, scenes, ports) => {
      const [ip, at] = ports[2]
      assert.deepEqual([ip, at], [15645, [1024, 400]])
      ports[2] = [ip, [1120, 304]]
      return caveTransfers(opts, rows, scenes, ports)
    },
    manualPages: plain,
    lengths: [11, 20, 37, 12, 5, 27, 30, ...(ctx.fresh ? [1] : [])],
    interactions: () => runs,
    track: 53,
    trackAt: (q) => (q.world.scene === 's100' ? 53 : 32),
    musicChanges: [['music-start', 32]],
    waveAt: watch.waveAt,
    active: sleepingRoom(watch),
    special(c, src, views, actors) {
      const stairs = chamberSteps(views[0], true)
      const fixed = fieldCast(views, actors, src, game, sleepingCast)
      const residents = capitalResidents(c, src, views, actors)
      const street = streetCast(c, src, views, actors)
      const effects = watch.audit(views, actors)
      const opened = chestCast(views, game, timed)
      for (const x of views[0].rooms[0]) checkPose(x, game, 'e1838', [336, 392], 2, 2)
      const pose = views.flatMap((v) => v.rooms.map((room) => compact(room, (x) => partyAt(x.row))))
      return {
        shared: { stairs, pose, ...collectOfferings(ctx), timed: timed.map((t) => t.ids) },
        timed,
        fixed,
        residents,
        street,
        effects,
        opened,
      }
    },
  })
  for (const p of timed) result.side.witnesses.push({ id: `notice-${p.ids[0]}`, frame: p.frame })
  result.side.witnesses.sort((a, b) => a.frame - b.frame)
  return result
}
export const compareSupplies = async (g, r) =>
  compareSide(g, r, await suppliesSource(), inspectSupplies)
