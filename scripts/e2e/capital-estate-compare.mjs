import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { bedActors, bedside } from './capital-bedside.mjs'
import { estateCuts } from './capital-cuts.mjs'
import { dinner } from './capital-dinner.mjs'
import { butterflies, corridorCast, gardenCast } from './capital-garden.mjs'
import { estateWalk } from './capital-hall.mjs'
import { peony } from './capital-peony.mjs'
import { capitalResidents } from './capital-residents.mjs'
import { estateStairs, stairHold } from './capital-stairs.mjs'
import { visit } from './capital-visit.mjs'
import { aftermath } from './mountain-aftermath.mjs'
import { confirm, objectState, runOrder } from './mountain-dialogue.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { compact } from './suzhou-world-draws.mjs'
import { actorDraws, fieldCast, partyAt } from './yangzhou-field-cast.mjs'

const notes = (p, n) => Array(n).fill([p, confirm])
const halls = [
  ['s118', 2160, 15639],
  ['s115', 2134, 15631],
  ['s116', 2148, 15623],
]
const west = [
  ['s115', 'e2134', [53, 39, 0]],
  ['s116', 'e2148', [109, 70, 0]],
]
const sharedPorts = [15639, 15631, 15623]
const second = ['s108', null, 17192, 'default', 'after-checkpoint']
const plans = {
  102: {
    // L17377 recuts this same map. Fully dark, departing paints are
    // distinct from the new solo formation used to arm the reveal.
    beforeReveal: (hidden, row) =>
      row.world.scene === 's124' &&
      row.world.camera[1] === 472 &&
      hidden.world.camera[1] === 504 &&
      hidden.world.camera[0] === 720 &&
      hidden.cast.some((a) => a.id === 'party-member-1'),
    segments: [
      [18224, 18259, 's122'],
      [17357, 17492, 's124'],
    ],
    controls: [...notes('marriage', 6), ...notes('diagnosis', 23)],
    runs: [
      ...halls,
      ['s108', null, 17190],
      ['s108', 1996, 15595],
      ['s122', null, 18224],
      ['s122', 2202, 15669],
      ['s123', 2204, 15611],
      ['s124', 2208, 17357],
    ],
    lengths: [38, 50, 82, 96, 14, 45, 11],
    contacts: [
      ['s118', 'e2160', [53, 11, 0]],
      ...west,
      ['s108', 'e1996', [94, 42, 0]],
      ['s122', 'e2202', [54, 14, 0]],
      ['s123', 'e2204', [49, 28, 0]],
      ['s124', 'e2208', [66, 11, 0]],
    ],
    ports: [...sharedPorts, 15595, 15611],
    transferLegs: [0, 1, 2, 3, 5],
    transitions: estateCuts([
      ['s118', 's115', 0],
      ['s115', 's116', 1],
      ['s116', 's108', 2],
      ['s108', 's122', 3, 'bottom'],
      ['s123', 's124', 4],
      ['s124', 's124', [17377, [880, 616]]],
    ]),
    trackAt: (q) => (['s118', 's115', 's116'].includes(q.world.scene) ? 73 : 52),
    musicChanges: [['music-start', 52]],
  },
  103: {
    scenes: ['s124', 's123', 's122', 's108', 's120', 's121'],
    segments: [
      [17982, 18013, 's123'],
      [17973, 17981, 's108'],
      [18015, 18110, 's120'],
      [18112, 18132, 's121'],
    ],
    controls: [
      ...notes('corridor', 6),
      ...notes('invitation', 1),
      ...notes('banquet', 18),
      ...notes('daybreak', 2),
    ],
    runs: [
      ['s124', 2205, 15615],
      ['s123', null, 17982, 'legacy-001'],
      ['s123', 2203, 15673],
      ['s122', null, 18260],
      ['s122', 2199, 15599],
      second,
      ['s108', 2001, 17973],
      ['s120', null, 18015, 'legacy-001'],
      ['s121', null, 18112],
    ],
    lengths: [16, 42, 14],
    contacts: [
      ['s124', 'e2205', [71, 18, 0]],
      ['s123', 'e2203', [51, 6, 0]],
      ['s122', 'e2199', [68, 15, 0]],
      ['s108', 'e2001', [96, 42, 0]],
    ],
    ports: [15615, 15599],
    transferLegs: [0, 2],
    heldAfter: [7, 25],
    transitions: estateCuts([
      ['s124', 's123', 0],
      ['s122', 's108', 1],
      ['s108', 's120', [17980, [864, 1104]], 'bottom'],
      ['s120', 's121', [18108, [592, 520]], 'bottom'],
    ]),
    partyLayer: (q) => (q.world.scene === 's120' ? 1 : 0),
  },
  104: {
    segments: [
      [18190, 18219, 's108'],
      [18220, 18223, 's108'],
    ],
    controls: [...notes('flowers', 5), ['ask-again', 'ask e2000'], ...notes('peony-repeat', 1)],
    runs: [
      ['s121', 2195, 17888],
      ['s118', null, 17327],
      ...halls,
      second,
      ['s108', 2000, 18190],
      ['s108', 2000, 18220, 'default', 'legacy-002'],
    ],
    lengths: [20, 9, 50, 82, 82, 1],
    contacts: [
      ['s121', 'e2195', [61, 24, 0]],
      ['s118', 'e2160', [53, 9, 0]],
      ...west,
      ['s108', 'e2000', [113, 61, 0]],
      ['s108', 'e2000', [113, 62, 0]],
    ],
    ports: [17888, ...sharedPorts],
  },
}
function state(ctx) {
  const kit = aftermath(ctx, true, true)
  const seen = []
  const start = JSON.parse(ctx.original)
  for (const [scene, n, initial, after, meal] of [
    ['s124', 2206, 0, 0, 0],
    ['s124', 2207, 0, 2, 0],
    ['s124', 2208, 2, 0, 0],
    ['s124', 2209, 0, 1, 1],
    ['s124', 2210, 0, 0, 0],
    ['s124', 2211, 0, 0, 0],
    ['s108', 2000, 0, 0, 2],
    ['s108', 2001, 0, 1, 0],
    ['s100', 1824, 0, 0, 2],
    ['s100', 1825, 0, 0, 2],
    ['s120', 2193, 0, 0, 1],
    ['s120', 2194, 0, 0, 1],
    ['s118', 2167, 2, 2, 0],
  ]) {
    const states = [initial, after, meal, meal]
    const i = Number(ctx.r.fragment) - 102
    const pair = [start, ctx.save].map((w) => objectState(w, scene, n, initial))
    assert.deepEqual(pair, states.slice(i, i + 2), `e${n}`)
    seen.push([n, ...pair])
  }
  return { kit, seen }
}

