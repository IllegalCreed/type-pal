import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'
import { installErrandObserver } from './errand-observer.mjs'
import { createEvidenceRecorder } from './evidence-recorder.mjs'
import { readEvidenceArchive } from './evidence-transport.mjs'
import { installMealObserver } from './meal-observer.mjs'
import { createSnapshotGraph } from './snapshot-graph.mjs'

test('route/status projections never read archive providers; JSON transport preserves the complete persisted archive', async () => {
  for (const [install, name] of [
    [installMealObserver, 'Meal'],
    [installErrandObserver, 'Errand'],
  ]) {
    let causalReads = 0,
      resourceReads = 0
    const context = vm.createContext({
      performance,
      TextEncoder,
      structuredClone,
      addEventListener() {},
      readResource: () => resourceReads++,
      causal: () => ({
        clock: () => null,
        read: () => {
          causalReads++
          return [{ phase: 'retained', ...(name === 'Errand' ? { snapshotRefs: {} } : {}) }]
        },
      }),
    })
    vm.runInContext(
      `(${install.toString()})(causal, (options) => {
      const recorder = (${createEvidenceRecorder.toString()})(options)
      const resources = recorder.resources
      recorder.resources = () => { readResource(); return resources() }
      return recorder
    }, ${createSnapshotGraph})`,
      context,
    )
    const state = {
      scene: 's001',
      actors: { party: { position: [3, 4, 0], facing: 'down', visible: true } },
      money: 500,
      inventory: [],
      persistent: {},
      hooks: {},
      control: true,
    }
    context[`__${name.toLowerCase()}Point`]('commit:player.input', state)
    state.actors.party.position = [3, 5, 0]
    context[`__${name.toLowerCase()}Point`]('commit:player.input', state)
    context.__e2eRecordSpriteFrame({ width: 1, height: 1, pixels: [7], opaque: [1] })
    const route = context[`__read${name}RouteEvidence`]()
    assert.equal(route.events.length, 2)
    assert.equal(route.overflow, false)
    assert.deepEqual(route.errors, [])
    if (name === 'Errand') {
      const status = context.__readErrandStatus()
      assert.equal(status.final.money, 500)
      assert.equal(status.saveCaptures, 0)
      assert.equal(status.saveCompletions, 0)
    }
    assert.equal(causalReads, 0)
    assert.equal(resourceReads, 0)
    route.events[1].state.position[1] = -1
    const wire = []
    const page = {
      evaluate(fn, arg) {
        context.window = context
        context.arg = arg
        const value = vm.runInContext(`(${fn.toString()})(arg)`, context)
        assert.equal(
          typeof value,
          'string',
          'archive must not cross RPC as a recursively materialized object',
        )
        wire.push(value)
        return value
      },
    }
    const reader = `__read${name}Evidence`
    const archive = await readEvidenceArchive(page, reader)
    assert.equal(causalReads, 1)
    assert.equal(resourceReads, 1)
    assert.deepEqual(archive.causes, [{ phase: 'retained' }])
    assert.deepEqual(archive.resources[0].pixels, [7])
    assert.equal(
      archive.events.filter((e) => e.kind === 'actor' && e.id === 'party')[1].state.position[1],
      5,
    )
    assert.equal(wire[0], JSON.stringify(context[reader]()))
    await assert.rejects(readEvidenceArchive(page, '__missing'), /missing evidence reader/)
  }
})

test('long archive transport reads one detached snapshot and rejects a missing tail', async () => {
  const live = {
    events: [{ order: 0 }, { order: 1 }, { order: 2 }],
    causes: [{ order: 3 }],
    errors: [],
    overflow: false,
  }
  const expected = structuredClone(live)
  let snapshots = 0
  let disposed = 0
  let shorten = false
  const page = {
    evaluateHandle(_fn, name) {
      assert.equal(name, '__readErrandArchive')
      snapshots++
      const snapshot = structuredClone(live)
      live.events[0].order++
      live.events.push({ order: 4 })
      return {
        evaluate(fn, slice) {
          if (shorten && slice?.key === 'events' && slice.start === 2) return '[]'
          return fn(snapshot, slice)
        },
        dispose() {
          disposed++
        },
      }
    },
  }
  assert.deepEqual(
    await readEvidenceArchive(page, '__readErrandArchive', { chunkRows: 2 }),
    expected,
  )
  assert.deepEqual([snapshots, disposed], [1, 1])
  shorten = true
  await assert.rejects(
    readEvidenceArchive(page, '__readErrandArchive', { chunkRows: 2 }),
    /archive chunk row count differs/,
  )
  assert.deepEqual([snapshots, disposed], [2, 2])
  await assert.rejects(
    readEvidenceArchive(page, '__readErrandArchive', { chunkRows: -1 }),
    /positive integer/,
  )
  assert.equal(snapshots, 2)
})

