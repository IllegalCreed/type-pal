import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import game from './battle-enemy-escape-game.config.mts'
import reforge from './battle-enemy-escape-reforge.config.mts'
import { INN_DOOR_RETURN_SCENES } from './inn-door-return-route.mjs'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'

const engine = process.env.INN_DOOR_RETURN_ENGINE
assert(engine === 'game' || engine === 'reforge')
const base = engine === 'game' ? game : reforge

function after(code: string, anchor: string, probe: string): string {
  assert.equal(code.split(anchor).length, 2, '021 encounter observation anchor changed')
  return code.replace(anchor, `${anchor}\n${probe}`)
}

// Both test configurations observe the native escape. The revisit adds the real hostile caller
// and uses just one copy of the committed-movement observer.
const plugins = base.plugins.map((plugin: Plugin): Plugin => {
  if (plugin.name !== `${engine}-native-enemy-escape`) return plugin
  const transform = plugin.transform
  assert(typeof transform === 'function')
  return {
    ...plugin,
    transform(source, id, options) {
      if (id.endsWith('/packages/game/src/core/scene-system.ts'))
        return after(
          source,
          'if (loadEventFromNpc(gs, npc)) {',
          '      globalThis.__enemyEscape?.entry(gs.wNumScene, npc.id, gs.party)',
        )
      if (id.endsWith('/packages/game/src/present/battle/draw-battle-ui.ts'))
        return after(
          source,
          '    gs.dialogBox != null || gs.dialogBoxKept != null || (state.battleDialogQueue?.length ?? 0) > 0',
          `  globalThis.__enemyEscape?.event('battle-ui', {
    phase: state.phase, selecting: state.selectionStartedForTurn === state.turn, menu: state.uiState,
  })`,
        )
      if (id.endsWith('/packages/reforge/src/main.ts')) {
        const observed = after(
          source,
          '    setHostileBusy(true)',
          '    globalThis.__enemyEscape?.entry(activeScene.scene.id, e.id, player.pos)',
        )
        return transform.call(
          this,
          after(
            observed,
            '        if (encounter?.signal === owner) encounter.commitEnemyFlight()',
            `        globalThis.__enemyEscape?.event('world-flee-commit', {state: lifecycleEntryFor('e206')})`,
          ),
          id,
          options,
        )
      }
      if (id.endsWith('/packages/reforge/src/battle/battle-session.ts')) {
        const observed = after(
          source,
          '    const selectionContext = sel === undefined ? null : this.selectionContext(sel)',
          `    globalThis.__enemyEscape?.event('battle-ui', {
      phase: s.phase, selecting: this.selectionStartedForTurn === s.turn, menu: sel === undefined ? null : selection.phase,
    })`,
        )
        return transform.call(this, observed, id, options)
      }
      return transform.call(this, source, id, options)
    },
  }
})

export default withPalacePresentation(
  {
    ...base,
    cacheDir: fileURLToPath(
      new URL(`../../build/e2e/vite-inn-door-return-${engine}`, import.meta.url),
    ),
    plugins: [...plugins, islandEntranceTracePlugin(INN_DOOR_RETURN_SCENES)],
  },
  { auditAmbience: true },
)
