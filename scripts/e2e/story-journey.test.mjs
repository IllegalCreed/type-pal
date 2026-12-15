import assert from 'node:assert/strict'
import { getEventListeners } from 'node:events'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createContext, runInContext } from 'node:vm'
import { errandCausalObserverScript } from './errand-observer.mjs'
import { fairyIslandMazeObserverScript } from './fairy-island-maze-reforge-trace.mjs'
import { islandEntranceObserverScript } from './island-entrance-trace.mjs'
import { liveStoryObservation, recordLiveStory, runStoryJourney } from './story-journey.mjs'

test('a byte-bound diagnostic load stays in the archive and cannot enter a chapter recording', async () => {
  const restore = { loadId: 1, order: 10, source: 'commit:restorePayload' }
  const trace = {
    errors: [],
    overflow: false,
    restoreCommits: [restore],
    saveCaptures: [],
    saveCompletions: [],
    inputs: [{ order: 20, type: 'keydown', key: 'ArrowRight' }],
  }
  const record = (profile, evidence, diagnosticRestore = restore) =>
    recordLiveStory({
      report: { engine: 'reforge', fragment: '009', profile, route: {} },
      out: 'unused',
      point: { scene: 's016', position: [114, 48, 0], facing: 'up' },
      archive: async () => evidence,
      diagnosticRestore,
      persist: async (_out, _name, recorded) => {
        assert.strictEqual(recorded, trace)
        return { path: '009-live-trace.json' }
      },
    })
  await record('continuous-diagnostic', trace)
  await assert.rejects(record('continuous', trace), /same-page runs must not restore/)
  await assert.rejects(
    record('continuous-diagnostic', { ...trace, restoreCommits: [] }),
    /exactly one actual load/,
  )
  await assert.rejects(
    record('continuous-diagnostic', { ...trace, inputs: [{ ...trace.inputs[0], order: 9 }] }),
    /precede the recorded route inputs/,
  )
})

test('changing recording segments preserves ownership of a native script already running', () => {
  const events = new EventTarget()
  const browser = createContext({
    performance,
    AbortController,
    structuredClone,
    TextEncoder,
    addEventListener: events.addEventListener.bind(events),
  })
  const observer = islandEntranceObserverScript(['s014'])
  assert.throws(
    () => runInContext(liveStoryObservation('006', [observer]), browser),
    /missing prior continuous causal capture/,
  )
  runInContext(liveStoryObservation('006', [observer], { diagnosticStart: true }), browser)
  const start = runInContext(
    `__e2eSceneBoundary({ scene: 's014', instance: 2, tick: 10 });
      const runner = {}, owner = new AbortController();
      __openingCauseRun(runner, owner.signal, { self: { scene: 's014', entity: 'e203' } });
      __readErrandArchive().causes.find(row => row.phase === 'run-started')`,
    browser,
  )
  assert(start.runId > 0)
  assert.throws(
    () => runInContext(liveStoryObservation('007', [observer], { diagnosticStart: true }), browser),
    /diagnostic entry requires a fresh causal observer/,
  )
  runInContext(
    liveStoryObservation('007', [observer], {
      prior: { fragment: '006', last: start.chapterCauseOrder },
    }),
    browser,
  )
  const end = runInContext(
    `__e2eSceneBoundary({ scene: 's014', instance: 2, tick: 11 });
      __openingCauseEnded(runner, { aborted: false });
      __readErrandArchive().causes.find(row => row.phase === 'run-ended')`,
    browser,
  )
  assert.equal(end.runId, start.runId)
  assert.equal(end.activityId, start.activityId)
  assert.equal(runInContext('__readErrandStatus().errors.length', browser), 0)
})

test('a timed first input precedes the previous archive export and a failed journey retains its tail', async (t) => {
  const events = new EventTarget()
  const browser = createContext({
    performance,
    AbortController,
    addEventListener: events.addEventListener.bind(events),
  })
  runInContext('globalThis.window = globalThis; globalThis.exportsStarted = 0', browser)
  const observer = `globalThis.__liveCausality.bind({
    context: () => ({scene: 's004'}), scenes: ['s004'],
    append: (rows, row) => rows.push(row),
    expandCausalRecords: rows => { exportsStarted++; return rows }
  }, { clockSnapshots: false })`
  runInContext(liveStoryObservation('005', [observer], { diagnosticStart: true }), browser)
  runInContext(
    "__openingCauseFrame({now: 0, mark: 'cut'}); __openingCauseFrame({now: 1, mark: 'tail'})",
    browser,
  )
  const page = {
    evaluate(operation, input) {
      browser.input = input
      return runInContext(
        typeof operation === 'string' ? operation : `(${operation})(input)`,
        browser,
      )
    },
    evaluateHandle(reader, name) {
      const archive = this.evaluate(reader, name)
      return { evaluate: (read, arg) => read(archive, arg), dispose() {} }
    },
  }
  const out = await mkdtemp(join(tmpdir(), 'pal-handoff-export-'))
  t.after(() => rm(out, { recursive: true, force: true }))
  const report = { fragment: '006' }
  const routeFailure = new Error('route stopped after the first input')
  await assert.rejects(
    runStoryJourney(
      {
        startsAtTitle: true,
        initScripts: [observer],
        journey() {
          assert.equal(browser.exportsStarted, 0)
          runInContext("__openingCauseFrame({now: 2, mark: 'new-input'})", browser)
          throw routeFailure
        },
      },
      { page, out, report, previous: { causalRange: { fragment: '005', last: 0 } } },
    ),
    (error) => error === routeFailure,
  )
  assert.equal(browser.exportsStarted, 1)
  const bridge = JSON.parse(await readFile(join(out, report.causalBridge.path), 'utf8'))
  assert.deepEqual(
    [bridge.from, bridge.to, bridge.afterOrdinal, bridge.throughOrdinal],
    ['005', '006', 0, 1],
  )
  assert.deepEqual(
    bridge.causes.map((row) => [row.chapterCauseOrder, row.mark]),
    [[1, 'tail']],
  )
})

