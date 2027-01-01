import assert from 'node:assert/strict'
import { askActor } from './capital-parcel.mjs'
import { playCapital } from './capital-quay.mjs'
import { road, village } from './miao-peach-road.mjs'
import { tao } from './miao-peach-village.mjs'
import { addStock } from './shushan-pillar-visits.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { waitNotice } from './yangzhou-scholar.mjs'
import { point } from './yangzhou-visits.mjs'

const inside = [191, 3217, 3243, 161]
// All doors are checked from the same post-appeal state. Containers
// in these houses disappear after the grant and have no empty message.
const routes = [
  [[2914, 38340, 'U5 L3 U41 L2', 116, 47, 'left', 102, 1, '发现蟠果']],
  [
    [2887, 25128, 'U5 L4 U12 L6 U1', 126, 40, 'up'],
    [3242, 38394, 'R3 U13', 129, 27, 'up', 110, 1, '发现神仙茶'],
    [3243, 38406, 'R4 L1', 132, 27, 'left', 126, 1, '发现醍醐香'],
    [3217, 25124, 'L5 D15', 110, 77, 'down'],
  ],
  [
    [2888, 25136, 'U5 L3 U42 L12', 90, 31, 'left'],
    [3233, 38286, 'D2 L14', 76, 33, 'left', 88, 1, '发现雄黄酒'],
    [3234, 38286, 'D4 U1', 76, 36, 'up', 88, 1, '发现雄黄酒'],
    [3230, 38382, 'U5', 76, 31, 'up', 131, 1, '发现蜂王蜜'],
    [3232, 38388, 'U4', 76, 27, 'up', 111, 1, '发现灵葫仙丹'],
    [3231, 38256, 'U1', 76, 26, 'up', 78, 1, '发现茶叶蛋'],
    [3218, 25132, 'D6 R16', 108, 46, 'right'],
  ],
  [
    [2889, 25144, 'U5 R11 U24 L2', 78, -15, 'left'],
    [3222, 38376, 'D3 L13', 65, -12, 'left', 109, 1, '发现天仙玉露'],
    [3223, 38334, 'U1', 65, -13, 'up', 101, 1, '发现金创药'],
    [3224, 38310, 'U3', 65, -16, 'up', 95, 1, '发现还魂香'],
    [3225, 38574, 'R3 U4 R1 U1', 69, -21, 'up', 256, 1, '发现铜镜'],
    [3219, 25140, 'D2 L1 D6 R10 U2 R2', 132, 64, 'right'],
  ],
  [
    [2890, 25152, 'U5 L3 U34 L21 U12 L7', 41, 3, 'left'],
    [3238, 38274, 'D5 L9', 32, 8, 'left', 86, 1, '发现酒'],
    [3237, 38274, 'U2 L1', 31, 6, 'left', 86, 1, '发现酒'],
    [3236, 38370, 'U4 L3 D1', 28, 3, 'down', 108, 1, '发现雪莲子'],
    [3235, 38316, 'R2 U10 L2 D1', 28, -6, 'down', 96, 1, '发现赎魂灯'],
    [3240, 38562, 'R7 U2', 35, -8, 'up', 253, 1, '发现玉镯'],
    [3239, 38358, 'R4 L1', 38, -8, 'left', 106, 1, '发现龙涎草'],
    [3241, 38334, 'R3 L1', 40, -8, 'left', 101, 1, '发现金创药'],
    [3220, 25148, 'D11 R3', 92, 42, 'right'],
  ],
  [
    [2891, 25160, 'U5 R11 U42 L2', 109, 76, 'left'],
    [3228, 38274, 'D1 L9 U4', 100, 73, 'up', 86, 1, '发现酒'],
    [3226, 38274, 'U1', 100, 72, 'up', 86, 1, '发现酒'],
    [3227, 38274, 'U2', 100, 70, 'up', 86, 1, '发现酒'],
    [3229, 38418, 'R2 U4', 102, 66, 'up', 128, 1, '发现紫罂粟'],
    [3221, 25156, 'R7 D10 R2', 132, 46, 'right'],
  ],
]
function house(rows) {
  const door = rows[0][0]
  const outside = door === 2914
  const name = outside ? 'peach-fruit' : `peach-house-${door}`
  const fragment = `208-${outside ? 'fruit' : `house-${door}`}`
  const ranges = outside ? [village] : [village, inside]
  const legs = [],
    visits = [],
    program = [],
    ports = []
  let prior = 's175',
    at
  for (const [i, [owner, ip, moves, x, y, face, item, count, text]] of rows.entries()) {
    const scene = item ? prior : prior === 's175' ? 's191' : 's175'
    const id = `search-${owner}`
    at = point(scene, x, y, face)
    legs.push([id, moves, [x, y], owner, scene])
    program.push([prior, owner, ip])
    if (item)
      visits.push({
        id,
        leg: i,
        owner,
        scene,
        first: ip,
        last: ip + 5,
        item,
        count,
        text,
        pages: 0,
        at,
      })
    else {
      ports.push(ip)
      if (scene === 's175') program.push([scene, null, 26785])
    }
    prior = scene
  }
  const [x, y] = at.position
  const step = ['R1', [x + 1, y], 'right']
  return {
    ...road(tao, 'miao-peach-homes', fragment, name, 56, ranges, legs, at, step, visits),
    worldPages: visits.length,
    home: { program, ports },
  }
}
function collect(spec, args, live) {
  return playCapital(
    spec,
    args,
    live,
    async (ctx) => {
      const { report, engine, page } = ctx
      report.searches = []
      for (const [i, leg] of spec.walks.entries()) {
        await ctx.walk(leg)
        for (const v of spec.visits.filter((q) => q.leg === i)) {
          const before = await readTravelKit(page, engine)
          await askActor(ctx, v.id, v.at, v.owner, 0)
          await waitNotice(page, v.text)
          await ctx.control(v.at)
          const after = await readTravelKit(page, engine)
          assert.deepEqual(after, addStock(before, [v]))
          report.searches.push({ owner: v.owner, before, after })
        }
      }
    },
    ({ before, after }) => assert.deepEqual(after, addStock(before, spec.visits)),
  )
}
export const houseRoutes = routes.map((rows) => [house(rows), collect])
if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  const [spec, run] = houseRoutes.find(([s]) => s.fragment === id) ?? []
  assert(spec)
  await run(spec, args)
}
