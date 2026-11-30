import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const argument = (name: string): string | undefined => {
  const index = process.argv.indexOf(name)
  return index >= 0 ? process.argv[index + 1] : undefined
}
const projectRoot = resolve(repoRoot, argument('--project') ?? 'projects/pal')
const samples = Number(argument('--samples') ?? 20)
if (!Number.isSafeInteger(samples) || samples <= 0) throw new Error('--samples 必须是正整数')

// The measured graph reaches bundled engine chrome, which uses Vite's asset glob.
const vite = await createServer({
  configFile: false,
  root: resolve(repoRoot, 'packages/editor'),
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
})
try {
  const loaded = await vite.ssrLoadModule('/scripts/reference-index-benchmark.ts')
  const run: typeof import('./reference-index-benchmark.js').runReferenceIndexBenchmark =
    loaded.runReferenceIndexBenchmark
  if (typeof run !== 'function') throw new Error('引用索引基准加载失败：缺少执行入口')
  console.log(JSON.stringify(await run(repoRoot, projectRoot, samples), null, 2))
} finally {
  await vite.close()
}
