import assert from 'node:assert/strict'
import { askActor } from './capital-parcel.mjs'
import { playCapital } from './capital-quay.mjs'
import { arrive, cliffs, driver, farm, road, trail, treasure, village } from './miao-peach-road.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { point } from './yangzhou-visits.mjs'

const entry = 'miao-peach-village'
const scene = 's175'
function conversation(parent, fragment, name, range, steps, end, step) {
  const s = parent.end.scene
  const visits = []
  const legs = steps.map(([owner, moves, at, after, talks], leg) => {
    const id = `meet-${owner}`
    for (const [first, last, pages, stage = 'initial', manual = false] of talks) {
      visits.push({
        scene: s,
        owner,
        first,
        last,
        pages,
        stage,
        leg,
        id: `${id}-${first}`,
        touch: !manual,
        after,
      })
    }
    return [id, moves, at, owner, s, visits.at(-1).touch ? 'dialogue' : 'ready', after]
  })
  return {
    ...road(parent, entry, fragment, name, 56, [range], legs, end, step, visits),
    conversation: true,
  }
}

const fled = point(scene, 141, 59, 'up')
const first = conversation(
  arrive,
  '207',
  'frightened',
  village,
  [[2896, 'L4', [144, 59], fled, [[26793, 26811, 2]]]],
  fled,
  ['R1', [142, 59], 'right'],
)
const plea = point(scene, 121, 93, 'down')
const appeal = [[26860, 27058, 33]]
export const tao = conversation(
  first,
  '208',
  'a-tao',
  village,
  [[2908, 'L6 D29 L14 D5', [121, 93], plea, appeal]],
  plea,
  ['U1', [121, 92], 'up'],
)
const refusals = conversation(
  first,
  '207-refusals',
  'closed-doors',
  village,
  [
    [2896, 'U11 L9', [132, 48], point(scene, 132, 48, 'left'), [[26812, 26819, 1, 'legacy-002']]],
    [2897, 'D12', [132, 60], point(scene, 132, 60, 'down'), [[26826, 26847, 3]]],
    [2899, 'D15 L8', [124, 75], point(scene, 124, 75, 'left'), [[26848, 26853, 1]]],
    [2908, 'L3 D18', [121, 93], plea, appeal],
  ],
  plea,
  ['U1', [121, 92], 'up'],
)
const other = point(scene, 134, 67, 'left')
const family = conversation(
  first,
  '207-family',
  'other-kin',
  village,
  [[2898, 'L6 D8 L1', [134, 67], other, [[26826, 26847, 3]]]],
  other,
  ['R1', [135, 67], 'right'],
)
const ask = (first, last, stage = 'initial') => [first, last, 1, stage, true]
const talk = (id, moves, x, y, face, ...entries) => [
  id,
  moves,
  [x, y],
  point(scene, x, y, face),
  entries,
]
const residents = conversation(
  tao,
  '208-talk',
  'residents',
  village,
  [
    talk(
      2908,
      'D1',
      121,
      94,
      'down',
      ask(27059, 27064, 'legacy-002'),
      ask(27065, 27069, 'legacy-003'),
    ),
    talk(2909, 'U2 L1 R1', 121, 92, 'right', ask(27084, 27087), ask(27088, 27091, 'legacy-002')),
    talk(2913, 'U4 R3 U1 D1', 124, 88, 'down', ask(27108, 27110)),
    talk(2912, 'L1', 123, 88, 'left', ask(27100, 27104), ask(27105, 27107, 'legacy-002')),
    talk(2910, 'L2', 121, 88, 'left', ask(27092, 27095)),
    talk(2911, 'L1', 120, 88, 'left', ask(27096, 27099)),
  ],
  point(scene, 120, 88, 'left'),
  ['R1', [121, 88], 'right'],
)
const farmland = road(
  tao,
  entry,
  '209',
  'farmland',
  56,
  [village, farm],
  [['beyond-village', 'D1 L14', [147, 88], 2893, 's190']],
  point('s190', 147, 88, 'left'),
  ['L1', [146, 88], 'left'],
)
const revisit = road(
  farmland,
  entry,
  '209-return',
  'farmland-return',
  56,
  [farm, village],
  [
    ['village-fields', 'R2', [109, 92], 3196, 's175'],
    ['leave-village', 'L2', [147, 88], 2893, 's190'],
  ],
  point('s190', 147, 88, 'left'),
  ['L1', [146, 88], 'left'],
)
const swale = treasure(
  farmland,
  entry,
  '210',
  farm,
  56,
  [[3210, 37671, 152, 'U1 L27 U13 L2 U7 L14 U8', 104, 59]],
  'D',
)
const field = treasure(
  swale,
  entry,
  '211',
  farm,
  56,
  [[3214, 37671, 152, 'D10 R14 D6 R2 D12 R10 D8 L18 U12 L3 U9 L13 U15 R2 U9 L14 U1', 84, 49]],
  'D',
)
const bend = trail(
  field,
  entry,
  '212',
  'fields-west',
  farm,
  56,
  'R1 U9 R7 U8 L42',
  [50, 32],
  'left',
  ['R1', [51, 32], 'right'],
)
const track = trail(
  bend,
  entry,
  '213',
  'fields-north',
  farm,
  56,
  'U28 R9 U11 R15 D6 R14',
  [88, -1],
  'right',
  ['L1', [87, -1], 'left'],
)
const guard = trail(
  track,
  entry,
  '214',
  'song-approach',
  farm,
  56,
  'D10 R11 D4 R8 U15 R1',
  [108, -2],
  'right',
  ['L1', [107, -2], 'left'],
)
const saved = point('s190', 108, -4, 'up')
const scholar = conversation(
  guard,
  '215',
  'song-hewen',
  farm,
  [[3197, 'U1', [108, -3], saved, [[27111, 27194, 17]]]],
  saved,
  ['D1', [108, -3], 'down'],
)
const speaking = point('s190', 108, -5, 'up')
const reminder = conversation(
  scholar,
  '215-reminder',
  'song-reminder',
  farm,
  [[3197, 'U1', [108, -5], speaking, [ask(27195, 27199, 'legacy-002')]]],
  speaking,
  ['D1', [108, -4], 'down'],
)
const peak = road(
  scholar,
  entry,
  '216',
  'peak',
  56,
  [farm, cliffs],
  [['enter-peak', 'U2 L6', [166, 69], 3195, 's181']],
  point('s181', 166, 69, 'left'),
  ['L1', [165, 69], 'left'],
)
const retreat = road(
  peak,
  entry,
  '216-return',
  'peak-return',
  56,
  [cliffs, farm],
  [
    ['peak-retreat', 'R2', [104, -8], 2977, 's190'],
    ['peak-reenter', 'L2', [166, 69], 3195, 's181'],
  ],
  point('s181', 166, 69, 'left'),
  ['L1', [165, 69], 'left'],
)
export const approach = road(
  peak,
  entry,
  '217',
  'taoist-approach',
  56,
  [cliffs],
  [['below-the-cliff', 'L10 D9 L24 D3 L2', [130, 81]]],
  point('s181', 130, 81, 'left'),
  ['R1', [131, 81], 'right'],
)

