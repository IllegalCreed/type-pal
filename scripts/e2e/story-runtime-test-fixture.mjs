import { mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(new URL('../../packages/reforge/package.json', import.meta.url))
const { createServer } = await import(require.resolve('vite'))

export function storyRuntime(t, name = 'reforge') {
  return startRuntime(t, name, [])
}

// Only traced tests install the global causal observer. Preserve
// existing host hooks as well as removing hooks introduced by this test.
export async function tracedStoryRuntime(t, name = 'reforge') {
  const { openingTracePlugin } = await import('./opening-trace-plugin.mjs')
  const hooks = () =>
    Object.getOwnPropertyNames(globalThis).filter((key) => key.startsWith('__openingCause'))
  const previous = new Map(
    hooks().map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]),
  )
  return startRuntime(t, name, [openingTracePlugin()], () => {
    for (const key of hooks()) if (!previous.has(key)) delete globalThis[key]
    for (const [key, descriptor] of previous) Object.defineProperty(globalThis, key, descriptor)
  })
}

async function startRuntime(t, name, plugins, restoreHooks) {
  const cacheDir = await mkdtemp(join(tmpdir(), 'type-pal-refinement-'))
  let server
  t.after(async () => {
    try {
      await server?.close()
    } finally {
      try {
        await rm(cacheDir, { recursive: true, force: true })
      } finally {
        restoreHooks?.()
      }
    }
  })
  server = await createServer({
    configFile: false,
    plugins,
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
