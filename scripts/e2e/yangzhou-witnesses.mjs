import assert from 'node:assert/strict'
import { fromCourt } from './yangzhou-street-route.mjs'
import { branch, playVisits, point } from './yangzhou-visits.mjs'

export function keeperBranch(previous) {
  assert.equal(previous.fragment, '073')
  assert.deepEqual(previous.end, point('s093', 82, 31, 'up'))
  return branch(previous, {
    fragment: '073-keeper',
    name: 'yangzhou-keeper',
    endEvent: 'keeper-elusive-thief',
    end: point('s093', 81, 30, 'left'),
    ranges: [[93, 1723, 1759, 86]],
    legs: [['ask-keeper', 'U1 L1', [81, 30]]],
    visits: [
      { id: 'did-you-catch-her', owner: 1740, first: 14331, last: 14333 },
      { id: 'thief-too-cunning', owner: 1740, first: 14334, last: 14338 },
    ].map((v) => ({ ...v, leg: 0, scene: 's093', face: 'left', pages: 1 })),
    step: ['R1', [82, 30], 'right'],
  })
}

export function cluesBranch(previous) {
  assert.equal(previous.fragment, '078')
  assert.deepEqual(previous.end, point('s084', 74, 42, 'down'))
  return branch(previous, {
    fragment: '078-clues',
    name: 'yangzhou-clues',
    endEvent: 'well-sealed',
    end: point('s084', 36, 1, 'left'),
    ranges: [[84, 1573, 1617, 80]],
    legs: [
      ['ask-sixth-aunt', `${fromCourt} U28 L9 U10 L32`, [52, 7]],
      ['ask-third-aunt', 'D2 L3 U1', [49, 8]],
      ['ask-well-guard', 'D6 L11 U13 L2', [36, 1]],
    ],
    visits: [
      { id: 'hidden-chamber', owner: 1607, face: 'left', first: 14180, last: 14190, pages: 2 },
      { id: 'night-visitors', owner: 1608, face: 'up', first: 14191, last: 14207, pages: 3 },
      { id: 'no-entry', owner: 1593, face: 'left', first: 15031, last: 15032, pages: 1 },
    ].map((v, leg) => ({ ...v, leg, scene: 's084' })),
    step: ['R1', [37, 1], 'right'],
  })
}

export function friendsBranch(previous) {
  assert.equal(previous.fragment, '080')
  assert.deepEqual(previous.end, point('s081', 111, 15, 'down'))
  return branch(previous, {
    fragment: '080-friends',
    name: 'yangzhou-friends',
    endEvent: 'friends-after-trial',
    end: point('s081', 110, 19, 'left'),
    ranges: [[81, 1517, 1544, 84]],
    legs: [
      ['ask-cleared', 'L2 D1', [109, 16]],
      ['ask-thanks', 'R2 D3 L1', [110, 19]],
    ],
    visits: [
      { id: 'cleared', owner: 1544, face: 'down', first: 14984, last: 14986 },
      { id: 'thanks', owner: 1543, face: 'left', first: 14980, last: 14983 },
    ].map((v, leg) => ({ ...v, leg, scene: 's081', pages: 1 })),
    step: ['R1', [111, 19], 'right'],
    track: 31,
  })
}

export function runWitnesses(spec, args = process.argv.slice(2), live) {
  return playVisits(spec, args, live, {
    check({ before, after }) {
      assert.deepEqual(before, after)
      if (spec.fragment === '073-keeper') assert.equal(before.inventory['271'], 1)
      assert.deepEqual(
        before.party,
        spec.fragment === '078-clues' ? ['li-xiaoyao'] : ['li-xiaoyao', 'lin-yueru'],
      )
    },
  })
}
