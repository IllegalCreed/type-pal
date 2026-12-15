import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export function isDirectCommand(moduleUrl) {
  const entryPath = process.argv[1]
  if (!entryPath) return false
  try {
    return realpathSync(entryPath) === realpathSync(fileURLToPath(moduleUrl))
  } catch (error) {
    // Under node --eval, argv[1] can be an application argument with no filesystem entry.
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return false
    throw error
  }
}
