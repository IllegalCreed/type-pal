// Run each branch from the named engine's verified parent. The two longer
// state changes reuse the normal story driver with the alternate predecessor.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fieldLeg } from './baihe-bridges-route.mjs'
import { encounterFiles } from './capital-encounter.mjs'
import { askActor } from './capital-parcel.mjs'
import { treasureTours } from './chest-tours.mjs'
import { fromSegment, watchTrail } from './guiyin-hike.mjs'
import { askThinkingGhost, formation, runTower, tower, tracks } from './shushan-tower.mjs'
import { observeSideStoryUi } from './side-stories/choices.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { crossEncounters, unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
import { battles, fightsFor, spriteFiles } from './tower-fights.mjs'
import { itemVisits, itemWitness, useFromMenu } from './tower-items-use.mjs'
import { branches, byName, ranges } from './tower-routes.mjs'
import { decision } from './yangzhou-fee.mjs'
import { waitNotice } from './yangzhou-scholar.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const raw = JSON.parse(readFileSync('data/extracted/events/all.json')).segments[0].commands
const face = { L: 'left', R: 'right', D: 'down', U: 'up' }
const shift = { L: [-1, 0], R: [1, 0], D: [0, 1], U: [0, -1] }
const getScene = (p) => Number(p.scene.slice(1))
const ask = (first, last, stage = 'initial', pages = 1) => ({ first, last, pages, stage })
const search = (row, ...replies) => ({ ...row, replies })
const bank = {}
function nameOf(fragment) {
  const id = `tower-${fragment}`
  return { name: id, fragment, entry: 'shushan-detours', endEvent: `after-${id}` }
}
function arrive(id, moves, start, owner, ip, x, y, how = 'ask', after, turn) {
  const foot = point(start.scene, x, y, face[moves.split(' ').at(-1)[0]])
  return {
    id,
    moves,
    start,
    owner,
    ip,
    how,
    foot,
    end: after ?? { ...foot, facing: turn ?? foot.facing },
    turn,
  }
}
function detour(previous, fragment, rows, key) {
  const { name, endEvent } = nameOf(fragment)
  const end = rows.at(-1).end
  const legs = [],
    visits = []
  const scenes = new Set()
  let position = previous.end
  for (const [i, row] of rows.entries()) {
    const { id, moves, start, owner, foot, how, turn } = row
    assert.deepEqual(start, position, id)
    const stop = how === 'touch' ? row.end : foot
    scenes.add(getScene(start))
    scenes.add(getScene(stop))
    legs.push([id, moves, stop.position, owner, stop.scene, 'ready', row.end])
    for (const [j, reply] of (row.replies ?? []).entries()) {
      visits.push({
        id: `${id}-${j + 1}`,
        leg: i,
        scene: foot.scene,
        at: { ...foot, facing: turn ?? foot.facing },
        owner,
        ...reply,
      })
    }
    position = row.end
  }
  const [x, y] = shift[key]
  const step = [`${key}1`, [end.position[0] + x, end.position[1] + y], face[key]]
  const spec = branch(previous, {
    fragment,
    name,
    endEvent,
    track: tracks[getScene(previous.end)],
    ranges: ranges.filter(([s]) => scenes.has(s)),
    legs,
    visits,
    end,
    step,
  })
  const eligible = Object.values(battles).filter((b) => scenes.has(b.row[0]))
  const fights = eligible.length
    ? fightsFor(
        [...new Set(eligible.map((b) => b.row[0]))],
        eligible.map((b) => b.row[1]),
      )
    : { roles: formation, gameParty: [0, 2], encounters: [], field: {} }
  assert(!bank[fragment])
  bank[fragment] = {
    ...spec,
    ...nameOf(fragment),
    parent: previous.fragment,
    rows,
    fights,
    pages: visits.reduce((n, v) => n + v.pages, 0),
    battlePages: 0,
    extraSources: [...encounterFiles, ...spriteFiles(fights.encounters)],
  }
  return bank[fragment]
}

function resume(previous, fragment, base, moves) {
  const copy = {
    ...base,
    ...nameOf(fragment),
    parent: previous.fragment,
    main: base.fragment,
    readStart: fromSegment(previous),
    start: previous.end,
    startEvent: previous.endEvent,
  }
  assert(!bank[fragment])
  if (moves) {
    assert.equal(base.walks.length, 1)
    const [{ id, completion, scene, pressurePlate }] = base.walks
    assert.equal(scene, previous.end.scene)
    const leg = fieldLeg(
      id,
      previous.end.position,
      moves,
      completion.position,
      completion.mode,
      scene,
      completion.scene,
    )
    if (pressurePlate) leg.pressurePlate = true
    copy.walks = [leg]
  } else assert.deepEqual(base.start, previous.end)
  bank[fragment] = copy
  return copy
}

