import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { gitBlobObjectId, loadGitDocumentTree } from './git-document-tree.mjs'

const prefix = 'docs/tasks/evidence/E2E-Q2-'
const active = `${prefix}1-cliff-sword-saint-walk-20261119.tar.gz`
const report = 'docs/testing/domains/cross-phase/battle-foundation/report.md'
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')

// The fixed commit supplies the inventory. Never infer archival status from a
// missing checkout file, a filename pattern in the working tree or a new receipt.
export function loadQ2EvidenceArchive(root, revision, artifacts) {
  const tree = loadGitDocumentTree(root, revision, [])
  const receipts = new Map(artifacts.map((row) => [row.path, row]))
  const members = new Map()
  const scope = []
  for (const [path, pin] of tree.entries) {
    if (!path.startsWith(prefix) || !path.endsWith('.tar.gz') || path === active) continue
    const row = receipts.get(path)
    assert(
      row &&
        pin.type === 'blob' &&
        pin.mode === '100644' &&
        pin.bytes === row.bytes &&
        pin.bytes > 0 &&
        pin.bytes <= 100 * 1024 * 1024,
      `Q2 archive: missing receipt or invalid object: ${path}`,
    )
    scope.push([path, pin.object, pin.bytes, row.sha256])
    members.set(path, { ...pin, sha256: row.sha256 })
  }
  assert.equal(
    digest(JSON.stringify(scope)),
    '5c114b1eacb4fb2491044b4ade947dbd26ee11a03e27b5b0b564c09d83051d0f',
    'Q2 archive: admitted paths, Git objects, lengths or hashes differ',
  )
  const unchecked = new Set(members.keys())
  const read = (path) => {
    const pin = members.get(path)
    if (!pin) return undefined
    // These recordings exceed the document cache ceiling. Verify one at a
    // time without retaining the multi-gigabyte archive in that cache.
    const bytes = execFileSync('git', ['--no-replace-objects', 'cat-file', 'blob', pin.object], {
      cwd: root,
      maxBuffer: pin.bytes + 1024,
    })
    assert.equal(bytes.length, pin.bytes, `Q2 archive: truncated blob: ${path}`)
    assert.equal(gitBlobObjectId(bytes), pin.object, `Q2 archive: object drift: ${path}`)
    assert.equal(digest(bytes), pin.sha256, `Q2 archive: content drift: ${path}`)
    unchecked.delete(path)
    return bytes
  }
  return {
    revision,
    has: (path) => members.has(path),
    read,
    verifyRemaining() {
      for (const path of unchecked) read(path)
    },
    // The published report is immutable apart from the exact link migration.
    // Replay its original bytes only after comparing the entire live document.
    restoreReport(path, bytes) {
      if (path !== report) return bytes
      const original = tree.read(report)
      const migrated = original
        .toString('utf8')
        .replace(
          /\]\(\.\.\/\.\.\/\.\.\/\.\.\/(tasks\/evidence\/E2E-Q2-[^()\n]+\.tar\.gz)\)/gu,
          (link, target) =>
            members.has(`docs/${target}`)
              ? `](https://github.com/IllegalCreed/type-pal/blob/${revision}/docs/${target})`
              : link,
        )
      assert(Buffer.from(migrated).equals(bytes), 'Q2 archive: unexpected report or link change')
      return original
    },
  }
}
