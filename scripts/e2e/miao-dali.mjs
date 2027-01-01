import assert from 'node:assert/strict'
import { observeScriptedBoss, winBoss } from './baihe-boss-victory.mjs'
import { visit } from './baihe-services.mjs'
import { encounterObserver } from './capital-encounter.mjs'
import { playCapital } from './capital-quay.mjs'
import { hillside } from './miao-cavern.mjs'
import { detours } from './miao-dali-detours.mjs'
import { houses } from './miao-dali-houses.mjs'
import { road } from './miao-dali-road.mjs'
import { daliSpec } from './miao-dali-spec.mjs'
import { runMarch } from './miao-march.mjs'
import { footpath } from './miao-peach-end.mjs'
import { useJewel } from './miao-peach-jewel.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
import { askKey } from './yangzhou-visits.mjs'

async function actor(ctx, owner, target, facing) {
  const wait = await ctx.page.waitForFunction(
    ({ game, id, x, y, facing }) => {
      const a = window.__readErrandStatus().final?.actors?.[id]
      if (x === null) return a?.visible === false
      if (!a?.visible || (facing && a.facing !== facing)) return false
      return (
        a.position[0] === (game ? (x - y) * 16 : x) && a.position[1] === (game ? (x + y) * 8 : y)
      )
    },
    {
      game: ctx.engine === 'game',
      id: `e${owner}`,
      x: target?.[0] ?? null,
      y: target?.[1],
      facing,
    },
    { timeout: 60000, polling: 'raf' },
  )
  await wait.dispose()
}
// L29187–29190 crosses the exit west of the cat. On either native clock
// the walker can already be past the corner when the last page clears.
// Once past both crossings, from column 111 through the bend, he cannot
// return to the crossing before the party has left the lane.
async function waitForWestLane(ctx) {
  const wait = await ctx.page.waitForFunction(
    (game) => {
      const actor = window.__readErrandStatus().final?.actors?.e3479
      if (!actor?.visible) return false
      const [x, y] = actor.position
      const col = game ? (x + 2 * y) / 32 : x
      const row = game ? (2 * y - x) / 32 : y
      return col >= 106 && col <= 111 && row >= 66 && row <= 69
    },
    ctx.engine === 'game',
    { timeout: 20000, polling: 'raf' },
  )
  await wait.dispose()
}
function delta(kit, item, count) {
  if (!item) {
    kit.money += count
    return
  }
  const n = (kit.inventory[item] ?? 0) + count
  assert(n >= 0)
  if (n) kit.inventory[item] = n
  else delete kit.inventory[item]
}
export function daliKit(before, events) {
  const kit = structuredClone(before)
  for (const e of events) {
    if (e.reward) delta(kit, e.reward.item, e.reward.count)
    if (e.service?.select) {
      delta(kit, e.service.select, e.service.mode === 'buy' ? 1 : -1)
      kit.money -= e.service.price
    }
    if (e.first === 29504) kit.party = ['anu']
    if (e.first === 29703) kit.party = ['anu', 'li-xiaoyao']
    if (e.owner === 3353) {
      delta(kit, 266, 1)
      delta(kit, 276, 1)
    }
  }
  return kit
}
async function empty(ctx, event, label) {
  const { page, engine, press, control } = ctx
  const game = engine === 'game'
  const tick = await page.evaluate(
    (g) => (g ? window.__tpgs.frameNum : window.__tpE2e.dumpMotionState().worldTick),
    game,
  )
  await press(askKey(engine), label)
  await page.waitForFunction(
    ({ game, tick }) =>
      (game ? window.__tpgs.frameNum : window.__tpE2e.dumpMotionState().worldTick) > tick + 1,
    { game, tick },
    { timeout: 3000 },
  )
  await control(event.at)
}
async function search(ctx, v) {
  const { page, engine, control, press } = ctx
  await control(v.at)
  const before = await readTravelKit(page, engine)
  if (v.negative) await empty(ctx, v, `out of reach e${v.negative}`)
  else {
    await press(askKey(engine), `ask e${v.owner}`)
    for (const show of [true, false]) {
      await page.waitForFunction(
        ({ show, text }) => {
          const { frames, dialogues } = window.__palacePresentation.read()
          const boxes = dialogues[frames.at(-1).dialogue]
          return show ? boxes?.some((q) => q.lines.join('') === text) : boxes?.length === 0
        },
        { show, text: v.reward.text },
        { timeout: 6000 },
      )
    }
    await control(v.at)
    await empty(ctx, v, `empty e${v.owner}`)
  }
  assert.deepEqual(await readTravelKit(page, engine), daliKit(before, [v]))
}
// Keep two cells clear for both party members. The fast child crosses
// the companion offset two ticks after the turn. The slow pedestrian
// moves at most a quarter cell every other tick over the longer crossing.
// Check the live actor even when the camera has culled the sprite.
async function clearLane(ctx, { yieldTo, clear }) {
  const wait = await ctx.page.waitForFunction(
    ({ game, id, tiles }) => {
      const actor = window.__readErrandStatus().final?.actors?.[id]
      if (!actor?.visible) return false
      const [x, y] = actor.position
      const col = game ? (x + 2 * y) / 32 : x
      const row = game ? (2 * y - x) / 32 : y
      return tiles.every(([u, v]) => Math.max(Math.abs(col - u), Math.abs(row - v)) >= 2)
    },
    { game: ctx.engine === 'game', id: `e${yieldTo}`, tiles: clear },
    { timeout: 60000, polling: 'raf' },
  )
  await wait.dispose()
}
async function perform(ctx, spec) {
  const { control, advance, walk, press, engine, report } = ctx
  if (spec.visits.some((v) => v.service)) report.shops = []
  for (const [i, leg] of spec.walks.entries()) {
    await walk(leg)
    for (const v of spec.dali.filter((v) => v.leg === i)) {
      if (v.yieldTo) {
        await control(v.at)
        if (v.clear) await clearLane(ctx, v)
        else await actor(ctx, v.yieldTo, v.until)
        continue
      }
      if (v.negative || v.reward) {
        await search(ctx, v)
        continue
      }
      if (v.service) {
        await visit(ctx, { ...v, ...v.service })
        continue
      }
      if (!v.owner || (v.touch && !v.pages)) continue
      if (!v.touch) {
        await control(v.at)
        if (v.awaitActor) await actor(ctx, v.owner, v.awaitActor)
        await press(askKey(engine), `ask e${v.owner}`)
      }
      await advance(v.id, v.pages, v.scene)
      if (v.arrival) await advance(`${v.id}-outside`, v.arrival, v.after.scene)
      await control(v.after ?? v.at)
      if (v.first === 29047) await actor(ctx, 3392, [72, -21], 'right')
      if (v.first === 29126) await actor(ctx, 3471)
      if (v.owner === 3488) await waitForWestLane(ctx)
      // The resident crosses our approach and the question tile on his
      // way to the well. Stay at the previous speaker until he settles.
      if (v.owner === 3558) await actor(ctx, 3562, [82, 17], 'left')
    }
  }
}
function playField(spec, args, live) {
  return playCapital(
    spec,
    args,
    live,
    async (ctx) => {
      const { engine, page, report: r } = ctx
      const weapon = () =>
        page.evaluate(
          () => window.__rfWorld.reserve.find((a) => a.id === 'li-xiaoyao').equipment.weapon,
        )
      if (engine === 'reforge' && spec.fragment === '227') {
        assert.equal(r.before.weapon, null)
        r.storedWeapon = await weapon()
      }
      await perform(ctx, spec)
      if (engine === 'reforge' && spec.fragment === '226')
        assert.equal(await weapon(), r.before.weapon)
    },
    (r) => {
      const expected = daliKit(r.before, spec.dali)
      if (r.engine === 'reforge' && spec.fragment === '226') expected.weapon = null
      if (r.engine === 'reforge' && spec.fragment === '227') expected.weapon = r.storedWeapon
      assert.deepEqual(r.after, expected)
    },
  )
}
function playEncounter(spec, args, live) {
  const {
    encounter: e,
    dali: [v],
  } = spec
  return runSuzhouStory({
    ...spec,
    args,
    live,
    end: () => spec.end,
    fresh: spec.freshStep,
    scenes: Object.keys(spec.maps),
    maps: Object.values(spec.maps).map((m) => Number(m.slice(4))),
    observation: (engine) =>
      [encounterObserver(spec, engine), observeScriptedBoss(engine, e)].join(';'),
    quickVictory: (ctx) => winBoss(ctx, e),
    beats: Array(spec.pages).fill(0),
    async story(ctx) {
      const { engine, page, walk, control, advance, press, battle, report } = ctx
      if (!live || live.chapterEntry) await unlockCaveAudio(page, engine, spec.track)
      report.before = await readTravelKit(page, engine)
      assert.deepEqual(report.before.party, e.party)
      await walk(spec.walks[0])
      await control(v.at)
      await press(askKey(engine), `ask e${v.owner}`)
      const opening = e.team === 224 ? 4 : 9
      await advance(v.id, opening, e.scene)
      await battle()
      if (spec.pages > opening) await advance(`${v.id}-after`, spec.pages - opening, e.scene, 30000)
      await control(spec.end)
      report.after = await readTravelKit(page, engine)
      const desired = daliKit(report.before, [v])
      desired.money += e.cash
      for (const id of desired.skills) assert(report.after.skills.includes(id))
      desired.skills = report.after.skills
      assert.deepEqual(report.after, desired)
    },
  })
}
const pair = (s) => [
  s,
  s.fights ? runMarch : s.jewel ? useJewel : s.encounter ? playEncounter : playField,
]
const from = new Map([
  [hillside.fragment, hillside],
  [footpath.fragment, footpath],
])
function add(parent, id, name, spec) {
  assert(parent && !from.has(id))
  const s = daliSpec(parent, id, name, ...spec)
  from.set(id, s)
  return pair(s)
}
export const daliRoad = road.map(([id, name, ...data]) =>
  add(from.get(String(Number(id) - 1)), id, name, data),
)
const branches = [...detours, ...houses].map(([p, id, ...data]) =>
  add(from.get(p), id, id.slice(4), data),
)
export const daliRoutes = [...daliRoad, ...branches]
if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  const [spec, run] = daliRoutes.find(([s]) => s.fragment === id) ?? []
  assert(spec)
  await run(spec, args)
}
