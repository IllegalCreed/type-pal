import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'
import { sourceAutomaticLanguage } from './automatic-language-contract.mjs'
import { verifyBoundSourceCalls } from './automatic-language-receipts.mjs'
import { verifyGameAutoBatches, verifyGameAutoCycles } from './game-auto-contract.mjs'
import { pageLifecycleRuntime } from './opening-runtime-fixture.mjs'
import { instrumentOpeningTrace } from './opening-trace-plugin.mjs'
import { actualFunction } from './trace-source-fixture.mjs'

test('native automatic animation cycles and probabilistic control words obey the source transition relation', async (t) => {
  const { server, host } = await pageLifecycleRuntime(t)
  const { createInitialGameState } = await server.ssrLoadModule(
    '/packages/game/src/core/game-state.ts',
  )
  const api = await server.ssrLoadModule('/packages/game/src/core/event-system.ts')
  t.after(() => api.setGlobalEvents([]))
  const capture = (
    commands,
    { layout = 3, autoFrames = 0, frame = 0, sample = 0, targetActive = false } = {},
    ticks = 1,
  ) => {
    const gs = createInitialGameState({ x: 160, y: 112, facing: 'down' })
    gs.wNumScene = 2
    const actor = {
      id: 10,
      x: 100,
      y: 100,
      spriteNum: 1,
      sState: 1,
      facing: 'left',
      scriptedFrame: frame,
      nSpriteFrames: layout,
      nSpriteFramesAuto: autoFrames,
      autoLabel: 'L_0',
      autoCursor: { ip: 0 },
    }
    gs.npcs = [actor]
    gs.allEventObjects = Array.from({ length: 12 }, (_, id) =>
      id === actor.id ? actor : { ...actor, id, sState: 0, autoCursor: undefined },
    )
    if (targetActive) {
      gs.allEventObjects[11].sState = 1
      gs.npcs.push(gs.allEventObjects[11])
    }
    api.setGlobalEvents(commands)
    const before = host.__readOpeningMatrix().causes.length
    const random = Math.random
    try {
      Math.random = () => sample
      for (let i = 0; i < ticks; i++) api.tickAutoScripts(gs)
    } finally {
      Math.random = random
    }
    return { causes: host.__readOpeningMatrix().causes.slice(before) }
  }
  const prove = (trace, commands) =>
    verifyGameAutoCycles(
      trace,
      [{ scene: 's001', entity: 'e10' }],
      verifyGameAutoBatches(trace, commands, { requireCaller: false }),
      commands,
    )
  const selecting = [
    { op: 'raw', opcode: 0x24, operands: [12, 2, 0], label: 'L_0' },
    { op: 'end' },
    { op: 'end', label: 'L_2' },
  ]
  const selected = capture(selecting)
  assert.equal(prove(selected, selecting).length, 1)
  const missingRestart = structuredClone(selected)
  missingRestart.causes = missingRestart.causes.filter(
    (event) => event.phase !== 'auto-selection-committed',
  )
  assert.throws(() => prove(missingRestart, selecting), /automatic selection/)
  const retainedCursor = structuredClone(selected)
  retainedCursor.causes.find((event) => event.phase === 'auto-selection-committed').cursor = {
    ip: 1,
    idleFrameCount: 9,
  }
  assert.throws(() => prove(retainedCursor, selecting), /actual target cursor/)
  const installedTarget = capture(selecting, { targetActive: true }),
    targetCycles = verifyGameAutoCycles(
      installedTarget,
      [{ scene: 's001', entity: 'e11' }],
      verifyGameAutoBatches(installedTarget, selecting, { requireCaller: false }),
      selecting,
    ),
    otherBinding = { scene: 's001', entity: 'e11' },
    otherGraph = { label: 'L_0', source: sourceAutomaticLanguage([selecting[2]], 0) }
  assert.deepEqual(
    verifyBoundSourceCalls(installedTarget, otherBinding, otherGraph, targetCycles, selecting),
    [],
  )
  for (const change of [
    (event) => {
      event.cursor = { ip: 1 }
    },
    (event) => {
      event.entry = 1
    },
    (event) => {
      event.operand = 11
    },
  ]) {
    const wrongInstallation = structuredClone(installedTarget)
    change(wrongInstallation.causes.find((event) => event.phase === 'auto-selection-committed'))
    assert.throws(
      () =>
        verifyBoundSourceCalls(
          wrongInstallation,
          otherBinding,
          otherGraph,
          targetCycles,
          selecting,
        ),
      /installation (cursor|entry|operand) differs/,
    )
  }
  const twoEntries = [
    { op: 'raw', opcode: 0x87, operands: [0, 0, 0], label: 'L_0' },
    { op: 'end', advance: true },
    { op: 'raw', opcode: 0x87, operands: [0, 0, 0], label: 'L_2' },
    { op: 'end' },
  ]
  const actualEntries = capture(twoEntries, {}, 3),
    cycles = prove(actualEntries, twoEntries),
    binding = { scene: 's001', entity: 'e10' }
  assert.equal(
    verifyBoundSourceCalls(
      actualEntries,
      binding,
      {
        label: 'L_0',
        source: sourceAutomaticLanguage(twoEntries, 0),
      },
      cycles,
    ).length,
    3,
  )
  assert.throws(
    () =>
      verifyBoundSourceCalls(
        actualEntries,
        binding,
        {
          label: 'L_0',
          source: sourceAutomaticLanguage([twoEntries[0], { op: 'end' }], 0),
        },
        cycles,
      ),
    /escapes proved source graph/,
  )
  for (const [layout, autoFrames, frame] of [
    [3, 0, 3],
    [2, 18, 1],
    [0, 8, 7],
    [0, 0, 2],
  ]) {
    for (const returnCommand of [
      { op: 'goto', to: 'L_0' },
      { op: 'end', reset: true, resetTo: 0 },
    ]) {
      const commands = [
        { op: 'raw', opcode: 0x87, operands: [0, 0, 0], label: 'L_0' },
        returnCommand,
      ]
      const trace = capture(commands, { layout, autoFrames, frame }, 3)
      assert.equal(prove(trace, commands).length, 3)
      for (const field of ['frame', 'position', 'facing']) {
        const wrong = structuredClone(trace)
        const end = wrong.causes.find((event) => event.phase === 'auto-step')
        const changed =
          field === 'position' ? [101, 100] : field === 'facing' ? 'up' : end.after.frame + 1
        end.after[field] = changed
        end.poses.e10.state[field === 'frame' ? 'localFrame' : field] = changed
        assert.throws(() => prove(wrong, commands), /source state\/pose/)
      }
    }
  }
  for (const rate of [0, 1, 50, 100, 101])
    for (const sample of [0, 0.99])
      for (const target of [0, 2, 90]) {
        const commands = [
          { op: 'raw', opcode: 6, operands: [rate, target, 0], label: 'L_0' },
          { op: 'end' },
          { op: 'goto', to: 'L_3', label: 'L_90' },
          { op: 'raw', opcode: 0x87, operands: [0, 0, 0], label: 'L_3' },
        ]
        const trace = capture(commands, { sample })
        assert.equal(prove(trace, commands).length, 1)
        const wrong = structuredClone(trace)
        wrong.causes.find((e) => e.phase === 'auto-step').after.ip = 99
        assert.throws(() => prove(wrong, commands), /source state\/pose/)
        if (target === 0 && [0, 1, 101].includes(rate)) {
          const impossible = structuredClone(trace)
          impossible.causes.find((e) => e.phase === 'auto-step').after.ip = rate <= 1 ? 1 : 0
          assert.throws(() => prove(impossible, commands), /source state\/pose/)
        }
        if (target && Math.floor(sample * 100) + 1 >= rate) {
          const missing = structuredClone(trace)
          const dispatch = missing.causes.find(
            (e) => e.phase === 'command' && e.occurrence.ip === 3,
          )
          missing.causes = missing.causes.filter((e) => e !== dispatch)
          assert.throws(() => prove(missing, commands), /automatic goto\/dispatch skipped/)
        }
      }
})

