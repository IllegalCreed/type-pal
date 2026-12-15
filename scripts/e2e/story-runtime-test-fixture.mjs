import { mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(new URL('../../packages/reforge/package.json', import.meta.url))
const { createServer } = await import(require.resolve('vite'))
export async function storyRuntime(t, name = 'reforge') {
  const cacheDir = await mkdtemp(join(tmpdir(), 'type-pal-refinement-'))
  let server
  t.after(async () => {
    try {
      await server?.close()
    } finally {
      await rm(cacheDir, { recursive: true, force: true })
    }
  })
  server = await createServer({
    configFile: false,
    cacheDir,
    root: fileURLToPath(
      new URL(name === 'workspace' ? '../../' : `../../packages/${name}`, import.meta.url),
    ),
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    appType: 'custom',
  })
  return server
}
