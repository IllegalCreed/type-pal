import assert from 'node:assert/strict'
import test from 'node:test'
import { checkOccurrenceLineage } from './causal-recording-contract.mjs'
import { verifyDialoguePreparation, verifyOpeningDialogue } from './dialogue-execution.mjs'
import { verifyDialoguePresentation } from './dialogue-presentation-contract.mjs'
import { pageLifecycleRuntime } from './opening-runtime-fixture.mjs'
import { completedWorldDraw } from './world-draw-test-fixture.mjs'

test('dialogue cold IO permits only pending draws, never a draw after real wake or a fabricated resource', () => {
  const command = {
    order: 1,
    runId: 7,
    clock: { frameId: 1 },
    occurrence: {
      id: 9,
      command: {
        kind: 'leaf',
        command: { kind: 'dialog', cue: { portrait: { asset: 'portrait.pal.055' } } },
      },
    },
  }
  const opened = { order: 9, clock: { frameId: 3 } }
  const events = ['io-start', 'io-wake', 'io-end'].map((phase, i) => ({
    phase,
    order: [2, 7, 8][i],
    runId: 7,
    occurrence: { id: 9 },
    clock: { frameId: i ? 3 : 1 },
    io: { kind: 'dialog-portrait', asset: 'portrait.pal.055' },
  }))
  const draws = [{ order: 3 }, { order: 6 }]
  assert.deepEqual(verifyDialoguePreparation(command, opened, events, draws).draws, [3, 6])
  for (const [reason, mutate] of [
    [/dialogue IO receipt incomplete/, (e) => e.splice(1, 1)],
    [
      /ready dialogue missed first available draw/,
      (e) => {
        e[1].order = 5
      },
    ],
    [
      /dialogue IO receipt incomplete/,
      (e) => {
        e[1].runId = 8
      },
    ],
    [
      /dialogue IO wake belongs to another resource/,
      (e) => {
        e[1].io.asset = 'portrait.pal.001'
      },
    ],
    [
      /ready dialogue missed first available frame/,
      (e) => {
        e[1].clock.frameId = 2
      },
    ],
  ]) {
    const copy = structuredClone(events)
    mutate(copy)
    assert.throws(() => verifyDialoguePreparation(command, opened, copy, draws), reason)
  }
  const cached = { order: 2, clock: command.clock }
  verifyDialoguePreparation(command, cached, [], [])
  assert.throws(
    () => verifyDialoguePreparation(command, { ...cached, order: 4 }, [], [{ order: 3 }]),
    /cached dialogue opening has unexplained frames/,
  )
})

test('actual Reforge reopening identical dialogue at the same timestamp is a new page, not a redraw', async (t) => {
  const { server, host } = await pageLifecycleRuntime(t)
  host.__openingMatrixPoint('render:world', {
    scene: 's001',
    actors: {},
    renderEvidence: completedWorldDraw(),
  })
  const { DialogBox } = await server.ssrLoadModule('/packages/reforge/src/dialog/dialog-box.ts')
  const { startDialogue } = await server.ssrLoadModule('/packages/reforge/src/dialogue.ts')
  const { ScriptRunnerCore } = await server.ssrLoadModule(
    '/packages/reforge/src/script-runner-core.ts',
  )
  const { compileBaseScriptFlow } = await server.ssrLoadModule(
    '/packages/reforge/src/script-compiler-core.ts',
  )
  const box = new DialogBox({ drawImage() {} }, new Map(), [])
  const before = host.__readOpeningMatrix().pages.length
  // The real runner provides each source occurrence; no fabricated caller for this oracle.
  const runner = new ScriptRunnerCore(
    {
      execute(command) {
        box.open(startDialogue({ id: 'same', cues: [command.cue] }), 100)
        for (let draw = 0; draw < 2; draw++) {
          host.__openingMatrixPoint('render:world', {
            scene: 's001',
            actors: {},
            renderEvidence: completedWorldDraw(),
          })
          box.render(100)
        }
        box.advance(100)
      },
    },
    new AbortController().signal,
  )
  await runner.runFlow(
    compileBaseScriptFlow(
      {
        kind: 'stages',
        initial: 'once',
        stages: [
          {
            id: 'once',
            body: Array.from({ length: 2 }, () => ({
              kind: 'dialog',
              cue: { rows: [{ text: '甲', speed: 0 }] },
            })),
            next: { kind: 'complete' },
          },
        ],
      },
      { timing: 'interactive', canonicalContentDigest: 'a'.repeat(64) },
    ),
    { cursorController: { reachSafePoint: () => 'continue' } },
  )
  const rf = host.__readOpeningMatrix()
  assert.deepEqual(rf.errors, [])
  const pages = rf.pages.slice(before)
  assert.equal(pages.length, 2)
  assert.notEqual(pages[0].page.instance, pages[1].page.instance)
  assert.equal(pages[0].page.pageText, pages[1].page.pageText)
})

