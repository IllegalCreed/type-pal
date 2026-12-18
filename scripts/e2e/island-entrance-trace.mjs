import assert from 'node:assert/strict'
import { errandCausalObserverScript } from './errand-observer.mjs'
import { ERRAND_TRACE_TARGETS, instrumentErrandTrace } from './errand-trace-plugin.mjs'
import { storyTraceSource } from './story-trace-source.mjs'

export const ISLAND_SCENES = Object.freeze(['s014', 's015', 's017'])

function replaceScope(source, before, after, count) {
  assert.equal(source.split(before).length - 1, count, 'island observer scope anchor changed')
  return source.replaceAll(before, after)
}

/** Reuse the committed movement, restore, and causal observers with the 007 scene scope. */
export function islandEntranceObserverScript(scenes = ISLAND_SCENES, options) {
  const script = replaceScope(
    errandCausalObserverScript(options),
    "['s001', 's002', 's003', 's004', 's005', 's014']",
    JSON.stringify(scenes),
    2,
  )
  const gameScenes = scenes.map((scene) => Number(scene.slice(1)) + 1).join(', ')
  const scoped = replaceScope(script, '[2, 3, 4, 5, 6, 15]', `[${gameScenes}]`, 2)
  return `globalThis.__islandVerify = true; ${scoped}`
}

export function islandEntranceTracePlugin(scenes = ISLAND_SCENES) {
  return {
    name: 'isolated-island-entrance-trace',
    enforce: 'pre',
    apply: 'serve',
    transform(source, id) {
      const file = storyTraceSource(id)
      if (!ERRAND_TRACE_TARGETS.includes(file)) return null
      const { code } = instrumentErrandTrace(source, file)
      return {
        code:
          file === 'packages/reforge/src/main.ts'
            ? replaceScope(
                code,
                "['s001','s002','s003','s004','s005','s014']",
                JSON.stringify(scenes),
                1,
              )
            : code,
        map: null,
      }
    },
  }
}
