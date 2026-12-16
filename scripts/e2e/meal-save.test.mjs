import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'
import { sha256 } from './browser-journey.mjs'
import {
  assertMealEnd,
  assertMealGameSaveInput,
  assertMealRestored,
  mealSaveView,
  validateMealPredecessor,
} from './meal-contract.mjs'
import { mealObserverFixture } from './meal-observer-fixture.mjs'
import { instrumentMealTrace } from './meal-trace-plugin.mjs'

// Minimal input for the recorded persistence projection, not a full import fixture.
function gameMealPredecessor() {
  const payload = {
    format: 'type-pal-save',
    gs: {
      wNumScene: 2,
      dwCash: 500,
      party: { x: 1, y: 2, facing: 'up' },
      partyMembers: [0],
      PlayerRolesRuntime: { rgwSpriteNum: [2], rgwLevel: [1] },
      inventory: [],
      rgScene: [],
      rgObject: [],
      rgEventObject: [],
      allEventObjects: [
        { id: 19, sState: 2 },
        { id: 20, sState: 1, triggerLabel: 'L_583' },
        { id: 62, sState: 2 },
      ],
    },
  }
  const bytes = JSON.stringify(payload),
    world = mealSaveView(payload, 'game'),
    frame = { width: 320, height: 200, nonBlack: 50000, sha256: 'b'.repeat(64) }
  const report = {
    status: 'passed',
    fragment: '003',
    engine: 'game',
    name: 'game-003',
    revision: 'a'.repeat(40),
    core: { status: 'passed' },
    route: { status: 'passed' },
    sourceHashesStable: true,
    checkpoint: { path: '003.end.save.json', sha256: sha256(bytes) },
    endWorld: world,
    restoredWorld: structuredClone(world),
    endWorldHash: sha256(JSON.stringify(world)),
    restoredWorldHash: sha256(JSON.stringify(world)),
    endFrame: frame,
    restoredFrame: frame,
  }
  return { report, payload, bytes }
}

test('004 actual load observation is detached and missing/duplicate/wrong restore cannot borrow later world', () => {
  const { host } = mealObserverFixture()
  const { payload } = gameMealPredecessor()
  const expected = mealSaveView(payload, 'game')
  host.__mealGameRestored(payload.gs)
  payload.gs.dwCash++
  const trace = host.__readMealEvidence()
  const verify = (gameRestores) => assertMealRestored({ ...trace, gameRestores }, expected, 'game')
  const actual = verify(trace.gameRestores)
  assert.equal(actual.cash, 500)
  assert.deepEqual(actual, expected)
  for (const restores of [[], [...trace.gameRestores, ...trace.gameRestores]])
    assert.throws(() => verify(restores), /one actual Game restore commit required/)
  assert.throws(
    () => verify([{ ...trace.gameRestores[0], payload }]),
    /restored committed persistent world differs/,
  )
})

test('003 admission rejects false evidence, byte mutation, wrong engine/story and pickup pollution', () => {
  const { report, payload, bytes } = gameMealPredecessor()
  validateMealPredecessor(report, payload, 'game', bytes)
  for (const [patch, reason] of [
    [{ status: 'failed' }, /003 predecessor failed/],
    [{ fragment: '002' }, { actual: '002', expected: '003' }],
    [{ engine: 'reforge' }, { actual: 'reforge', expected: 'game' }],
    [{ core: { status: 'running' } }, { actual: 'running', expected: 'passed' }],
    [{ sourceHashesStable: false }, /003 sources did not freeze/],
    [
      { restoredWorldHash: 'c'.repeat(64) },
      { actual: report.restoredWorldHash, expected: 'c'.repeat(64) },
    ],
    [
      { restoredFrame: { ...report.restoredFrame, sha256: 'c'.repeat(64) } },
      /003 actual restore canvas differs/,
    ],
  ])
    assert.throws(
      () => validateMealPredecessor({ ...report, ...patch }, payload, 'game', bytes),
      reason,
    )
  assert.throws(() => validateMealPredecessor(report, payload, 'game', `${bytes} `), /bytes differ/)
  const p = structuredClone(payload)
  p.gs.inventory = [{ itemId: 272, count: 1 }]
  const b = JSON.stringify(p),
    w = mealSaveView(p, 'game'),
    h = sha256(JSON.stringify(w))
  assert.throws(
    () =>
      validateMealPredecessor(
        {
          ...report,
          checkpoint: { path: '003.end.save.json', sha256: sha256(b) },
          endWorld: w,
          restoredWorld: w,
          endWorldHash: h,
          restoredWorldHash: h,
        },
        p,
        'game',
        b,
      ),
    /wine already owned/,
  )
})

