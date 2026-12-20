import { createRequire } from 'node:module'
import { vi } from 'vitest'

// Only built-ins are resolved. Vitest also supplies /@fs/... paths under jsdom.
const load = createRequire(new URL(import.meta.url).pathname)
const { Blob } = load('node:buffer')
const { webcrypto } = load('node:crypto')

/** jsdom lacks Blob.stream and subtle.digest. The calling suite restores both with unstubAllGlobals. */
export function installNodeFilePorts(): void {
  vi.stubGlobal('Blob', Blob)
  vi.stubGlobal('crypto', webcrypto)
}
