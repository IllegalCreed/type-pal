import assert from 'node:assert/strict'
import { sideSource } from './baihe-side-evidence.mjs'
import { halls } from './shushan-halls.mjs'

const landing = (s, owner, first, leg, x, y, behavior = 'default', step = 'initial') => ({
  scene: `s${s}`,
  owner,
  first,
  leg,
  position: [x, y, 0],
  behavior,
  step,
})
const entry = (s, first, behavior = 'default', step = 'initial') => ({
  scene: `s${s}`,
  owner: null,
  first,
  behavior,
  step,
})
const audience = landing(159, 2650, 22833, 0, 112, 45)
const toTemple = (leg) => landing(160, 2675, 22635, leg, 115, 77)
const toRear = (leg) => landing(159, 2653, 22623, leg, 112, 32)
const toStudy = (leg) => landing(159, 2655, 22639, leg, 98, 44)
const fromStudy = (leg) => landing(160, 2674, 22643, leg, 70, 29)
const toLaboratory = (leg) => landing(159, 2654, 22631, leg, 101, 40)
const table = (leg) => landing(160, 2677, 23009, leg, 110, 70, 'legacy-001')
const repeat = (s, actor, ip, leg, col, row) =>
  landing(s, actor, ip, leg, col, row, 'default', 'legacy-002')
const listeners = (leg) => [
  landing(158, 2646, 22870, leg, 114, 57),
  repeat(158, 2646, 22881, leg, 114, 57),
  landing(158, 2647, 22887, leg + 1, 118, 56),
  repeat(158, 2647, 22902, leg + 1, 118, 56),
]
// Game invokes a one-command return hook after the first visit.
// Reforge consumes the corresponding completed scene step.
const quietHall = entry(159, 22832)
const quietYard = entry(158, 23278)

const scripts = {
  hall: {
    lengths: [44],
    calls: [landing(157, 2641, 22615, 0, 122, 42), entry(159, 22681)],
    pages: [25],
  },
  porch: {
    lengths: [30, 3],
    calls: [
      landing(159, 2652, 22619, 0, 113, 76),
      landing(157, 2641, 22615, 1, 119, 42),
      quietHall,
    ],
    pages: [],
  },
  pearl: {
    lengths: [2, 2, 12, 11],
    calls: [
      audience,
      landing(159, 2651, 22858, 1, 110, 45),
      landing(159, 2654, 22631, 2, 103, 40),
      landing(160, 2676, 22921, 3, 110, 70),
    ],
    pages: [5, 1, 15],
  },
  farewell: {
    lengths: [12, 9, 6],
    calls: [
      toTemple(0),
      quietHall,
      landing(159, 2651, 23013, 1, 108, 45, 'legacy-001'),
      landing(159, 2650, 23023, 2, 112, 45, 'legacy-001'),
      entry(158, 23189, 'legacy-001'),
    ],
    pages: [1, 32, 15],
  },
  front: {
    lengths: [13, 5, 22, 7, 13],
    calls: [
      landing(157, 2642, 22907, 0, 120, 75),
      repeat(157, 2642, 22910, 0, 120, 75),
      landing(157, 2643, 22918, 1, 124, 74),
      landing(157, 2640, 22611, 2, 122, 94),
      entry(155, 22536, 'default', 'legacy-002'),
      landing(155, 2520, 22607, 3, 132, 36),
      repeat(157, 2642, 22910, 4, 120, 75),
    ],
    pages: [1, 2, 1, 2],
  },
  early: {
    lengths: [2, 29, 22, 5, 1, 2, 20, 44, 11, 12, 5, 13],
    calls: [
      audience,
      repeat(159, 2650, 22853, 0, 112, 45),
      toRear(1),
      ...listeners(2),
      landing(158, 2645, 22861, 4, 118, 55),
      landing(158, 2645, 22861, 5, 118, 55),
      landing(158, 2644, 22627, 6, 118, 77),
      quietHall,
      toStudy(7),
      fromStudy(9),
      quietHall,
      toLaboratory(10),
      landing(160, 2677, 23006, 11, 109, 69),
    ],
    pages: [5, 1, 2, 1, 4, 1, 1, 1, 1],
  },
  locked: {
    lengths: [2, 12, 44, 21],
    calls: [table(0), toTemple(1), quietHall, toRear(2), landing(158, 2645, 22861, 3, 117, 55)],
    pages: [1, 1],
  },
  remedies: {
    lengths: [12, 8, 4, 4, 5, 5, 4],
    calls: [
      landing(160, 2680, 25042, 0, 116, 64),
      landing(160, 2679, 25037, 1, 110, 64),
      landing(160, 2681, 25047, 2, 107, 63),
      landing(160, 2682, 25052, 3, 107, 65),
      landing(160, 2683, 25057, 4, 107, 68),
      landing(160, 2684, 25062, 5, 107, 71),
      landing(160, 2685, 25067, 6, 107, 73),
    ],
    pages: [0, 0, 0, 0, 0, 0, 0],
  },
  revisit: {
    lengths: [3, 14, 42, 11, 12, 5, 11, 12, 40, 22, 5, 4],
    calls: [
      landing(158, 2648, 23283, 0, 114, 63),
      landing(158, 2644, 22627, 1, 114, 77),
      quietHall,
      toStudy(2),
      landing(160, 2678, 23021, 3, 61, 26),
      fromStudy(4),
      quietHall,
      toLaboratory(5),
      table(6),
      toTemple(7),
      quietHall,
      toRear(8),
      quietYard,
      ...listeners(9),
    ],
    pages: [1, 1, 1, 2, 1, 4, 1],
  },
}

