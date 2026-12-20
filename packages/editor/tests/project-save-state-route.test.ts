import { once } from 'node:events'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import type { Connect } from 'vite'
import { afterEach, expect, test, vi } from 'vitest'
import reforgeConfig from '../../reforge/vite.config.js'
import editorConfig from '../vite.config.js'

const fileBoundary = vi.hoisted(() => ({
  projectDirectory: '__project-save-route-test__',
  stat: vi.fn(),
  read: vi.fn(),
}))

vi.mock('node:fs', async (importOriginal) => {
  const fs = await importOriginal<typeof import('node:fs')>()
  const isFixture = (path: unknown) =>
    typeof path === 'string' && path.split(/[\\/]/).includes(fileBoundary.projectDirectory)
  return {
    ...fs,
    statSync: (...args: Parameters<typeof fs.statSync>) =>
      isFixture(args[0]) ? fileBoundary.stat(...args) : fs.statSync(...args),
    createReadStream: (...args: Parameters<typeof fs.createReadStream>) =>
      isFixture(args[0]) ? fileBoundary.read(...args) : fs.createReadStream(...args),
  }
})

afterEach(() => vi.resetAllMocks())

const cases = [
  { config: 'Editor', plugins: editorConfig.plugins, path: '.type-pal/save-state.json' },
  { config: 'Reforge', plugins: reforgeConfig.plugins, path: '.type-pal/save-state.json' },
  { config: 'Editor', plugins: editorConfig.plugins, path: 'editor/battle-simulator.json' },
  { config: 'Editor', plugins: editorConfig.plugins, path: 'editor/script-preview.json' },
]

for (const { config, plugins, path } of cases) {
  for (const phase of ['configureServer', 'configurePreviewServer'] as const) {
    const run = async (initialHeaders: Record<string, string> = {}, query = 'probe=1') => {
      const plugin = plugins
        .flat()
        .find((entry) => entry && 'name' in entry && entry.name === 'serve-projects')
      if (!plugin || !(phase in plugin))
        throw new Error(`Missing ${config} projects route ${phase}`)
      const install = plugin[phase]
      if (typeof install !== 'function') throw new Error(`Missing ${config} route hook`)
      let handle: Connect.NextHandleFunction | undefined
      Reflect.apply(install, undefined, [
        {
          middlewares: {
            use: (middleware: Connect.NextHandleFunction) => {
              handle = middleware
            },
          },
        },
      ])
      if (!handle) throw new Error(`${config} did not register its project middleware`)
      const middleware = handle
      const fallthrough = vi.fn()
      const server = createServer((request, response) => {
        for (const [name, value] of Object.entries(initialHeaders)) response.setHeader(name, value)
        middleware(request, response, (error) => {
          fallthrough(error)
          response.statusCode = error ? 500 : 404
          response.end('unexpected fallback')
        })
      })
      try {
        server.listen(0, '127.0.0.1')
        await once(server, 'listening')
        const address = server.address()
        if (!address || typeof address === 'string') throw new Error('Missing fixture listener')
        const response = await fetch(
          `http://127.0.0.1:${address.port}/projects/${fileBoundary.projectDirectory}/${path}?${query}`,
        )
        const body = await response.text()
        expect(fileBoundary.stat).toHaveBeenCalledExactlyOnceWith(
          expect.stringContaining(join('projects', fileBoundary.projectDirectory, path)),
        )
        expect(fallthrough).not.toHaveBeenCalled()
        return { headers: response.headers, status: response.status, body }
      } finally {
        server.closeAllConnections()
        await new Promise<void>((resolve, reject) =>
          server.close((error) => (error ? reject(error) : resolve())),
        )
      }
    }

    test(`${config} ${phase} ${path}: missing metadata returns a noncached 404`, async () => {
      fileBoundary.stat.mockImplementation(() => {
        throw Object.assign(new Error('missing'), { code: 'ENOENT' })
      })
      const { headers, status, body } = await run()
      expect(status).toBe(404)
      expect(headers.get('Cache-Control')).toBe('no-store')
      expect(body).toBe('')
      expect(fileBoundary.read).not.toHaveBeenCalled()
    })

    const absentHeader =
      path === '.type-pal/save-state.json' ? 'X-Type-Pal-Save-State' : 'X-Type-Pal-Editor-Metadata'
    test(`${config} ${phase} ${path}: only a missing optional file gets a tagged empty response`, async () => {
      fileBoundary.stat.mockImplementation(() => {
        throw Object.assign(new Error('missing'), { code: 'ENOENT' })
      })
      const { headers, status, body } = await run({}, 'optional')
      expect(status).toBe(204)
      expect(headers.get(absentHeader)).toBe('absent')
      expect(headers.get('Cache-Control')).toBe('no-store')
      expect(body).toBe('')
      expect(fileBoundary.read).not.toHaveBeenCalled()
    })

    test(`${config} ${phase} ${path}: optional probes still report a denied read`, async () => {
      fileBoundary.stat.mockImplementation(() => {
        throw Object.assign(new Error('denied'), { code: 'EACCES' })
      })
      const { headers, status } = await run({}, 'optional')
      expect(status).toBe(500)
      expect(headers.has(absentHeader)).toBe(false)
    })
    test(`${config} ${phase} ${path}: present metadata uses JSON with no caching`, async () => {
      const bytes = '{"fixture":"exact UTF-8 素材"}\n'
      fileBoundary.stat.mockReturnValue({ isFile: () => true })
      fileBoundary.read.mockImplementation(() => Readable.from([Buffer.from(bytes)]))
      const { headers, status, body } = await run({ 'Content-Encoding': 'gzip' })
      expect(status).toBe(200)
      expect(headers.get('Cache-Control')).toBe('no-store')
      expect(headers.get('Content-Type')).toBe('application/json; charset=utf-8')
      expect(headers.has('Content-Encoding')).toBe(false)
      expect(body).toBe(bytes)
    })

    test.each([
      'EACCES',
      'EIO',
      'ENOTDIR',
      'directory',
    ])(`${config} ${phase} ${path}: %s returns a noncached 500`, async (code) => {
      fileBoundary.stat.mockImplementation(() => {
        if (code === 'directory') return { isFile: () => false }
        throw Object.assign(new Error('failed'), { code })
      })
      const { headers, status, body } = await run()
      expect(status).toBe(500)
      expect(headers.get('Cache-Control')).toBe('no-store')
      expect(body).toBe('')
      expect(fileBoundary.read).not.toHaveBeenCalled()
    })
  }
}
