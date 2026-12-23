import assert from 'node:assert/strict'
import type { Plugin } from 'vite'
import { storyTraceSource } from './story-trace-source.mjs'

export const liveMapIdentity: Plugin = {
  name: 'continuous-chapter-map-identity',
  enforce: 'pre',
  apply: 'serve',
  transform(source, id) {
    const file = storyTraceSource(id)
    const mappings =
      file === 'packages/game/src/shell/bootstrap.ts'
        ? [
            ['sceneAssets.tilemap', 'sceneAssets.mapNum'],
            ['replacement.tilemap', 'mapNum'],
          ]
        : file === 'packages/reforge/src/main.ts'
          ? [['assets.map', 'id']]
          : []
    if (!mappings.length) return null
    let code = source
    for (const [map, mapId] of mappings) {
      const tap = `globalThis.__palacePresentation?.map(${map}, ${mapId})`
      assert.equal(code.split(tap).length, 2, 'continuous map identity tap changed')
      code = code.replace(tap, `globalThis.__liveStoryMapIds?.set(${map}, ${mapId}); ${tap}`)
    }
    return { code, map: null }
  },
}
