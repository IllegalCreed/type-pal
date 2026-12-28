import assert from 'node:assert/strict'
import { compareSide, inspectScene } from './baihe-side-evidence.mjs'
import { butterflies, corridorCast, gardenCast } from './capital-garden.mjs'
import { estateWalk } from './capital-hall.mjs'
import { marketState, waiter } from './capital-market-evidence.mjs'
import { capitalResidents } from './capital-residents.mjs'
import { requestPages, requestSource } from './capital-return-pages.mjs'
import { estateScenes, outside, outward } from './capital-rumor-compare.mjs'
import { streetCast, streetExtras, streetVisible } from './capital-street-cast.mjs'
import { wine } from './capital-wine.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { compact, pixel } from './suzhou-world-draws.mjs'
import { fieldCast } from './yangzhou-field-cast.mjs'

const stage = {
  answers: { 16220: { yes: true, delta: -100 } },
  scripts: [[16220, 16230, 's127']],
  scenes: [...estateScenes, 's127'],
  ports: [15619, 15627, 15635, 15653, 15661, 15677],
  lengths: [75, 80, 49, 29, 21, 38, 10],
  prompts: [16223],
  calls: [
    ...outward.map((c) => (c[2] === 17327 ? ['s118', null, 18422] : c)),
    ['s100', 1810, 15677],
    ['s127', 2224, 16220],
  ],
  contacts: [...outside, ['s100', 'e1810', [66, 5, 0]], ['s127', 'e2224', [66, 9, 0]]],
  input: [
    ['order-wine', 0, 's127', 2224, 'buy-wine'],
    ['sold-wine', 1, 's127'],
  ],
}
// Check the actual departure in the recording independently of the
// browser callback. Either vertical lane can cross the route. L15701
// moves down and L15728 up, one quarter tile per two world ticks.
export function verifyHallExit(story, game) {
  const maid = story.events.filter(
    (e) => e.scene === 's118' && e.id === 'e2164' && e.kind === 'actor',
  )
  const start = story.inputs.find((e) => e.type === 'keydown' && e.order > maid[0]?.order)
  assert.equal(start?.key, 'ArrowDown')
  const pose = maid.findLast((e) => e.order < start.order)
  assert(pose?.state?.visible && pose.state.state === 2)
  const [x, y] = pixel(pose.state.position, game)
  const col = (x + 2 * y) / 32
  const row = (2 * y - x) / 32
  assert(Number.isInteger(4 * col) && Number.isInteger(4 * row))
  if (col === 66) assert(row < 9 || row >= 13, 'southbound crossing at the hall exit')
  if (col === 67) assert(row <= 11 || row > 15, 'northbound crossing at the hall exit')
}

export const wineSource = () => requestSource(wine, stage)
export async function inspectWine(ctx, source) {
  const { r, story } = ctx,
    game = r.engine === 'game'
  verifyHallExit(story, game)
  const { painted, plain, asked, runs } = await requestPages(ctx, source)
  const closed = ['e2165', 'e2166']
  const result = inspectScene({ ...ctx, rows: painted }, source, {
    ...stage,
    manualPages: plain,
    submissions: ctx.rows,
    lengths: [...stage.lengths, ...(ctx.fresh ? [1] : [])],
    transferLegs: [0, 1, 2, 3, 4, 5],
    interactions: () => runs,
    track: 52,
    trackAt: (q) => (['s100', 's127'].includes(q.world.scene) ? 53 : 52),
    musicChanges: [['music-start', 53]],
    active(id) {
      if (id === 'e2002') return true
      if (closed.includes(id)) return false
      return streetVisible(id)
    },
    special(c, src, views, actors) {
      const extra = new Set([...butterflies, 'e2150', 'e2164', 'e2223', ...closed, ...streetExtras])
      fieldCast(views, actors, src, game, extra)
      const residents = capitalResidents(c, src, views, actors)
      const garden = gardenCast(c, src, views, actors)
      const hall = corridorCast(c, src, views, actors)
      const pose = views.flatMap((v) => v.rooms.map((room) => estateWalk(c, src, room)))
      const street = streetCast(c, src, views, actors)
      const service = waiter(views[0].rooms.at(-1), game, src.commands)
      for (const v of views[0].rooms[0]) checkPose(v, game, 'e2002', [672, 1264], 0, 0)
      const state = marketState(c)
      const expected = structuredClone(r.before)
      expected.money -= 100
      expected.inventory[86] = (expected.inventory[86] ?? 0) + 1
      assert.deepEqual(r.after, expected)
      const charge = story.causes.filter(
        (c) => c.runId === runs.at(-1).runId && c.phase === 'command',
      )
      if (game)
        assert.deepEqual(
          compact(charge, (c) => c.ip),
          Array.from({ length: 11 }, (_, i) => 16220 + i),
        )
      else
        assert.deepEqual(
          charge
            .map((c) => c.occurrence.command.command)
            .filter((q) => q && ['giveMoney', 'giveItem'].includes(q.kind)),
          [
            { kind: 'giveMoney', delta: -100 },
            { kind: 'giveItem', itemId: '86' },
          ],
        )
      return { shared: { pose, state }, garden, hall, street, residents, service, asked }
    },
  })
  for (const p of asked) result.side.witnesses.push({ id: `question-${p.ids[0]}`, frame: p.frame })
  result.side.witnesses.sort((a, b) => a.frame - b.frame)
  return result
}
export const compareWine = async (g, r) => compareSide(g, r, await wineSource(), inspectWine)
