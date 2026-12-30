import assert from 'node:assert/strict'
import { encounterFiles } from './capital-encounter.mjs'
import { installTeachingFilm } from './jiu-jianxian-film.mjs'
import { mingObservation } from './shushan-ming-draws.mjs'
import { playMing, winPillar } from './shushan-pillar-battle.mjs'
import { towerExit } from './shushan-tower.mjs'
import { observeStoryBattle } from './story-battle-observation.mjs'
import { STORY_PAGE_WAITING } from './story-battle-playback.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { caveVictoryObserver, unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
import { enemyImage } from './tower-fights.mjs'
import { askKey, branch, point } from './yangzhou-visits.mjs'

const pool = [144, 2390, 2396, 185]
const water = [152, 2473, 2475, 74]
const trip = point('s152', 78, -27, 'down')
const dive = point('s144', 54, -20, 'right')
const bedside = point('s174', 47, 14, 'right')
const images = [
  'data/extracted/data/rng-frames.json',
  'packages/game/src/shell/rng-player.ts',
  'packages/reforge/src/frame-animation-player.ts',
  ...['02', '04', '05'].flatMap((n) => [
    `data/extracted/data/animation/rng-${n}.rle`,
    `projects/pal/assets/migrated/frame-animations/0${n}.tpfs`,
  ]),
]
const collapse = [
  [149, 2456, 2463, 144],
  [150, 2464, 2466, 137],
  [151, 2467, 2472, 102],
  [173, 2866, 2867, 20],
  [174, 2868, 2886, 202],
  [193, 3318, 3332, 31],
  [194, 3333, 3336, 15],
  [195, 3337, 3340, 33],
  [196, 3341, 3344, 18],
  [197, 3345, 3345, 90],
  [198, 3346, 3348, 109],
  [199, 3349, 3350, 74],
  [177, 2944, 2946, 201],
]

assert.deepEqual(
  [towerExit.fragment, towerExit.endEvent, towerExit.end],
  ['148', 'after-enter-lower-hall', point('s145', 87, 58, 'left')],
)
function segment(previous, route, extra) {
  return {
    ...branch(previous, { visits: [], ...route }),
    entry: 'shushan-pillars',
    traceConfig: 'scripts/e2e/shushan-pool.config.mts',
    extraSources: [
      ...encounterFiles,
      ...(extra.dragon ? [enemyImage(extra.dragon.foe)] : []),
      ...(extra.last ? images : []),
    ],
    ...extra,
  }
}

// L23935 moves from the contact tile [76,-20] before the first page.
// The s153 dialogue runs inside the arrival hook. Only s152 releases control.
export const ming = segment(
  towerExit,
  {
    fragment: '149',
    name: 'shushan-ming',
    track: 81,
    endEvent: 'three-at-the-water',
    ranges: [
      [145, 2397, 2402, 74],
      [169, 2849, 2851, 9],
      [170, 2852, 2852, 119],
      [171, 2853, 2853, 18],
      [153, 2476, 2489, 74],
      water,
    ],
    legs: [['reunion', 'L16 U26 L2 U9 R11 U13 L4 U30', [75, -24], 2399, 's145', 'dialogue', trip]],
    end: trip,
    step: ['R1', [79, -27], 'right'],
  },
  { actor: 'e2399', foot: point('s145', 76, -20, 'up'), pages: 86, battlePages: 13 },
)

export const outlet = segment(
  ming,
  {
    fragment: '150',
    name: 'shushan-outlet',
    track: 36,
    endEvent: 'at-the-seven-pillars',
    ranges: [water, pool],
    legs: [
      ['find-outlet', 'L2 D37 R4 D13 L11 D9 R2 D8 R25 U3', [96, 37], 2474, 's152', 'ready', dive],
    ],
    end: dive,
    step: ['R1', [55, -20], 'right'],
  },
  { actor: 'e2474', foot: point('s152', 96, 37, 'up'), pages: 0, battlePages: 0 },
)

