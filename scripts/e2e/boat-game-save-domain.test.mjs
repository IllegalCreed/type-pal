import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { assertBoatGameRestore, assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'

const require = createRequire(new URL('../../packages/game/package.json', import.meta.url))
const { createServer } = await import(require.resolve('vite'))
let server, cache, saved, captured
before(async () => {
  cache = await mkdtemp(join(tmpdir(), 'boat-save-domain-'))
  server = await createServer({
    configFile: false,
    cacheDir: cache,
    root: fileURLToPath(new URL('../../packages/game', import.meta.url)),
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    appType: 'custom',
  })
  const { createInitialGameState } = await server.ssrLoadModule('/src/core/game-state.ts')
  const { Save } = await server.ssrLoadModule('/src/core/save/api.ts')
  // Keep the observer's pre-save JSON independent of the bytes read back from the slot.
  const gs = createInitialGameState({ x: 1344, y: 288, facing: 'down' })
  captured = { gs: JSON.parse(JSON.stringify(gs)) }
  await Save.saveSlot(1, gs)
  gs.wNumMusic = 1
  const { serializeSave } = await server.ssrLoadModule('/src/tools/save-io.ts')
  saved = JSON.parse(serializeSave(await Save.loadSlot(1)))
  await Save.deleteSlot(1)
})
after(async () => {
  await server?.close()
  if (cache) await rm(cache, { recursive: true, force: true })
})

const restored = () => ({
  gs: { ...structuredClone(captured.gs), needToFadeIn: true },
})
test('public saved JSON keeps all fields apart from the explicit fade and inventory cursor resets', () => {
  const before = structuredClone(saved),
    loaded = restored()
  assertBoatGameSaveCapture(saved, captured)
  const afterItemSelection = structuredClone(saved)
  afterItemSelection.gs.iCurInvMenuItem = 9
  const result = assertBoatGameRestore(afterItemSelection, loaded)
  assert.equal(afterItemSelection.gs.iCurInvMenuItem, 9)
  loaded.gs.iCurInvMenuItem = 9
  assert.throws(
    () => assertBoatGameRestore(afterItemSelection, loaded),
    /lost complete GameState fields/,
  )
  loaded.gs.iCurInvMenuItem = 0
  assert.equal(result.fields, Object.keys(loaded.gs).length)
  assert.deepEqual(result.normalizedFields, ['needToFadeIn', 'iCurInvMenuItem'])
  assert.deepEqual(saved, before)
  loaded.gs.needToFadeIn = false
  assert.throws(() => assertBoatGameRestore(saved, loaded), /lost complete GameState fields/)
})

test('save capture compares fields outside the old scene/party summary', () => {
  const changed = structuredClone(captured)
  changed.gs.wSavedTimes++
  assert.throws(
    () => assertBoatGameSaveCapture(saved, changed),
    /save capture lost GameState fields/,
  )
})

test('restoration compares a legal music value outside the old scene/party summary', () => {
  const changed = restored()
  changed.gs.wNumMusic++
  assert.throws(() => assertBoatGameRestore(saved, changed), /lost complete GameState fields/)
})

test('unlisted serialized fields are still part of the complete input domain', () => {
  const extended = structuredClone(saved)
  extended.gs.additionalSerializedState = { value: 7 }
  const loaded = { gs: { ...structuredClone(extended.gs), needToFadeIn: true } }
  assertBoatGameRestore(extended, loaded)
  delete loaded.gs.additionalSerializedState
  assert.throws(() => assertBoatGameRestore(extended, loaded), /lost complete GameState fields/)
})
