import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

const packages = fileURLToPath(new URL('../../packages/', import.meta.url)).replaceAll('\\', '/')

/** Vite passes resolved module IDs. An identical suffix in another checkout
 * cannot supply evidence for the sources recorded by this run. */
export function battleSourceFile(id: string, engine: string | undefined) {
  if (engine !== 'game' && engine !== 'reforge') return undefined
  const root = `${packages}${engine}/src/`
  const path = id.split('?')[0]?.replaceAll('\\', '/')
  return path?.startsWith(root) ? path.slice(root.length) : undefined
}

/** A moved or ambiguous anchor cannot bind a browser observation to one operation. */
export function observationAnchors(description: string) {
  function replaceOnce(source: string, anchor: string, replacement: string): string {
    assert.equal(source.split(anchor).length, 2, `${description}: ${anchor}`)
    return source.replace(anchor, replacement)
  }

  function after(source: string, anchor: string, observation: string): string {
    return replaceOnce(source, anchor, `${anchor}\n${observation}`)
  }

  return { replaceOnce, after }
}
