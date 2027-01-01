import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { encounterFiles } from './capital-encounter.mjs'
import { askActor } from './capital-parcel.mjs'
import { watchTrail } from './guiyin-hike.mjs'
import { forestFights } from './miao-fights.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { crossEncounters, unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
import { spriteFiles } from './tower-fights.mjs'
import { waitNotice } from './yangzhou-scholar.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const raw = JSON.parse(readFileSync('data/extracted/events/all.json')).segments[0].commands
const face = { L: 'left', R: 'right', D: 'down', U: 'up' }
const shift = { L: [-1, 0], R: [1, 0], D: [0, 1], U: [0, -1] }

// Keep the second Search in the route. An empty chest has its own
// native script, position, portrait policy, wait, and confirm.
export function lockboxes(
  previous,
  entry,
  fragment,
  range,
  boxes,
  read,
  { track = 36, roles = previous.fragment === '191' ? [0, 4] : [4, 0] } = {},
) {
  const { scene } = previous.end
  const legs = []
  const visits = []
  const rows = []
  for (const [leg, [owner, ip, item, moves, col, row, money, count = 1]] of boxes.entries()) {
    const id = `chest-${owner}`
    const at = point(scene, col, row, face[moves.split(' ').at(-1)[0]])
    legs.push([id, moves, at.position])
    rows.push({ owner, ip, foot: at, end: at })
    const search = (first, last, stage, pages, extra) =>
      visits.push({
        leg,
        scene,
        at,
        owner,
        first,
        last,
        stage,
        pages,
        id: `${id}-${stage}`,
        ...extra,
      })
    if (ip === 36509) {
      assert.equal(owner, 3012)
      search(ip, 36511, 'initial', 1)
      continue
    }
    if (raw[ip].opcode === 73) {
      assert.deepEqual(
        [raw[ip + 5].op, raw[ip + 5].itemId, raw[ip + 5].count],
        ['giveItem', item, 0],
      )
      search(ip, ip + 6, 'initial', 0, { item, count, notice: raw[ip + 4].text, remove: true })
      continue
    }
    const grant = raw[ip + 3]
    if (money) assert.deepEqual([grant.opcode, grant.operands], [30, [money, 0, 0]])
    else
      assert.deepEqual(
        [grant.op, grant.itemId, grant.count],
        ['giveItem', item, count === 1 ? 0 : count],
      )
    const notice = raw[ip + 2].text
    assert(notice)
    search(ip, ip + 4, 'initial', 0, { item, money, notice, count })
    search(36509, 36511, 'legacy-002', 1)
  }
  const end = rows.at(-1).end
  const step = [`${read}1`, end.position.map((a, i) => a + shift[read][i]), face[read]]
  const fights = forestFights(range[0], roles)
  const name = `miao-boxes-${fragment}`
  return {
    ...branch(previous, {
      fragment,
      name,
      endEvent: `after-${name}`,
      ranges: [range],
      legs,
      visits,
      end,
      step,
      track,
    }),
    entry,
    rows,
    fights,
    pages: visits.reduce((n, q) => n + q.pages, 0),
    worldPages: visits.length,
    extraSources: [...encounterFiles, ...spriteFiles(fights.encounters)],
  }
}

export function afterSearch(before, visit) {
  const next = structuredClone(before)
  if (visit.item)
    next.inventory[visit.item] = (next.inventory[visit.item] ?? 0) + (visit.count ?? 1)
  if (visit.money) next.money += visit.money
  return next
}

async function inspect(ctx, visit) {
  const { page, engine, report } = ctx
  const { id, at, owner, pages, notice } = visit
  const before = await readTravelKit(page, engine)
  await askActor(ctx, id, at, owner, pages)
  if (notice) await waitNotice(page, notice)
  await ctx.control(at)
  const after = await readTravelKit(page, engine)
  assert.deepEqual(after, afterSearch(before, visit), id)
  report.searches.push({ id, owner, before, after })
}

export function runLockboxes(spec, args, live) {
  return runSuzhouStory({
    ...spec,
    args,
    live,
    end: () => spec.end,
    fresh: spec.freshStep,
    scenes: Object.keys(spec.maps),
    maps: Object.values(spec.maps).map((m) => Number(m.slice(4))),
    beats: Array(spec.pages).fill(0),
    observation: (engine) =>
      watchTrail({ ...spec, ranges: spec.ranges.map(([s, lo, hi]) => [`s${s}`, lo, hi]) }, engine),
    async story(ctx) {
      const { report, page, engine } = ctx
      if (!live || live.chapterEntry) await unlockCaveAudio(page, engine, spec.track)
      report.before = await readTravelKit(page, engine)
      report.searches = []
      const walk = async (leg, ...rest) => {
        await ctx.walk(leg, ...rest)
        const index = spec.walks.indexOf(leg)
        assert(index >= 0)
        for (const v of spec.visits.filter((v) => v.leg === index)) await inspect(ctx, v)
      }
      await crossEncounters({ ...ctx, walk }, spec.walks)
      await ctx.control(spec.end)
      report.after = await readTravelKit(page, engine)
      assert.equal(report.pages.length, spec.pages)
      assert.deepEqual(report.after.party, spec.fights.roles)
      assert.deepEqual(report.battlePages, [])
    },
  })
}
