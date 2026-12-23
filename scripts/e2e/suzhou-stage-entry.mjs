import assert from 'node:assert/strict'

const live = new WeakMap()
// A same-page visit has no restore event. Keep its real entry state
// separate from the two collectors, including the native walking phase.
export function bindSuzhouEntry(
  story,
  payload,
  stepFrame,
  previousTrace,
  previousPresentation,
  startTick,
) {
  assert.deepEqual([story.gameRestores, story.restoreCommits], [[], []])
  assert(!live.has(story) && Number.isInteger(stepFrame) && stepFrame >= 0)
  live.set(story, {
    payload,
    inputPayload: payload,
    stepFrame,
    startTick,
    order: 0,
    previousTrace,
    previousPresentation,
  })
}
export function suzhouEntry(story, game) {
  const previous = live.get(story)
  if (previous) {
    assert.equal(Boolean(previous.payload.gs), game)
    return previous
  }
  const events = game ? story.gameRestores : story.restoreCommits
  assert.equal(events.length, 1)
  const entry = events[0]
  return { ...entry, stepFrame: game ? entry.payload.gs.walkingFrame.stepFrame : 0 }
}
export const suzhouPrevious = (story) => live.get(story)?.previousTrace
