import { join } from 'node:path'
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

type Response = {
  statusCode: number
  setHeader: (name: string, value: string) => void
  removeHeader: (name: string) => void
  end: () => void
}
type Middleware = (request: { url: string }, response: Response, next: () => void) => void
const cases = [
  { config: 'Editor', plugins: editorConfig.plugins, path: '.type-pal/save-state.json' },
  { config: 'Reforge', plugins: reforgeConfig.plugins, path: '.type-pal/save-state.json' },
  { config: 'Editor', plugins: editorConfig.plugins, path: 'editor/battle-simulator.json' },
  { config: 'Editor', plugins: editorConfig.plugins, path: 'editor/script-preview.json' },
]

for (const { config, plugins, path } of cases) {
  for (const phase of ['configureServer', 'configurePreviewServer'] as const) {
    const run = () => {
      const plugin = plugins
        .flat()
        .find((entry) => entry && 'name' in entry && entry.name === 'serve-projects')
      if (!plugin || !(phase in plugin))
        throw new Error(`Missing ${config} projects route ${phase}`)
      const install = plugin[phase]
      if (typeof install !== 'function') throw new Error(`Missing ${config} route hook`)
      let handle: Middleware | undefined
      Reflect.apply(install, undefined, [
        {
          middlewares: {
            use: (middleware: Middleware) => {
              handle = middleware
            },
          },
        },
      ])
      if (!handle) throw new Error(`${config} did not register its project middleware`)
      const headers = new Map<string, string>([['Content-Encoding', 'gzip']])
      const response = {
        statusCode: 200,
        setHeader: (name: string, value: string) => {
          headers.set(name, value)
        },
        removeHeader: (name: string) => {
          headers.delete(name)
        },
        end: vi.fn(),
      }
      const next = vi.fn()
      handle({ url: `/projects/${fileBoundary.projectDirectory}/${path}?probe=1` }, response, next)
      expect(fileBoundary.stat).toHaveBeenCalledExactlyOnceWith(
        expect.stringContaining(join('projects', fileBoundary.projectDirectory, path)),
      )
      expect(next).not.toHaveBeenCalled()
      return { headers, response }
    }

    test(`${config} ${phase} ${path}: missing metadata returns a noncached 404`, () => {
      fileBoundary.stat.mockImplementation(() => {
        throw Object.assign(new Error('missing'), { code: 'ENOENT' })
      })
      const { headers, response } = run()
      expect(response.statusCode).toBe(404)
      expect(headers.get('Cache-Control')).toBe('no-store')
      expect(response.end).toHaveBeenCalledOnce()
      expect(fileBoundary.read).not.toHaveBeenCalled()
    })

    test(`${config} ${phase} ${path}: present metadata uses JSON with no caching`, () => {
      const pipe = vi.fn()
      fileBoundary.stat.mockReturnValue({ isFile: () => true })
      fileBoundary.read.mockReturnValue({ pipe })
      const { headers, response } = run()
      expect(response.statusCode).toBe(200)
      expect(headers.get('Cache-Control')).toBe('no-store')
      expect(headers.get('Content-Type')).toBe('application/json; charset=utf-8')
      expect(headers.has('Content-Encoding')).toBe(false)
      expect(pipe).toHaveBeenCalledExactlyOnceWith(response)
    })

    test.each([
      'EACCES',
      'EIO',
      'ENOTDIR',
      'directory',
    ])(`${config} ${phase} ${path}: %s returns a noncached 500`, (code) => {
      fileBoundary.stat.mockImplementation(() => {
        if (code === 'directory') return { isFile: () => false }
        throw Object.assign(new Error('failed'), { code })
      })
      const { headers, response } = run()
      expect(response.statusCode).toBe(500)
      expect(headers.get('Cache-Control')).toBe('no-store')
      expect(response.end).toHaveBeenCalledOnce()
      expect(fileBoundary.read).not.toHaveBeenCalled()
    })
  }
}