detour(tower[125], '125-return', branches.repeatPermit, 'U')
detour(tower[126], '126-return', branches.firstPass, 'R')
detour(tower[127], '127-return', branches.secondPass, 'R')
const beforeSword = tower[132]
const stairs = byName['leave-waner']
detour(
  beforeSword,
  '132-pass',
  [
    {
      ...stairs,
      id: 'pass-skeleton',
      start: beforeSword.end,
      moves: stairs.moves.replace(/^D19/u, 'D20'),
    },
  ],
  'R',
)
detour(
  tower[133],
  '133-remains',
  [search(branches.skeleton[0], ask(23499, 23502, 'legacy-002'))],
  'R',
)
detour(tower[135], '135-sealed', [search(branches.sealed[0], ask(23294, 23296))], 'R')
// The alternative path reaches e2427 from [45,25], beyond the three
// blockers. Its final key differs from the usual east-to-west approach.
detour(
  tower[135],
  '135-passage',
  [
    arrive(
      'northern-passage',
      'R29 D27 R6 U30 L48 D50',
      tower[135].end,
      2427,
      22429,
      45,
      25,
      'touch',
      point('s154', 132, 41, 'down'),
    ),
  ],
  'U',
)
const urn = arrive('decline-urn', 'D1', tower[136].end, 2433, 23512, 117, 62)
const no = { ...ask(23512, 23518), decline: true }
const declined = detour(tower[136], '136-decline', [search(urn, no, no)], 'U')
// Re-enter after a separate native restore, not by advancing a decision
// with stale input. The ordinary s148 battle observer still owns this visit.
resume(declined, '136-reconsider', tower[137], 'U1 D1')
detour(
  tower[137],
  '137-empty',
  [search(branches.emptyUrn[0], ask(23620, 23622, 'legacy-002'))],
  'R',
)
detour(tower[139], '139-return', branches.doorway, 'U')
const distracted = ask(23824, 23826, 'legacy-003')
const book = detour(
  tower[139],
  '139-reading',
  [
    search(
      branches.scholarFirst[0],
      ask(23808, 23815),
      ask(23816, 23823, 'legacy-002'),
      distracted,
      distracted,
    ),
  ],
  'L',
)
// The unfound answer uses the same actual route as the later return.
// First contact changes e2493's behaviour even after the dismissals.
const puzzled = detour(
  book,
  '139-enquire',
  [
    search(
      { ...byName['solve-riddle'], id: 'return-without-answer', ip: 23694, end: tower[140].end },
      ask(23694, 23782, 'initial', 18),
    ),
  ],
  'L',
)
const hired = resume(puzzled, '139-recruit', tower[141])
resume(hired, '139-answer', tower[142])
const again = ask(23783, 23785, 'legacy-002')
detour(tower[140], '140-stumped', [search(branches.repeatQuestion[0], again, again)], 'L')
// The long way round reaches the north plate without operating the west one.
const north = resume(
  tower[144],
  '144-north',
  tower[146],
  'R6 D6 L13 U45 R2 U8 L7 D11 L18 D7 L6 U13 R15 U15 L26 D4 L4 U8 R6 U5 R4 D5 R21 U8 D2 U1 D2 U5 R6 U4 L9 D10 L9 U4 R1 U10 R15 U5',
)
resume(north, '144-cross', tower[147])
detour(tower[148], '148-return', branches.hall, 'R')

for (const [parent, readback, expected, items] of treasureTours) {
  const previous = tower[parent]
  let start = previous.end
  const route = items.map(([n, ip, item, moves, x, y, turn]) => {
    const row = arrive(`chest-${n}`, moves, start, n, ip, x, y, 'ask', undefined, turn)
    start = row.end
    const award = raw[ip + 3],
      message = raw[ip + 2]
    assert.deepEqual([award.op, award.itemId, message.op], ['giveItem', item, 'showDialog'])
    return search(
      row,
      { ...ask(ip, ip + 4, 'initial', 0), item, notice: message.text },
      ask(36509, 36511, 'legacy-002'),
    )
  })
  assert.equal(
    route.reduce((n, q) => n + q.moves.split(' ').reduce((m, h) => m + Number(h.slice(1)), 0), 0),
    expected,
  )
  if (parent === 144)
    route.push(arrive('reenter-used-plate', 'R1', start, null, null, 83, 54, 'stop'))
  const spec = detour(
    previous,
    `${parent}-chests-${items[0][0]}`,
    route,
    parent === 144 ? 'L' : readback,
  )
  // Check each used plate once. Its original blockers remain passable.
  if ([144, 145, 146].includes(parent)) spec.repeatedPlate = previous.owner
}
for (const spec of itemVisits(nameOf)) bank[spec.fragment] = spec
export const optional = bank
export function observeOptional(spec, engine) {
  const base = watchTrail(
    { ...spec, ranges: spec.ranges.map(([s, lo, hi]) => [`s${s}`, lo, hi]) },
    engine,
  )
  if (spec.item) return `${base};${itemWitness}`
  return spec.visits.some((v) => v.decline) ? `${base};(${observeSideStoryUi})()` : base
}

