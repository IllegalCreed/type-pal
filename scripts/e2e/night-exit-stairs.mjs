import { isDeepStrictEqual as equal } from 'node:util'

// L_35655, L_35682 and L_35691 alternate diagonal pixel offsets. Each
// nudge applies the same signed distance to both axes, not an (x, y) pair.
const steps = {
  downstairs: { offsets: [10, 6], count: 12, prefix: [1168, 1368], facing: 'right' },
  upstairs: { offsets: [-10, -6], count: 12, prefix: [1248, 1456], facing: 'left' },
  lowerStair: { offsets: [10, 6], count: 8, prefix: [672, 624], facing: 'right' },
}

export function inspectStairContacts(stairContacts, range, issue) {
  for (const { to, start, end, independent } of stairContacts) {
    const last = range(start, end).at(-1)
    const [foot, facing, frame] =
      to === 'aunt' ? [[1264, 1464], 'right', 9] : [[1248, 1456], 'left', 3]
    if (!independent)
      issue('next-stair-trigger-before-field-control-returned', last, { id: to, start, end })
    if (
      last?.world.scene !== 's003' ||
      !equal(last.party.position, foot) ||
      last.party.facing !== facing ||
      last.party.frame !== frame
    )
      issue('missing-standing-field-paint-before-next-stair-trigger', last, {
        id: to,
        start,
        end,
        actual: last?.party,
      })
  }
}

export function inspectStairMotion(anchors, range, issue) {
  const motion = []
  for (const [name, { offsets, prefix, count, facing }] of Object.entries(steps)) {
    if (!anchors[name]) continue
    const until = { downstairs: 'aunt', lowerStair: 'lowerRoomDoor' }[name]
    const segment = range(anchors[name].atMs, anchors[until]?.atMs ?? Infinity)
    let step = prefix
    const expected = Array.from({ length: count }, (_, index) => {
      step = step.map((axis) => axis + offsets[index % offsets.length])
      return step
    })
    const nudges = expected.map((foot) => segment.find(({ party }) => equal(party.position, foot)))
    const signature = nudges.map(
      (row) => row && [row.party.position, row.party.facing, row.party.frame],
    )
    const firstNudge = nudges[0]
    const landing = range(anchors[name].atMs - 300, firstNudge?.atMs).findLast(
      ({ party, world }) =>
        firstNudge && world.scene === firstNudge.world.scene && equal(party.position, prefix),
    )
    const last = signature.filter(Boolean).map(([, , frame]) => frame)
    const base = facing === 'left' ? 3 : 9
    // The lower stair starts one rightward move from standing phase zero.
    // The eight scripted nudges continue that same cycle after the touch.
    if (name === 'lowerStair') {
      const actual = [landing?.party.frame, ...last]
      const expectedFrames = [10, 9, 11, 9, 10, 9, 11, 9, 10]
      if (!equal(actual, expectedFrames))
        issue('wrong-stair-walk-cycle', landing, { id: name, actual, expectedFrames })
    }
    if (
      !landing ||
      landing.party.facing !== facing ||
      ![base, base + 1, base + 2].includes(landing.party.frame)
    )
      issue('stair-started-before-landing-was-drawn', landing ?? firstNudge, {
        id: name,
        prefix,
        before: landing?.party,
      })
    if (
      signature.some((pose) => !pose || pose[1] !== facing) ||
      ![base, base + 1, base + 2].every((frame) => last.includes(frame))
    )
      issue('wrong-stair-path-or-walk-frames', segment[0], { id: name, signature, expected })
    motion.push({
      id: name,
      landing: landing && [
        landing.id,
        landing.atMs,
        prefix,
        landing.party.facing,
        landing.party.frame,
      ],
      steps: signature,
      beatOffsets: nudges.map((row) => (row && firstNudge ? row.atMs - firstNudge.atMs : null)),
    })
  }
  return motion
}
