import assert from 'node:assert/strict'
import base from '../../packages/reforge/vite.config'
import { RECOVERY_SCENES } from './inn-recovery-route.mjs'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'
import { storyTraceSource } from './story-trace-source.mjs'

export const recoveryMenuObservation = {
  name: 'inn-recovery-use-menu-observation',
  enforce: 'pre',
  apply: 'serve',
  transform(source: string, id: string) {
    if (storyTraceSource(id) !== 'packages/reforge/src/main.ts') return null
    const anchor = 'const rewardGainQueue = new RewardGainQueue()'
    assert.equal(source.split(anchor).length, 2)
    return {
      code: source.replace(
        anchor,
        `${anchor}
            globalThis.__observeRecoveryMenu = () => ({
              active: menus.active,
              panel: menus.view.menu.openPanel ?? null,
              levels: menus.view.menu.stack.map(({nodes,cursor}) => ({ids:nodes.map(node => node.id),cursor})),
              phase: menus.view.useMenu.phase,
              cursor: menus.view.useMenu.cursor,
              items: menus.view.useMenu.items.map(item => item.id),
            })
          `,
      ),
      map: null,
    }
  },
}

export default withPalacePresentation({
  ...base,
  plugins: [...base.plugins, islandEntranceTracePlugin(RECOVERY_SCENES), recoveryMenuObservation],
})
