import { isDeepStrictEqual } from 'node:util'

// Browser receipt times and dispatch times are different clocks. Check each
// timeline separately and bind the browser pairs to the raw accepted event.
function rejectedPairsMatch({ rejected, input, ready }, phase) {
  if (rejected === undefined) return input.rejectedPairs === undefined
  if (!Array.isArray(rejected) || rejected.length < 1 || rejected.length > 2) return false
  const pairs = []
  let releasedAt = 0
  let dispatchedAt = 0
  for (const attempt of rejected) {
    const { ready: sample, input: down, up, actions } = attempt ?? {}
    if (
      sample?.walking !== false ||
      sample.stepFrame !== phase ||
      down?.walking !== false ||
      down.stepFrame !== (phase ^ 2) ||
      down.key !== input.key ||
      up?.key !== input.key ||
      ![sample.atMs, down.atMs, up.atMs].every(Number.isFinite) ||
      releasedAt > sample.atMs ||
      sample.atMs > down.atMs ||
      down.atMs > up.atMs ||
      !Array.isArray(actions) ||
      actions.length !== 2
    )
      return false
    for (const [i, action] of actions.entries()) {
      if (
        action?.kind !== (i === 0 ? 'down' : 'up') ||
        action.key !== input.key ||
        action.execution?.status !== 'completed' ||
        action.execution.retry !== false ||
        !Number.isFinite(action.atMs) ||
        !Number.isFinite(action.execution.completedAtMs) ||
        dispatchedAt > action.atMs ||
        action.atMs > action.execution.completedAtMs
      )
        return false
      dispatchedAt = action.atMs
    }
    pairs.push({ ready: sample, input: down, up })
    releasedAt = up.atMs
  }
  return releasedAt <= ready.atMs && isDeepStrictEqual(pairs, input.rejectedPairs)
}

/** Bind the observed standing phase to the physical key that produced this leg's first move. */
export function standingInputFinding(leg, inputs, witness, phase) {
  const first = leg?.replay.steps[0]
  const directions = first
    ? inputs.filter(
        ({ order, key }) =>
          key.startsWith('Arrow') && order > leg.startOrder && order < first.order,
      )
    : []
  const down = directions.find(({ type, repeat }) => type === 'keydown' && !repeat)
  const start = witness?.rejected?.[0]?.ready?.atMs ?? witness?.ready?.atMs
  if (
    down &&
    witness?.ready &&
    witness.input &&
    down.key === first.key &&
    witness.input.key === down.key &&
    isDeepStrictEqual(witness.input, down.standingGait) &&
    rejectedPairsMatch(witness, phase) &&
    // A preceding leg can release its key after the last recorded position.
    // From the first phase sample onward exactly one direction may reach the game.
    directions.every((event) => event === down || (event.type === 'keyup' && event.atMs < start)) &&
    witness.ready.walking === false &&
    witness.input.walking === false &&
    witness.ready.stepFrame === phase &&
    witness.input.stepFrame === phase &&
    Number.isFinite(witness.ready.atMs) &&
    Number.isFinite(witness.input.atMs) &&
    Number.isFinite(down.atMs) &&
    witness.ready.atMs <= witness.input.atMs &&
    witness.input.atMs <= down.atMs
  )
    return null
  return {
    issue: 'unproved-standing-phase-at-route-keydown',
    leg: leg?.phase,
    expectedPhase: phase,
    keyOrder: down?.order,
    firstMoveOrder: first?.order,
  }
}
