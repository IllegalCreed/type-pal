import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'
import { checkGameDialogueCausality } from './causal-recording-contract.mjs'
import { verifyOpeningGameDialogue } from './dialogue-execution.mjs'
import { verifyDialoguePresentation } from './dialogue-presentation-contract.mjs'
import { collector, pageLifecycleRuntime } from './opening-runtime-fixture.mjs'
import { instrumentOpeningTrace } from './opening-trace-plugin.mjs'

test('actual Game overlay records a full-page witness only after successful drawing', async () => {
  const file = 'packages/game/src/present/present.ts'
  const source = await readFile(new URL(`../../${file}`, import.meta.url), 'utf8')
  const code = instrumentOpeningTrace(source, file).code
  const ast = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
  const declaration = ast.statements.find(
    (node) => ts.isFunctionDeclaration(node) && node.name?.text === 'drawDialogOverlay',
  )
  assert(declaration)
  const js = ts.transpile(declaration.getText(ast), { target: ts.ScriptTarget.ES2022 })
  const failure = new Error('actual overlay failed')
  let witnesses = 0,
    failDraw = false
  const overlay = new Function('globalThis', 'drawDialogBox', `${js}; return drawDialogOverlay;`)(
    { __openingMatrixGameRendered: () => witnesses++ },
    () => {
      if (failDraw) throw failure
    },
  )
  const state = { dialogBox: { phase: 'waiting-end-key', shownLines: ['你好'] } }
  overlay({}, state, {})
  assert.equal(witnesses, 1)
  failDraw = true
  assert.throws(
    () => overlay({}, state, {}),
    (error) => error === failure,
  )
  assert.equal(witnesses, 1, 'failed draw must not acquire a successful page witness')
  assert.throws(
    () =>
      instrumentOpeningTrace(
        source.replace('const dialogCtx:', 'return;\n const dialogCtx:'),
        file,
      ),
    /unobserved early return/,
  )
})

function gameDialogueContext() {
  return {
    tilemap: {
      width: 20,
      height: 20,
      cells: Array.from({ length: 20 }, () =>
        Array.from({ length: 20 }, () => ({ lower: 0, upper: 0 })),
      ),
      tileset: 'fixture',
    },
    tileImages: { get: () => undefined },
    partyFrames: [],
    partyWalkFrames: 3,
    glyphs: new Map(),
    npcSprites: new Map(),
    npcSpriteFrames: new Map(),
  }
}

test('actual Game append/reset preserves equal-text lines, deduplicates redraws and rejects borrowed page identities', async (t) => {
  const { server, host } = await pageLifecycleRuntime(t)
  const api = await server.ssrLoadModule('/packages/game/src/present/dialog-box.ts')
  const { createInitialGameState } = await server.ssrLoadModule(
    '/packages/game/src/core/game-state.ts',
  )
  const { presentFrame } = await server.ssrLoadModule('/packages/game/src/present/present.ts')
  const { createFramebuffer } = await server.ssrLoadModule(
    '/packages/game/src/present/framebuffer.ts',
  )
  const gs = createInitialGameState({ x: 160, y: 112, facing: 'down' }),
    owner = {}
  gs.wNumScene = 1
  const fb = createFramebuffer()
  const context = gameDialogueContext()
  const draw = () => presentFrame(fb, gs, context)
  const command = (row) =>
    host.__openingCauseGame(gs, 'command', owner, {
      ip: row,
      command: { op: 'showDialog', messageIndex: row, text: '甲' },
    })
  host.__openingCauseGame(gs, 'command', owner, {
    ip: 0,
    command: { op: 'setDialogStyleBottom' },
  })
  command(1)
  gs.dialogBox = api.startDialogLine('甲', { now: 0, style: 'bottom' })
  api.tickDialog(gs.dialogBox, 10000)
  host.__openingCauseGame(gs, 'event-after', owner, {})
  draw()
  draw()
  command(2)
  api.appendDialogLine(gs.dialogBox, '甲', 10001)
  api.tickDialog(gs.dialogBox, 20000)
  host.__openingCauseGame(gs, 'event-after', owner, {})
  draw()
  api.resetDialogBody(gs.dialogBox)
  command(3)
  api.appendDialogLine(gs.dialogBox, '甲', 20001)
  api.tickDialog(gs.dialogBox, 30000)
  host.__openingCauseGame(gs, 'event-after', owner, {})
  draw()
  const game = host.__readOpeningMatrix()
  assert.deepEqual(game.errors, [])
  assert.deepEqual(
    game.pages.map((p) => p.page.lines),
    [['甲'], ['甲', '甲'], ['甲']],
  )
  assert.equal(game.pages[0].page.instance, game.pages[1].page.instance)
  assert.notEqual(game.pages[1].page.instance, game.pages[2].page.instance)
  const proof = checkGameDialogueCausality(game, { pagePolicy: 'instance' })
  assert.equal(proof.status, 'proved', JSON.stringify(proof))
  assert.deepEqual(
    proof.groups.map((g) => g.rows),
    [[1, 2], [3]],
  )
  for (const [rule, corrupt] of [
    [
      'dialogue-first-draw-coverage',
      (trace) => {
        trace.pages.splice(1, 1)
      },
    ],
    [
      'dialogue-page-instance',
      (trace) => {
        trace.pages[2].page.instance = trace.pages[0].page.instance
      },
    ],
    [
      'dialogue-page-instance',
      (trace) => {
        trace.pages[2].sceneVisit++
      },
    ],
  ]) {
    const broken = structuredClone(game)
    corrupt(broken)
    const result = checkGameDialogueCausality(broken, { pagePolicy: 'instance' })
    assert.equal(result.status, 'rejected')
    assert.equal(result.witness.rule, rule)
  }
})