test('native battle slots keep successful draw receipts without a world script caller', async (t) => {
  const { server, host } = await pageLifecycleRuntime(t)
  const { DialogBox } = await server.ssrLoadModule('/packages/reforge/src/dialog/dialog-box.ts')
  const { startDialogue } = await server.ssrLoadModule('/packages/reforge/src/dialogue.ts')
  const box = new DialogBox({ drawImage() {} }, new Map(), [], new Map())
  const state = {
    scene: 's001',
    actors: {},
    renderEvidence: completedWorldDraw({ atMs: 100 }),
  }
  host.__openingMatrixPoint('render:world', state)
  const open = (slot, text, now, lifetime) => {
    box.open(
      startDialogue({ id: '__battle', cues: [{ slot, rows: [{ text, speed: 0 }] }] }),
      now,
      lifetime,
    )
    box.render(now)
  }
  open('bottom', '甲', 102, 'battle')
  box.advance(103)
  open('top', '乙', 104, 'battle')
  const trace = host.__readOpeningMatrix()
  assert.deepEqual(trace.errors, [])
  const draw = trace.causes.findLast((event) => event.phase === 'dialogue-presentation')
  assert.deepEqual(
    draw.slots.map(({ slot, visibleText, owner }) => [slot, visibleText, owner.kind]),
    [
      ['bottom', '甲', 'battle-choreography'],
      ['top', '乙', 'battle-choreography'],
    ],
  )

  box.releaseBattleChoreography()
  open('top', '丙', 105, 'script')
  assert.match(host.__readOpeningMatrix().errors[0], /without its opening caller/)
})