// Stay on the search tile for the first six collapses. The readback probe
// takes the first free step of the next approach, in a separate context.
const columns = [
  ['wind', 2395, 6950, 2680, 'R14 D2 R5', 73, -18, 'right', ['D1', [73, -17], 'down']],
  ['earth', 2392, 7550, 2896, 'D22 L8 D1 L4', 61, 5, 'left', ['D1', [61, 6], 'down']],
  [
    'metal',
    2391,
    9000,
    3100,
    'D4 L1 D19 R23 U18 R13 D19 R3 D38 R1 D1',
    100,
    68,
    'down',
    ['R1', [101, 68], 'right'],
  ],
  ['fire', 2393, 8350, 3020, 'R17 U5 R16 D1 R5', 138, 64, 'right', ['U1', [138, 63], 'up']],
  ['ice', 2394, 7250, 2950, 'U1 L21 D5 L17 U23', 100, 45, 'up', ['L1', [99, 45], 'left']],
  ['thunder', 2396, 7250, 2764, 'L1 U16 L4 U17', 95, 12, 'up', ['L1', [94, 12], 'left']],
  [
    'poison',
    2390,
    6350,
    3108,
    'L5 U2 L7 D19 L18 D2 L5 U1',
    60,
    30,
    'up',
    ['R1', [48, 14], 'right'],
  ],
]
export const pillars = { ming, outlet }
let previous = outlet
for (const [i, [name, id, hp, exp, moves, x, y, facing, step]] of columns.entries()) {
  const foot = point('s144', x, y, facing)
  const last = id === 2390
  const end = last ? bedside : foot
  const entry = 24784 + 3 * (id - 2390)
  const team = 305 + id - 2390
  const foe = 539 + id - 2390
  const dragon = {
    entry,
    team,
    foe,
    hp,
    exp,
    prior: columns.slice(0, i).map((row) => row[1]),
    gate: {
      encounters: [[144, id, entry, team, [[foe, hp]]]],
      field: 32,
      gameParty: [1, 0, 2],
      roles: ['zhao-linger', 'li-xiaoyao', 'lin-yueru'],
    },
  }
  const spec = segment(
    previous,
    {
      fragment: String(151 + i),
      name: `shushan-${name}`,
      track: 36,
      endEvent: last ? 'first-control-at-healers-home' : `${name}-pillar-broken`,
      ranges: last ? [pool, ...collapse] : [pool],
      legs: [[`face-${name}`, moves, foot.position, id, 's144', 'ready', end]],
      end,
      step,
    },
    { actor: `e${id}`, foot, dragon, last, pages: last ? 36 : 0, battlePages: 0 },
  )
  pillars[name] = spec
  previous = spec
}
export const pillarExit = previous

function bindMovies() {
  const player = window.__palacePresentation
  const read = player.read.bind(player)
  player.read = () => ({ ...read(), film: window.__teachingFilm.read() })
}

export function observePillars(spec, engine) {
  const contacts = spec.ranges.flatMap(([n, lo, hi]) =>
    Array.from({ length: hi - lo + 1 }, (_, i) => ({ scene: `s${n}`, owner: `e${lo + i}` })),
  )
  const visits = Object.keys(spec.maps)
  const camera = observeStoryBattle(visits, {
    engine,
    scene: spec.start.scene,
    gameScene: Number(spec.start.scene.slice(1)) + 1,
    owner: spec.actor,
    seed: 4,
    watched: contacts.map((c) => c.owner),
    routeContacts: contacts,
    visitScenes: visits,
    longGameVisit: true,
    longDialogue: true,
    ...(spec === ming && { handoffScene: 's153' }),
  })
  const sinks = [camera]
  if (spec === ming) sinks.push(mingObservation(engine))
  if (spec.dragon) sinks.push(caveVictoryObserver(engine, spec.dragon.gate))
  if (spec.last) sinks.push(`(${installTeachingFilm})()`, `(${bindMovies})()`)
  return observeRouteAudio(sinks.join(';'))
}

