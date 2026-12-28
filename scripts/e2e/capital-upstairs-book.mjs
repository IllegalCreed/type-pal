import assert from 'node:assert/strict'
import { lian } from './capital-lian.mjs'
import { door, range } from './capital-market-evidence.mjs'
import { questSource, stairs } from './capital-quest-book.mjs'
import { snow } from './capital-snow.mjs'

const enter = [
  { ...door('s100', 1819, 15759, 93, 32), last: 15773, touch: true, id: 'alone', pages: 1 },
  stairs(true),
]
function talk(id, at, owner, first, last, pages, stage = 'initial', behavior = 'default') {
  return { id, scene: at.scene, at, owner, first, last, pages, stage, behavior }
}

// A rejected prompt jumps to a separate script. Its text and the reset
// target are independent evidence of the next legal Search.
function choice(v, ip, yes, delta, fallback) {
  const answer = { yes, delta }
  if (yes) return { ...v, choice: ip, answer }
  return {
    ...v,
    choice: ip,
    answer,
    ips: [...range(v.first, ip), ...range(fallback, v.last)],
    spans: [
      [v.first, ip, v.scene],
      [fallback, v.last, v.scene],
    ],
  }
}

export async function snowSource() {
  const at = snow.walks[2].completion,
    girl = snow.walks[3].completion
  const reply = (id, last, pages) => talk(id, snow.end, 2292, 15959, last, pages, 'legacy-002')
  const source = await questSource(snow, [
    ...enter,
    choice(talk('decline', at, 2292, 15943, 16011, 3), 15947, false, 0, 15999),
    {
      ...choice(talk('invitation', at, 2292, 15943, 15958, 2), 15947, true, -2000),
      transfer: 'visit',
    },
    {
      id: 'introduction',
      scene: 's133',
      owner: null,
      touch: true,
      first: 16048,
      last: 16180,
      pages: 25,
    },
    talk('regrets', girl, 2315, 16022, 16027, 1),
    talk('lament', girl, 2315, 16028, 16030, 1, 'legacy-002'),
    talk('resolve', girl, 2315, 16031, 16033, 1, 'legacy-003'),
    door('s133', 2314, 15871, 106, 35),
    choice(reply('approve', 15967, 1), 15962, true, 0),
    choice(reply('disapprove', 15992, 6), 15962, false, 0, 15968),
    talk('recollection', snow.end, 2292, 15993, 15998, 1, 'recovered-001'),
  ])
  return { ...source, heldAfter: [8] }
}
export async function lianSource() {
  const offer = (id, last, pages) => talk(id, lian.start, 1825, 17785, last, pages, 'legacy-002')
  const no = choice(offer('decline-lead', 17784, 0), 17789, false, 0, 17784)
  // L17784 is the previous interaction's advancing end, so it restores L17785.
  no.last = 17789
  const src = await questSource(lian, [
    no,
    choice(offer('buy-lead', 17824, 7), 17789, true, -100),
    talk('beggar-after', lian.start, 1825, 17825, 17827, 1, 'legacy-003'),
    ...enter,
    door('s131', 2291, 15883, 102, 6),
    { scene: 's132', owner: null, first: 21575, last: 21576 },
    talk('false-lead', lian.end, 2313, 20013, 20027, 4, 'initial', 'legacy-001'),
    talk('usual-greeting', lian.end, 2313, 15923, 15926, 1, 'ordinary-greeting', 'legacy-001'),
  ])
  assert.deepEqual(src.commands[17823].operands, [2314, 20013, 0])
  assert.equal(src.commands[20027].resetTo, 15923)
  return src
}
