import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import base from './miao.config.mts'
import { watchWildlife } from './miao-wildlife-trace.mjs'

const name = 'isolated-island-entrance-trace'
const plugins = base.plugins.map((plugin) =>
  plugin && typeof plugin === 'object' && 'name' in plugin && plugin.name === name
    ? watchWildlife(plugin)
    : plugin,
)
assert.equal(plugins.filter((p, i) => p !== base.plugins[i]).length, 1)
export default {
  ...base,
  cacheDir: fileURLToPath(
    new URL(`../../build/e2e/vite-miao-canopy-${process.env.Q2_DEFEAT_ENGINE}`, import.meta.url),
  ),
  plugins,
}
