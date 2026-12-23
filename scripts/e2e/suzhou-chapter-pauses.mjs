import assert from 'node:assert/strict'
import { readEvidenceArtifact } from './evidence-artifact.mjs'

// Account for the time spent on each paired comparison exactly once in both
// streams. A wall-clock gap is removable only if the native clock was parked.
export async function bindSuzhouPauses(directory, story, media) {
  const { startedAt, finishedAt, boundaryPauses } = media.stats
  const seconds = []
  let before,
    paused = 0
  for (const [i, stage] of story.fragments.entries()) {
    const { value: r, binding } = await readEvidenceArtifact(directory, stage.receipt)
    assert.equal(binding.status, 'verified')
    assert.deepEqual([r.fragment, r.engine], [stage.fragment, story.engine])
    if (i) {
      const { native: park, media: capture } = before.framePark
      const { native: resume, release } = r.frameResume
      const edge = release.media
      assert.deepEqual(park, resume.park)
      assert.equal(park.id, capture.id)
      assert.deepEqual(edge, boundaryPauses[i - 1])
      const { wallThrough, resumedAt, ...original } = edge
      assert.deepEqual(original, capture)
      const mark = media.marks[i - 1]
      assert.deepEqual(
        [mark.frames, mark.document, mark.fragment],
        [capture.frames, park.document, before.fragment],
      )
      assert(
        startedAt <= park.requestedAt &&
          park.requestedAt <= capture.wallFrom &&
          capture.wallFrom <= capture.pausedAt &&
          capture.pausedAt <= mark.atMs &&
          mark.atMs < wallThrough &&
          wallThrough <= resumedAt &&
          resumedAt <= resume.releasedAt &&
          resume.firstOrdinary.raf <= finishedAt,
      )
      assert.equal(mark.activeElapsedMs, capture.wallFrom - startedAt - paused)
      seconds.push(mark.activeElapsedMs / 1000)
      paused += wallThrough - capture.wallFrom
    }
    before = r
  }
  assert.equal(before.framePark.media, null)
  assert.equal(seconds.length, boundaryPauses.length)
  return { seconds, paused }
}
