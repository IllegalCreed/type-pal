import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const repository = fileURLToPath(new URL('../../', import.meta.url))

// Sources are fixed Git objects shared by the publication tests. Callers treat bytes as read-only.
const fixed = new Map()
export function readFixed(revision, path) {
  const key = `${revision}:${path}`
  if (!fixed.has(key))
    fixed.set(
      key,
      execFileSync('git', ['show', key], { cwd: repository, maxBuffer: 16 * 1024 * 1024 }),
    )
  return fixed.get(key)
}
