import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'
import { verifyDialoguePreparation, verifyOpeningDialogue } from './dialogue-execution.mjs'
import { pageLifecycleRuntime } from './opening-runtime-fixture.mjs'
import { instrumentOpeningTrace } from './opening-trace-plugin.mjs'
import { verifyScriptTerminalReceipt } from './script-terminal-intent.mjs'
import { verifyOpeningWaitReceipt } from './script-wait-receipt.mjs'
import { verifyStoryWorkIO } from './story-hold-schedule.mjs'
import { completedWorldDraw } from './world-draw-test-fixture.mjs'
import { verifyOpeningDrawClocks } from './world-paint-clock.mjs'

test('instrumented real runner, frame timer and dialogue produce causal receipts, not synthetic elapsed totals', async (t) => {
  const { server, host } = await pageLifecycleRuntime(t, { root: 'reforge' })
  const { RuntimeFrameSession } = await server.ssrLoadModule('/src/runtime-frame-session.ts')
  const { ScriptWorkQueue, scriptWorkWait } = await server.ssrLoadModule(
    '/src/script-work-queue.ts',
  )
  const { ScriptRunnerCore } = await server.ssrLoadModule('/src/script-runner-core.ts')
  const { compileBaseScriptFlow } = await server.ssrLoadModule('/src/script-compiler-core.ts')
  const { DialogBox } = await server.ssrLoadModule('/src/dialog/dialog-box.ts')
  const { startDialogue } = await server.ssrLoadModule('/src/dialogue.ts')
  // Empty glyph resources are legal; real layout, pagination, typing and input consumers execute.
  const box = new DialogBox({ drawImage() {} }, new Map(), [])
  const frames = new RuntimeFrameSession(100),
    queue = new ScriptWorkQueue()
  let finishDialogue,
    press = false,
    completed = false,
    testScene = 's001'
  const render = () =>
    host.__openingMatrixPoint('render:world', {
      scene: testScene,
      actors: {},
      renderEvidence: completedWorldDraw(),
    })
  host.__e2eSceneBoundary({ scene: 's001' })
  const ports = {
    afterScriptWork: (action) => queue.whenIdle(action),
    activateConfirm() {},
    resumeScriptGates() {},
    gameplayFrozen: () => false,
    advanceFade() {},
    settleClosedDialogue() {
      if (!box.active && finishDialogue) {
        const finish = finishDialogue
        finishDialogue = null
        finish()
      }
    },
    consumePressed: () => new Set(),
    tickHostiles() {},
    advanceMoves() {},
    deriveMounts() {},
    advanceLifecycle() {},
    advanceEntityActions() {},
    clearWorldTicks() {},
    presentBattle: () => false,
    routeInput() {
      if (press) {
        press = false
        box.advance(frames.now)
      }
    },
    presentWorld() {
      render()
      box.render(frames.now)
      host.__openingMatrixRendered(box.observe())
    },
  }
  await frames.tick(0, ports)
  const signal = new AbortController().signal,
    done = queue.begin(signal)
  const runner = new ScriptRunnerCore(
    {
      gameplayNow: () => frames.now,
      execute(command, _context, owner) {
        if (command.kind === 'wait') return frames.wait(command.ms, owner)
        if (command.kind === 'dialog') {
          box.open(startDialogue({ id: 'test-dialogue', cues: [command.cue] }), frames.now)
          return scriptWorkWait(owner, (resolve) => {
            finishDialogue = resolve
          })
        }
        assert.equal(command.kind, 'clearDialog')
        completed = true
      },
    },
    signal,
  )
  const flow = compileBaseScriptFlow(
    {
      kind: 'stages',
      initial: 'initial',
      stages: [
        {
          id: 'initial',
          body: [
            { kind: 'wait', ms: 100 },
            {
              kind: 'dialog',
              cue: { rows: ['A', 'B', 'C', 'D', 'E'].map((text) => ({ text, speed: 10 })) },
            },
            { kind: 'clearDialog' },
          ],
          next: { kind: 'complete' },
        },
      ],
    },
    { timing: 'interactive', canonicalContentDigest: 'a'.repeat(64) },
  )
  const execution = runner
    .runFlow(flow, { cursorController: { reachSafePoint: () => 'continue' } })
    .finally(done)
  await frames.tick(1, ports)
  await frames.tick(99, ports)
  assert.equal(box.active, false)
  await frames.tick(100, ports)
  assert.equal(box.observe().phase, 'typing')
  press = true
  await frames.tick(101, ports) // skip typing, not a page/end consumption
  assert.equal(box.observe().pageIndex, 0)
  assert.equal(box.observe().phase, 'waiting-input')
  press = true
  await frames.tick(102, ports)
  assert.equal(box.observe().pageIndex, 1)
  await frames.tick(112, ports) // natural typing completion must be observed too
  press = true
  await frames.tick(113, ports)
  await execution
  assert.equal(completed, true)
  const trace = host.__readOpeningMatrix(),
    events = trace.causes
  assert.deepEqual(trace.errors, [])
  verifyOpeningDrawClocks(events, trace.worldRenders)
  const wrongFrame = structuredClone(trace.worldRenders)
  wrongFrame[1].causalFrame.frameId++
  assert.throws(() => verifyOpeningDrawClocks(events, wrongFrame), /different causal frame/)
  const start = events.find((e) => e.phase === 'wait-start')
  const receipt = verifyOpeningWaitReceipt(start, events, trace.worldRenders)
  assert.equal(receipt.end.now, 100)
  for (const phase of ['wait-start', 'wait-end']) {
    const copy = structuredClone(events)
    copy.find((e) => e.phase === phase).now += 100
    assert.throws(
      () =>
        verifyOpeningWaitReceipt(
          copy.find((e) => e.phase === 'wait-start'),
          copy,
          trace.worldRenders,
        ),
      /actual gameplay clock/,
    )
  }
  assert.equal(receipt.resumed.occurrence.command.command.kind, 'dialog')
  assert.equal(verifyOpeningDialogue(events, trace.worldRenders, trace.pages).length, 1)
  const missingPageTurn = events.filter(
    (e) => !(e.phase === 'dialogue' && e.source === 'advance' && e.after?.pageIndex === 1),
  )
  assert.throws(
    () => verifyOpeningDialogue(missingPageTurn, trace.worldRenders, trace.pages),
    /phase chain|page consumption/,
  )
  const automaticPageTurn = structuredClone(events)
  automaticPageTurn.find(
    (e) => e.phase === 'dialogue' && e.source === 'advance' && e.after?.pageIndex === 1,
  ).source = 'update'
  assert.throws(
    () => verifyOpeningDialogue(automaticPageTurn, trace.worldRenders, trace.pages),
    /phase chain|page consumption/,
  )
  const missingPage = trace.pages.slice(1)
  assert.throws(
    () => verifyOpeningDialogue(events, trace.worldRenders, missingPage),
    /rendered full page/,
  )
  const missingCommand = events.filter((e) => e.occurrence?.command?.command?.kind !== 'dialog')
  assert.throws(
    () => verifyOpeningDialogue(missingCommand, trace.worldRenders, trace.pages),
    /missing dialogue/,
  )

  const mutateWait = (change, pattern) => {
    const changed = structuredClone(events)
    change(
      changed.find((e) => e.phase === 'wait-end'),
      changed,
    )
    assert.throws(() => verifyOpeningWaitReceipt(start, changed, trace.worldRenders), pattern)
  }
  mutateWait((end) => {
    end.clock.frameId++
  }, /first eligible frame/)
  mutateWait((end) => {
    end.reason = 'clear'
  }, /aborted\/cleared/)
  mutateWait((_end, copy) => {
    copy.splice(
      copy.findIndex((e) => e.phase === 'wait-end'),
      1,
    )
  }, /missing\/duplicate/)
  const skipped = structuredClone(events)
  skipped.find(
    (e) => e.phase === 'dialogue' && e.source === 'advance' && e.before.phase === 'typing',
  ).after = null
  assert.throws(
    () => verifyOpeningDialogue(skipped, trace.worldRenders, trace.pages),
    /skip-typing/,
  )
  const late = structuredClone(events)
  late.find(
    (e) => e.phase === 'command' && e.occurrence.command.command?.kind === 'clearDialog',
  ).order = trace.worldRenders.at(-1).order + 1
  assert.throws(
    () => verifyOpeningDialogue(late, trace.worldRenders, trace.pages),
    /first available draw/,
  )

  // Execute every inserted settle form, including one-line loop/arrow callers (ASI regression).
  const aborted = new AbortController()
  const cancellation = frames.wait(10, aborted.signal)
  aborted.abort()
  await assert.rejects(cancellation, { name: 'AbortError' })
  const cleared = frames.wait(10, new AbortController().signal)
  frames.clearWaits()
  await cleared
  const settlements = host.__readOpeningMatrix().causes.filter((e) => e.phase === 'wait-end')
  assert.deepEqual(
    settlements.map((e) => e.reason),
    ['deadline', 'abort', 'clear'],
  )

  // Execute the actual transformed main dialogue closure: the old direct box.open fixture
  // could not detect main's early return dropping portrait-IO instrumentation.
  const file = 'packages/reforge/src/main.ts'
  const code = instrumentOpeningTrace(
    await readFile(new URL(`../../${file}`, import.meta.url), 'utf8'),
    file,
  ).code
  const ast = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
  const initializers = new Map()
  const visit = (node) => {
    if (
      ts.isVariableDeclaration(node) &&
      ['assertRunnerActive', 'awaitRunner', 'atScriptMutation'].includes(node.name.getText(ast))
    )
      initializers.set(node.name.getText(ast), node.initializer.getText(ast))
    if (ts.isVariableDeclaration(node) && node.name.getText(ast) === 'presentationOps') {
      const dialog = node.initializer.properties.find((p) => p.name?.getText(ast) === 'dialog')
      initializers.set('dialog', dialog.initializer.getText(ast))
    }
    ts.forEachChild(node, visit)
  }
  visit(ast)
  assert.equal(initializers.size, 4)
  const { atScriptExecutionGate } = await server.ssrLoadModule('/src/script-execution-gate.ts')
  const { AsyncIntentController, asyncIntentAbortError } =
    await server.ssrLoadModule('/src/async-intent.ts')
  const { scriptWorkIO } = await server.ssrLoadModule('/src/script-work-queue.ts')
  let loadCount = 0,
    releaseImage
  const imagePending = new Promise((resolve) => {
    releaseImage = resolve
  })
  const scope = {
    atScriptExecutionGate,
    asyncIntentAbortError,
    scriptWorkIO,
    scriptWorkWait,
    scriptMutationIntent: new AsyncIntentController(),
    portraits: new Map(),
    project: {
      imageCache: {
        load() {
          loadCount++
          return imagePending
        },
      },
    },
    waitForScriptGameplay() {},
    scriptExecutionGateOpen: () => true,
    dialogBox: box,
    startDialogue,
    scriptDialogResolve: null,
    preserveClosedDialogFrame: false,
    victoryFrame: undefined,
    frameAnimationPresentation: { enterDialogue() {} },
  }
  for (const [name, initializer] of initializers) {
    const js = ts.transpile(`const actual = ${initializer}`, { target: ts.ScriptTarget.ES2022 })
    scope[name] = new Function('scope', `with(scope) { ${js}; return actual; }`)(scope)
  }
  ports.settleClosedDialogue = () => {
    if (!box.active && scope.scriptDialogResolve) {
      const finish = scope.scriptDialogResolve
      scope.scriptDialogResolve = null
      finish()
    }
  }
  const coldSignal = new AbortController().signal,
    finishCold = queue.begin(coldSignal)
  const second = new ScriptRunnerCore(
    {
      gameplayNow: () => frames.now,
      execute(command, _context, owner) {
        if (command.kind === 'dialog') return scope.dialog(command.cue, owner)
        assert.equal(command.kind, 'wait')
        return frames.wait(command.ms, owner)
      },
    },
    coldSignal,
  )
  const cue = {
    rows: [{ text: 'A', speed: 0 }],
    portrait: { asset: 'cold-portrait', side: 'left' },
  }
  const secondFlow = compileBaseScriptFlow(
    {
      kind: 'stages',
      initial: 'initial',
      stages: [
        {
          id: 'initial',
          body: [
            { kind: 'dialog', cue },
            { kind: 'dialog', cue },
            { kind: 'wait', ms: 50 },
          ],
          next: { kind: 'complete' },
        },
      ],
    },
    { timing: 'interactive', canonicalContentDigest: 'b'.repeat(64) },
  )
  const beforeCold = host.__readOpeningMatrix().causes.at(-1).order
  const pendingExecution = second
    .runFlow(secondFlow, { cursorController: { reachSafePoint: () => 'continue' } })
    .finally(finishCold)
  // The real queue becomes idle when scriptWorkIO parks the unresolved image.
  await queue.drain()
  let now = 114
  await frames.tick(now++, ports)
  assert.equal(loadCount, 1)
  assert.equal(box.active, false)
  releaseImage({ width: 1, height: 1 })
  await frames.tick(now++, ports)
  assert.equal(box.active, true)
  // The second native open uses victory-owned dialogue, as when onDefeated grants a drop.
  scope.victoryFrame = { signal: coldSignal }
  const opens = () =>
    host
      .__readOpeningMatrix()
      .causes.filter((e) => e.order > beforeCold && e.phase === 'dialogue' && e.source === 'open')
  for (let i = 0; i < 4 && opens().length < 2; i++) {
    press = true
    await frames.tick(now++, ports)
  }
  assert.equal(opens().length, 2)
  const [ordinaryOpen, victoryOpen] = opens()
  assert.equal(ordinaryOpen.lifetime, 'script')
  assert.equal(Number.isSafeInteger(victoryOpen.activityId), true)
  assert.deepEqual(victoryOpen.lifetime, {
    battleVictory: { activityId: victoryOpen.activityId, aborted: false },
  })
  assert.equal(loadCount, 1, 'cached second dialogue reloaded portrait')
  for (let i = 0; i < 4 && box.active; i++) {
    press = true
    await frames.tick(now++, ports)
  }
  assert.equal(box.active, false)
  await frames.tick(now + 50, ports)
  await pendingExecution
  const observed = host.__readOpeningMatrix()
  assert(verifyStoryWorkIO(observed).completed.length > 0)
  const lostIOEnd = {
    ...observed,
    causes: observed.causes.filter((event) => event.phase !== 'work-io-end'),
  }
  assert.throws(() => verifyStoryWorkIO(lostIOEnd), /unclosed work IO/)
  const commands = observed.causes.filter(
    (e) =>
      e.order > beforeCold &&
      e.phase === 'command' &&
      e.occurrence.command.command?.kind === 'dialog',
  )
  const cold = verifyDialoguePreparation(
    commands[0],
    opens()[0],
    observed.causes,
    observed.worldRenders,
  )
  const cached = verifyDialoguePreparation(
    commands[1],
    opens()[1],
    observed.causes,
    observed.worldRenders,
  )
  assert(cold.io && cold.draws.length, 'cold main caller must record actual IO and a pending draw')
  assert.deepEqual(cached, { draws: [], io: null })
  const lastWait = observed.causes.findLast((e) => e.phase === 'wait-start')
  const terminal = verifyOpeningWaitReceipt(lastWait, observed.causes, observed.worldRenders, {
    kind: 'completed',
  })
  assert.equal(terminal.resumed.phase, 'stage-settled')
  const finalCommand = observed.causes.find(
    (e) =>
      e.phase === 'command' &&
      e.runId === lastWait.runId &&
      e.occurrence.id === lastWait.occurrence.id,
  )
  const finiteExpected = {
    cursor: { kind: 'completed' },
    decision: 'continue',
    ready: terminal.end,
  }
  const finite = verifyScriptTerminalReceipt(
    finalCommand,
    observed.causes,
    observed.worldRenders,
    finiteExpected,
  )
  for (const phase of ['stage-settled', 'run-ended']) {
    const missing = observed.causes.filter(
      (e) => !(e.phase === phase && e.runId === finalCommand.runId),
    )
    assert.throws(
      () =>
        verifyScriptTerminalReceipt(finalCommand, missing, observed.worldRenders, finiteExpected),
      /unique/,
    )
  }
  const lateEnd = structuredClone(observed.causes)
  lateEnd.find((e) => e.order === finite.ended).order = finite.draw + 1
  assert.throws(
    () => verifyScriptTerminalReceipt(finalCommand, lateEnd, observed.worldRenders, finiteExpected),
    /first available draw/,
  )
  for (const [reason, mutate] of [
    [
      /terminal author successor differs/,
      (e) => {
        e.cursor = { kind: 'stage' }
      },
    ],
    [
      /terminal activation stopped/,
      (e) => {
        e.decision = 'stop'
      },
    ],
    [
      /terminal scene visit changed/,
      (e) => {
        e.sceneVisit = 99
      },
    ],
    [
      /terminal missed settlement frame/,
      (e) => {
        e.clock.frameId++
      },
    ],
    [
      /terminal execution channel changed/,
      (e) => {
        e.timing = 'auto'
      },
    ],
  ]) {
    const copy = structuredClone(observed.causes)
    mutate(copy.find((e) => e.order === terminal.resumed.order))
    assert.throws(
      () => verifyOpeningWaitReceipt(lastWait, copy, observed.worldRenders, { kind: 'completed' }),
      reason,
    )
  }

  // A due timer can be cancelled by a same-frame scene exit before its runner resumes.
  // Exercise real timer -> world mutation -> aborted runner -> new-scene draw ordering.
  const departing = new AbortController(),
    finishDeparture = queue.begin(departing.signal)
  const third = new ScriptRunnerCore(
    {
      execute(command, _context, owner) {
        assert.equal(command.kind, 'wait', 'cancelled owner executed another command')
        return frames.wait(command.ms, owner)
      },
    },
    departing.signal,
  )
  const auto = compileBaseScriptFlow(
    {
      kind: 'stages',
      initial: 'initial',
      stages: [{ id: 'initial', body: [{ kind: 'wait', ms: 100 }, { kind: 'clearDialog' }] }],
    },
    { timing: 'auto', canonicalContentDigest: 'c'.repeat(64) },
  )
  const departure = third
    .runFlow(auto, {
      self: { scene: 's001', entity: 'owner' },
      cursorController: { reachSafePoint: () => 'continue' },
    })
    .finally(finishDeparture)
  const rejected = assert.rejects(departure, { name: 'AbortError' })
  const departureAt = frames.now
  await frames.tick(departureAt + 1, ports)
  ports.advanceMoves = () => {
    if (frames.now >= departureAt + 100) {
      departing.abort()
      testScene = 's000'
      host.__e2eSceneBoundary({ scene: testScene })
    }
  }
  await frames.tick(departureAt + 100, ports)
  await rejected
  const exitTrace = host.__readOpeningMatrix()
  const exitWait = exitTrace.causes.findLast((e) => e.phase === 'wait-start')
  const exitReceipt = verifyOpeningWaitReceipt(exitWait, exitTrace.causes, exitTrace.worldRenders)
  assert.equal(exitReceipt.resumed.phase, 'run-ended')
  for (const [reason, corrupt] of [
    [
      /missing normal stage settlement/,
      (events) => {
        events.find((e) => e.order === exitReceipt.resumed.order).aborted = false
      },
    ],
    [
      /auto cancellation missed its settled frame/,
      (events) => {
        events.find((e) => e.order === exitReceipt.resumed.order).clock.frameId++
      },
    ],
  ]) {
    const events = structuredClone(exitTrace.causes)
    corrupt(events)
    assert.throws(() => verifyOpeningWaitReceipt(exitWait, events, exitTrace.worldRenders), reason)
  }
  const wrongScene = structuredClone(exitTrace.worldRenders)
  const firstDraw = wrongScene.find((e) => e.order === exitReceipt.after.order)
  firstDraw.scene = exitWait.scene
  assert.throws(
    () => verifyOpeningWaitReceipt(exitWait, exitTrace.causes, wrongScene),
    /same-scene draw/,
  )
  firstDraw.sceneVisit = exitWait.sceneVisit
  assert.throws(
    () => verifyOpeningWaitReceipt(exitWait, exitTrace.causes, wrongScene),
    /lacks its same-frame source fade/,
  )
})

