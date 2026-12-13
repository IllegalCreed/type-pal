import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { gunzipSync } from 'node:zlib'
import { readOrdinaryGitBlobSnapshot } from './git-document-snapshot.mjs'

export const testingE2EChapterOneArchivePath =
  'scripts/docs/testing-e2e-chapter-one-source.patch.gz.base64'

const sources = Object.freeze({
  'packages/reforge/src/main.ts': {
    before: '9c81ed4e7abb273951adcd721f2b132ce8c5e5bc',
    sha256: '5a6f26cef333b7080b584cce9990a3f5e571656c5ef514120003f091e5fee1c1',
  },
  'packages/reforge/src/world-motion-runtime.ts': {
    before: '8e40d904483a32139b886adc9c88c59d1d2297af',
    sha256: '27eb028e76e1ab4b1727ecec54924ff427b18e73f62a123a40300ebdaae6618e',
  },
  'scripts/e2e/inn-departure-compare.mjs': {
    before: '17c16588177d31295ba2c82ba93e25376daec882',
    sha256: '45a6b8f5290fca723c2a9cb728805ac07e44bb63c9a3c4b2535663404e669560',
  },
  'scripts/e2e/inn-departure-fade.mjs': {
    sha256: '363719bf09a5ad302b35e84678505dd93911e9a77418d29663eb4c6338fe3d82',
  },
  'scripts/e2e/opening-trace.test.mjs': {
    before: '4e292d978833f3060dc86c96d02db199e5942368',
    sha256: 'af88be493d4e50d5df7c1b4835cc609732c38df651644b5c0d7e6b9e296585d1',
  },
})
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')

/** Reuse a publication reference only for the entire admitted catalog entry. */
export function readPublishedStorySource(entries, entry, path, readSource) {
  const published = entries?.get(entry.id)
  if (!published || !isDeepStrictEqual(published, entry)) return undefined
  const refs = published.sourceRefs.filter((ref) => ref.path === path)
  if (!refs.length) return undefined
  const bytes = readSource(path)
  if (!bytes) return undefined
  const sha256 = hash(bytes)
  return refs.every((ref) => ref.sha256 === sha256) ? bytes : undefined
}

/** Recover the exact intermediate review subjects from a normal checkout. */
export function readTestingE2EChapterOneSourceArchive(
  root,
  { revision, sha256 },
  carrier = readFileSync(resolve(root, testingE2EChapterOneArchivePath)),
) {
  assert(
    carrier && hash(carrier) === sha256,
    'chapter one historical source archive differs from admission',
  )
  const patch = gunzipSync(Buffer.from(carrier.toString('ascii'), 'base64'), {
    maxOutputLength: 32 * 1024,
  })
  const scratch = mkdtempSync(join(tmpdir(), 'pal-e2e-source-'))
  try {
    for (const [path, expected] of Object.entries(sources)) {
      const baseline = readOrdinaryGitBlobSnapshot(root, { revision, path }, 4 * 1024 * 1024)
      assert.equal(baseline?.gitObject, expected.before, 'chapter one historical base differs')
      if (baseline) {
        const file = resolve(scratch, path)
        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(file, baseline.buffer, { flag: 'wx' })
      }
    }
    execFileSync('git', ['apply', '--no-index', '--whitespace=error'], {
      cwd: scratch,
      input: patch,
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    return new Map(
      Object.entries(sources).map(([path, expected]) => {
        const bytes = readFileSync(resolve(scratch, path))
        assert.equal(
          hash(bytes),
          expected.sha256,
          `chapter one historical source bytes differ: ${path}`,
        )
        return [path, bytes]
      }),
    )
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}