test('native automatic state synchronization uses the addressed pre-state, including signed state operands', async (t) => {
  const { server, host } = await pageLifecycleRuntime(t)
  const { createInitialGameState } = await server.ssrLoadModule(
    '/packages/game/src/core/game-state.ts',
  )
  const api = await server.ssrLoadModule('/packages/game/src/core/event-system.ts')
  t.after(() => api.setGlobalEvents([]))
  for (const [targetState, operand, expectedState] of [
    [2, 2, 2],
    [2, 0, 1],
    [-1, 65535, -1],
  ]) {
    const gs = createInitialGameState({ x: 160, y: 112, facing: 'down' })
    gs.wNumScene = 2
    const actor = {
      id: 10,
      x: 100,
      y: 100,
      spriteNum: 1,
      sState: 1,
      facing: 'down',
      scriptedFrame: 0,
      nSpriteFrames: 3,
      autoCursor: { ip: 0 },
    }
    const target = { ...actor, id: 11, sState: targetState, autoCursor: undefined }
    gs.npcs = [actor, target]
    gs.allEventObjects = [actor, target, ...[3, 8].map((id) => ({ ...target, id, sState: 0 }))]
    const commands = [
      { op: 'raw', opcode: api.OP_SYNC_OBJ_STATE, operands: [12, operand, 0], label: 'L_0' },
    ]
    api.setGlobalEvents(commands)
    const before = host.__readOpeningMatrix().causes.length
    api.tickAutoScripts(gs)
    const trace = { causes: host.__readOpeningMatrix().causes.slice(before) }
    assert.equal(actor.sState, expectedState)
    const prove = (raw) =>
      verifyGameAutoCycles(
        raw,
        [{ scene: 's001', entity: 'e10' }],
        verifyGameAutoBatches(raw, commands, { requireCaller: false }),
        commands,
      )
    assert.equal(prove(trace).length, 1)
    const wrong = structuredClone(trace)
    wrong.causes.find((event) => event.phase === 'auto-step').poses.e10.state.state =
      expectedState + 1
    assert.throws(() => prove(wrong), /conditional state synchronization/)
    const absent = structuredClone(trace)
    delete absent.causes.find((event) => event.phase === 'auto-before').poses.e11
    assert.throws(() => prove(absent), /state sync lacks source state/)
  }
})

