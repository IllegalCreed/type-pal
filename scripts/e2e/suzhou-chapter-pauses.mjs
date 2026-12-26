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
  assert.equal(seconds.length, boundaryPauses.length)
  const terminal = terminalPark(before, media, paused)
  assert(terminal.seconds > seconds.at(-1))
  return { seconds, paused, terminal }
}

// The final world is parked once, without pausing the recorder. Writing the
// trace can take many frames before the host reads that same canvas back.
export function terminalPark(report, media, paused) {
  const { native: park, media: capture } = report.framePark
  const mark = media.marks.at(-1)
  const { startedAt, finishedAt, renderedFrames } = media.stats
  const { fragment, endWorld, markers, storyBounds } = report
  assert.equal(capture, null)
  assert.equal(endWorld.controlReturned, true)
  assert.deepEqual(park.boundary, {
    fragment,
    scene: endWorld.scene,
    renderId: markers.end.frameId,
  })
  assert.deepEqual([mark.fragment, mark.document], [fragment, park.document])
  assert.equal(markers.end.atMs, storyBounds.endAtMs)
  assert.equal(park.id, `${fragment}/${park.lastFrame.frameId}`)
  assert.equal(park.lastFrame.engine, report.engine)
  assert(
    startedAt + paused <= markers.end.atMs &&
      markers.end.atMs <= park.requestedAt &&
      park.lastFrame.raf <= park.requestedAt &&
      park.requestedAt <= mark.atMs &&
      mark.atMs <= finishedAt &&
      mark.frames <= renderedFrames,
    'unbound terminal picture',
  )
  assert.equal(mark.activeElapsedMs, mark.atMs - startedAt - paused)
  return {
    fragment,
    renderId: park.boundary.renderId,
    seconds: (park.requestedAt - startedAt - paused) / 1000,
    observedSeconds: mark.activeElapsedMs / 1000,
  }
}