const pickups = [
  treasure(
    field,
    entry,
    '211-tea',
    farm,
    56,
    [
      [3213, 37629, 113, 'R1 U7 R16 U17 L19 U1', 82, 24],
      [3216, 37557, 110, 'D1 R18 D6', 100, 31],
    ],
    'U',
  ),
  treasure(bend, entry, '212-stone', farm, 56, [[3215, 37629, 113, 'R24 U15 L14 U1', 60, 16]], 'D'),
  treasure(track, entry, '213-venom', farm, 56, [[3212, 37503, 145, 'L1 U2 L8', 79, -3]], 'R'),
]

// The woman's turn at L26790 and her touch range at L26791
// belong to a running background action. Observe its arrival and the
// following world beats even though the player can already walk.
async function settleAtDoor(ctx) {
  const game = ctx.engine === 'game'
  const handle = await ctx.page.waitForFunction(
    (g) => {
      const a = window.__readErrandStatus().final?.actors?.e2896
      if (!a?.visible || a.facing !== 'right') return false
      const [x, y] = a.position
      if (g ? x !== 1344 || y !== 1408 : x !== 130 || y !== 46) return false
      return g ? window.__tpgs.frameNum : window.__tpE2e.dumpMotionState().worldTick
    },
    game,
    { timeout: 6500 },
  )
  const tick = await handle.jsonValue()
  await handle.dispose()
  await ctx.page.waitForFunction(
    ({ game, tick }) =>
      (game ? window.__tpgs.frameNum : window.__tpE2e.dumpMotionState().worldTick) >= tick + 2,
    { game, tick },
    { timeout: 2000 },
  )
}
function talkTo(spec, args, live) {
  return playCapital(spec, args, live, async (ctx) => {
    for (const [i, leg] of spec.walks.entries()) {
      await ctx.walk(leg)
      for (const v of spec.visits.filter((q) => q.leg === i)) {
        if (v.touch) await ctx.advance(v.id, v.pages, v.scene)
        else await askActor(ctx, v.id, v.after, v.owner, v.pages)
        await ctx.control(v.after)
        if (v.first === 26793) await settleAtDoor(ctx)
        if (v.owner === 2899)
          await ctx.page.waitForFunction(
            () => window.__readErrandStatus().final?.actors?.e2899?.visible === false,
            undefined,
            { timeout: 5500 },
          )
      }
    }
  })
}
const play = (s) => (s.conversation ? [s, talkTo] : driver(s))
export const peachVillage = [
  first,
  tao,
  farmland,
  swale,
  field,
  bend,
  track,
  guard,
  scholar,
  peak,
  approach,
].map(play)
export const villageRoutes = [
  ...peachVillage,
  ...[refusals, family, residents, revisit, reminder, retreat, ...pickups].map(play),
]
if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  const [spec, run] = villageRoutes.find(([s]) => s.fragment === id) ?? []
  assert(spec)
  await run(spec, args)
}
