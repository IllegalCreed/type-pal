// Node-only HTTP host test stays outside the editor's DOM-only TypeScript program.
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { expect, test } from 'vitest'

test('real editor HTTP server returns genuine optional-file 404 instead of SPA fallback', async () => {
  const root = fileURLToPath(new URL('../', import.meta.url))
  const server = await createServer({
    root,
    configFile: `${root}vite.config.ts`,
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
  })
  try {
    await server.listen()
    const address = server.httpServer?.address()
    if (!address || typeof address === 'string') throw new Error('Editor did not bind a TCP port')
    const origin = `http://127.0.0.1:${address.port}`
    const app = await fetch(`${origin}/`)
    expect(app.status).toBe(200)
    expect(app.headers.get('content-type')).toContain('text/html')
    await app.text()

    const projectId = `sidecar-missing-${crypto.randomUUID()}`
    for (const sidecar of ['battle-simulator', 'script-preview']) {
      const response = await fetch(`${origin}/projects/${projectId}/editor/${sidecar}.json`)
      expect(response.status).toBe(404)
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect(await response.text()).toBe('')
    }
  } finally {
    await server.close()
  }
})