test('an overlapping timeline fade completes under its own cue even after an actor command', async (t) => {
  const { server, host } = await pageLifecycleRuntime(t, { root: 'reforge' })
  const { ScriptRunnerCore } = await server.ssrLoadModule('/src/script-runner-core.ts')
  const { compileBaseScriptFlow } = await server.ssrLoadModule('/src/script-compiler-core.ts')
  host.__e2eSceneBoundary({ scene: 's001' })
  const fade = Promise.withResolvers()
  let time = 0
  const runner = new ScriptRunnerCore(
    {
      gameplayNow: () => time,
      wait(ms) {
        time += ms
      },
      execute(cmd) {
        if (cmd.kind === 'fade') return fade.promise
        assert.equal(cmd.kind, 'nudgeEntity')
        fade.resolve()
      },
    },
    new AbortController().signal,
  )
  const tracks = [
    {
      id: 'light',
      label: 'Light',
      cues: [{ atMs: 0, body: [{ kind: 'fade', dir: 'out', ms: 200 }] }],
    },
    {
      id: 'walk',
      label: 'Walk',
      target: { scene: 's001', entity: 'first' },
      cues: [{ atMs: 100, body: [{ kind: 'nudgeEntity', dx: -4, dy: 2 }] }],
    },
  ]
  const flow = compileBaseScriptFlow(
    {
      kind: 'stages',
      initial: 'show',
      stages: [
        {
          id: 'show',
          body: [{ kind: 'sceneTimeline', label: 'Exit', tracks }],
          next: { kind: 'complete' },
        },
      ],
    },
    { timing: 'interactive', canonicalContentDigest: 'b'.repeat(64) },
  )
  await runner.runFlow(flow, { cursorController: { reachSafePoint: () => 'continue' } })
  const { causes } = host.__readOpeningMatrix()
  const leaves = causes.filter((e) => e.phase === 'command' && e.occurrence.command.kind === 'leaf')
  assert.deepEqual(
    leaves.map((e) => e.occurrence.command.command.kind),
    ['fade', 'nudgeEntity'],
  )
  const completions = causes.filter((e) => e.phase === 'leaf-completed')
  assert.equal(completions.length, 2)
  for (const [i, step] of leaves.entries()) {
    const done = completions.filter((e) => e.occurrence.id === step.occurrence.id)
    assert.equal(done.length, 1)
    assert.equal(done[0].runId, step.runId)
    assert(done[0].order > leaves[1].order)
    assert.deepEqual(done[0].occurrence.path, [
      'show',
      0,
      'tracks',
      tracks[i].id,
      'cues',
      0,
      'body',
      0,
    ])
  }
})
