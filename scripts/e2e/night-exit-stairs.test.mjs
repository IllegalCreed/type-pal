import assert from 'node:assert/strict'
import test from 'node:test'
import { inspectStairMotion } from './night-exit-stairs.mjs'

// Reforge lower stair. Times are rounded milliseconds from the touch.
// Frame 251 repeats the second nudge before the third begins.
const paints = [
  [242, -10, 672, 624, 10],
  [243, 9, 682, 634, 9],
  [250, 126, 688, 640, 11],
  [251, 140, 688, 640, 11],
  [255, 209, 698, 650, 9],
  [262, 326, 704, 656, 10],
  [267, 408, 714, 666, 9],
  [274, 524, 720, 672, 11],
  [280, 626, 730, 682, 9],
  [286, 726, 736, 688, 10],
]

function inspect(repaint) {
  const rows = paints.map(([id, atMs, x, y, frame]) => ({
    id,
    atMs,
    world: { scene: 's001' },
    party: { position: [x, y], frame, facing: 'right' },
  }))
  if (repaint) repaint(rows[3].party)
  const findings = []
  inspectStairMotion(
    { lowerStair: { atMs: 0 }, lowerRoomDoor: { atMs: 2210 } },
    (start, end) => rows.filter(({ atMs }) => atMs >= start && atMs < end),
    (issue, row, detail) => findings.push([issue, row.id, detail.id]),
  )
  return findings
}

test('a held stair pose can repeat, but cannot flash back to the previous step', () => {
  assert.deepEqual(inspect(), [])
  const issues = inspect((party) => {
    party.position = [682, 634]
    party.frame = 9
  })
  assert.deepEqual(issues, [['unexpected-stair-pose', 251, 'lowerStair']])
})

test('the foot cannot change between two paints of the same stair step', () => {
  const issues = inspect((party) => {
    party.frame = 9
  })
  assert.deepEqual(issues, [['unexpected-stair-pose', 251, 'lowerStair']])
})
