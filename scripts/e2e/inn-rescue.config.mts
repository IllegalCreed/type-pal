import assert from 'node:assert/strict'
import type { Plugin } from 'vite'
import base from './boss-entrances/vite.config.mts'
import { INN_RESCUE_SCENES } from './inn-rescue-route.mjs'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'
import { storyTraceSource } from './story-trace-source.mjs'

function withVictoryHook(code: string, anchor: string, replacement: string): string {
  assert.equal(code.split(anchor).length, 2, '018 native victory hook changed')
  return code.replace(anchor, replacement)
}

export const innVictory: Plugin = {
  name: 'inn-rescue-quick-victory',
  apply: 'serve',
  enforce: 'pre',
  transform(code, id) {
    const file = storyTraceSource(id)
    if (file === 'packages/game/src/core/battle/battle-system.ts') {
      const dispatch = "  switch (state.phase) {\n    case 'preBattle':\n      tickPreBattle(state)"
      return {
        code: withVictoryHook(
          code,
          dispatch,
          `  globalThis.__innVictory?.apply(state, () => { state.phase = 'postAction' })\n${dispatch}`,
        ),
        map: null,
      }
    }
    if (file === 'packages/reforge/src/battle/battle-core.ts') {
      assert.equal(code.split('function updateBattleOutcome(s: BattleState)').length, 2)
      return { code: `${code}\nexport { updateBattleOutcome as resolveInnVictory }\n`, map: null }
    }
    if (file === 'packages/reforge/src/battle/battle-session.ts') {
      const select = '      if (this.pumpScriptExecution(dtMs, pressed)) return\n'
      const next = '      const sel = this.nextSelecting()'
      return {
        code: `import { resolveInnVictory } from './battle-core.js'\n${withVictoryHook(
          code,
          select + next,
          `${select}      if (globalThis.__innVictory?.apply(s, () => resolveInnVictory(s))) return\n${next}`,
        )}`,
        map: null,
      }
    }
    return null
  },
}

export const innBattleObservers = base.plugins.map((plugin: Plugin): Plugin => {
  const battleFrame = plugin.name === 'world-boss-frame-observation'
  if (!battleFrame && plugin.name !== 'scripted-defeat-observation') return plugin
  const transform = plugin.transform
  assert(typeof transform === 'function', 'native battle observer transform changed')
  return {
    ...plugin,
    async transform(code, id, options) {
      const file = storyTraceSource(id)
      if (!file) return null
      if (file === 'packages/reforge/src/audio/bgm.ts') {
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
        file === 'packages/game/src/present/present.ts' ||
        file === 'packages/reforge/src/world-scene-presentation.ts' ||
        file === 'packages/reforge/src/render.ts'
      )
        return null
      if (file !== 'packages/game/src/core/scene-system.ts') {
        const result = await transform.call(this, code, id, options)
        if (file !== 'packages/game/src/shell/bootstrap.ts') return result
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
    plugins: [...innBattleObservers, innVictory, islandEntranceTracePlugin(INN_RESCUE_SCENES)],
  },
  { auditAmbience: true },
)