test('the first move uses the current collector visit and rejects a switch with an armed route', () => {
  const events = new EventTarget()
  const browser = createContext({
    AbortController,
    structuredClone,
    setTimeout,
    clearTimeout,
    addEventListener: events.addEventListener.bind(events),
  })
  runInContext(liveStoryObservation('007', [], { diagnosticStart: true }), browser)
  runInContext(
    `const point = (sceneVisit, position) => ({
        scene: 's017', sceneVisit, actors: { party: { position, facing: 'up' } },
        routeReady: true, routeDialogue: false,
      });
      __routeObserve('observe:causal', point(5, [576, 1152]));
      const plan = {kind: 'moves', steps: [
        {scene: 's017', source: 'commit:tickSceneInput', from: [576, 1152], to: [592, 1144]},
      ]};`,
    browser,
  )
  runInContext(liveStoryObservation('008', []), browser)
  assert.equal(runInContext('__liveStoryRoute.observed()', browser), false)
  const firstMove = runInContext(
    `__routeObserve('before:applyRawOpcode', point(1, [576, 1152]));
      __routeArm(plan);
      __routeObserve('commit:tickSceneInput', point(1, [592, 1144]));
      __routeFinalize()`,
    browser,
  )
  assert.equal(firstMove.value.sceneVisit, 1)
  runInContext("__routeObserve('observe:causal', point(1, [576, 1152])); __routeArm(plan)", browser)
  try {
    assert.throws(
      () => runInContext(liveStoryObservation('009', []), browser),
      /story boundary has an armed route/,
    )
  } finally {
    runInContext('__routeCancel()', browser)
  }
})

test('a raft already running enters the maze sampler and its hooks end with the segment', () => {
  const events = new EventTarget()
  const browser = createContext({
    performance,
    AbortController,
    structuredClone,
    TextEncoder,
    addEventListener: events.addEventListener.bind(events),
  })
  const observer = islandEntranceObserverScript(['s017'])
  runInContext(liveStoryObservation('007', [observer], { diagnosticStart: true }), browser)
  runInContext(
    `__e2eSceneBoundary({ scene: 's017', instance: 3, tick: 10 });
      const raft = {}, signal = new AbortController().signal;
      __openingCauseRun(raft, signal, {
        timing: 'auto', self: { scene: 's017', entity: 'e245' },
      });`,
    browser,
  )
  runInContext(liveStoryObservation('008', [fairyIslandMazeObserverScript()]), browser)
  const snapshots = runInContext(
    `__e2eSceneBoundary({ scene: 's017', instance: 3, tick: 11 });
      let reads = 0;
      globalThis.__openingCauseSnapshot = () => { reads++ };
      const leaf = { path: ['initial', 0], command: { kind: 'leaf', command: { kind: 'wait' } } };
      for (let i = 0; i < 10; i++) {
        __openingCauseStep(raft, leaf);
        __openingCauseLeafCompleted(raft);
      }
      reads`,
    browser,
  )
  assert.equal(snapshots, 2)
  assert.equal(runInContext('typeof __openingCauseCadence', browser), 'undefined')
  runInContext(liveStoryObservation('009', [observer]), browser)
  assert.equal(runInContext('typeof __openingCauseCadence', browser), 'function')
  assert.equal(runInContext('__readErrandStatus().errors.length', browser), 0)
})

test('a failed live observer installation detaches only its own keyboard listeners', () => {
  const events = new EventTarget()
  const outside = () => {}
  events.addEventListener('keydown', outside)
  const subscribe = events.addEventListener.bind(events)
  const fault = new Error('later collector failed')
  const browser = createContext({
    AbortController,
    performance,
    structuredClone,
    TextEncoder,
    addEventListener: subscribe,
    fault,
  })
  const source = liveStoryObservation('005', [errandCausalObserverScript(), 'throw fault'], {
    diagnosticStart: true,
  })
  assert.throws(
    () => runInContext(source, browser),
    (error) => error === fault,
  )
  assert.strictEqual(browser.addEventListener, subscribe)
  assert.deepEqual(getEventListeners(events, 'keydown'), [outside])
  assert.deepEqual(getEventListeners(events, 'keyup'), [])
})
