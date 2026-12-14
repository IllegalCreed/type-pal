import { describe, expect, test } from 'vitest'
import { buildActionQueue } from './battle-formulas.js'

describe('buildActionQueue (fight.c:1451-1584)', () => {
  test('较快队员交换到队首后，方丈先于同身法的刀僧', () => {
    const queue = buildActionQueue(
      [{ idx: 0, dex: 2265 }],
      [
        { idx: 0, dex: 36, dualMove: false },
        { idx: 1, dex: 36, dualMove: false },
        { idx: 2, dex: 35, dualMove: false },
      ],
    )
    expect(queue.map(({ isEnemy, idx }) => [isEnemy, idx])).toEqual([
      [false, 0],
      [true, 1],
      [true, 0],
      [true, 2],
    ])
  })
  test('an equally fast enemy stays before the single player in the queue', () => {
    expect(buildActionQueue([{ idx: 0, dex: 50 }], [{ idx: 1, dex: 50, dualMove: false }])).toEqual(
      [
        { isEnemy: true, idx: 1, dex: 50, fIsSecond: false },
        { isEnemy: false, idx: 0, dex: 50, fIsSecond: false },
      ],
    )
  })

  test.each([
    { first: 80, second: 60, faster: 80, slower: 60 },
    { first: 60, second: 90, faster: 90, slower: 60 },
    { first: 70, second: 70, faster: 70, slower: 70 },
  ])('two speed draws $first and $second produce one first and one second action', ({
    first,
    second,
    faster,
    slower,
  }) => {
    expect(buildActionQueue([], [{ idx: 1, dex: first, dualMove: true, dex2: second }])).toEqual([
      { isEnemy: true, idx: 1, dex: faster, fIsSecond: false },
      { isEnemy: true, idx: 1, dex: slower, fIsSecond: true },
    ])
  })

  test('an omitted second speed uses one less than the first speed', () => {
    expect(buildActionQueue([], [{ idx: 2, dex: 40, dualMove: true }])).toEqual([
      { isEnemy: true, idx: 2, dex: 40, fIsSecond: false },
      { isEnemy: true, idx: 2, dex: 39, fIsSecond: true },
    ])
  })
})