test('real script-cue draws retain source identity and reject early disappearance or missing presentation evidence', async (t) => {
  const { server, host } = await pageLifecycleRuntime(t)
  const { CutsceneController } = await server.ssrLoadModule(
    '/packages/reforge/src/cutscene-controller.ts',
  )
  const { executeScriptHostEffect } = await server.ssrLoadModule(
    '/packages/reforge/src/script-host-adapter.ts',
  )
  const { ScriptRunnerCore } = await server.ssrLoadModule(
    '/packages/reforge/src/script-runner-core.ts',
  )
  const { compileBaseScriptFlow } = await server.ssrLoadModule(
    '/packages/reforge/src/script-compiler-core.ts',
  )
  const { DialogBox } = await server.ssrLoadModule('/packages/reforge/src/dialog/dialog-box.ts')
  const { startDialogue } = await server.ssrLoadModule('/packages/reforge/src/dialogue.ts')
  const portraitDraws = []
  const box = new DialogBox(
    { drawImage: (image) => portraitDraws.push(image) },
    new Map(),
    [],
    new Map([
      ['first', { width: 1, height: 1 }],
      ['second', { width: 2, height: 2 }],
    ]),
  )
  let finish,
    now = 100
  const frame = () => {
    host.__openingCauseFrame({
      now,
      realNow: now,
      frozen: false,
      stepping: false,
      requested: false,
    })
    host.__openingMatrixPoint('render:world', {
      scene: 's001',
      actors: {},
      renderEvidence: completedWorldDraw({ atMs: now }),
    })
    if (box.visible) box.render(now)
    else host.__openingCauseDialogueDraw('reforge', [])
    now++
  }
  const controller = new AbortController()
  const presentation = new CutsceneController(
    {
      clearDialog() {
        host.__openingCauseDialogClear('clearDialog')
        box.close()
      },
    },
    { isRunnerActive: () => true },
  )
  const runner = new ScriptRunnerCore(
    {
      execute(command) {
        if (command.kind === 'releaseEntity') {
          assert.equal(box.visible, false, 'actual release still has visible dialogue')
          return
        }
        if (command.kind === 'clearDialog') {
          return executeScriptHostEffect(
            {
              clearDialog() {
                // Actual main creates an effect-only signal; the adapter retains its caller.
                void presentation.run([{ kind: 'clearDialog' }], new AbortController().signal)
              },
            },
            command,
            { self: null, timing: 'interactive' },
            controller.signal,
            { currentSceneId: () => 's001' },
          )
        }
        assert.equal(command.kind, 'dialog')
        box.open(startDialogue({ id: '__script', cues: [command.cue] }), now, 'script')
        return new Promise((resolve) => {
          finish = resolve
        })
      },
    },
    controller.signal,
  )
  const flow = compileBaseScriptFlow(
    {
      kind: 'stages',
      initial: 'once',
      stages: [
        {
          id: 'once',
          body: [
            {
              kind: 'dialog',
              cue: { slot: 'top', portrait: { asset: 'first' }, rows: [{ text: '甲', speed: 0 }] },
            },
            {
              kind: 'dialog',
              cue: {
                slot: 'bottom',
                portrait: { asset: 'second' },
                rows: [{ text: '乙', speed: 0 }],
              },
            },
            { kind: 'clearDialog' },
            { kind: 'releaseEntity', target: { scene: 's001', entity: 'e10' } },
          ],
          next: { kind: 'complete' },
        },
      ],
    },
    { timing: 'interactive', canonicalContentDigest: 'a'.repeat(64) },
  )
  frame()
  const execution = runner.runFlow(flow, { cursorController: { reachSafePoint: () => 'continue' } })
  await new Promise(setImmediate)
  frame()
  box.advance(now)
  frame() // confirmed top remains drawn before the next command is ready
  finish()
  await new Promise(setImmediate)
  frame()
  assert.deepEqual(
    portraitDraws.map((image) => image.width),
    [1, 1, 2, 1],
  )
  box.advance(now)
  finish()
  await execution
  frame()
  const trace = host.__readOpeningMatrix()
  assert.deepEqual(trace.errors, [])
  const clear = trace.causes.find((event) => event.phase === 'dialogue-clear-request')
  assert.equal(clear.occurrence.command.command.kind, 'clearDialog')
  assert.equal(checkOccurrenceLineage(trace).status, 'proved')
  const wrongClear = structuredClone(trace)
  wrongClear.causes.find((event) => event.order === clear.order).occurrence = trace.causes.find(
    (event) => event.phase === 'command' && event.occurrence.command.command.kind === 'dialog',
  ).occurrence
  assert.equal(checkOccurrenceLineage(wrongClear).status, 'rejected')
  const check = (copy) => verifyDialoguePresentation(copy.causes, copy.worldRenders)
  assert.equal(check(trace).status, 'proved')
  const missingBoundary = structuredClone(trace)
  // Remove the actual clear operation and its successful close: root completion still
  // exists, but cannot establish that the intermediate release had a cleared screen.
  missingBoundary.causes = missingBoundary.causes.filter(
    (event) =>
      !(
        event.phase === 'dialogue-clear-request' ||
        (event.phase === 'dialogue' && event.source === 'close') ||
        (event.phase === 'command' && event.occurrence.command.command?.kind === 'clearDialog')
      ),
  )
  assert.throws(() => check(missingBoundary), /foreground releaseEntity before clearing/)
  const together = trace.causes.find(
    (event) => event.phase === 'dialogue-presentation' && event.slots.length === 2,
  )
  assert(together)
  assert.notEqual(together.slots[0].owner.occurrence.id, together.slots[1].owner.occurrence.id)
  for (const [reason, corrupt] of [
    [
      /draw omitted or resurrected/,
      (copy) => {
        copy.causes.find((event) => event.order === together.order).slots.pop()
      },
    ],
    [
      /retained slot rebound to a later cue/,
      (copy) => {
        copy.causes.find((event) => event.order === together.order).slots[1].owner =
          together.slots[0].owner
      },
    ],
    [
      /missing intermediate dialogue presentation draw/,
      (copy) => {
        copy.causes = copy.causes.filter((event) => event.order !== together.order)
      },
    ],
    [
      /cue completion cleared visible script dialogue/,
      (copy) => {
        copy.causes.find(
          (event) => event.phase === 'dialogue' && event.source === 'advance',
        ).afterSlots = []
      },
    ],
    [
      /missing dialogue slot lifecycle evidence/,
      (copy) => {
        for (const event of copy.causes) {
          delete event.beforeSlots
          delete event.afterSlots
        }
      },
    ],
  ]) {
    const copy = structuredClone(trace)
    corrupt(copy)
    assert.throws(() => check(copy), reason)
  }
})