// Named command spans come from the real dispatcher. Stop only at the
// original end opcode, including 0x01 (a retained continuation).
export async function hallSource(name) {
  assert(Object.hasOwn(halls, name))
  const spec = halls[name]
  const plan = scripts[name]
  const intervals = spec.visits.map((v) => [v.first, v.last, v.scene])
  if (name === 'hall') intervals.push([22681, 22831, 's159'])
  if (name === 'farewell') intervals.push([23023, 23188, 's159'], [23189, 23277, 's158'])
  const source = await sideSource(spec, intervals)
  const { commands, groups } = source
  // Long speeches retain the same portrait and name on their continuation
  // pages, even when there is no new heading opcode on the original disk.
  for (const group of groups) {
    if (group.speaker !== '酒剑仙') continue
    const key = source.actors.find((a) => a.id === 'jiu-jianxian').name
    assert.equal(source.locale[key], group.speaker)
    if (group.speakerKey) assert.equal(group.speakerKey, key)
    group.speakerKey = key
  }
  const calls = plan.calls.map((call) => {
    let last = call.first
    while (commands[last]?.op !== 'end') {
      assert(commands[last] && last - call.first < 200, `unterminated L${call.first}`)
      last++
    }
    return { ...call, last }
  })
  const contacts = calls.filter((c) => c.owner).map((c) => [c.scene, `e${c.owner}`, c.position])
  const scenes = [spec.start.scene]
  const ports = []
  const transferLegs = []
  for (const call of calls) {
    assert.equal(call.scene, scenes.at(-1))
    for (let ip = call.first; ip <= call.last; ip++) {
      if (commands[ip].op !== 'loadScene') continue
      scenes.push(`s${commands[ip].sceneId - 1}`)
      ports.push(ip)
      transferLegs.push(call.leg)
    }
  }
  assert.equal(scenes.at(-1), spec.end.scene)
  const pages = intervals.map(
    ([first, last]) =>
      groups.filter((g) => {
        const ip = g.rows[0].ip
        return ip >= first && ip <= last && g.slot !== 'narration'
      }).length,
  )
  // Repeated refusals and the second weather enquiry deliberately share a source span.
  for (const [i, span] of intervals.entries()) {
    const uses = intervals.filter(([a, b]) => a === span[0] && b === span[1]).length
    pages[i] /= uses
  }
  assert.deepEqual(pages, plan.pages)
  assert.equal(
    pages.reduce((n, count) => n + count, 0),
    spec.pages ?? spec.visits.reduce((n, v) => n + v.pages, 0),
  )
  return {
    ...source,
    name,
    calls,
    scenesVisited: scenes,
    contacts,
    ports,
    transferLegs,
    lengths: plan.lengths,
  }
}
