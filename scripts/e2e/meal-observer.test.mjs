import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'
import { createEvidenceRecorder, evidenceObserverScript } from './evidence-recorder.mjs'
import {
  assertMealCollector,
  assertMealDrive,
  assertMealHealth,
  assertMealPhase,
  mealPhaseWindow,
} from './meal-contract.mjs'
import { installMealObserver, readMealReforge } from './meal-observer.mjs'
import { instrumentMealTrace } from './meal-trace-plugin.mjs'
import { createScriptCausalObserver } from './script-causal-observer.mjs'

test('004 drive DTO never clones the actor tape and cannot conceal collector errors', () => {
  const host = {},
    inputs = new Map()
  let ms = 0
  host.addEventListener = (type, listener) => inputs.set(type, listener)
  new Function(
    'globalThis',
    'performance',
    evidenceObserverScript(installMealObserver, createScriptCausalObserver),
  )(host, {
    now: () => ++ms,
  })
  const state = {
    scene: 's001',
    actors: { party: { position: [0, 0] }, e19: { position: [1, 0], facing: 'down', frame: 0 } },
    persistent: {},
    money: 500,
    inventory: [],
  }
  host.__mealPoint('commit:input', state)
  host.__mealMenu('reforge', { active: true })
  const order = host.__readMealDrive().order
  host.__openingCauseDialog('open', null, { phase: 'typing' })
  host.__mealRendered({ phase: 'waiting-input', pageText: 'actual', pageTextIds: ['dlg.141'] })
  const phaseMarker = host.__mealSetInputPhase('pickup')
  inputs.get('keydown')({ key: 'Enter', repeat: false })
  inputs.get('keyup')({ key: 'Enter', repeat: false })
  const dto = host.__readMealDrive(order)
  assertMealDrive(dto)
  assert.equal(dto.pages.length, 1)
  assert.equal(dto.latestMenu.active, true)
  assert.equal(dto.aunt.facing, 'down')
  assert.equal('events' in dto, false)
  assert.equal('final' in dto, false)
  dto.latestMenu.active = false
  assert.equal(host.__readMealDrive().latestMenu.active, true)
  const tape = host.__readMealEvidence()
  assert.deepEqual(
    tape.phases.map((p) => [p.source, p.phase, p.scene, p.sceneVisit]),
    [['executor:phase', 'pickup', 's001', 1]],
  )
  assert(tape.phases[0].order < tape.inputs[0].order, 'phase must precede the actual key event')
  assert.equal(phaseMarker.order, tape.phases[0].order, 'caller uses the atomic marker order')
  assert.deepEqual(
    tape.inputs.map((i) => [i.type, i.key, i.phase]),
    [
      ['keydown', 'Enter', 'pickup'],
      ['keyup', 'Enter', 'pickup'],
    ],
  )
  assert(tape.inputs[1].atMs > tape.inputs[0].atMs)
  assertMealCollector(tape)
  const missing = structuredClone(tape)
  delete missing.inputs
  assert.throws(() => assertMealCollector(missing), /missing current/)
  const noPhase = structuredClone(tape)
  noPhase.phases = []
  assert.throws(() => assertMealCollector(noPhase), /order gap/)
  host.__mealError('actual collector failure')
  assert.throws(() => assertMealDrive(host.__readMealDrive(order)), /observer/)
  const bad = { ...dto, overflow: true, errors: [] }
  assert.throws(() => assertMealDrive(bad), /overflow/)
})
test('004 lightweight snapshot reads menu without full trace clone', () => {
  const window = {
    __readMealEvidence: () => {
      throw new Error('hot path full trace')
    },
    __readMealDrive: () => ({ latestMenu: { active: false } }),
  }
  assert.equal(
    new Function('window', `return (${readMealReforge.toString()})()`)(window).menuView.active,
    false,
  )
})
test('004 status and phase projections preserve real collector obligations without reading the archive', () => {
  const host = {}
  new Function('globalThis', 'causal', 'recorder', `(${installMealObserver})(causal, recorder)`)(
    host,
    () => ({ read: () => assert.fail('causal archive read'), clock: () => null }),
    (options) => {
      const recorder = createEvidenceRecorder(options)
      recorder.resources = () => assert.fail('resource archive read')
      return recorder
    },
  )
  const state = {
    scene: 's001',
    actors: { party: { position: [0, 0] }, e20: { position: [1, 0], visible: true } },
    persistent: { e62: { trigger: 'L_719', resume: null } },
    money: 500,
    inventory: [],
  }
  host.__mealPoint('commit:input', state)
  const start = host.__mealSetInputPhase('pickup'),
    shown = new Map([['dlg.142', start.order]])
  state.actors.e20.visible = false
  host.__mealPoint('commit:applyRawOpcode', state)
  host.__mealPartyFrame('game', { sprite: 208 })
  host.__mealFinishPhase('pickup', start.order)
  const read = host.__readMealPhaseEvidence(),
    check = (dto) => {
      assertMealHealth(dto)
      const window = mealPhaseWindow(dto, 'game', 'pickup')
      assertMealPhase(window.trace, 'game', shown, 'pickup', window.startOrder)
    }
  check(read)
  assert.equal('causes' in read, false)
  assert.equal('worldRenders' in read, false)
  const status = host.__readMealStatus()
  assertMealHealth(status)
  assert.equal(status.order, read.phases.at(-1).order)
  assert.equal(read.order, status.order)
  assert.equal(status.taoist.trigger, 'L_719')
  status.taoist.trigger = 'wrong'
  assert.equal(host.__readMealStatus().taoist.trigger, 'L_719')
  for (const [expected, mutate] of [
    [
      /food hidden before pickup instruction/,
      (dto) => {
        dto.events = dto.events.filter((event) => event.id !== 'e20')
      },
    ],
    [
      /pickup did not draw carrying sprite/,
      (dto) => {
        dto.frames.length = 0
      },
    ],
    [
      /non-start observation/,
      (dto) => {
        dto.phases.at(-1).startOrder++
      },
    ],
    [
      /meal collector overflow/,
      (dto) => {
        dto.overflow = true
      },
    ],
    [
      /meal observer error/,
      (dto) => {
        dto.errors.push('broken observer')
      },
    ],
  ]) {
    const wrong = structuredClone(read)
    mutate(wrong)
    assert.throws(() => check(wrong), expected)
  }
  read.events.length = 0
  check(host.__readMealPhaseEvidence())
  host.__mealError('real failure')
  assert.throws(() => assertMealHealth(host.__readMealStatus()), /observer/)
  assert.throws(() => check(host.__readMealPhaseEvidence()), /observer/)
})
test('004 actual dither output is sampled only after successful pixels, with strict source anchors', () => {
  const file = 'packages/reforge/src/main.ts',
    source = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')
  const transformed = instrumentMealTrace(source, file)
  assert.equal(transformed.anchors.actualReforgeDitherOutput, 1)
  for (const [change, failure] of [
    [
      (text) =>
        text.replace(
          'ctx.putImageData(dither.output, 0, 0)',
          'ctx.putImageData(dither.target, 0, 0)',
        ),
      /dither actual output anchor/,
    ],
    [
      (text) => text.replace('Math.floor(pr * DITHER_TOTAL_STEPS)', 'Math.floor(pr * 72)'),
      /dither step anchor/,
    ],
    [
      (text) => text.replace('function render(frameAt:', 'function changedRender(frameAt:'),
      /trace anchors changed: packages\/reforge\/src\/main\.ts/,
    ],
  ])
    assert.throws(() => instrumentMealTrace(change(source), file), failure)
  const ast = ts.createSourceFile(file, transformed.code, ts.ScriptTarget.Latest, true)
  let output
  const walk = (node) => {
    if (
      ts.isIfStatement(node) &&
      node.expression.getText(ast) === 'dither.output' &&
      node.thenStatement.getText(ast) === 'ctx.putImageData(dither.output, 0, 0)'
    )
      output = node
    ts.forEachChild(node, walk)
  }
  walk(ast)
  const next = output.parent.statements[output.parent.statements.indexOf(output) + 1]
  const calls = [],
    dither = { output: {}, prepareMs: 33, startedAt: 100, durationMs: 720 }
  const call = new Function(
    'ctx',
    'dither',
    'globalThis',
    'pr',
    'step',
    'isZeroFrame',
    `${output.getText(ast)}; ${next.getText(ast)}`,
  )
  call(
    { putImageData: () => calls.push('pixels') },
    dither,
    { __mealDither: (value) => calls.push(value) },
    0,
    0,
    true,
  )
  assert.equal(calls[0], 'pixels')
  assert.equal(calls[1].prepareMs, 33)
  assert.throws(
    () =>
      call(
        {
          putImageData: () => {
            throw new Error('actual render threw')
          },
        },
        dither,
        { __mealDither: () => calls.push('false success') },
        0,
        0,
        true,
      ),
    /actual render threw/,
  )
  assert.equal(calls.length, 2)
})

test('004 dither evidence retains zero/final steps and preparation without per-frame unbounded tape', () => {
  const host = {}
  let ms = 0
  new Function(
    'globalThis',
    'performance',
    evidenceObserverScript(installMealObserver, createScriptCausalObserver),
  )(host, {
    now: () => ++ms,
  })
  const value = {
    pr: 0,
    step: 0,
    prepareMs: 33,
    startedAt: 100,
    durationMs: 720,
    isZeroFrame: true,
  }
  host.__mealDither(value)
  for (let i = 0; i < 2000; i++) host.__mealDither(value)
  host.__mealDither({ ...value, pr: 1, step: 72, isZeroFrame: false })
  const tape = host.__readMealEvidence()
  assert.equal(tape.dithers.length, 2)
  assert.deepEqual(
    tape.dithers.map((d) => d.value.step),
    [0, 72],
  )
  assert.equal(tape.dithers[0].value.prepareMs, 33)
  assert.equal(tape.overflow, false)
  host.__mealDither({ ...value, step: 1 })
  assert.throws(() => assertMealDrive(host.__readMealDrive()), /observer/)
})