async function inspect(ctx, spec, i) {
  const { report, page, engine } = ctx
  const row = spec.rows[i]
  if (row.turn) {
    assert.equal(row.owner, 2822)
    await ctx.control(row.foot)
    const { scene, position, facing } = row.end
    await ctx.press('ArrowRight', 'turn toward e2822 on the blocked spur', {
      beforeRelease: () =>
        ctx.until(
          () => ctx.control({ scene, position }),
          (state) => state.facing === facing,
          'face the chest without leaving the spur',
        ),
    })
    await ctx.control(row.end)
  }
  for (const v of spec.visits.filter((v) => v.leg === i)) {
    const before = await readTravelKit(page, engine)
    if (v.first === 23694) {
      await ctx.control(v.at)
      await ctx.advance(v.id, 0, v.scene)
      await askThinkingGhost(ctx)
    } else await askActor(ctx, v.id, v.at, v.owner, 0)
    if (v.pages) await ctx.advance(v.id, v.pages, v.scene)
    if (v.decline)
      await decision(ctx, { ...v, ip: 23518, automatic: true, yes: false, pages: 0, delta: 0 })
    if (v.item) await waitNotice(page, v.notice)
    await ctx.control(row.end)
    // A second immediate Search can replace the next automatic turn
    // before Game draws it. Observe the full return to rest both times.
    if (v.first === 23783) {
      await page.waitForFunction(
        () => {
          const { frames, worlds } = window.__palacePresentation.read()
          const ghost = worlds[frames.at(-1).world]?.cast.find((q) => q.id === 'e2495')
          return ghost?.facing === 'down' && ghost.frame === 0
        },
        undefined,
        { timeout: 2000 },
      )
    }
    const after = await readTravelKit(page, engine)
    const expected = structuredClone(before)
    if (v.item) expected.inventory[v.item] = (expected.inventory[v.item] ?? 0) + 1
    assert.deepEqual(after, expected, v.id)
    report.searches.push({ id: v.id, owner: v.owner, before, after })
  }
  await ctx.control(row.end)
}

function check(report, spec) {
  assert.deepEqual(
    report.searches.map((v) => v.id),
    spec.visits.map((v) => v.id),
  )
  assert.equal(report.pages.length, spec.pages)
  assert.deepEqual([report.battlePlan, report.battlePages, report.settlement], [[], [], []])
  const after = structuredClone(report.before)
  assert.deepEqual(after.party, formation)
  for (const q of spec.visits) {
    if (q.item) after.inventory[q.item] = (after.inventory[q.item] ?? 0) + 1
  }
  const fought = new Set()
  for (const fight of report.encounters) {
    assert(!fought.has(fight.id), 'review any respawn before admitting this route')
    fought.add(fight.id)
    after.money += battles[Number(fight.id.slice(1))].row[5]
  }
  if (fought.size) {
    assert(after.skills.every((skill) => report.after.skills.includes(skill)))
    after.skills = report.after.skills
  }
  assert.deepEqual(report.after, after)
}
export function runOptional(spec, args, live) {
  if (spec.main) return runTower(spec, args, live)
  return runSuzhouStory({
    ...spec,
    args,
    live,
    end: () => spec.end,
    fresh: spec.freshStep,
    scenes: Object.keys(spec.maps),
    maps: Object.values(spec.maps).map((m) => Number(m.slice(4))),
    beats: Array(spec.pages).fill(0),
    observation: (engine) => observeOptional(spec, engine),
    async story(ctx) {
      const { engine, page, report } = ctx
      if (!live || live.chapterEntry) await unlockCaveAudio(page, engine, spec.track)
      report.before = await readTravelKit(page, engine)
      report.searches = []
      if (spec.item) await useFromMenu(ctx, spec)
      // crossEncounters owns the receipt list for the entire trip, including
      // creatures met between two chests in a single visit.
      const walk = async (leg, ...args) => {
        await ctx.walk(leg, ...args)
        await inspect(ctx, spec, spec.walks.indexOf(leg))
      }
      await crossEncounters({ ...ctx, walk }, spec.walks)
      report.after = await readTravelKit(page, engine)
      check(report, spec)
    },
  })
}
export const detours = Object.values(optional).map((spec) => ({
  spec,
  run: (args, live) => runOptional(spec, args, live),
}))
if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  assert(Object.hasOwn(optional, id), `expected one of ${Object.keys(optional).join(', ')}`)
  await runOptional(optional[id], args)
}
