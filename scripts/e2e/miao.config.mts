import { fileURLToPath } from 'node:url'
import base from './capital.config.mts'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'

// Include both sides of the transfers, including the blocked approaches to the shrine.
const trace = islandEntranceTracePlugin([
  ...Array.from({ length: 19 }, (_, i) => `s${174 + i}`),
  ...Array.from({ length: 15 }, (_, i) => `s${201 + i}`),
])
export default {
  ...base,
  cacheDir: fileURLToPath(
    new URL(`../../build/e2e/vite-miao-${process.env.Q2_DEFEAT_ENGINE}`, import.meta.url),
  ),
  plugins: base.plugins.map((plugin) =>
    plugin && typeof plugin === 'object' && 'name' in plugin && plugin.name === trace.name
      ? trace
      : plugin,
  ),
}
