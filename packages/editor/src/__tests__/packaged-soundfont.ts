import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Use the game's SF3 so the project can pass the normal loader's role validation. */
export async function readPackagedSoundfont(): Promise<Uint8Array> {
  const moduleUrl = new URL(import.meta.url)
  const modulePath =
    moduleUrl.protocol === 'file:'
      ? fileURLToPath(moduleUrl)
      : decodeURIComponent(moduleUrl.pathname.replace(/^\/@fs(?=\/)/, ''))
  const { readFile } = createRequire(modulePath)('node:fs/promises')
  return readFile(join(dirname(modulePath), '../../../reforge/public/soundfont.sf3'))
}