function detachedArchivePage(archive) {
  const host = { __readErrandArchiveCut: () => archive }
  return {
    evaluateHandle(fn, name) {
      const cut = new Function('window', 'name', `return (${fn})(name)`)(host, name)
      return { evaluate: (read, data) => read(cut, data), dispose() {} }
    },
  }
}

test('chunked evidence preserves JSON field order and literal keys around arrays', async () => {
  const archive = {
    ['__proto__']: 'retained',
    events: [{ order: 1 }, { order: 2 }],
    constructor: 0,
    optional: undefined,
    errors: [],
    overflow: false,
  }
  const actual = await readEvidenceArchive(detachedArchivePage(archive), '__readErrandArchiveCut', {
    chunkRows: 1,
  })
  assert.equal(JSON.stringify(actual), JSON.stringify(archive))
  assert.equal(Object.hasOwn(actual, 'optional'), false)
})

test('a large evidence chunk preserves all row positions without using the argument stack', async () => {
  const rows = Array.from({ length: 160_000 }, (_, index) => index)
  const actual = await readEvidenceArchive(
    detachedArchivePage({ events: rows }),
    '__readErrandArchiveCut',
    { chunkRows: rows.length },
  )
  assert.deepEqual(actual.events, rows)
})

test('long wire cut keeps mutable draw spans and newly appended rows outside the exported archive', async () => {
  let wall = 10
  const host = { addEventListener() {} }
  new Function(
    'globalThis',
    'causal',
    'recorder',
    'graph',
    `(${installErrandObserver})(causal, recorder, graph)`,
  )(
    host,
    () => ({ clock: () => null, read: () => [] }),
    new Function('globalThis', `return (${createEvidenceRecorder})`)(host),
    createSnapshotGraph,
  )
  const render = () =>
    host.__errandPoint('render:world', {
      scene: 's004',
      tick: wall,
      actors: { party: { position: [140, 31, 0], facing: 'down', visible: true } },
      money: 500,
      persistent: {},
      hooks: {},
      control: true,
      renderEvidence: {
        atMs: wall,
        view: {
          camera: { x: 0, y: 0 },
          canvasSize: [320, 200],
          transform: [1, 0, 0, 1, 0, 0],
          pixelRounding: 'unrounded',
        },
        actors: {
          party: {
            geometry: { worldRect: [1, 1, 8, 8] },
            frame: 2,
            drawOrder: 0,
            position: [140, 31, 0],
            facing: 'down',
            frameResourceId: 8,
          },
        },
      },
    })
  render()
  const original = JSON.stringify(host.__readErrandArchive())
  let snapshots = 0
  const page = {
    evaluateHandle(fn, name) {
      snapshots++
      const cut = new Function('window', 'name', `return (${fn})(name)`)(host, name)
      wall++
      render()
      host.__e2eRecordSpriteFrame({ width: 1, height: 1, pixels: [7], opaque: [1] })
      return { evaluate: (read, data) => read(cut, data), dispose() {} }
    },
  }
  const candidate = await readEvidenceArchive(page, '__readErrandArchiveCut', { chunkRows: 1 })
  assert.equal(snapshots, 1)
  assert.equal(JSON.stringify(candidate), original, 'wire evidence bytes changed at the same cut')
  assert.equal(candidate.events.find(({ kind }) => kind === 'actor-render').throughRenderId, 1)
  const after = host.__readErrandArchive()
  assert.equal(after.events.find(({ kind }) => kind === 'actor-render').throughRenderId, 2)
  assert.equal(after.worldRenders.length, 2)
  assert.equal(after.resources.length, 1)
})
