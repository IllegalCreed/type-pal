import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createContext, runInContext } from 'node:vm'
import { withContinuousChapterProbes } from './continuous-chapter-probes.mjs'
import {
  assertContinuousCheckpoint,
  CONTINUOUS_STORY_FRAGMENTS,
  continuousFragmentContext,
  continuousStoryActions,
  continuousStoryPlan,
  DualTrackBarrier,
  runContinuousStory,
} from './continuous-story.mjs'
import { errandTracePlugin } from './errand-trace-plugin.mjs'
import { fairyIslandMazeObserverScript } from './fairy-island-maze-reforge-trace.mjs'
import { islandEntranceObserverScript } from './island-entrance-trace.mjs'
import { liveStoryObservation, recordLiveStory, runStoryJourney } from './story-journey.mjs'

const report = (fragment) => ({ fragment, status: 'passed', case: 'story' })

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

test('continuous story registry is six ordered story fragments with no specialist cases', () => {
  assert.deepEqual(
    CONTINUOUS_STORY_FRAGMENTS.map(({ id }) => id),
    ['001', '002', '003', '004', '005', '006'],
  )
  assert(CONTINUOUS_STORY_FRAGMENTS.every((fragment) => fragment.checkpoints.length > 0))
})

test('002 requires the actual three departed guests and the resolved hallway handoff in both engines', () => {
  const trio = ['e59', 'e60', 'e61'].map((id) => ({ id, visible: false }))
  const game = { scene: 4, position: [1280, 1376], trio }
  const reforge = {
    scene: 's003',
    runtime: { position: { col: 126, row: 46 } },
    script: {
      entityPos: { s003: { e56: { col: 137, row: 66 } } },
      behaviors: {
        entities: { s003: { e56: { auto: { cursor: { at: { kind: 'completed' } } } } } },
      },
    },
    trio,
  }
  for (const [engine, state] of Object.entries({ game, reforge })) {
    const verify = (candidate) => assertContinuousCheckpoint('002', engine, candidate)
    verify(state)
    const early = structuredClone(state)
    early.trio[1].visible = true
    assert.throws(() => verify(early), /before all three Miao guests left/)
    const moved = structuredClone(state)
    if (engine === 'game') moved.position = [1264, 1368]
    else moved.runtime.position.row++
    assert.throws(() => verify(moved), /unexpected party position/)
  }
  const verifyAunt = () => assertContinuousCheckpoint('002', 'reforge', reforge)
  assert.throws(
    () => assertContinuousCheckpoint('002', 'reforge', { ...reforge, scene: 's001' }),
    /stopped at scene s001; expected s003/,
  )
  reforge.script.entityPos.s003.e56.col--
  assert.throws(verifyAunt, /stale Li Daniang/)
  reforge.script.entityPos.s003.e56.col++
  reforge.script.behaviors.entities.s003.e56.auto.cursor.at = { kind: 'stage', stage: 'initial' }
  assert.throws(verifyAunt, /finished the hallway auto/)
  assert.throws(
    () => assertContinuousCheckpoint('002', 'game', { ...game, trio: [trio[0], trio[0], trio[2]] }),
    /guest identities/,
  )
})

test('plan rejects missing, reordered, failed and specialist reports', () => {
  const game = CONTINUOUS_STORY_FRAGMENTS.map(({ id }) => report(id)),
    reforge = CONTINUOUS_STORY_FRAGMENTS.map(({ id }) => report(id))
  assert.equal(
    continuousStoryPlan({ gameReports: game, reforgeReports: reforge }).order.at(-1),
    '006',
  )
  assert.throws(
    () => continuousStoryPlan({ gameReports: game.slice(1), reforgeReports: reforge }),
    /chain is incomplete/,
  )
  const reordered = [...game]
  ;[reordered[1], reordered[2]] = [reordered[2], reordered[1]]
  assert.throws(
    () => continuousStoryPlan({ gameReports: reordered, reforgeReports: reforge }),
    /out of order/,
  )
  const failed = structuredClone(reforge)
  failed[3].status = 'failed'
  assert.throws(
    () => continuousStoryPlan({ gameReports: game, reforgeReports: failed }),
    /reforge 004 is not passed/,
  )
  const specialist = game.map((entry, index) => (index === 3 ? { ...entry, case: 'items' } : entry))
  assert.throws(
    () => continuousStoryPlan({ gameReports: specialist, reforgeReports: reforge }),
    /specialist/,
  )
})