for (const terminalDialogue of [false, true])
  test(`actual automatic narration closes on its authored deadline frame (terminal=${terminalDialogue})`, async (t) => {
    let now = 100
    const { server, host } = await pageLifecycleRuntime(t, { clock: { now: () => now } })
    const { ScriptRunnerCore } = await server.ssrLoadModule(
      '/packages/reforge/src/script-runner-core.ts',
    )
    const { compileBaseScriptFlow } = await server.ssrLoadModule(
      '/packages/reforge/src/script-compiler-core.ts',
    )
    const { DialogBox } = await server.ssrLoadModule('/packages/reforge/src/dialog/dialog-box.ts')
    const { startDialogue } = await server.ssrLoadModule('/packages/reforge/src/dialogue.ts')
    const box = new DialogBox({ drawImage() {} }, new Map(), [])
    let finish
    const frame = (time, worldPaint = time) => {
      now = time
      host.__openingCauseFrame({
        now,
        realNow: now,
        frozen: false,
        stepping: false,
        requested: false,
      })
      host.__openingMatrixPoint('render:world', {
        scene: 's001',
        actors: {},
        renderEvidence: completedWorldDraw({ atMs: worldPaint }),
      })
      box.render(now)
      if (!box.active && finish) {
        finish()
        finish = null
      }
    }
    frame(now)
    const cue = { slot: 'narration', rows: [{ text: 'Reward' }], autoAdvance: 1400 }
    const runner = new ScriptRunnerCore(
      {
        gameplayNow: () => now,
        execute(command) {
          if (command.kind !== 'dialog') {
            assert.equal(command.kind, 'clearDialog')
            return
          }
          box.open(startDialogue({ id: 'reward', cues: [command.cue] }), now)
          return new Promise((resolve) => {
            finish = resolve
          })
        },
      },
      new AbortController().signal,
    )
    const authored = {
      kind: 'stages',
      initial: 'initial',
      stages: [
        {
          id: 'initial',
          body: [
            { kind: 'dialog', cue: { ...cue, identity: { kind: 'unbound' } } },
            ...(terminalDialogue ? [] : [{ kind: 'clearDialog' }]),
          ],
          next: { kind: 'complete' },
        },
      ],
    }
    const resolved = structuredClone(authored)
    delete resolved.stages[0].body[0].cue.identity
    const flow = compileBaseScriptFlow(resolved, {
      timing: 'interactive',
      canonicalContentDigest: 'a'.repeat(64),
    })
    const execution = runner.runFlow(flow, {
      cursorController: { reachSafePoint: () => 'continue' },
    })
    await new Promise(setImmediate)
    frame(100)
    frame(1499)
    assert.equal(box.active, true)
    frame(1500, 1499.75)
    await execution
    frame(1501)
    const trace = host.__readOpeningMatrix()
    assert.deepEqual(trace.errors, [])
    assert(!trace.causes.some((e) => e.phase === 'dialogue' && e.source === 'advance'))
    const specifications = [
      {
        name: 'native narration',
        scene: 's001',
        self: null,
        timing: 'interactive',
        flow: authored,
      },
    ]
    const verify = (copy, specs = specifications) =>
      verifyOpeningDialogue(copy.causes, copy.worldRenders, copy.pages, specs)
    const { automatic } = verify(trace)[0]
    assert.equal(automatic.deadline, 1500)
    const world = trace.worldRenders.find(({ order }) => order === automatic.dueFrame)
    const isDueOverlay = (event) =>
      event.phase === 'dialogue-presentation' && event.renderId === world.renderId
    assert.equal(world.atMs, 1499.75)
    assert.equal(trace.causes.find(isDueOverlay).dialogueNowMs, 1500)
    const incompleteClock = structuredClone(trace)
    delete incompleteClock.causes.find(isDueOverlay).dialogueNowMs
    assert.throws(() => verify(incompleteClock), /automatic-narration-deadline-frame/)
    const earlyClock = structuredClone(trace)
    earlyClock.causes.find(isDueOverlay).dialogueNowMs = 1499.875
    assert.throws(() => verify(earlyClock), /automatic-narration-deadline-frame/)
    const borrowed = structuredClone(trace)
    borrowed.causes.find(isDueOverlay).slots[0].owner.occurrence.id++
    assert.throws(() => verify(borrowed), /automatic narration overlay/)
    if (terminalDialogue) {
      assert.equal(verify(trace)[0].terminal.decision, 'continue')
      const unfinished = structuredClone(specifications)
      unfinished[0].flow.stages[0].body.push({ kind: 'clearDialog' })
      assert.throws(() => verify(trace, unfinished), /execution-complete/)
      for (const [reason, corrupt] of [
        [
          /finite script did not resolve successfully/,
          (copy) => {
            copy.causes.find((e) => e.phase === 'run-ended').resolved = false
          },
        ],
        [
          /finite script aborted instead/,
          (copy) => {
            copy.causes.find((e) => e.phase === 'run-ended').aborted = true
          },
        ],
        [
          /finite script lacks unique successful end/,
          (copy) => {
            copy.causes.find((e) => e.phase === 'run-ended').runId++
          },
        ],
        [
          /finite script did not finish before first available draw/,
          (copy) => {
            copy.causes.find((e) => e.phase === 'run-ended').order =
              copy.worldRenders.at(-1).order + 1
          },
        ],
      ]) {
        const copy = structuredClone(trace)
        corrupt(copy)
        assert.throws(() => verify(copy), reason)
      }
    }
    for (const [reason, corrupt] of [
      [
        /automatic narration lacks unique actual update/,
        (copy) => {
          copy.causes = copy.causes.filter(
            (e) => !(e.phase === 'dialogue' && e.source === 'update'),
          )
        },
      ],
      [
        /missing rendered dialogue pages/,
        (copy) => {
          copy.pages.length = 0
        },
      ],
      [
        /automatic-narration-deadline-frame/,
        (copy) => {
          copy.causes.find(
            (e) => e.phase === 'command' && e.occurrence.command.command?.kind === 'dialog',
          ).occurrence.command.command.cue.autoAdvance = 1401
        },
      ],
      [
        /automatic-narration-deadline-frame/,
        (copy) => {
          copy.causes.find(
            (e) => e.phase === 'command' && e.occurrence.command.command?.kind === 'dialog',
          ).occurrence.command.command.cue.autoAdvance = 1399
        },
      ],
    ]) {
      const copy = structuredClone(trace)
      corrupt(copy)
      assert.throws(() => verify(copy), reason)
    }
  })

