import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { compareContinuousChapterStory } from './continuous-chapter-parity.mjs'

const producer = 'scripts/e2e/continuous-live-story.mjs'
const digest = async (path) =>
  createHash('sha256')
    .update(await readFile(path))
    .digest('hex')

// A controller claiming completion but lacking the first barrier must stop at
// the first missing pair, provided the two producer manifests agree.
async function claimedChapter(t, gameHashes) {
  const root = await mkdtemp(join(tmpdir(), 'paired-chapter-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const execution = 'fragment-drivers'
  const engineReports = {}
  for (const engine of ['game', 'reforge']) {
    const directory = join(root, engine)
    await mkdir(directory)
    const hashes = engine === 'game' ? gameHashes : { [producer]: await digest(producer) }
    const browser = {
      status: 'passed',
      revision: 'a'.repeat(40),
      errors: [],
      hashes,
      dependencies: { hashes },
    }
    engineReports[engine] = join(directory, 'report.json')
    await writeFile(engineReports[engine], JSON.stringify(browser))
    await writeFile(
      join(directory, 'continuous-report.json'),
      JSON.stringify({ execution, engine, status: 'passed', fragments: [] }),
    )
  }
  const boundaries = Array.from({ length: 24 }, (_, i) => ({
    fragment: String(i + 1).padStart(3, '0'),
  }))
  boundaries[23] = { fragment: '024', scene: 's021', position: [121, 52], facing: 'right' }
  const controller = join(root, 'continuous-both.json')
  const batch = {
    kind: 'continuous-story-replay',
    execution,
    engineReports,
    boundaries,
    barriers: {},
    status: 'passed',
    terminal: '024',
    wholeChapter: true,
    results: ['game', 'reforge'].map((engine) => ({ engine, code: 0 })),
  }
  await writeFile(controller, JSON.stringify(batch))
  return { controller, root }
}

test('a current second recording cannot hide a different first recording of a shared producer', async (t) => {
  const { controller } = await claimedChapter(t, { [producer]: '0'.repeat(64) })
  await assert.rejects(
    compareContinuousChapterStory(controller),
    /chapter input changed between engines: scripts\/e2e\/continuous-live-story\.mjs/u,
  )
})

test('an empty producer manifest cannot borrow the other engine’s hashes', async (t) => {
  const { controller } = await claimedChapter(t, {})
  await assert.rejects(compareContinuousChapterStory(controller), /recording sources are missing/u)
})

test('matching source receipts without the first barrier publish a refusal naming the missing pair', async (t) => {
  const own = 'scripts/e2e/game-opening.mjs'
  const { controller, root } = await claimedChapter(t, {
    [producer]: await digest(producer),
    [own]: await digest(own),
  })
  const refusal = join(root, 'comparison.json')
  const child = spawnSync(
    process.execPath,
    ['scripts/e2e/continuous-story-split.mjs', controller, join(root, 'split.mp4'), refusal],
    { encoding: 'utf8' },
  )
  if (child.error) throw child.error
  assert.equal(child.status, 1)
  const parity = JSON.parse(await readFile(refusal, 'utf8'))
  assert.equal(parity.status, 'needs-review')
  assert.deepEqual(parity.fragments, [])
  assert.match(child.stderr, /missing paired barrier for 001/u)
})