function actors(ctx, source, views, cast, pages) {
  const { spec } = source,
    game = ctx.r.engine === 'game'
  const calls = plans[spec.fragment].runs.filter(([, , ip]) => game || ![18260, 17327].includes(ip))
  const runs = runOrder(ctx, calls)
  const sounds = bindBattleSounds(ctx.recording.events)
  assert.deepEqual([sounds.requests, sounds.sounds], [[], []])
  const fixed = fieldCast(
    views,
    cast,
    source,
    game,
    new Set([...butterflies, 'e2150', 'e2164', 'e2167', 'e2208']),
  )
  const residents = capitalResidents(ctx, source, views, cast)
  const corridor = corridorCast(ctx, source, views, cast)
  const garden = gardenCast(ctx, source, views, cast)
  const stairs = spec === peony ? [] : estateStairs(views[0], spec === visit)
  const bedroom = spec === visit ? bedActors(ctx, views[0].rooms.at(-1)) : undefined
  const pose = views.flatMap((view, i) =>
    view.rooms.map((room) => {
      const scene = room[0].pass.scene
      if (scene === 's118') return estateWalk(ctx, source, room)
      if (scene === 's124' && (i || spec === dinner)) {
        for (const v of room) {
          checkPose(v, game, 'e2207', [912, 568], 1, 3)
          checkPose(v, game, 'e2209', [912, 552], 0, 0)
        }
      }
      if (scene === 's120')
        for (const v of room) {
          checkPose(v, game, 'e2193', [544, 544], 3, 3)
          checkPose(v, game, 'e2194', [672, 528], 0, 0)
        }
      if (scene === 's108' && spec === dinner)
        for (const v of room) checkPose(v, game, 'e2001', [912, 1128], 1, 1)
      if (scene === 's108' && spec === peony) {
        const frames = i ? [9] : [9, 6, 9, 6, 9]
        assert.deepEqual(
          actorDraws(room, 'e2000'),
          frames.map((f) => [800, 1408, f === 9 ? 'right' : 'up', f]),
        )
      }
      return compact(room, ({ row }) => {
        const single =
          scene === 's120' ||
          (spec === visit &&
            !i &&
            scene === 's124' &&
            row.id > pages[8].frame &&
            row.cast.some((a) => a.id === 'e2209') &&
            row.cast.some((a) => a.id === 'e2211'))
        return partyAt(row, single ? [7] : [7, 2])
      })
    }),
  )
  return {
    shared: { state: state(ctx), stairs, pose },
    bedroom,
    fixed,
    corridor,
    garden,
    residents,
    runIds: runs.map((q) => q.runId),
  }
}
export function estateSource(spec) {
  return sideSource(spec, plans[spec.fragment].segments)
}
export function inspectEstate(ctx, source) {
  const { spec } = source
  const plan = plans[spec.fragment]
  const active =
    spec === visit
      ? bedside(ctx)
      : (id) => {
          if (['e2208', 'e2167', 'e2190', 'e2191', 'e2192'].includes(id)) return false
          if (spec === dinner && ['e2207', 'e2209', 'e2001', 'e2193', 'e2194'].includes(id))
            return true
          if (spec === peony && id === 'e2000') return true
        }
  return inspectScene(ctx, source, {
    ...plan,
    active,
    transitions:
      plan.transitions &&
      ((cfg, rows, ...rest) => {
        const x = plan.transitions(cfg, rows, ...rest)
        if (cfg.game) stairHold(rows, x.masked, spec === visit)
        return x
      }),
    inputs: plan.controls,
    track: spec.track,
    lengths: [...plan.lengths, ...(ctx.fresh ? [1] : [])],
    special: actors,
  })
}
const pair = (spec) => async (g, r) => compareSide(g, r, await estateSource(spec), inspectEstate)
export const compareVisit = pair(visit)
export const compareDinner = pair(dinner)
export const comparePeony = pair(peony)