test('dual-track barrier waits for both engines and detaches payloads', async () => {
  const barrier = new DualTrackBarrier(),
    first = barrier.arrive('game', '002', 'trio-hidden', { position: [1, 2] })
  assert.deepEqual(barrier.pending(), [{ key: '002:trio-hidden', engines: ['game'] }])
  const second = barrier.arrive('reforge', '002', 'trio-hidden', { position: [3, 4] }),
    [a, b] = await Promise.all([first, second])
  assert.deepEqual(a, b)
  assert.notEqual(a.game, undefined)
  await assert.rejects(() => barrier.arrive('game', '002', 'trio-hidden', {}), /duplicate/)
})

test('continuous runner passes one in-memory boundary and disables fragment save/load', async () => {
  const seen = { game: [], reforge: [] },
    handlers = { game: {}, reforge: {} }
  for (const fragment of CONTINUOUS_STORY_FRAGMENTS)
    for (const engine of ['game', 'reforge'])
      handlers[engine][fragment.id] = async (context) => {
        assert.deepEqual(context.boundary, { load: false, save: false })
        assert.equal(context.mode, 'continuous')
        seen[engine].push(fragment.id)
      }
  const receipt = await runContinuousStory({
    sessions: { game: {}, reforge: {} },
    handlers,
    report: { game: {}, reforge: {} },
  })
  assert.deepEqual(seen.game, ['001', '002', '003', '004', '005', '006'])
  assert.equal(receipt.receipts.length, 6)
  assert.equal(
    continuousFragmentContext({
      engine: 'game',
      fragment: CONTINUOUS_STORY_FRAGMENTS[0],
      barrier: new DualTrackBarrier(),
    }).boundary.save,
    false,
  )
})

test('continuous action extraction removes boundary I/O and audit wall time while preserving inputs', () => {
  const actions = continuousStoryActions({
    fragment: '002',
    case: 'story',
    actions: [
      { key: 'Enter', reason: 'load actual slot1', scope: 'boundary' },
      { key: 'ArrowLeft', kind: 'down', reason: 'normal held route', atMs: 10, scope: 'story' },
      { key: 'ArrowLeft', kind: 'up', reason: 'touch/scene boundary', scope: 'story' },
      { key: 'F5', reason: 'formal quick-save', scope: 'boundary' },
      { key: 'Enter', reason: 'normal full-dialogue confirmation', atMs: 10000, scope: 'story' },
    ],
  })
  assert.deepEqual(actions, [
    { key: 'ArrowLeft', kind: 'down', reason: 'normal held route' },
    { key: 'ArrowLeft', kind: 'up', reason: 'touch/scene boundary' },
    { key: 'Enter', kind: 'press', reason: 'normal full-dialogue confirmation' },
  ])
  const storyMenu = continuousStoryActions({
    fragment: '004',
    case: 'story',
    actions: [
      { key: 'Escape', reason: 'normal menu navigation toward scene wine' },
      { key: 'ArrowDown', reason: 'normal menu navigation toward scene wine' },
      { key: 'Enter', reason: 'normal menu navigation toward scene wine' },
      { key: 'Escape', reason: 'close actual menu', scope: 'boundary' },
    ],
  })
  assert.deepEqual(
    storyMenu.map(({ key, reason }) => ({ key, reason })),
    [
      { key: 'Escape', reason: 'normal menu navigation toward scene wine' },
      { key: 'ArrowDown', reason: 'normal menu navigation toward scene wine' },
      { key: 'Enter', reason: 'normal menu navigation toward scene wine' },
    ],
  )
  assert.throws(
    () => continuousStoryActions({ fragment: '002', case: 'items', actions: [] }),
    /story only/,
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

test('both native chapter draw sites call the current fragment observer with their original payload', async () => {
  const events = new EventTarget()
  const frames = []
  const browser = createContext({
    AbortController,
    addEventListener: events.addEventListener.bind(events),
    recordFrame: (...args) => frames.push(args),
  })
  const probe = withContinuousChapterProbes(errandTracePlugin())
  const sources = [
    '../../packages/game/src/present/present.ts',
    '../../packages/reforge/src/world-scene-presentation.ts',
  ]
  const callers = await Promise.all(
    sources.map(async (path) => {
      const url = new URL(path, import.meta.url)
      const { code } = probe.transform(await readFile(url, 'utf8'), url.pathname)
      const [draw] = code.match(
        /globalThis\.__chapterObservationHook\?\.\('PartyFrame'\)\?\.\('\w+'/u,
      )
      return `${draw}, { frameIndex: 9 })`
    }),
  )
  runInContext(
    liveStoryObservation('003', ['globalThis.__kitchenPartyFrame = recordFrame'], {
      diagnosticStart: true,
    }),
    browser,
  )
  for (const call of callers) runInContext(call, browser)
  runInContext(liveStoryObservation('008', []), browser)
  for (const call of callers) runInContext(call, browser)
  assert.deepEqual(structuredClone(frames), [
    ['game', { frameIndex: 9 }],
    ['reforge', { frameIndex: 9 }],
  ])
})
