import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import base from './inn-rescue.config.mts'
import { storyTraceSource } from './story-trace-source.mjs'

function observeAfter(source: string, anchor: string, call: string) {
  assert.equal(source.split(anchor).length, 2, `inn ambush replay observation: ${anchor}`)
  return { code: source.replace(anchor, `${anchor}\n${call}`), map: null }
}

const observation: Plugin = {
  name: 'inn-ambush-replay-observation',
  apply: 'serve',
  enforce: 'pre',
  transform(source, id) {
    const file = storyTraceSource(id)
    if (file === 'packages/reforge/src/main.ts') {
      return observeAfter(
        source,
        '    setHostileBusy(true)',
        '    globalThis.__innAmbushReplay?.contact(activeScene.scene.id, e.id, h.enemyTeamId, player.pos, e.pos)',
      )
    }
    if (file === 'packages/reforge/src/battle/battle-session.ts') {
      return observeAfter(
        source,
        '      this.assets.dialogBox.render(now)',
        '      globalThis.__innAmbushReplay?.dialogueDrawn(this.assets.dialogBox.observeSlots())',
      )
    }
    return null
  },
}

const plugins = base.plugins.filter((plugin: Plugin) => plugin.name !== 'inn-rescue-quick-victory')
assert.equal(
  base.plugins.length - plugins.length,
  1,
  'ordinary encounters cannot use the victory shortcut',
)

export default {
  ...base,
  cacheDir: fileURLToPath(new URL('../../build/e2e/vite-inn-ambush-replay-guard', import.meta.url)),
  plugins: [...plugins, observation],
}
