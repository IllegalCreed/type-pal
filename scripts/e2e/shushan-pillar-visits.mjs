import assert from 'node:assert/strict'
import { playCapital } from './capital-quay.mjs'
import { ming, pillarExit } from './shushan-pillars.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { askKey, branch, point, visitAt } from './yangzhou-visits.mjs'

// Each fork consumes a certified main-line save. None is a predecessor
// of a main segment, including the exit from the pool.
function fork(parent, fragment, slug, route) {
  return {
    ...branch(parent, { fragment, name: `shushan-${slug}`, endEvent: `after-${slug}`, ...route }),
    entry: 'shushan-pillar-visits',
  }
}
export const returnTrip = fork(ming, '149-return', 'return-to-outlet', {
  ranges: [
    [152, 2473, 2475, 74],
    [168, 2804, 2848, 148],
  ],
  track: 36,
  visits: [],
  legs: [
    ['back-to-stairs', 'L2 D37 R4 D13 L11 D9 R2 D26 R18', [85, 4], 2473, 's168'],
    ['same-portal', 'L1', [87, 58], 2804, 's152'],
  ],
  end: point('s152', 87, 58, 'left'),
  step: ['L1', [86, 58], 'left'],
})
const home = [174, 2868, 2886, 202]
function ask(leg, owner, face, first, last, pages, id, step = 'initial') {
  return { scene: 's174', leg, owner, face, first, last, pages, id, step }
}
// After L28135 the fifth conversation has to start at L28107 again.
export const bedside = fork(pillarExit, '157-bedside', 'bedside', {
  ranges: [home],
  track: 0,
  legs: [
    ['approach-yueru', 'R1 D1', [48, 15]],
    ['approach-linger', 'U4', [48, 11]],
    ['approach-healer', 'R5 D1 R6', [59, 12]],
  ],
  visits: [
    ask(0, 2869, 'down', 28015, 28017, 1, 'check-yueru'),
    ask(1, 2872, 'up', 28018, 28019, 1, 'check-linger'),
    ask(2, 2875, 'right', 28107, 28112, 1, 'healer-rest'),
    ask(2, 2875, 'right', 28113, 28119, 1, 'healer-phoenix', 'legacy-002'),
    ask(2, 2875, 'right', 28120, 28126, 1, 'healer-dali', 'legacy-003'),
    ask(2, 2875, 'right', 28127, 28135, 2, 'healer-poisons', 'legacy-004'),
    ask(2, 2875, 'right', 28107, 28112, 1, 'healer-reset'),
  ],
  end: point('s174', 59, 12, 'right'),
  step: ['L1', [58, 12], 'left'],
})
const route = [
  [2885, 'U1 L1 D1', [46, 14], 'down'],
  [2884, 'U2', [46, 12], 'up'],
  [2883, 'R9 U8 L8', [47, 4], 'left'],
  [2882, 'U1 R7 U1', [54, 2], 'up'],
  [2881, 'R2 D7 R3 U2 R1 L1', [59, 7], 'left'],
  [2886, 'D3 L1 U1', [58, 9], 'up'],
  [2880, 'D5 L3 D1', [55, 15], 'down'],
  [2879, 'R2 D2 L1', [56, 17], 'left'],
]
function treasure(leg, first, item, count, text, more = false, step = 'initial') {
  const [owner, , , face] = route[leg]
  return {
    ...ask(leg, owner, face, first, first + 3, 0, `take-${owner}-${item}`, step),
    item,
    count,
    text,
    more,
  }
}
export const medicine = fork(pillarExit, '157-medicine', 'medicine', {
  ranges: [home],
  track: 0,
  legs: route.map(([owner, moves, at]) => [`search-${owner}`, moves, at]),
  visits: [
    treasure(0, 28162, 147, 7, '得到七只碧血蚕', true),
    treasure(0, 28166, 268, 1, '得到一只炼蛊皿', false, 'legacy-002'),
    treasure(1, 28157, 137, 1, '得到一包无影毒'),
    treasure(2, 28152, 157, 3, '得到三包毒龙砂'),
    treasure(3, 28147, 125, 3, '得到三株断肠草'),
    treasure(4, 28142, 136, 1, '得到一包九阴散'),
    treasure(5, 28166, 268, 1, '得到一只炼蛊皿'),
    treasure(6, 28137, 150, 1, '得到一只金蚕王'),
    treasure(7, 28137, 150, 1, '得到一只金蚕王'),
  ],
  end: point('s174', 56, 17, 'left'),
  step: ['U1', [56, 16], 'up'],
})
export const pillarVisits = { returnTrip, bedside, medicine }
export function visitSpec(name) {
  const branch = Object.values(pillarVisits).find((s) => s.fragment === name)
  if (branch) return branch
  assert(Object.hasOwn(pillarVisits, name))
  return pillarVisits[name]
}
export function addStock(before, visits) {
  const expected = structuredClone(before)
  for (const { item, count } of visits)
    if (item) expected.inventory[item] = (expected.inventory[item] ?? 0) + count
  return expected
}

async function search(ctx, leg, v) {
  const { control, press, page, engine } = ctx
  const foot = { ...leg.completion, facing: v.face }
  await control(foot)
  const before = await readTravelKit(page, engine)
  await press(askKey(engine), `ask e${v.owner}`)
  await page.waitForFunction(
    (text) => {
      const { frames, dialogues } = window.__palacePresentation.read()
      return dialogues[frames.at(-1).dialogue]?.some(
        (s) => s.slot === 'narration' && s.lines.join('') === text,
      )
    },
    v.text,
    { timeout: 5000 },
  )
  await page.waitForFunction(
    () => {
      const { frames, dialogues } = window.__palacePresentation.read()
      return !dialogues[frames.at(-1).dialogue]?.length
    },
    undefined,
    { timeout: 4000 },
  )
  await control(foot)
  const after = await readTravelKit(page, engine)
  assert.deepEqual(after, addStock(before, [v]))
  if (v.more) return
  await press(askKey(engine), `empty e${v.owner}`)
  // "Ready" is also true before the empty search is consumed. Keep the
  // next arrow (or save) out of that input poll on both engines.
  const tick = await page.evaluate(
    (game) => (game ? window.__tpgs.frameNum : window.__tpE2e.dumpMotionState().worldTick),
    engine === 'game',
  )
  assert(Number.isSafeInteger(tick))
  await page.waitForFunction(
    ({ game, tick }) =>
      (game ? window.__tpgs.frameNum : window.__tpE2e.dumpMotionState().worldTick) > tick,
    { game: engine === 'game', tick },
    { timeout: 3000 },
  )
  await control(foot)
  assert.deepEqual(await readTravelKit(page, engine), after)
}
export function runPillarVisit(spec, args = process.argv.slice(2), live) {
  assert(Object.values(pillarVisits).includes(spec))
  return playCapital(
    spec,
    args,
    live,
    async (ctx) => {
      for (const [i, leg] of spec.walks.entries()) {
        await ctx.walk(leg)
        if (spec === medicine) {
          for (const v of spec.visits.filter((t) => t.leg === i)) await search(ctx, leg, v)
        } else await visitAt(ctx, spec, i)
      }
    },
    ({ before, after }) => assert.deepEqual(after, addStock(before, spec.visits)),
  )
}
if (directStoryCommand(import.meta.url)) {
  const [name, ...args] = process.argv.slice(2)
  await runPillarVisit(visitSpec(name), args)
}
