import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url)).replaceAll('\\', '/')

// The producer hashes repository paths. A Vite cache query is not part of
// the filename, and a matching suffix in a different checkout is not evidence.
export function storyTraceSource(id) {
  const file = id.split('?', 1)[0].replaceAll('\\', '/')
  return file.startsWith(root) ? file.slice(root.length) : undefined
}