test('casualty scroll inherits the actual portrait caller across a timed cue change', async (t) => {
  const { server, host } = await pageLifecycleRuntime(t)
  const { DialogBox } = await server.ssrLoadModule('/packages/reforge/src/dialog/dialog-box.ts')
  const { startDialogue } = await server.ssrLoadModule('/packages/reforge/src/dialogue.ts')
  const box = new DialogBox({ drawImage() {} }, new Map(), [], new Map())
  host.__openingMatrixPoint('render:world', {
    scene: 's001',
    actors: {},
    renderEvidence: completedWorldDraw({ atMs: 100 }),
  })
  box.open(
    startDialogue({
      id: '__casualty',
      cues: [
        { slot: 'bottom', rows: [{ text: '甲', speed: 0 }], autoAdvance: 100 },
        { slot: 'narration', rows: [{ text: '乙' }], autoAdvance: 1400 },
      ],
    }),
    100,
    'casualty',
  )
  box.render(100)
  box.update(200)
  box.render(200)
  const trace = host.__readOpeningMatrix()
  assert.deepEqual(trace.errors, [])
  assert.deepEqual(
    trace.causes
      .filter((c) => c.phase === 'dialogue-presentation')
      .map((c) => c.slots.map((s) => [s.slot, s.visibleText, s.owner.kind])),
    [[['bottom', '甲', 'battle-casualty']], [['narration', '乙', 'battle-casualty']]],
  )
})