test('004 saved world needs the departed taoist, ordinary sprite, no wine and the 005 entry label', () => {
  const { payload } = gameMealPredecessor()
  payload.gs.wNumScene = 4
  payload.gs.allEventObjects = [15, 16, 20, 62].map((id) => ({ id, sState: 0 }))
  payload.gs.allEventObjects.push({ id: 19, triggerLabel: 'L_741' })
  assertMealEnd(payload, 'game')
  for (const [reason, change] of [
    [
      /e62 remained active/,
      (p) => {
        p.gs.allEventObjects[3].sState = 2
      },
    ],
    [
      /still carrying meal/,
      (p) => {
        p.gs.PlayerRolesRuntime.rgwSpriteNum[0] = 208
      },
    ],
    [
      /wine not consumed/,
      (p) => {
        p.gs.inventory = [{ itemId: 272, count: 1 }]
      },
    ],
    [
      /005 aunt handoff missing/,
      (p) => {
        p.gs.allEventObjects[4].triggerLabel = 'L_565'
      },
    ],
  ]) {
    const p = structuredClone(payload)
    change(p)
    assert.throws(() => assertMealEnd(p, 'game'), reason)
  }
})

test('004 observer detaches the save projection and distinguishes staging from an armed save', () => {
  const { host } = mealObserverFixture()
  const { payload } = gameMealPredecessor(),
    gs = payload.gs
  host.__mealGameSaved(host.__mealGameSaving(1, gs))
  const arm = host.__mealArmSaveCapture('004.carry', 1)
  gs.allEventObjects[0].facing = 'up'
  const captured = host.__mealGameSaving(1, gs),
    stored = structuredClone(payload)
  host.__mealGameSaved(captured)
  gs.allEventObjects[0].facing = 'down'
  const trace = host.__readMealEvidence()
  assert.equal(trace.saveCaptures[0].arm, null)
  assert.equal(assertMealGameSaveInput(trace, 1, 1, arm, stored).world.actors[0].facing, 'up')
  assert.deepEqual(trace.saveCaptures[1].world, mealSaveView(stored, 'game'))
  assert.throws(() => assertMealGameSaveInput(trace, 0, 0, arm, stored), /exactly one/)
  assert.throws(
    () => assertMealGameSaveInput(trace, 1, 1, { ...arm, phase: 'other' }, stored),
    /another phase/,
  )
  assert.throws(() => assertMealGameSaveInput(trace, 1, 1, { ...arm, slot: 2 }, stored), {
    actual: 1,
    expected: 2,
  })
  const wrong = structuredClone(stored)
  wrong.gs.allEventObjects[0].facing = 'down'
  assert.throws(() => assertMealGameSaveInput(trace, 1, 1, arm, wrong), /synchronous save input/)
  const mutatedTrace = host.__readMealEvidence()
  mutatedTrace.saveCaptures[1].world.actors[0].facing = 'wrong'
  assert.equal(host.__readMealEvidence().saveCaptures[1].world.actors[0].facing, 'up')
})

