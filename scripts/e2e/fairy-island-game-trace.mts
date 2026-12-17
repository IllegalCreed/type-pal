import type { Plugin } from 'vite'
import { instrumentErrandTrace } from './errand-trace-plugin.mjs'
import { storyTraceSource } from './story-trace-source.mjs'

export function islandGameTrace(name: string, targets: readonly string[]): Plugin {
  return {
    name,
    apply: 'serve',
    enforce: 'pre',
    transform(source, id) {
      const file = storyTraceSource(id)
      return file && targets.includes(file)
        ? { code: instrumentErrandTrace(source, file).code, map: null }
        : null
    },
  }
}