test('native Game trigger completion resets dialogue style to top before the next unstyled dialogue', async (t) => {
  const { server, host } = await pageLifecycleRuntime(t)
  const { createInitialGameState } = await server.ssrLoadModule(
    '/packages/game/src/core/game-state.ts',
  )
  const api = await server.ssrLoadModule('/packages/game/src/core/event-system.ts')
  const { createCommandBus } = await server.ssrLoadModule('/packages/game/src/core/command-bus.ts')
  const { tickDialog } = await server.ssrLoadModule('/packages/game/src/present/dialog-box.ts')
  const { presentFrame } = await server.ssrLoadModule('/packages/game/src/present/present.ts')
  const { createFramebuffer } = await server.ssrLoadModule(
    '/packages/game/src/present/framebuffer.ts',
  )
  const gs = createInitialGameState({ x: 160, y: 112, facing: 'down' })
  gs.wNumScene = 1
  const context = gameDialogueContext()
  const fb = createFramebuffer()
  const bus = createCommandBus()
  for (const [index, styled] of [false, true, false].entries()) {
    const commands = [
      ...(styled ? [{ op: 'setDialogStyleBottom' }] : []),
      { op: 'showDialog', messageIndex: index + 1, text: `正文${index}` },
      { op: 'end' },
    ]
    gs.eventCursor = { commands, labelMap: {}, ip: 0 }
    gs.mode = 'event'
    const tick = (pressed = []) =>
      api.tickEventSystem(gs, { held: new Set(), pressed: new Set(pressed), frameNum: index }, bus)
    tick()
    tickDialog(gs.dialogBox, 10000 * (index + 1))
    tick()
    presentFrame(fb, gs, context)
    tick(['Confirm'])
    assert.equal(gs.eventCursor, undefined)
    assert.equal(gs.currentDialogStyle, 'top')
  }
  const trace = host.__readOpeningMatrix()
  assert.deepEqual(
    trace.pages.filter((e) => e.page).map((e) => e.page.slot),
    ['top', 'bottom', 'top'],
  )
  const proof = checkGameDialogueCausality(trace, { pagePolicy: 'instance' })
  assert.equal(proof.status, 'proved', JSON.stringify(proof))
  const withoutEnd = structuredClone(trace)
  withoutEnd.causes = withoutEnd.causes.filter((e) => e.occurrence?.command?.op !== 'end')
  assert.equal(
    checkGameDialogueCausality(withoutEnd, { pagePolicy: 'instance' }).witness.rule,
    'dialogue-source-style',
  )
  const wrong = structuredClone(trace)
  wrong.pages.findLast((e) => e.page).page.slot = 'bottom'
  assert.equal(
    checkGameDialogueCausality(wrong, { pagePolicy: 'instance' }).witness.rule,
    'dialogue-source-style',
  )
})

