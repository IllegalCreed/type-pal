import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { tsImport } from 'tsx/esm/api'
import ts from 'typescript'

// Each route serves its own Vite transform. Exercise the real startScript prefix
// up to the first follower update, before unrelated movement or task scheduling.
function assertTrigger(observed, tap, scene, owner, pos) {
  const start = observed.indexOf('function startScript(')
  const end = observed.indexOf('if (walking) deriveFollowers()', start)
  assert(start >= 0 && end > start)
  const entry = observed.slice(start, end)
  const call = `${tap}(activeScene.scene.id, triggerOwnerId, player.pos)`
  const guard = entry.indexOf('if (runner) return')
  const binding = entry.indexOf('const triggerOwnerId =')
  assert(guard >= 0 && guard < binding && binding < entry.indexOf(call))
  assert.equal(observed.split(call).length, 2)
  const code = ts.transpileModule(`${entry}}`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
    reportDiagnostics: true,
  })
  assert.deepEqual(code.diagnostics, [])
  const calls = []
  const record = (...args) => calls.push(args)
  const browser = vm.createContext({
    runner: {},
    releasedTouch: undefined,
    player: { pos },
    activeScene: { scene: { id: scene } },
    currentMotionSceneSessionId: () => 1,
    __defeat: { reforgeContact: record },
    __enemyEscape: { entry: record },
  })
  vm.runInContext(code.outputText, browser)
  const trigger = { kind: 'trigger', entityId: owner, touchLeadSteps: 0 }
  browser.startScript(trigger)
  assert.deepEqual(calls, [], 'a busy runner has no new contact')
  browser.runner = null
  browser.startScript(trigger)
  browser.startScript({ ...trigger, entityId: `s:${scene}` })
  browser.startScript({ kind: 'entry', sceneId: scene })
  browser.startScript({ kind: 'defeat', entityId: owner })
  assert.deepEqual(calls, [
    [scene, owner, pos],
    [scene, `s:${scene}`, pos],
    [scene, null, pos],
    [scene, null, pos],
  ])
}

test('chapter battle probes both observe the accepted native trigger owner', async () => {
  const engine = process.env.Q2_DEFEAT_ENGINE
  process.env.Q2_DEFEAT_ENGINE = 'reforge'
  try {
    const file = fileURLToPath(new URL('../../packages/reforge/src/main.ts', import.meta.url))
    const source = await readFile(file, 'utf8')
    const defeat = await tsImport('./battle-scripted-defeat.config.mts', import.meta.url)
    const escapeConfig = await tsImport('./battle-enemy-escape-reforge.config.mts', import.meta.url)
    const contact = defeat.default.plugins.find(
      (plugin) => plugin.name === 'scripted-defeat-observation',
    )
    const flee = escapeConfig.default.plugins.find(
      (plugin) => plugin.name === 'reforge-native-enemy-escape',
    )
    for (const plugin of [contact, flee]) {
      assert(plugin.transform(source, `/other-checkout/${file}`) === null, plugin.name)
    }
    assertTrigger(
      contact.transform(source, `${file}?t=1`).code,
      '__defeat?.reforgeContact',
      's093',
      'e1759',
      { col: 55, row: 8, height: 0 },
    )
    assertTrigger(flee.transform(source, `${file}?t=1`), '__enemyEscape?.entry', 's036', 'e602', {
      col: 73,
      row: 10,
      height: 0,
    })
  } finally {
    if (engine === undefined) delete process.env.Q2_DEFEAT_ENGINE
    else process.env.Q2_DEFEAT_ENGINE = engine
  }
})