test('actual Game automatic recursion records every dispatch and keeps its native owner', async (t) => {
  const { server, host } = await pageLifecycleRuntime(t)
  const { createInitialGameState } = await server.ssrLoadModule(
    '/packages/game/src/core/game-state.ts',
  )
  const api = await server.ssrLoadModule('/packages/game/src/core/event-system.ts')
  const gs = createInitialGameState({ x: 160, y: 112, facing: 'down' })
  gs.wNumScene = 2
  const npc = {
    id: 10,
    x: 100,
    y: 100,
    spriteNum: 1,
    sState: 1,
    facing: 'down',
    scriptedFrame: 0,
    nSpriteFrames: 3,
    autoCursor: { ip: 0 },
  }
  gs.npcs = [npc]
  gs.allEventObjects = [
    npc,
    ...[3, 8, 11].map((id) => ({
      id,
      x: 0,
      y: 0,
      spriteNum: 0,
      sState: 0,
      facing: 'down',
      scriptedFrame: 0,
    })),
  ]
  const sourceCommands = [
    { op: 'raw', opcode: api.OP_MOVE_OBJECT, operands: [0, 4, 0xfffe], label: 'L_0' },
    { op: 'goto', to: 'L_0', label: 'L_1' },
  ]
  api.setGlobalEvents(sourceCommands)
  t.after(() => api.setGlobalEvents([]))
  const file = 'packages/game/src/core/scene-system.ts',
    source = await readFile(new URL(`../../${file}`, import.meta.url), 'utf8')
  const code = instrumentOpeningTrace(source, file).code,
    ast = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
  const fn = ast.statements.find(
    (node) => ts.isFunctionDeclaration(node) && node.name?.text === 'tickScenePreInput',
  )
  const deps = {
    tickAutoScripts: api.tickAutoScripts,
    requireSceneContext: () => ({}),
    updateEventObjectsAndTrigger() {},
    pushPartyAwayFromBlockingNpcs() {},
    tickChaseTimer() {},
    globalThis: host,
  }
  const tick = new Function(
    'deps',
    ts.transpile(
      `const {${Object.keys(deps)}}=deps;${fn.getText(ast).replace('export ', '')};return tickScenePreInput`,
      { target: ts.ScriptTarget.ES2022 },
    ),
  )(deps)
  gs.mode = 'explore'
  tick(gs)
  tick(gs)
  const trace = host.__readOpeningMatrix()
  assert.deepEqual(trace.errors, [])
  assert.deepEqual([npc.x, npc.y], [108, 96])
  const commands = trace.causes.filter((e) => e.phase === 'command')
  assert.deepEqual(
    commands.map((e) => [e.channel, e.actor, e.occurrence.ip]),
    [
      ['auto', 10, 0],
      ['auto', 10, 1],
      ['auto', 10, 0],
    ],
  )
  assert.equal(new Set(commands.map((e) => e.runId)).size, 1)
  assert.equal(new Set(commands.map((e) => e.occurrence.id)).size, 3)
  const steps = trace.causes.filter((e) => e.phase === 'auto-step')
  assert.deepEqual(
    steps.map((e) => e.occurrence.id),
    [commands[0].occurrence.id, commands[2].occurrence.id],
  )
  assert(steps.every((e) => e.runId === commands[0].runId))
  const batches = verifyGameAutoBatches(trace, sourceCommands)
  assert.equal(batches.length, 2)
  assert.equal(
    verifyGameAutoCycles(trace, [{ scene: 's001', entity: 'e10' }], batches, sourceCommands).length,
    2,
  )
  for (const [reason, remove] of [
    [/exploration automatic caller skipped/, (e) => e.phase === 'auto-owed' || e.batchId !== null],
    [/automatic batch evidence ends mid-call/, (e) => e.batchId === batches[1].start.batchId],
    [
      /omitted\/extra eligible automatic invocation/,
      (e) => e.autoCallId === batches[0].calls[0].start.autoCallId,
    ],
    [/automatic goto\/dispatch skipped/, (e) => e.phase === 'command' && e.occurrence.ip === 1],
  ]) {
    const corrupt = { ...trace, causes: trace.causes.filter((e) => !remove(e)) }
    assert.throws(
      () =>
        verifyGameAutoCycles(
          corrupt,
          [{ scene: 's001', entity: 'e10' }],
          verifyGameAutoBatches(corrupt, sourceCommands),
          sourceCommands,
        ),
      reason,
    )
  }
  const modeFile = 'packages/game/src/core/mode.ts',
    modeSource = await readFile(new URL(`../../${modeFile}`, import.meta.url), 'utf8')
  const mode = instrumentOpeningTrace(modeSource, modeFile).code
  const { getCmds } = await server.ssrLoadModule('/packages/game/src/core/script-catalog.ts')
  const { resolveTargetNpc } = await server.ssrLoadModule(
    '/packages/game/src/core/event-object-scope.ts',
  )
  const { isBattleContact } = await server.ssrLoadModule(
    '/packages/game/src/core/battle/battle-entry.ts',
  )
  const modeDeps = {
    globalThis: host,
    isBattleContact,
    getCmds,
    resolveTargetNpc,
    OP_SET_SCENE_OBJECT_STATE: api.OP_SET_SCENE_OBJECT_STATE,
    tickSceneAutoFadeIn() {},
    tickAutoScripts: api.tickAutoScripts,
    tickChaseTimer() {},
    tickSceneSystem: tick,
    tickEventSystem() {},
    tickBattle() {},
    tickMenu() {},
  }
  const tickMode = new Function(
    'deps',
    `const {${Object.keys(modeDeps)}} = deps;
     ${actualFunction(mode, 'retiringActor')}
     ${actualFunction(mode, 'tickByMode')}
     return tickByMode`,
  )(modeDeps)
  gs.mode = 'event'
  gs.eventCursor = { waiting: 'frame-wait', ip: 99 }
  tickMode(gs, {}, {})
  gs.mode = 'explore'
  gs.sceneLoading = true
  tickMode(gs, {}, {})
  gs.sceneLoading = false
  tickMode(gs, {}, {})
  const withCallers = host.__readOpeningMatrix()
  assert.deepEqual(withCallers.errors, [])
  assert.equal(verifyGameAutoBatches(withCallers, sourceCommands).length, 4)
  const omittedExplore = {
    ...withCallers,
    causes: withCallers.causes.filter(
      (event) =>
        event.tick !== gs.frameNum ||
        ['auto-event-decision', 'clock', 'auto-mode-dispatch'].includes(event.phase),
    ),
  }
  assert.throws(() => verifyGameAutoBatches(omittedExplore, sourceCommands), /explore dispatch/)
})

