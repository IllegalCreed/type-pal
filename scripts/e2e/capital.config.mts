import { fileURLToPath } from 'node:url'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { travelMenuObservation } from './suzhou-travel-observation.mts'
import base from './yangzhou.config.mts'

// Retain the existing native draw, sound and battle probes. The city and
// forest use their own scene scope, including the landing at the gate.
const trace = islandEntranceTracePlugin([
  's100',
  's107',
  's108',
  's111',
  's112',
  ...Array.from({ length: 30 }, (_, i) => `s${i + 114}`),
  's155',
])
export default {
  ...base,
  cacheDir: fileURLToPath(
    new URL(`../../build/e2e/vite-capital-${process.env.Q2_DEFEAT_ENGINE}`, import.meta.url),
  ),
  plugins: [
    ...base.plugins.map((plugin) =>
      plugin && typeof plugin === 'object' && 'name' in plugin && plugin.name === trace.name
        ? trace
        : plugin,
    ),
    travelMenuObservation,
  ],
}
