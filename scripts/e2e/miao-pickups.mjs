import assert from 'node:assert/strict'
import { playCapital } from './capital-quay.mjs'
import { addStock } from './shushan-pillar-visits.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { askKey, branch, point } from './yangzhou-visits.mjs'

// All searches are made with the native confirm key. An item message
// expires by itself. Keep any subsequent confirm outside that interval.
async function collect(ctx, leg, visit) {
  const { page, engine, press, control } = ctx
  const at = { ...leg.completion, facing: visit.face }
  await control(at)
  const before = await readTravelKit(page, engine)
  await press(askKey(engine), `ask e${visit.owner}`)
  await page.waitForFunction(
    (text) => {
      const { frames, dialogues } = window.__palacePresentation.read()
      return dialogues[frames.at(-1).dialogue]?.some((q) => q.lines.join('') === text)
    },
    visit.text,
    { timeout: 5000 },
  )
  if (visit.pages) await ctx.advance(visit.id, visit.pages, visit.scene)
  await page.waitForFunction(
    () => {
      const { frames, dialogues } = window.__palacePresentation.read()
      return !dialogues[frames.at(-1).dialogue]?.length
    },
    undefined,
    { timeout: 4500 },
  )
  await control(at)
  const after = await readTravelKit(page, engine)
  assert.deepEqual(after, addStock(before, [visit]))
  if (!visit.empty) return
  await press(askKey(engine), `empty e${visit.owner}`)
  const game = engine === 'game'
  const tick = await page.evaluate(
    (g) => (g ? window.__tpgs.frameNum : window.__tpE2e.dumpMotionState().worldTick),
    game,
  )
  assert(Number.isSafeInteger(tick))
  await page.waitForFunction(
    ({ game, tick }) =>
      (game ? window.__tpgs.frameNum : window.__tpE2e.dumpMotionState().worldTick) > tick,
    { game, tick },
    { timeout: 3000 },
  )
  await control(at)
  assert.deepEqual(await readTravelKit(page, engine), after)
}

export function gathering(parent, entry, fragment, name, range, track, targets, step) {
  const scene = parent.end.scene
  const legs = [],
    visits = []
  for (const [
    owner,
    moves,
    pos,
    face,
    first,
    last,
    item,
    count,
    text,
    mode = 'once',
    pages = 0,
  ] of targets) {
    if (moves) legs.push([`approach-${owner}`, moves, pos])
    visits.push({
      scene,
      leg: legs.length - 1,
      owner,
      face,
      first,
      last,
      item,
      count,
      text,
      mode,
      pages,
      empty: mode === 'once',
      id: `take-${owner}-${visits.length}`,
    })
  }
  const [, , [x, y], facing] = targets.at(-1)
  const end = point(scene, x, y, facing)
  return {
    ...branch(parent, {
      fragment,
      name: `miao-${name}`,
      endEvent: `after-${name}`,
      ranges: [range],
      track,
      legs,
      visits,
      end,
      step,
    }),
    entry,
  }
}

export function runGathering(spec, args, live) {
  return playCapital(
    spec,
    args,
    live,
    async (ctx) => {
      for (const [i, leg] of spec.walks.entries()) {
        await ctx.walk(leg)
        for (const visit of spec.visits.filter((v) => v.leg === i)) await collect(ctx, leg, visit)
      }
    },
    ({ before, after }) => assert.deepEqual(after, addStock(before, spec.visits)),
  )
}
