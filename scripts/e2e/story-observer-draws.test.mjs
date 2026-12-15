import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'
import { errandCausalObserverScript, installErrandObserver } from './errand-observer.mjs'
import { evidenceObserverScript } from './evidence-recorder.mjs'
import { installInnObserver } from './inn-observer.mjs'
import { installKitchenObserver } from './kitchen-observer.mjs'
import { installMealObserver } from './meal-observer.mjs'
import { movementFrameEvidence } from './npc-transition-contract.mjs'
import { completedWorldDraw } from './world-draw-test-fixture.mjs'

test('progress reads use the last recorder order even when a sprite is appended before its draw', () => {
  const last = {}
  for (const [install, episode, readers] of [
    [installInnObserver, 'Inn', ['Progress']],
    [installKitchenObserver, 'Kitchen', ['Progress']],
    [installMealObserver, 'Meal', ['Drive', 'Status', 'PhaseEvidence']],
  ]) {
    const context = vm.createContext({ performance, TextEncoder, structuredClone })
    vm.runInContext(evidenceObserverScript(install), context)
    const progress = () => readers.map((name) => context[`__read${episode}${name}`]().order)
    assert.deepEqual(
      progress(),
      readers.map(() => -1),
    )
    const frame = { width: 1, height: 1, pixels: [7], opaque: [1] }
    context.__e2eRecordSpriteFrame(frame)
    context.__e2eRecordSpriteFrame(frame)
    const archive = context[`__read${episode}Evidence`]()
    assert.deepEqual(archive.errors, [])
    assert.equal(archive.resources.length, 1)
    assert.equal(archive.resources[0].order, 0)
    last[episode] = progress()
  }
  assert.deepEqual(last, { Inn: [0], Kitchen: [0], Meal: [0, 0, 0] })
})

test('inn, kitchen, meal and errand collectors retain a completed draw after a move even when the displayed frame is unchanged', () => {
  for (const [install, prefix] of [
    [installInnObserver, 'inn'],
    [installKitchenObserver, 'kitchen'],
    [installMealObserver, 'meal'],
    [installErrandObserver, 'errand'],
  ]) {
    const context = vm.createContext({
      structuredClone,
      performance,
      TextEncoder,
      addEventListener() {},
    })
    vm.runInContext(
      install === installErrandObserver
        ? errandCausalObserverScript()
        : evidenceObserverScript(install),
      context,
    )
    const point = context[`__${prefix}Point`],
      read = context[`__read${prefix[0].toUpperCase()}${prefix.slice(1)}Evidence`]
    const state = (col, frame) => ({
      scene: 's003',
      renderEvidence: completedWorldDraw({
        actors: { e59: { position: [col, 0, 0], facing: 'down', frame } },
      }),
      actors: {
        e59: { position: [col, 0, 0], facing: 'down', visible: true, frame, frameRendered: frame },
      },
      roomActors: [],
      persistent: {},
      inventory: [],
      money: 0,
      control: true,
    })
    point('render:world', state(0, 0))
    point('commit:meta.entity.pos', state(0.25, 0))
    assert.equal(movementFrameEvidence(read(), 'e59', 's003')[0].frame, null)
    point('render:world', state(0.25, 0))
    point('render:world', state(0.25, 0))
    point('commit:meta.entity.pos', state(0.5, 0))
    point('render:world', state(0.5, 2))
    const trace = read()
    assert.deepEqual(trace.errors, [])
    assert.equal(trace.overflow, false)
    assert.equal(trace.events.filter((e) => e.kind === 'actor-render').length, 3)
    assert.deepEqual(
      movementFrameEvidence(trace, 'e59', 's003').map((e) => e.frame),
      [0, 2],
    )
  }
})
