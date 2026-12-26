import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { hashRepositoryFiles } from './evidence-dependencies.mjs'
import { reviewSuzhouChapter } from './suzhou-chapter-review.mjs'

test('a signed retry without a source edit keeps the original comparison on hold', async (t) => {
  const output = await mkdtemp(join(tmpdir(), 'chapter-review-'))
  t.after(() => rm(output, { recursive: true, force: true }))
  const paths = ['scripts/e2e/baihe-arrival-compare.mjs']
  const initial = await hashRepositoryFiles(repoRoot, paths)
  const failure = join(output, '037-review-1.json')
  const retry = join(output, '037-review-1.retry')
  let created = false
  let sent = false
  const review = await reviewSuzhouChapter({
    output,
    paths,
    initial,
    chapter: 3,
    aborted() {
      if (!created && existsSync(failure)) {
        writeFileSync(retry, '')
        created = true
        return false
      }
      if (!sent && created) {
        writeFileSync(retry, sha256(readFileSync(failure)))
        sent = true
        return false
      }
      return sent
    },
  })
  try {
    // A missing raw recording is a real hold. Simulate an operator sending
    // the retry for exactly that finding, followed by cancellation.
    const inputs = ['game', 'reforge'].map((engine) => ({
      engine,
      directory: output,
      receipt: { path: 'continuous-037-live.json' },
    }))
    const result = await review.compare('037', inputs)
    assert.equal(result.status, 'needs-review')
    assert.match(result.findings[0].error, /ENOENT.*continuous-037-live\.json/u)
    assert.equal(readFileSync(`${retry}.unchanged`, 'utf8'), sha256(readFileSync(failure)))
    assert.equal(review.attempts.length, 1)
    assert.deepEqual(review.hashes(), initial)
    assert(!existsSync(join(output, '037-comparison.json')))
  } finally {
    await review.close()
  }
})

test('paired preflight binds both decoders and film files before walking to the general', async () => {
  const { chapterStorySources, dockPlan, verifyChapterSources } = await import(
    './suzhou-chapter.mjs'
  )
  const film = [
    'data/extracted/data/animation/rng-00.rle',
    'projects/pal/assets/migrated/frame-animations/000.tpfs',
    'packages/game/src/shell/rng-player.ts',
    'packages/reforge/src/frame-animation-player.ts',
  ]
  for (const engine of ['game', 'reforge']) {
    const before = await chapterStorySources(engine, dockPlan(3)('047'))
    const declared = await chapterStorySources(engine, dockPlan(3)())
    assert(before.every((path) => declared.includes(path)))
    assert(film.every((path) => declared.includes(path) && !before.includes(path)))
    const required = Object.fromEntries(declared.map((path) => [path, sha256(path)]))
    const recording = {
      hashes: { ...required },
      dependencies: { definition: { declared }, hashes: { ...required } },
    }
    verifyChapterSources(required, recording)
    const [raw, migrated] = film
    recording.dependencies.definition.declared = declared.filter((path) => path !== raw)
    assert.throws(() => verifyChapterSources(required, recording), /undeclared.*rng-00/u)
    recording.dependencies.definition.declared = declared
    // The browser and the dependency graph can agree on a stale digest.
    recording.hashes[migrated] = recording.dependencies.hashes[migrated] = required[raw]
    assert.throws(() => verifyChapterSources(required, recording), /unbound.*000.tpfs/u)
  }
})

test('a control handoff requires an idle film layer on either side of the movie observer', async () => {
  const { verifySuzhouHandoff } = await import('./suzhou-encounter-handoff.mjs')
  const row = {
    id: 0,
    atMs: 12,
    lit: true,
    slots: [],
    marks: [],
    world: { scene: 's065', camera: [320, 192] },
    cast: [{ id: 'party' }],
  }
  const report = {
    fragment: '048',
    engine: 'reforge',
    markers: { start: { frameId: 0 }, end: { frameId: 0 } },
  }
  const read = (effects, previous) =>
    verifySuzhouHandoff(
      [{ ...row, effects }],
      report,
      { worldRenders: [{ order: 1, atMs: 10, scene: 's065' }] },
      previous,
      {},
    ).handoff
  const old = read({ shake: 0 })
  const film = read({ shake: 0, film: null }, old)
  assert.deepEqual(read({ shake: 0 }, film), old)
  assert.throws(() => read({ shake: 0, film: { frame: 63 } }, film), /film across control/)
  assert.throws(() => read({ shake: 0, filmWrite: true }, old), /film across control/)
  assert.throws(() => read({ shake: 2, film: null }, old), /chapter handoff/)
})
