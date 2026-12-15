import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import { INN_TRACE_TARGETS, instrumentInnTrace } from './inn-trace-plugin.mjs'
import { instrumentKitchenTrace, KITCHEN_TRACE_TARGETS } from './kitchen-trace-plugin.mjs'
import { instrumentMealTrace, MEAL_TRACE_TARGETS } from './meal-trace-plugin.mjs'

const path = 'packages/reforge/src/main.ts'
const source = readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
const adapters = [
  ['inn', instrumentInnTrace, INN_TRACE_TARGETS],
  ['kitchen', instrumentKitchenTrace, KITCHEN_TRACE_TARGETS],
  ['meal', instrumentMealTrace, MEAL_TRACE_TARGETS],
]

function collect(name, instrument) {
  const { code } = instrument(source, path)
  const file = ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true)
  assert.deepEqual(file.parseDiagnostics, [])
  const hooks = []
  function visit(node) {
    if (ts.isFunctionDeclaration(node) && node.name?.text === '__openingPoint')
      hooks.push(node.getText(file))
    ts.forEachChild(node, visit)
  }
  visit(file)
  assert.equal(hooks.length, 1)
  const entities = ['constructor', '__proto__'].map((id, col) => ({
    id,
    pos: { col, row: 3, height: 0 },
  }))
  const scene = { id: 's001', entities }
  const pages = {}
  const idle = () => undefined
  let sample
  const context = {
    activeScene: { scene },
    world: {
      money: 100,
      party: [],
      inventory: [],
      script: { behaviors: { entities: { s001: pages } } },
    },
    player: { pos: { col: 1, row: 1, height: 0 } },
    facing: 'down',
    walking: false,
    stepFrame: 0,
    canonicalScript: { vars: {} },
    motion: {
      worldTick: 3,
      gaitPhase: idle,
      gaitOwner: idle,
      gaitActivationOwner: idle,
      explicitAnimation: idle,
      lastMovedWorldTick: idle,
    },
    currentMotionSceneSessionId: () => 2,
    motionRuntime: { authority: new Map() },
    autoMotionSlots: new Map(),
    scriptMotionSlots: new Map(),
    entityActions: { frame: () => 0 },
    worldPresentation: { entityFrame: idle, renderedEntityFrame: idle },
    host: { getEntityState: () => 2 },
    runner: null,
    dialogBox: { active: false },
    presentation: { busy: () => false },
    [`__${name}Error`](message) {
      assert.fail(message)
    },
    [`__${name}Point`](_source, state) {
      sample = state
    },
  }
  const read = () => {
    sample = undefined
    runInNewContext(`${hooks[0]};__openingPoint('commit:refreshRuntimeProjection')`, context)
    return sample
  }
  return { read, pages }
}

test('each inn-scene target list includes the Game scene system once', () => {
  for (const [name, , targets] of adapters) {
    assert.equal(
      targets.filter((file) => file === 'packages/game/src/core/scene-system.ts').length,
      1,
      name,
    )
    assert.equal(new Set(targets).size, targets.length, name)
  }
})

for (const [name, instrument] of adapters) {
  test(`${name} observes literal entity IDs and only their registered behavior pages`, () => {
    const { read, pages } = collect(name, instrument)
    const { actors } = read()
    assert.equal(actors.constructor.behavior, null)
    assert.equal(Object.hasOwn(actors, '__proto__'), true)
    assert.equal(actors.__proto__.behavior, null)
    pages.constructor = { page: 'awake' }
    Object.defineProperty(pages, '__proto__', { value: { page: 'quiet' }, enumerable: true })
    const saved = read()
    assert.equal(saved.actors.constructor.behavior.page, 'awake')
    assert.equal(saved.actors.__proto__.behavior.page, 'quiet')
    if (name === 'meal')
      assert.deepEqual(
        Object.keys(saved.persistent)
          .filter((id) => ['e15', 'e16', 'e19'].includes(id))
          .sort(),
        ['e15', 'e16', 'e19'],
      )
  })
}
