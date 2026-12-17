import assert from 'node:assert/strict'
import { basename } from 'node:path'
import { hashRepositoryFiles } from './evidence-dependencies.mjs'

// The caller owns the scenario, start and end states. Verify the recording as archived
// beside the report even when its original capture directory no longer exists.
export async function checkBattleCapture(directory, report, start, end) {
  const { media } = report
  assert.equal(media?.status, 'passed', 'missing successful capture')
  assert.equal(media.kind, 'local-fragment-capture')
  assert.equal(media.engine, report.engine, 'capture engine')
  assert.equal(media.revision, report.revision, 'capture revision')
  assert.equal(media.fragment, report.fragment, 'capture fragment')
  assert.deepEqual(media.input, report.predecessor, 'capture input')
  assert.deepEqual(media.sources, report.hashes, 'capture sources')
  assert.deepEqual(media.semanticStart, start, 'capture start')
  assert.deepEqual(media.semanticEnd, end, 'capture end')
  assert.equal(media.frames.length, 3)
  const copies = [
    ['story.webm', media.native],
    ['story.mp4', media.video],
  ]
  for (const [index, frame] of media.frames.entries()) {
    assert.equal(frame.nonBlack, true, 'empty capture frame')
    copies.push([`story-frame-${index + 1}.png`, frame])
  }
  const hashes = await hashRepositoryFiles(
    directory,
    copies.map(([name]) => name),
  )
  for (const [name, file] of copies) {
    assert.equal(basename(file.path), name)
    assert.equal(hashes[name], file.sha256, `capture bytes changed: ${name}`)
  }
}
