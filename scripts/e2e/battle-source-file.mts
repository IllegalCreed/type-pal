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
