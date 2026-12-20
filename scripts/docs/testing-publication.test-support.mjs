import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const repository = fileURLToPath(new URL('../../', import.meta.url))

// Use Git directly as the independent publication oracle. A test may mutate its own copy.
const fixed = new Map()
export function readFixed(revision, path) {
  const key = `${revision}:${path}`
  if (!fixed.has(key))
    fixed.set(
      key,
      execFileSync('git', ['--no-replace-objects', 'show', key], {
        cwd: repository,
        maxBuffer: 16 * 1024 * 1024,
      }),
    )
  return Buffer.from(fixed.get(key))
}

export function fixedPublicationTree(revision) {
  return { read: (path) => readFixed(revision, path) }
}
