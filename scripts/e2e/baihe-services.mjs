import assert from 'node:assert/strict'
import { serviceSources, serviceSpec } from './baihe-services-route.mjs'
import { observeSideStoryUi } from './side-stories/choices.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'

export function observe(engine, spec) {
  const watched = spec.ranges.flatMap(([, from, to]) =>
    Array.from({ length: to - from + 1 }, (_, i) => `e${from + i}`),
  )
  const contacts = spec.contacts.flatMap(([scene, ...ids]) =>
    ids.map((id) => ({ scene, owner: `e${id}` })),
  )
  const scenes = Object.keys(spec.maps)
  const observer = observeSuzhouBattle(
    engine,
    scenes,
    `e${spec.visits[0].owner}`,
    watched,
    contacts,
    scenes.at(-1),
    { longDialogue: true },
  )
  return `${observeRouteAudio(observer)};(${observeSideStoryUi})()`
}

export async function visit(
  { engine, page, capture, report, press, control, advance, until },
  turn,
) {
  const { id, at, mode, owner, pages, select } = turn
  const now = () => page.evaluate(() => performance.now())
  const kit = () => readTravelKit(page, engine)
  const show = async (ms) => {
    if (capture) await page.waitForFunction((t) => performance.now() >= t + 460, ms)
  }
  const read = () => page.evaluate(() => window.__sideStoryUi.readShop())
  await advance(id, 0, at.scene)
  await control(at)
  const shop = {
    id,
    owner,
    scene: at.scene,
    openedAfter: await now(),
    before: await kit(),
    draws: [],
  }
  report.shops.push(shop)
  console.log('enter', id)
  await press(engine === 'game' ? 'Space' : 'Enter', `ask e${owner}`)
  await advance(id, pages)
  const wait = async (t, cursor, phase = 'list', yes = false) => {
    const draw = await until(
      read,
      (v) =>
        v?.mode === mode &&
        v.atMs > t &&
        v.cursor === cursor &&
        v.phase === phase &&
        (phase === 'list' || v.confirmYes === yes),
      `${id} ${mode} row ${cursor} ${phase}`,
      4000,
    )
    shop.draws.push(draw)
    return draw
  }
  const start = await wait(shop.openedAfter, 0)
  await show(start.atMs)
  const key = async (k, cursor, phase, yes) => {
    const t = await now()
    await press(k, `${mode} item ${cursor + 1} ${phase ?? 'list'}`)
    return wait(t, cursor, phase, yes)
  }
  if (select) {
    const target = start.products.indexOf(select)
    assert(target >= 0, `missing product ${select}`)
    const step = mode === 'sell' ? 3 : 1
    const disabled = turn.noQuote ? start.products.indexOf(turn.noQuote) : -1
    if (turn.noQuote) assert(mode === 'sell' && disabled >= 0 && disabled < target)
    for (let i = 0; i < target; ) {
      if (i === disabled) {
        await show((await key('Enter', i)).atMs)
        assert.deepEqual(await kit(), shop.before)
      }
      const row = i + step <= (i < disabled ? disabled : target)
      i += row ? step : 1
      await key(row ? 'ArrowDown' : 'ArrowRight', i)
    }
    await show((await key('Enter', target, 'confirm')).atMs)
    await key('Enter', target)
    shop.cancelled = await kit()
    assert.deepEqual(shop.cancelled, shop.before)
    await key('Enter', target, 'confirm')
    await show((await key('ArrowRight', target, 'confirm', true)).atMs)
    const depleted = mode === 'sell' && shop.before.inventory[select] === 1
    const next = depleted ? Math.max(0, Math.min(target, start.products.length - 2)) : target
    await show((await key('Enter', next)).atMs)
  }
  await press('Escape', `leave ${id}`)
  if (turn.farewellPages) await advance(id, turn.farewellPages)
  await control(at)
  shop.closedAt = await now()
  shop.after = await kit()
  console.log('exit', id, shop.after.money)
}

export async function runServices([service, ...args] = process.argv.slice(2)) {
  const spec = serviceSpec(service)
  return runSuzhouStory({
    ...spec,
    args,
    end: () => spec.end,
    fresh: spec.freshStep,
    observation: (engine) => observe(engine, spec),
    scenes: Object.keys(spec.maps),
    maps: Object.values(spec.maps).map((m) => Number(m.slice(4))),
    beats: Array.from({ length: spec.visits.reduce((n, v) => n + v.pages, 0) }, () => 0),
    extraSources: serviceSources,
    async story(ctx) {
      const { report, walk, page, engine } = ctx
      await unlockCaveAudio(page, engine, 12)
      report.shops = []
      if (service === 'arms') {
        await walk(spec.walks[0])
        await walk(spec.walks[1])
      }
      for (const turn of spec.visits) {
        if (turn.mode === 'sell') await walk(spec.walks[2])
        await visit(ctx, turn)
      }
      if (service === 'herbs') await walk(spec.walks[0])
    },
  })
}
if (directStoryCommand(import.meta.url)) await runServices()
