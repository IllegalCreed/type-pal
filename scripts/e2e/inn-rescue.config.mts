import assert from 'node:assert/strict'
import type { Plugin } from 'vite'
import base from './boss-entrances/vite.config.mts'
import { INN_RESCUE_SCENES } from './inn-rescue-route.mjs'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'

const plugs = base.plugins.map((plugin: Plugin): Plugin => {
  const battleFrame = plugin.name === 'world-boss-frame-observation'
  if (!battleFrame && plugin.name !== 'scripted-defeat-observation') return plugin
  const transform = plugin.transform
  assert(typeof transform === 'function', 'native battle observer transform changed')
  return {
    ...plugin,
    async transform(code, id, options) {
      if (id.endsWith('/packages/reforge/src/audio/bgm.ts')) {
        if (battleFrame) return null
        const play = '      player.play()\n      playingAsset = asset'
        assert.equal(code.split(play).length, 2, 'native MIDI playback commit changed')
        return {
          code: code.replace(play, `${play}\n      globalThis.__defeat?.music(asset, ctx.state)`),
          map: null,
        }
      }
      if (battleFrame) return transform.call(this, code, id, options)
      // The scene trace already captures all visible party geometry, including followers.
      if (
        id.endsWith('/packages/game/src/present/present.ts') ||
        id.endsWith('/packages/reforge/src/world-scene-presentation.ts') ||
        id.endsWith('/packages/reforge/src/render.ts')
      )
        return null
      if (!id.endsWith('/packages/game/src/core/scene-system.ts')) {
        const result = await transform.call(this, code, id, options)
        if (!id.endsWith('/packages/game/src/shell/bootstrap.ts')) return result
        assert(result && typeof result === 'object', 'native battle bootstrap observer changed')
        const restoreTap = 'globalThis.__defeatGameRestored?.(gs);'
        assert.equal(result.code.split(restoreTap).length, 2, 'duplicated restore tap changed')
        return { ...result, code: result.code.replace(restoreTap, '') }
      }
      // The route probe already wraps the movement consumer. Only add contact observation here.
      const touch = 'if (loadEventFromNpc(gs, npc)) {'
      const interact = '      loadEventFromNpc(gs, npc)\n'
      assert.equal(code.split(touch).length, 2, 'native touch trigger changed')
      assert.equal(code.split(interact).length, 2, 'native search trigger changed')
      const contact = 'globalThis.__defeat?.gameContact(gs, npc)'
      return {
        code: code
          .replace(touch, `${touch}\n      ${contact}`)
          .replace(
            interact,
            `${interact}      if (gs.eventCursor?.triggerOwnerId === npc.id) ${contact}\n`,
          ),
        map: null,
      }
    },
  }
})

export default withPalacePresentation(
  {
    ...base,
    plugins: [...plugs, islandEntranceTracePlugin(INN_RESCUE_SCENES)],
  },
  { auditAmbience: true },
)