test('004 actual Save.saveSlot preserves input/write semantics and emits no successful completion on clone or store throw', async () => {
  const file = 'packages/game/src/core/save/api.ts',
    source = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')
  const transformed = instrumentMealTrace(source, file)
  assert.equal(transformed.anchors.actualGameSaveInput, 1)
  const execute = async (code, gs, idb, failureAt, slot = 1) => {
    const ast = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true),
      methods = [],
      validators = []
    const find = (node) => {
      if (ts.isMethodDeclaration(node) && node.name.getText(ast) === 'saveSlot') methods.push(node)
      if (ts.isFunctionDeclaration(node) && node.name?.text === 'assertValidSlot')
        validators.push(node)
      ts.forEachChild(node, find)
    }
    find(ast)
    assert.equal(methods.length, 1)
    assert.equal(validators.length, 1)
    const body = ts.transpileModule(
      `${validators[0].getText(ast)}\nconst ActualSave={${methods[0].getText(ast)}}`,
      {
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
      },
    ).outputText
    const { host } = mealObserverFixture()
    const originalSaving = host.__mealGameSaving,
      originalSaved = host.__mealGameSaved
    const log = []
    host.__mealGameSaving = (...args) => {
      log.push('capture')
      return originalSaving(...args)
    }
    host.__mealGameSaved = (...args) => {
      log.push('ack')
      return originalSaved(...args)
    }
    host.__mealArmSaveCapture('004.carry', 1)
    const result = await new Function(
      'globalThis',
      'gs',
      'idb',
      'failureAt',
      'slot',
      'log',
      `
      const failure=new Error('actual save failed'), MAX_SAVE_SLOTS=5, _slots=new Map();let stored;
      const extractMeta=()=>{log.push('meta');return {}}, idbAvailable=()=>idb,
        deepClone=input=>{log.push('clone');if(failureAt==='clone')throw failure;return structuredClone(input)},
        IndexedDbSave={async saveSlot(slot,copy){log.push('write');if(failureAt==='write')throw failure;stored=copy}};
      ${body}
      return (async()=>{let caught;try{await ActualSave.saveSlot(slot,gs)}catch(error){caught=error}
        return {stored:stored??_slots.get(slot)?.gs,sameThrow:caught===failure,errorMessage:caught?.message};})();
    `,
    )(host, gs, idb, failureAt, slot, log)
    return { ...result, log, trace: host.__readMealEvidence() }
  }
  for (const idb of [false, true])
    for (const failureAt of [null, 'clone', ...(idb ? ['write'] : [])]) {
      const { payload } = gameMealPredecessor(),
        originalInput = structuredClone(payload.gs)
      const original = await execute(source, payload.gs, idb, failureAt),
        observed = await execute(transformed.code, payload.gs, idb, failureAt)
      assert.deepEqual(payload.gs, originalInput, 'observer changed actual Save input')
      assert.equal(original.sameThrow, failureAt !== null)
      assert.equal(observed.sameThrow, original.sameThrow)
      assert.equal(observed.errorMessage, failureAt ? 'actual save failed' : undefined)
      assert.deepEqual(observed.stored, failureAt ? undefined : originalInput)
      assert.deepEqual(observed.stored, original.stored)
      assert.equal(observed.trace.saveCaptures.length, 1)
      if (failureAt)
        assert.equal(
          observed.trace.saveCompletions.length,
          0,
          'throw cannot emit a successful save completion',
        )
      else {
        assert.equal(observed.trace.saveCompletions.length, 1)
        assert.deepEqual(
          observed.trace.saveCaptures[0].world,
          mealSaveView({ format: 'type-pal-save', gs: observed.stored }, 'game'),
        )
      }
      assert.equal(observed.log[0], 'capture')
      assert.equal(observed.log[1], 'meta')
      assert.equal(observed.log[2], 'clone')
    }
  for (const idb of [false, true]) {
    const { payload } = gameMealPredecessor()
    const original = await execute(source, payload.gs, idb, null, NaN),
      observed = await execute(transformed.code, payload.gs, idb, null, NaN)
    assert.deepEqual(observed, original, 'observation must preserve invalid-slot rejection')
    assert.equal(observed.errorMessage, 'Save: slot NaN 必须是 1-5 的整数')
    assert.equal(observed.stored, undefined)
    assert.deepEqual(observed.log, [])
    assert.deepEqual(observed.trace.saveCaptures, [])
    assert.deepEqual(observed.trace.saveCompletions, [])
  }
  assert.throws(
    () => instrumentMealTrace(source.replace('assertValidSlot(slot)', 'validateOther(slot)'), file),
    /slot validation moved/,
  )
  assert.throws(
    () =>
      instrumentMealTrace(
        source.replace('const meta = extractMeta(gs)', 'const metadata = extractMeta(gs)'),
        file,
      ),
    /meta anchor/,
  )
  assert.throws(
    () =>
      instrumentMealTrace(
        source.replace(
          'const meta = extractMeta(gs)',
          'await Promise.resolve(); const meta = extractMeta(gs)',
        ),
        file,
      ),
    /asynchronous/,
  )
  assert.throws(
    () => instrumentMealTrace(source.replace('deepClone(gs)', 'deepClone(other)'), file),
    /cloned another source/,
  )
})
