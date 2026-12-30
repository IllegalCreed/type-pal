import { fileURLToPath } from 'node:url'
import base from './capital.config.mts'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'

import { watchTowerWater } from './tower-water-trace.mjs'

// Observe the full approach, tower, collapse, bedside and memory scenes.
const trace = watchTowerWater(
  islandEntranceTracePlugin([
    ...Array.from({ length: 34 }, (_, i) => `s${144 + i}`),
    ...Array.from({ length: 7 }, (_, i) => `s${193 + i}`),
  ]),
)
export default {
  ...base,
  cacheDir: fileURLToPath(
    new URL(`../../build/e2e/vite-shushan-${process.env.Q2_DEFEAT_ENGINE}`, import.meta.url),
  ),
  plugins: base.plugins.map((plugin) =>
    plugin && typeof plugin === 'object' && 'name' in plugin && plugin.name === trace.name
      ? trace
      : plugin,
  ),
}