test('actual Game style switch records kept and active slots through explicit clearing', async (t) => {
  const { server, host } = await pageLifecycleRuntime(t)
  const { createInitialGameState } = await server.ssrLoadModule(
    '/packages/game/src/core/game-state.ts',
  )
  const api = await server.ssrLoadModule('/packages/game/src/core/event-system.ts')
  const { createCommandBus } = await server.ssrLoadModule('/packages/game/src/core/command-bus.ts')
  const { tickDialog } = await server.ssrLoadModule('/packages/game/src/present/dialog-box.ts')
  const { presentFrame } = await server.ssrLoadModule('/packages/game/src/present/present.ts')
  const { createFramebuffer } = await server.ssrLoadModule(
    '/packages/game/src/present/framebuffer.ts',
  )
  const gs = createInitialGameState({ x: 160, y: 112, facing: 'down' })
  gs.wNumScene = 1
  gs.eventCursor = {
    commands: [
      { op: 'setDialogStyleTop' },
      { op: 'showDialog', messageIndex: 1, text: '甲' },
      { op: 'setDialogStyleBottom' },
      { op: 'showDialog', messageIndex: 2, text: '乙' },
      { op: 'end' },
    ],
    labelMap: {},
    ip: 0,
  }
  gs.mode = 'event'
  const fb = createFramebuffer(),
    bus = createCommandBus()
  const context = gameDialogueContext()
  const tick = (pressed = []) =>
    api.tickEventSystem(gs, { held: new Set(), pressed: new Set(pressed), frameNum: 0 }, bus)
  tick()
  tickDialog(gs.dialogBox, 10000)
  tick()
  presentFrame(fb, gs, context)
  tick(['Confirm'])
  tickDialog(gs.dialogBox, 20000)
  tick()
  presentFrame(fb, gs, context)
  const coexist = host
    .__readOpeningMatrix()
    .causes.find((event) => event.phase === 'dialogue-presentation' && event.slots.length === 2)
  assert(coexist, 'actual kept-slot draw was not recorded')
  assert.deepEqual(
    coexist.slots.map(({ slot, active, visibleText }) => ({ slot, active, visibleText })),
    [
      { slot: 'top', active: false, visibleText: '甲' },
      { slot: 'bottom', active: true, visibleText: '乙' },
    ],
  )
  assert.notEqual(coexist.slots[0].owner.occurrence.id, coexist.slots[1].owner.occurrence.id)
  tick(['Confirm'])
  presentFrame(fb, gs, context)
  const trace = host.__readOpeningMatrix()
  assert.deepEqual(trace.errors, [])
  assert.deepEqual(
    trace.causes.filter((event) => event.phase === 'dialogue-presentation').at(-1).slots,
    [],
  )
  assert.equal(
    verifyDialoguePresentation(trace.causes, trace.worldRenders, 'game').status,
    'proved',
  )
})

test('Game dialogue phase cannot overwrite the causal event discriminator', () => {
  const host = collector(),
    cursor = {}
  host.__e2eSceneBoundary({ scene: 's001', tick: 10 })
  host.__openingMatrixGame = () => {}
  const gs = { dialogBox: { phase: 'waiting-input', shownLines: [] } }
  host.__openingCauseGame(gs, 'clock', cursor, { frameId: 10, now: 1000 })
  host.__openingCauseGame(gs, 'event-before', cursor, {
    phase: 'typing',
    waiting: 'dialog',
    pressed: ['Enter'],
  })
  host.__openingCauseGame(gs, 'dialog-input', cursor, { phase: 'waiting-input', result: 'skip' })
  const trace = host.__readOpeningMatrix()
  assert.deepEqual(trace.errors, [])
  assert.deepEqual(
    trace.causes.map((e) => [e.phase, e.dialogPhase]),
    [
      ['clock', undefined],
      ['event-before', 'typing'],
      ['dialog-input', 'waiting-input'],
    ],
  )
  assert.deepEqual(trace.causes.at(-1).clock, trace.causes[0].clock)
})

test('every Game dialogue input is paired with its real dispatch, not just one example', () => {
  const events = [0, 1].flatMap((frame) => [
    {
      phase: 'event-before',
      order: frame * 3,
      runId: 1,
      waiting: 'dialog',
      dialogue: { phase: 'waiting-page-key' },
      pressed: ['Confirm'],
      clock: { frameId: frame },
    },
    {
      phase: 'dialog-input',
      order: frame * 3 + 1,
      runId: 1,
      result: 'page-advance',
      clock: { frameId: frame },
    },
    { phase: 'event-after', order: frame * 3 + 2, runId: 1 },
  ])
  assert.equal(verifyOpeningGameDialogue(events).length, 2)
  assert.throws(
    () => verifyOpeningGameDialogue(events.filter((event) => event.order !== 4)),
    /missing\/duplicate consumption/,
  )
})