test('actual Game synchronous entry records writes and termination, with a fresh owner for each invocation', async (t) => {
  const { server, host } = await pageLifecycleRuntime(t)
  const { createInitialGameState } = await server.ssrLoadModule(
    '/packages/game/src/core/game-state.ts',
  )
  const api = await server.ssrLoadModule('/packages/game/src/core/event-system.ts')
  const gs = createInitialGameState({ x: 160, y: 112, facing: 'down' })
  gs.wNumScene = 1
  const commands = [{ op: 'raw', opcode: 0x46, operands: [2, 3, 0] }, { op: 'end' }]
  api.runEnterScript(gs, commands, {}, 0, 1)
  api.runEnterScript(gs, commands, {}, 0, 1)
  assert.deepEqual([gs.party.x, gs.party.y], [64, 48])
  const trace = host.__readOpeningMatrix()
  assert.deepEqual(trace.errors, [])
  const receipts = trace.causes.filter((e) => e.phase === 'command')
  assert.deepEqual(
    receipts.map((e) => [e.channel, e.occurrence.ip]),
    [
      ['onEnter', 0],
      ['onEnter', 1],
      ['onEnter', 0],
      ['onEnter', 1],
    ],
  )
  assert.equal(receipts[0].runId, receipts[1].runId)
  assert.equal(receipts[2].runId, receipts[3].runId)
  assert.notEqual(receipts[0].runId, receipts[2].runId)
  assert.equal(new Set(receipts.map((e) => e.occurrence.id)).size, 4)
})
