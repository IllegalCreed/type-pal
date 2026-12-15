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
  // This is an instrumentation boundary test, not a mock oracle for projection semantics.
  // Execute the complete production function; collaborators expose its call order and errors.
  const scope = {
    __openingPoint: (point) => order.push(point),
    applyWorldEntityGatesToScene: () => order.push('gates'),
    activeScene: { scene: { id: 's001', entities: [] } },
    worldPresentation: { clearEntityFrames: () => order.push('frames') },
    restoredWaits: { clear: () => order.push('waits') },
    sceneRuntimeStates,
    savedSceneRuntime: readOwnEntry.bind(null, sceneRuntimeStates),
  }
  const project = new Function('scope', `with(scope) { ${code}; return applyWorldToScene; }`)(scope)
  const expected = ['before:scene-projection', 'gates', 'frames', 'waits', 'commit:scene-ready']
  project()
  assert.deepEqual(order, expected, 'no saved scene uses a successful early return')
  order.length = 0
  scope.sceneRuntimeStates.s001 = { entities: {}, automatic: {} }
  project()
  assert.deepEqual(order, expected, 'restored scene uses the normal successful tail')
  order.length = 0
  const failure = new Error('projection failed')
  scope.worldPresentation.clearEntityFrames = () => {
    throw failure
  }
  assert.throws(project, (error) => error === failure)
  assert.deepEqual(order, ['before:scene-projection', 'gates', 'failed:scene-projection'])
})

test('real Game scene loader emits readiness only after awaited resources and restored actor binding', async () => {
  const file = 'packages/game/src/shell/bootstrap.ts'
  // This fixture has no supplemental definitions; still execute the real new collaborator.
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
    let release, entered
    const pending = new Promise((resolve) => {
      release = resolve
    })
    const resourcesEntered = new Promise((resolve) => {
      entered = resolve
    })
    const scope = {
      gs: { wNumScene: 4, npcs: [], sceneOnEnterOverride: {} },
      sceneAssetsCache: {
        loadScene: async () => ({
          mapNum: 12,
          eventCommands: [],
          labelMap: {},
          eventObjects: [],
          palette: {},
        }),
      },
      setCurrentMapNum() {},
      sliceSceneEventObjects: () => boundActors,
      hydrateNpcStaticDefaults() {},
      applySceneAssetsToPresent() {},
      preloadCutsceneSprites: async () => {},
      ensurePlayerSpritesLoaded: () => {
        entered()
        return pending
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
    await resourcesEntered
    assert.deepEqual(
      points.map((point) => point.source),
      ['commit:scene-materialized'],
    )
    assert.equal(points[0].actors, boundActors, 'materialized scene must own the new NPC slice')
    release()
    await loading
    assert.deepEqual(
      points.map((point) => point.source),
      ['commit:scene-materialized', 'commit:scene-ready'],
    )
    assert.equal(points[1].scene, 2)
    assert.equal(points[1].actors, boundActors)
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
