import assert from 'node:assert/strict'
import { compareSide, sideSource } from './baihe-side-evidence.mjs'
import { detourCalls } from './detour-calls.mjs'
import { menuSource } from './detour-menu.mjs'
import { detourPages, detourText, detourWindows } from './detour-pages.mjs'
import { detourDoors, detourStage } from './detour-stage.mjs'
import { detourState, resumeState } from './detour-state.mjs'
import { releasedStride, result } from './mountain-dialogue.mjs'
import { optional } from './shushan-detours.mjs'
import { inspectTower } from './shushan-tower-compare.mjs'
import { inspectTowerBattles } from './tower-battle.mjs'
import { towerSource } from './tower-dialogue.mjs'

// Each committed step is counted from the start of the branch across all
// legs. A quiet field still needs a reviewed [] in the encounter table.
export const detourContacts = {
  '148-return': [],
  '147-chests-2821': [
    [2806, 12],
    [2805, 29],
    [2809, 112],
    [2811, 128],
    [2810, 143],
    [2812, 176],
    [2813, 265],
    [2816, 291],
    [2817, 333],
    [2819, 339],
  ],
  '145-chests-2578': [
    [2563, 121],
    [2569, 180],
    [2568, 259],
  ],
  '146-chests-2574': [
    [2558, 130],
    [2557, 222],
    [2555, 294],
    [2556, 335],
  ],
  '144-cross': [
    [2558, 128],
    [2557, 220],
    [2554, 292],
    [2553, 333],
  ],
  '144-north': [
    [2571, 278],
    [2570, 314],
  ],
  '144-chests-2580': [],
  '143-chests-2581': [
    [2561, 74],
    [2560, 143],
  ],
  '140-stumped': [],
  '139-answer': [],
  '142-chests-2514': [],
  '141-chests-2516': [],
  '139-recruit': [],
  '139-enquire': [
    [2496, 136],
    [2510, 266],
  ],
  '139-reading': [
    [2497, 75],
    [2499, 106],
    [2502, 144],
    [2503, 160],
    [2505, 172],
  ],
  '139-chests-2512': [
    [2496, 19],
    [2497, 74],
  ],
  '138-chests-2454': [],
  '139-return': [],
  '137-chests-2452': [[2440, 64]],
  '137-empty': [],
  '135-passage': [[2449, 40]],
  '136-decline': [],
  '135-chests-2451': [
    [2447, 30],
    [2446, 46],
  ],
  '135-sealed': [
    [2447, 30],
    [2437, 93],
    [2436, 132],
    [2435, 142],
  ],
  '134-chests-2798': [
    [2779, 20],
    [2778, 206],
    [2777, 234],
    [2780, 337],
    [2776, 455],
    [2773, 546],
  ],
  '134-chests-2803': [
    [2779, 20],
    [2783, 152],
    [2784, 170],
    [2786, 221],
    [2789, 306],
    [2790, 322],
  ],
  '134-chests-2801': [
    [2779, 20],
    [2783, 152],
    [2784, 170],
    [2794, 285],
    [2795, 304],
    [2792, 446],
  ],
  '133-chests-2421': [
    [2418, 110],
    [2415, 305],
    [2414, 332],
    [2413, 367],
    [2420, 545],
  ],
  '133-remains': [],
  '131-chests-2764': [
    [2752, 15],
    [2754, 337],
  ],
  '132-pass': [
    [2418, 59],
    [2415, 212],
    [2414, 239],
    [2413, 274],
  ],
  '131-chests-2766': [
    [2740, 242],
    [2742, 310],
    [2758, 318],
  ],
  '131-chests-2770': [
    [2750, 93],
    [2751, 125],
    [2748, 230],
  ],
  '130-chests-2732': [
    [2716, 95],
    [2718, 271],
    [2719, 369],
  ],
  '130-chests-2725': [
    [2710, 97],
    [2711, 216],
    [2714, 307],
  ],
  '130-chests-2735': [[2716, 95]],
  '126-return': [],
  '127-return': [],
  '125-return': [],
}
const previousPlate = { '144-north': 144, '144-cross': 146 }

export async function detourSource(spec, contacts = detourContacts) {
  assert.equal(spec.entry, 'shushan-detours')
  if (spec.main) {
    return towerSource({ ...spec, previousPlate: previousPlate[spec.fragment] }, contacts)
  }
  const windows = detourWindows(spec)
  const labels = windows.map((v) => [v.first, v.last, v.scene])
  const src = await sideSource({ ...spec, projectEntryFrames: releasedStride }, labels)
  const dialogue = detourText(src, windows)
  return {
    ...src,
    ...dialogue,
    ...detourDoors(spec),
    contacts,
    fieldSounds: spec.exit ? [45] : spec.visits.filter((v) => v.item).map(() => 78),
    ...(spec.item && { menu: menuSource(src) }),
  }
}

export async function inspectDetour(ctx, src) {
  const { spec } = src
  assert.deepEqual([ctx.r.fragment, spec.entry], [spec.fragment, 'shushan-detours'])
  if (spec.main) {
    const main = await inspectTower(ctx, src)
    const variant = resumeState(ctx, src)
    return { shared: { ...main.shared, variant }, side: { ...main.side, variant } }
  }
  const battle = inspectTowerBattles(ctx, src)
  const calls = detourCalls(ctx, src, battle)
  const dialogue = await detourPages(ctx, src, calls.receipts)
  const { pages, timed, answers, menu, searches } = dialogue
  const { opened, plates } = detourState(ctx, src, battle, dialogue, calls)
  const { team, music, paths, actorsOnStage, pageCast, views, fades, dissolve, returns, waits } =
    detourStage(ctx, src, battle, dialogue)
  const extra = [
    ...battle.witnesses,
    ...timed.map((a, i) => ({ id: `timed-${i}-${a.ids[0]}`, frame: a.frame })),
    ...answers.map((t) => ({ id: `prompt-${t.id}-no`, frame: t.frame })),
    ...fades.map((f, i) => ({ id: `arrival-${i}`, frame: f.firstLight })),
    ...(menu ? [{ id: `prompt-use-${menu.item}`, frame: menu.frame }] : []),
    ...(dissolve ? [{ id: 'open-book', frame: dissolve.first }] : []),
  ]
  const shared = {
    team,
    music,
    paths,
    actorsOnStage,
    pageCast,
    kit: ctx.r.after,
    encounters: battle.fights,
    contacts: battle.contacts,
    sounds: battle.sounds,
    waits,
    searches: searches.map((q) => q.id),
    timed: timed.map((q) => q.ids),
    answers: answers.map((q) => [q.id, q.yes]),
    opened: opened.map((q) => [q.id, q.item]),
    plates,
    item: menu?.item,
  }
  return result(
    ctx,
    spec,
    pages,
    shared,
    {
      scriptSpans: calls.spans,
      receipts: calls.receipts,
      waits,
      cast: views,
      fades,
      dissolve,
      music,
      team,
      timed,
      answers,
      menu,
      searches,
      opened,
      plates,
      contacts: battle.contacts,
      battle: { pages: [], receipts: battle.native, retirements: battle.retired, returns },
    },
    extra,
  )
}

export async function compareDetours(value, game, reforge, contacts = detourContacts) {
  const spec = typeof value === 'object' ? value : optional[value]
  assert(spec && spec.entry === 'shushan-detours' && optional[spec.fragment] === spec)
  return compareSide(game, reforge, await detourSource(spec, contacts), inspectDetour)
}
