// Inputs are fixed before the run. Only comparison requires the separately
// reviewed contact list. The discovery run may use the same walk without it.
import assert from 'node:assert/strict'
import { hike } from './guiyin-hike.mjs'
import { mountainFights } from './mountain-fights.mjs'

export { runHike, watchTrail } from './guiyin-hike.mjs'
export { mountainFights }

const passages = {
  102: {
    // Hiring the scholar executes L16480 after L16454. Both face down.
    // The last three approach steps before the conversation were up.
    start: [131, 19],
    facing: 'down',
    music: 35,
    afterSword: true,
    ranges: [
      ['s102', 1879, 1903, 'map-097'],
      ['s101', 1842, 1878, 'map-098'],
    ],
    legs: [
      ['mountain-pass', 'U2 L12 U4 L16 U16 L18 D8 L6 D7 R5 D14 R7 D21 L10', 's101', [165, 53]],
    ],
    step: ['left', 'L1', [164, 53], 'left'],
    plan: { gates: [[1880, 15487]], entries: [21512], lengths: [146], tracks: [35, 35] },
  },
  104: {
    start: [152, 68],
    facing: 'left',
    music: 82,
    ranges: [
      ['s104', 1925, 1963, 'map-100'],
      ['s106', 1968, 1989, 'map-101'],
    ],
    legs: [
      [
        'mountain-descent',
        'L31 D9 R6 D8 L3 D3 L18 U2 L7 U18 L18 U15 L6 U12 L9 U11 R17 U9 R6 D6 R11 D9 R6 D10 R5 U4 R5 U10 R14 U11 L9 D4 L12 U2 L15 U10 L5 U6 R11 D8 R9 U13 L12 U6 L16 U12 L8 U7 L12 D41 L17 U20 L10 D19',
        's106',
        [85, -20],
      ],
    ],
    step: ['down', 'D1', [85, -19], 'down'],
    plan: { gates: [[1927, 21166]], entries: [16375], lengths: [583], tracks: [82, 12] },
  },
}

export function mountainPassage(n, shift = 0) {
  assert(Number.isInteger(n) && Object.hasOwn(passages, n))
  const p = structuredClone(passages[n])
  if (shift !== 0) {
    assert.equal(n, 102)
    assert.equal(shift, 1)
    p.start = [131, 18]
    p.facing = 'up'
    p.legs[0][1] = p.legs[0][1].replace(/^U2 /u, 'U1 ')
    p.plan.lengths[0]--
  }
  return p
}

export function mountainHike(previous, { n, fragment, name, endEvent }) {
  const p = mountainPassage(n, n === 102 && previous.end.position[1] === 18 ? 1 : 0)
  assert(p && fragment && name && endEvent)
  assert.deepEqual([previous.end.scene, previous.end.position], [`s${n}`, p.start])
  if (p.facing) assert.equal(previous.end.facing, p.facing)
  const fights = mountainFights(n)
  const spec = hike(previous, { ...p, fragment, name, endEvent, fights })
  return {
    ...spec,
    afterSword: p.afterSword,
    crossing: p.plan,
  }
}
