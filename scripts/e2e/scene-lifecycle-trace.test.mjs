import assert from 'node:assert/strict'
import test from 'node:test'
import { readOwnEntry } from '../../packages/reforge/src/scene-entity-values.ts'
import { instrumentErrandTrace } from './errand-trace-plugin.mjs'
import { instrumentInnTrace } from './inn-trace-plugin.mjs'
import { instrumentKitchenTrace } from './kitchen-trace-plugin.mjs'
import { instrumentMealTrace } from './meal-trace-plugin.mjs'
import { instrumentOpeningTrace } from './opening-trace-plugin.mjs'
import { actualFunction, source } from './trace-source-fixture.mjs'

test('real world projection records readiness after both successful exits, never after failure', () => {
  const file = 'packages/reforge/src/main.ts'
  const code = actualFunction(instrumentOpeningTrace(source(file), file).code, 'applyWorldToScene')
  const order = []
  const sceneRuntimeStates = {}
  const snapshots = []
  const restoredWaits = new Map()
  restoredWaits.clear = () => {
    order.push('waits')
    Map.prototype.clear.call(restoredWaits)
  }
  // Readiness and the causal observer must agree on the snapshot used by
  // applyWorldToScene, even on its successful early return.
  const scope = {
    __openingPoint: (point) => order.push(point),
    applyWorldEntityGatesToScene: () => order.push('gates'),
    activeScene: { scene: { id: 'constructor', entities: [] } },
    canonicalScript: { behaviors: { entities: {} } },
    globalThis: {
      __openingCauseRuntimeProjection: (phase, saved) => snapshots.push([phase, saved]),
    },
    worldPresentation: { clearEntityFrames: () => order.push('frames') },
    restoredWaits,
    sceneRuntimeStates,
    savedSceneRuntime: readOwnEntry.bind(null, sceneRuntimeStates),
  }
  const project = new Function('scope', `with(scope) { ${code}; return applyWorldToScene; }`)(scope)
  const expected = ['before:scene-projection', 'gates', 'frames', 'waits', 'commit:scene-ready']
  project()
  assert.deepEqual(order, expected, 'no saved scene uses a successful early return')
  order.length = 0
  assert.deepEqual(snapshots, [
    ['start', undefined],
    ['end', undefined],
  ])
  snapshots.length = 0
  const saved = { entities: {}, automatic: {} }
  scope.sceneRuntimeStates.constructor = saved
  project()
  assert.deepEqual(order, expected, 'restored scene uses the normal successful tail')
  order.length = 0
  assert.deepEqual(
    snapshots.map(([phase]) => phase),
    ['start', 'end'],
  )
  for (const [, snapshot] of snapshots) assert.equal(snapshot, saved)
  snapshots.length = 0
  const failure = new Error('projection failed')
  scope.worldPresentation.clearEntityFrames = () => {
    throw failure
  }
  assert.throws(project, (error) => error === failure)
  assert.deepEqual(snapshots, [])
  assert.deepEqual(order, ['before:scene-projection', 'gates', 'failed:scene-projection'])
})

test('real Game scene loader emits readiness only after awaited resources and restored actor binding', async () => {
  const file = 'packages/game/src/shell/bootstrap.ts'
  // Run the supplemental-object pass before exposing the bound actors at materialization.
  const supplyObjects = actualFunction(
    source('packages/game/src/core/scene-supplemental-objects.ts'),
    'supplySupplementalSceneObjects',
  )
  for (const [instrument, hook] of [
    [instrumentOpeningTrace, '__openingMatrixGame'],
    [instrumentInnTrace, '__innGame'],
    [instrumentKitchenTrace, '__kitchenGame'],
    [instrumentMealTrace, '__mealGame'],
    [instrumentErrandTrace, '__errandGame'],
  ]) {
    const code = actualFunction(instrument(source(file), file).code, 'loadSceneCommon')
    const boundActors = [{ id: 19, sState: 2 }],
      points = []
    const resources = Promise.withResolvers()
    const entered = Promise.withResolvers()
    const palette = (red) => ({
      colors: Array.from({ length: 256 }, () => [red, 0, 0]),
      cycles: [],
    })
    const restoredPalette = palette(255)
    const scope = {
      gs: { wNumScene: 4, npcs: [], sceneOnEnterOverride: {}, numPalette: 1 },
      paletteCache: new Map([[1, restoredPalette]]),
      sceneAssetsCache: {
        loadScene: async () => ({
          mapNum: 12,
          eventCommands: [],
          labelMap: {},
          eventObjects: [],
          palette: palette(0),
        }),
      },
      setCurrentMapNum() {},
      sliceSceneEventObjects: () => boundActors,
      hydrateNpcStaticDefaults() {},
      applySceneAssetsToPresent() {},
      preloadCutsceneSprites: async () => {},
      ensurePlayerSpritesLoaded: () => {
        entered.resolve()
        return resources.promise
      },
      globalThis: {
        [hook]: (gs, source) => points.push({ source, scene: gs.wNumScene, actors: gs.npcs }),
      },
    }
    const load = new Function(
      'scope',
      `with(scope) { ${supplyObjects}; ${code}; return loadSceneCommon; }`,
    )(scope)
    const loading = load(2, { fromSavedGame: true })
    await Promise.race([
      entered.promise,
      loading.then(() => assert.fail('scene finished without loading sprites')),
    ])
    assert.deepEqual(
      points.map((point) => point.source),
      ['commit:scene-materialized'],
    )
    assert.equal(points[0].actors, boundActors, 'materialized scene must own the new NPC slice')
    resources.resolve()
    await loading
    assert.deepEqual(
      points.map((point) => point.source),
      ['commit:scene-materialized', 'commit:scene-ready'],
    )
    assert.equal(points[1].scene, 2)
    assert.equal(points[1].actors, boundActors)
    assert.equal(scope.gs.basePalette, restoredPalette)
    points.length = 0
    const failure = new Error('sprite resources failed')
    scope.ensurePlayerSpritesLoaded = async () => {
      throw failure
    }
    await assert.rejects(load(2, { fromSavedGame: true }), (error) => error === failure)
    assert.deepEqual(
      points.map((point) => point.source),
      ['commit:scene-materialized'],
    )
  }
})

test('the Game restore hook cannot publish success after a swallowed scene error', () => {
  const file = 'packages/game/src/shell/bootstrap.ts'
  const raw = source(file)
  const cleanup = '} finally {\n      pendingSaveSceneLoads--'
  assert.equal(raw.split(cleanup).length, 2)
  const dropped = raw.replace(
    cleanup,
    `} catch { gs.needToFadeIn = false } finally {\n      pendingSaveSceneLoads--`,
  )
  assert.throws(
    () => instrumentMealTrace(dropped, file),
    /Game scene restore must propagate failure/,
  )
})
