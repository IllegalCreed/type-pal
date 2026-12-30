import assert from 'node:assert/strict'
import { compareSide } from './baihe-side-evidence.mjs'
import { result } from './mountain-dialogue.mjs'
import { tower } from './shushan-tower.mjs'
import { inspectTowerBattles } from './tower-battle.mjs'
import { towerDialogue, towerSource } from './tower-dialogue.mjs'
import { towerWorld } from './tower-world.mjs'

// Reviewed [object, one-based committed step] pairs. Keep an explicit []
// for a quiet crossing. A missing route is discovery only, never passed.
export const towerContacts = {
  148: [
    [2809, 36],
    [2813, 51],
    [2816, 77],
    [2817, 120],
    [2819, 135],
    [2818, 140],
    [2820, 185],
  ],
  147: [
    [2558, 128],
    [2557, 220],
    [2554, 292],
    [2553, 333],
  ],
  146: [
    [2563, 33],
    [2571, 146],
    [2570, 182],
  ],
  145: [[2572, 106]],
  144: [
    [2559, 33],
    [2562, 130],
  ],
  143: [],
  142: [],
  141: [
    [2496, 124],
    [2497, 180],
    [2499, 203],
    [2502, 241],
    [2503, 257],
    [2505, 269],
  ],
  140: [[2510, 128]],
  139: [],
  138: [
    [2440, 32],
    [2438, 71],
    [2436, 103],
    [2435, 113],
  ],
  136: [
    [2447, 30],
    [2437, 93],
  ],
  135: [
    [2779, 20],
    [2783, 152],
    [2784, 170],
    [2786, 221],
    [2789, 306],
  ],
  134: [
    [2418, 58],
    [2415, 211],
    [2414, 238],
    [2413, 273],
  ],
  132: [],
  131: [
    [2716, 95],
    [2718, 249],
  ],
  128: [[2706, 17]],
  127: [
    [2700, 74],
    [2699, 126],
  ],
  126: [[2690, 58]],
  125: [],
}

export async function inspectTower(ctx, src) {
  const { spec } = src
  const battle = inspectTowerBattles(ctx, src)
  const dialogue = await towerDialogue(ctx, src)
  const { pages, timed, ask } = dialogue
  const world = towerWorld(ctx, src, battle, dialogue)
  const extra = [
    ...battle.witnesses,
    ...timed.map((p) => ({ id: `timed-${p.ids[0]}`, frame: p.frame })),
    ...dialogue.battle.map((p) => ({ id: `speech-${p.ids[0]}`, frame: p.frame })),
    ...(ask
      ? [
          { id: 'release-king', frame: ask.frame },
          { id: 'battle-entry-line', frame: ask.carry },
        ]
      : []),
  ]
  const { team, music, paths, actorsOnStage, pageCast, spans, views, bridge, fades } = world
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
    timed: timed.map((q) => q.ids),
    battlePages: dialogue.battle.map((q) => q.ids),
    ...(ask && { answer: ask.ids, rounds: battle.native[0].rounds, moves: battle.native[0].moves }),
  }
  return result(
    ctx,
    spec,
    pages,
    shared,
    {
      scriptSpans: spans,
      ...(world.bronze && { bronze: world.bronze }),
      ...(world.sword && { sword: world.sword }),
      dissolves: world.dissolves,
      cast: views,
      bridge,
      fades,
      music,
      team,
      timed,
      ask,
      contacts: battle.contacts,
      battle: { pages: dialogue.battle, receipts: battle.native, retirements: battle.retired },
    },
    extra,
  )
}

export async function compareTower(value, game, reforge, contacts = towerContacts) {
  const spec = typeof value === 'object' ? value : tower[value]
  assert(spec && spec.entry === 'shushan-tower')
  return compareSide(game, reforge, await towerSource(spec, contacts), inspectTower)
}
