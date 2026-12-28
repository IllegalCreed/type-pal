import assert from 'node:assert/strict'
import { cityStreet, ferry } from './capital-ferry.mjs'
import { playCapital } from './capital-quay.mjs'
import { directStoryCommand } from './story-journey.mjs'
import {
  installTravelDrawWitness,
  readTravelKit,
  readTravelMenu,
  selectTravelItem,
} from './suzhou-arrival-menu.mjs'
import { waitNotice } from './yangzhou-scholar.mjs'
import { askKey, branch, point } from './yangzhou-visits.mjs'

const song = point('s137', 48, -4, 'right')
const needle = point('s137', 49, 4, 'right')
const hui = point('s100', 33, -1, 'left')
export const parcel = {
  ...branch(ferry, {
    fragment: '099',
    name: 'capital-parcel',
    endEvent: 'received-love-letter',
    track: 53,
    ranges: [cityStreet, [137, 2331, 2335, 124]],
    legs: [
      ['song-house', 'R16 U2', [55, 17], 1820, 's137'],
      ['meet-song', 'U3 L8 U18 R1', song.position, 2332],
      ['find-needle', 'D8 R1', needle.position, 2335],
      ['leave-song', 'D10 R5 D5', [51, 7], 2331, 's100'],
      ['meet-hui', 'L14 U8 L4', hui.position, 1817],
    ],
    visits: [],
    step: ['D1', [33, 0], 'down'],
    end: hui,
  }),
  actor: 'e2332',
  pages: 22,
  extraSources: ['data/extracted/data/items.json'],
}

export async function askActor(ctx, id, at, owner, pages) {
  await ctx.control(at)
  await ctx.advance(id, 0, at.scene)
  await ctx.press(askKey(ctx.engine), `ask e${owner}`)
  if (pages) {
    await ctx.advance(id, pages)
    await ctx.control(at)
  }
}

// Record each use separately, including two different recipients of the same pendant.
// The item opens the selected scene trigger itself. There is no extra Search input.
export async function deliver(ctx, id, at, owner, item) {
  const { page, engine, press, until, report, capture } = ctx
  await ctx.control(at)
  await ctx.advance(id, 0, at.scene)
  const before = await readTravelKit(page, engine)
  assert.equal(before.inventory[item], 1)
  await page.evaluate(installTravelDrawWitness)
  const inputs = []
  const selected = await selectTravelItem({
    page,
    engine,
    press,
    until,
    item,
    panel: 'use',
    record: (q) => inputs.push(q),
  })
  const marker = await until(
    () => page.evaluate(() => window.__readTravelDraw()),
    (v) =>
      v?.item === item && v.panel === 'use' && v.phase === 'list' && v.cursor === selected.cursor,
    `draw selected ${item}`,
    3000,
  )
  if (capture) await page.waitForFunction((t) => performance.now() >= t + 400, marker.atMs)
  const entry = { id, item, owner, before, inputs, selected, marker }
  report.deliveries ??= []
  report.deliveries.push(entry)
  await press('Enter', `give ${item} to e${owner}`)
  entry.closed = await until(
    () => readTravelMenu(page, engine),
    (m) => !m.active,
    'close use panel',
    5000,
  )
  return entry
}

// L19836 / L19888 open the choice over the final question. Pressing an
// ordinary dialogue key on that page would select the default No.
export async function acceptErrand(ctx, id, ip, priorId) {
  const { page, engine, report, press, until, capture } = ctx
  const read = () => page.evaluate(() => window.__sideStoryUi.readChoice())
  const hold = async (at, ms) => {
    if (capture) await page.waitForFunction((deadline) => performance.now() >= deadline, at + ms)
  }
  const first = await until(
    read,
    (v) => v.id === priorId + 1 && v.selectedYes === false,
    `${id} default No`,
    14000,
  )
  assert.equal(engine === 'game' ? first.owner === ip : first.owner != null, true)
  await hold(first.atMs, 1800)
  await press('ArrowRight', 'select Yes')
  const selected = await until(
    read,
    (v) => v.id === first.id && v.owner === first.owner && v.selectedYes && v.atMs > first.atMs,
    `${id} selected Yes`,
    4000,
  )
  await hold(selected.atMs, 460)
  const atMs = await page.evaluate(() => performance.now())
  report.choices ??= []
  report.choices.push({ id, ip, default: first, selected, atMs })
  await press('Enter', `answer ${id}`)
  await page.evaluate(() => window.__sideStoryUi.finishChoice())
}

async function perform(ctx) {
  const { walk, advance, page, engine, control, report } = ctx
  const [enter, meet, collect, leave, guard] = parcel.walks
  await walk(enter)
  await walk(meet)
  await askActor(ctx, 'ask-song', song, 2332, 2)
  const handoff = await deliver(ctx, 'return-parcel', song, 2332, '271')
  await advance('song-history', 14)
  await waitNotice(page, '获得紫金葫芦')
  await advance('song-inscription', 2)
  await waitNotice(page, '得到灵葫咒')
  await control(song)
  handoff.after = await readTravelKit(page, engine)
  await askActor(ctx, 'song-reply', song, 2332, 1)
  await walk(collect)
  await askActor(ctx, 'silver-needle', needle, 2335, 0)
  await waitNotice(page, '发现银针')
  await control(needle)
  report.needle = await readTravelKit(page, engine)
  await walk(leave)
  await walk(guard)
  const prior = await page.evaluate(() => window.__sideStoryUi.readChoice().id)
  await askActor(ctx, 'ask-hui', hui, 1817, 0)
  await acceptErrand(ctx, 'take-letter', 19836, prior)
  await advance('hui-request', 1)
  await waitNotice(page, '得到一封情书')
  await advance('hui-secret', 1)
  await askActor(ctx, 'hui-reply', hui, 1817, 1)
}

function verify({ before, after, deliveries, needle }) {
  assert.deepEqual(before.party, ['lin-yueru', 'li-xiaoyao'])
  const kit = structuredClone(before)
  assert.deepEqual(deliveries[0].before, kit)
  delete kit.inventory['271']
  kit.inventory['270'] = (kit.inventory['270'] ?? 0) + 1
  kit.skills = [...kit.skills, '384'].toSorted()
  assert.deepEqual(deliveries[0].after, kit)
  kit.inventory['255'] = (kit.inventory['255'] ?? 0) + 1
  assert.deepEqual(needle, kit)
  kit.inventory['287'] = 1
  assert.deepEqual(after, kit)
}

export const runParcel = (args = process.argv.slice(2), live) =>
  playCapital(parcel, args, live, perform, verify)
if (directStoryCommand(import.meta.url)) await runParcel()
