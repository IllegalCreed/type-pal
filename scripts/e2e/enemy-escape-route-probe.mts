import assert from 'node:assert/strict'
import type { Plugin } from 'vite'
import { battleSourceFile } from './battle-source-file.mts'

function after(code: string, anchor: string, probe: string): string {
  assert.equal(code.split(anchor).length, 2, '019 encounter observation anchor changed')
  return code.replace(anchor, `${anchor}\n${probe}`)
}

// Both test configurations observe the native escape. The revisit adds the real hostile caller
// and uses just one copy of the committed-movement observer.
export function enemyEscapeRoutePlugins(engine: string, base: Plugin[], owner: string | undefined) {
  const target = owner
    ? JSON.stringify(owner)
    : "(globalThis.__continuousStoryFragment === '021' ? 'e206' : 'e207')"
  return base.map((plugin: Plugin): Plugin => {
    if (plugin.name !== `${engine}-native-enemy-escape`) return plugin
    const transform = plugin.transform
    assert(typeof transform === 'function')
    return {
      ...plugin,
      transform(source, id, options) {
        const file = battleSourceFile(id, engine)
        if (!file) return null
        if (engine === 'game' && file === 'core/scene-system.ts')
          return after(
            source,
            'if (loadEventFromNpc(gs, npc)) {',
            '      globalThis.__enemyEscape?.entry(gs.wNumScene, npc.id, gs.party)',
          )
        if (engine === 'game' && file === 'present/battle/draw-battle-ui.ts')
          return after(
            source,
            '    gs.dialogBox != null || gs.dialogBoxKept != null || (state.battleDialogQueue?.length ?? 0) > 0',
            `  globalThis.__enemyEscape?.event('battle-ui', {
    phase: state.phase, selecting: state.selectionStartedForTurn === state.turn, menu: state.uiState,
  })`,
          )
        if (engine === 'reforge' && file === 'main.ts') {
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
              `        globalThis.__enemyEscape?.event('world-flee-commit', {state: lifecycleEntryFor(${target})})`,
            ),
            id,
            options,
          )
        }
        if (engine === 'reforge' && file === 'battle/battle-session.ts') {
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
}