// The generic reader has a 20 s gap budget. Some automatic passages cross
// several maps and films. Wait on the first real input receiver, never a timer.
async function resume(ctx, scene, id, count) {
  const receipt = await ctx.page.waitForFunction(
    ({ waiting, last }) => {
      const { overflow, state } = window.__defeat.read()
      if (overflow) throw new Error('dialogue observation overflow')
      const b = state?.box
      if (!b?.text || !waiting.includes(b.phase)) return false
      const key = JSON.stringify([b.id, b.page, b.at, b.speaker, b.text])
      return key !== last && state.scene
    },
    { waiting: [...STORY_PAGE_WAITING], last: ctx.report.pages.at(-1)?.key },
    { timeout: 145_000 },
  )
  assert.equal(await receipt.jsonValue(), scene, id)
  await receipt.dispose()
  await ctx.advance(id, count, scene)
}
async function reunion(ctx) {
  await ctx.advance('first-sight', 1, 's145')
  await resume(ctx, 's145', 'recognition', 1)
  await resume(ctx, 's145', 'return-to-tower', 9)
  await ctx.battle()
  await resume(ctx, 's153', 'escape-plan', 68)
  await resume(ctx, 's153', 'into-the-pool', 7)
}
async function aftermath(ctx) {
  await ctx.advance('all-seven', 1, 's144')
  await resume(ctx, 's174', 'awake', 5)
  await resume(ctx, 's174', 'the-remedy', 20)
  await resume(ctx, 's174', 'remembering-yueru', 1)
  await resume(ctx, 's177', 'the-masters', 9)
}

export function runPillars(spec, args = process.argv.slice(2), live) {
  assert(Object.values(pillars).includes(spec))
  return runSuzhouStory({
    ...spec,
    args,
    live,
    end: () => spec.end,
    fresh: spec.freshStep,
    scenes: Object.keys(spec.maps),
    maps: [...new Set(Object.values(spec.maps).map((m) => Number(m.slice(4))))],
    observation: (engine) => observePillars(spec, engine),
    ...(spec === ming && { playBattle: playMing }),
    ...(spec.dragon && { quickVictory: (ctx) => winPillar(ctx, spec) }),
    beats: Array(spec.pages + spec.battlePages).fill(0),
    async story(ctx) {
      const { engine, page, report, walk, control, press, battle } = ctx
      if (!live || live.chapterEntry) await unlockCaveAudio(page, engine, spec.track)
      report.before = await readTravelKit(page, engine)
      await walk(spec.walks[0])
      if (spec === ming) await reunion(ctx)
      else {
        await control(spec.foot)
        await press(askKey(engine), `ask ${spec.actor}`)
        if (spec.dragon) {
          await battle()
          if (spec.last) await aftermath(ctx)
        }
        // The outlet's 9191 scroll owns a native 1.4 s dismissal.
      }
      await control(spec.end)
      report.after = await readTravelKit(page, engine)
      assert.deepEqual(
        [report.pages.length, report.battlePages.length],
        [spec.pages, spec.battlePages],
      )
      assert.deepEqual(
        report.after.party,
        spec.last ? ['li-xiaoyao'] : ['zhao-linger', 'li-xiaoyao', 'lin-yueru'],
      )
    },
  })
}

export const pillarMain = Object.values(pillars).map((spec) => ({
  spec,
  run: (args, live) => runPillars(spec, args, live),
}))
export function pillarFor(name) {
  const spec = Object.values(pillars).find((p) => p.fragment === name)
  if (spec) return spec
  assert(Object.hasOwn(pillars, name))
  return pillars[name]
}
if (directStoryCommand(import.meta.url)) {
  const [name, ...args] = process.argv.slice(2)
  await runPillars(pillarFor(name), args)
}
