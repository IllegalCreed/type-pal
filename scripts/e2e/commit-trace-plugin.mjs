import { createHash } from 'node:crypto'
import { storyTraceSource } from './story-trace-source.mjs'

// Record the exact input to this transform. The route owns its targets and AST anchors.
export function commitTracePlugin(route, targets, instrument) {
  return {
    name: `isolated-${route}-commit-trace`,
    enforce: 'pre',
    apply: 'serve',
    transform(code, id) {
      const file = storyTraceSource(id)
      if (!targets.includes(file)) return null
      const result = instrument(code, file)
      console.log(
        `[${route}-trace]`,
        JSON.stringify({
          file,
          sha256: createHash('sha256').update(code).digest('hex'),
          anchors: result.anchors,
        }),
      )
      return { code: result.code, map: null }
    },
  }
}
