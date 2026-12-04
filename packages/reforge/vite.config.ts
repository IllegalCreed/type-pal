import { statSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Connect, Plugin } from 'vite'
import { pipeFileResponse } from '../../scripts/pipe-file-response.ts'

/**
 * 工程化资源映射(跨平台,无 symlink)。
 *
 * 历史:public/projects、public/extracted 曾是 Unix symlink → Windows 协作者 clone 后
 * git checkout 成普通文件(内容是文本路径),dev server fetch 404。改用 vite 中间件把
 * URL 映射到仓库根真实目录,零 symlink 依赖,macOS/Linux/Windows 一致。
 *
 * 映射:
 *   /projects/*  → <repo-root>/projects/*     (工程 JSON + assets;loader fetch)
 *   /extracted/* → <repo-root>/data/extracted/* (尚未迁移的 tilemap/sprite/palette)
 *
 * 工程静态图由项目 catalog 读取；默认 UI/字形/光标由 engine-chrome registry 打包，不走这里。
 */
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

function serveDir(urlPrefix: string, fsDir: string): Plugin {
  const middleware: Connect.NextHandleFunction = (req, res, next) => {
    const url = req.url ?? ''
    if (!url.startsWith(urlPrefix)) {
      next()
      return
    }
    // 解析路由相对路径，保留项目路径校验和原有找不到时的中间件回退。
    const rel = decodeURIComponent(url.slice(urlPrefix.length).split('?')[0] ?? '').replace(
      /^\/+/,
      '',
    )
    if (rel.includes('..')) {
      next()
      return
    }
    const file = resolve(fsDir, rel)
    // 确保解析后仍在 fsDir 内(再防穿越)
    if (!file.startsWith(fsDir)) {
      next()
      return
    }
    const saveState = urlPrefix === '/projects' && /^[^/]+\/\.type-pal\/save-state\.json$/.test(rel)
    try {
      const stat = statSync(file)
      if (!stat.isFile()) {
        if (saveState) {
          res.statusCode = 500
          res.setHeader('Cache-Control', 'no-store')
          res.end()
          return
        }
        next()
        return
      }
    } catch (error) {
      if (saveState) {
        res.statusCode =
          error instanceof Error && 'code' in error && error.code === 'ENOENT' ? 404 : 500
        res.setHeader('Cache-Control', 'no-store')
        res.end()
        return
      }
      next()
      return
    }
    res.setHeader('Cache-Control', saveState ? 'no-store' : 'no-cache, no-transform')
    if (saveState) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
    }
    res.removeHeader('Content-Encoding')
    if (file.endsWith('.rle')) {
      res.setHeader('Content-Type', 'application/vnd.type-pal.rle')
      res.setHeader('X-Content-Type-Options', 'nosniff')
    } else if (file.endsWith('.gz')) {
      res.setHeader('Content-Type', 'application/gzip')
      res.setHeader('X-Content-Type-Options', 'nosniff')
    }
    pipeFileResponse(file, res, next)
  }
  return {
    name: `serve-${urlPrefix.replace(/\//g, '')}`,
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}

export default {
  // Split generated chunks at module boundaries; retain Vite's 500kB warning guard.
  // Runtime evaluation order and the normal entry/dynamic-import graph stay with Rolldown.
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'runtime',
              test: /[/\\]packages[/\\]reforge[/\\]src[/\\]/,
              maxSize: 400_000,
            },
          ],
        },
      },
    },
  },
  // Real-host flows cold-load the production graph after resetModules. One test
  // worker avoids competing cold boots/V8 heaps on CI; keep every existing timeout.
  test: { maxWorkers: 1 },
  plugins: [
    serveDir('/projects', resolve(repoRoot, 'projects')),
    serveDir('/extracted', resolve(repoRoot, 'data/extracted')),
  ],
}
