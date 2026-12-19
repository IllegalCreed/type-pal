import assert from 'node:assert/strict'
import { readTravelKit } from '../suzhou-arrival-menu.mjs'
import { cityPages } from './city-dialogue.mjs'
import { cityRoutes } from './city-routes.mjs'

const sceneId = (n) => `s${String(n).padStart(3, '0')}`
const vectors = { U: [0, -1], D: [0, 1], R: [1, 0], L: [-1, 0] }
const cityGate = { scene: 's022', position: [95, 67], facing: 'up' }
const road = { scene: 's021', position: [92, 36], facing: 'right' }
const arena = { scene: 's032', position: [87, 11], facing: 'left' }
const room = { scene: 's026', position: [49, 9], facing: 'down' }

export function cityBranches(leg) {
  return Object.fromEntries(
    Object.entries(cityRoutes).map(([name, route]) => {
      const [start, preceding] = {
        '027-blade': [road, '026-revival'],
        '028-guard': [room, '027'],
        '028-morning': [arena, '028'],
      }[name] ?? [cityGate, '026']
      const scenes = new Set([start.scene])
      const itinerary = []
      let { scene, position } = start
      let fresh
      for (const [i, act] of route.entries()) {
        const id = `${i + 1}-${act.id ?? `e${act.owner}-${act.variant}`}`
        if (act.owner) {
          itinerary.push({ ...act, scene, id, auto: Boolean(route[i - 1]?.dialogue) })
          if (act.owner === 492) position = [81, 21]
          continue
        }
        assert(/^(?:[UDLR][1-9]\d*)+$/u.test(act.holds))
        const holds = Array.from(act.holds.matchAll(/([UDLR])(\d+)/gu), ([, key, n]) => [
          key,
          Number(n),
        ])
        if (act.id === 'readback') {
          assert.equal(i, route.length - 1)
          const [[key, one]] = holds
          assert.deepEqual([holds.length, one], [1, 1])
          fresh = leg(
            'readback',
            scene,
            position,
            holds,
            scene,
            position.map((x, k) => x + vectors[key][k]),
          )
        } else {
          const next = sceneId(act.scene)
          const step = leg(
            id,
            scene,
            position,
            holds,
            next,
            act.position,
            act.dialogue ? 'dialogue' : 'ready',
          )
          itinerary.push({ step })
          scenes.add(next)
          scene = next
          position = act.position
        }
      }
      assert(fresh)
      return [
        name,
        {
          city: true,
          preceding,
          scenes: [...scenes],
          start,
          fresh,
          itinerary,
          walks: itinerary.filter((turn) => turn.step).map((turn) => turn.step),
          play: (api) => play(api, itinerary),
        },
      ]
    }),
  )
}

async function show(api, atMs) {
  if (api.recording) await api.page.waitForFunction((t) => performance.now() >= t, atMs + 460)
}

async function answer(api, turn, pages) {
  const { report, page, press, until, now, advance } = api
  const yes = turn.variant !== 'refuse'
  const row = turn.owner === 540 ? 1 : 0
  const read = () => page.evaluate(() => window.__sideStoryUi.readChoice())
  const last = report.choices.at(-1)?.selected.id ?? 0
  const initial = await until(read, (v) => v.id > last && !v.selectedYes, 'show the default No')
  await show(api, initial.atMs)
  let selected = initial
  if (yes) {
    await press('ArrowRight', 'select Yes')
    selected = await until(
      read,
      (v) => v.id === initial.id && v.selectedYes,
      'draw Yes before confirming',
    )
    await show(api, selected.atMs)
  }
  report.choices.push({ id: turn.id, default: initial, selected, atMs: await now() })
  await press('Enter', yes ? 'answer yes' : 'decline')
  await advance(turn.id, turn.owner, pages.slice(row + 1))
}

async function browse(api, turn, openedAfter) {
  const { page, report, until, press, now, control } = api
  const mode = turn.owner === 535 ? 'sell' : 'buy'
  const read = () => page.evaluate(() => window.__sideStoryUi.readShop())
  const start = await until(
    read,
    (r) => r?.mode === mode && r.atMs > openedAfter && r.products.length,
    'shop inventory painted',
  )
  const draws = [start]
  const select = async (key, cursor, phase = 'list', yes = false) => {
    const t = await now()
    await press(key, `${mode} item ${cursor + 1} / ${phase}`)
    const next = await until(
      read,
      (v) =>
        v.atMs > t &&
        v.cursor === cursor &&
        v.phase === phase &&
        (phase === 'list' || v.confirmYes === yes),
      'shop cursor and phase',
    )
    draws.push(next)
    return next
  }
  await show(api, start.atMs)
  const quantity =
    turn.owner === 542 && turn.variant === 'call' ? 2 : turn.variant === 'sell' ? 1 : 0
  if (quantity) {
    const idx = start.products.indexOf('173')
    assert(idx >= 0)
    assert.equal(start.cursor, 0)
    const columns = mode === 'sell' ? 3 : 1
    for (let i = 0; i < idx; ) {
      const row = i + columns <= idx
      i += row ? columns : 1
      await select(row ? 'ArrowDown' : 'ArrowRight', i)
    }
    for (let i = 0; i < quantity; i++) {
      await select('Enter', idx, 'confirm')
      const confirm = await select('ArrowRight', idx, 'confirm', true)
      await show(api, confirm.atMs)
      const list = await select('Enter', idx)
      await show(api, list.atMs)
    }
  }
  await press('Escape', 'leave the shop')
  await control()
  report.city.shops.push({ id: turn.id, draws, closedAt: await now() })
}

async function play(api, itinerary) {
  const { report, engine, page, now, control, speak, walk, waitHidden } = api
  const kit = () => readTravelKit(page, engine)
  report.city = { opening: await kit(), shops: [], visits: [] }
  let autoStart
  for (const turn of itinerary) {
    if (turn.step) {
      if (turn.step.completion.mode === 'dialogue') autoStart = await now()
      await walk(turn.step)
      continue
    }
    const { id, owner, variant, auto, meet } = turn
    const pages = cityPages(api.commands, turn).map((g) => g.rows[0].text)
    const asking = owner === 536 || (owner === 540 && ['call', 'refuse', 'short'].includes(variant))
    const shop = [535, 539, 542].includes(owner) || (owner === 433 && variant !== 'call')
    const start = await now()
    await speak(id, owner, asking ? pages.slice(0, owner === 540 ? 1 : 0) : pages, {
      start: !auto,
      meet: meet ? [meet] : undefined,
      finish: async () => {
        if (asking) await answer(api, turn, pages)
        if (shop) await browse(api, turn, start)
        return control()
      },
    })
    if (asking) await page.evaluate(() => window.__sideStoryUi.finishChoice())
    const phase = report.phases.at(-1)
    phase.auto = auto
    if (auto) phase.startedAt = autoStart
    if (owner === 467) {
      await waitHidden(467)
      await waitHidden(466)
    }
    if (owner === 536 && variant === 'call') await waitHidden(536)
    report.city.visits.push({ id, owner, variant, atMs: await now(), kit: await kit() })
  }
}
