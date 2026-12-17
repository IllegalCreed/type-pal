import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { hashRepositoryFiles, localDependencyGraph } from './evidence-dependencies.mjs'

/** Check commit membership separately from hashes of the live dependency graph.
 * A diff alone misses newly imported untracked files.
 * Extracted PAL assets have independent byte receipts.
 */
export function battleRevisionDifferences(root, revision, sources) {
  assert.match(revision, /^[0-9a-f]{40}$/u, 'invalid battle recording revision')
  const git = (...args) =>
    execFileSync('git', args, {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
    })
  assert.equal(git('cat-file', '-t', revision).trim(), 'commit')
  const tracked = new Set(git('ls-tree', '--name-only', '-rz', revision).split('\0'))
  const changed = new Set(
    git('diff', '--no-renames', '--name-only', '-z', revision, '--').split('\0'),
  )
  return sources.filter(
    (path) => changed.has(path) || (!tracked.has(path) && !path.startsWith('data/extracted/')),
  )
}

export function assertBattleRevision(root, revision, sources) {
  assert.deepEqual(
    battleRevisionDifferences(root, revision, sources),
    [],
    'battle sources differ from the recording revision',
  )
}

// A judge can change independently of the recording. Include the rules it imports.
export async function identifyBattleJudge(root, entry) {
  const judgeRevision = execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: root,
    encoding: 'utf8',
  }).trim()
  const { files } = await localDependencyGraph(root, [entry])
  assertBattleRevision(root, judgeRevision, files)
  return { judgeRevision, judgeHashes: await hashRepositoryFiles(root, files) }
}
