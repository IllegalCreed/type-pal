import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'
import { checkPresentationEffects } from './presentation-contract.mjs'
import { instrumentPresentationEvidence } from './presentation-evidence.mjs'
import { createScriptCausalObserver } from './script-causal-observer.mjs'

const source = (name) =>
  readFileSync(new URL(`../../packages/reforge/src/${name}.ts`, import.meta.url), 'utf8')
const transpile = (text) =>
  ts.transpile(text, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None })
const declarations = (code, names) => {
  const ast = ts.createSourceFile('fixture.ts', code, ts.ScriptTarget.Latest, true),
    found = []
  const visit = (node) => {
    if (
      (ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node)) &&
      names.includes(node.name?.text)
    )
      found.push(node.getText(ast).replace(/^export /u, ''))
    ts.forEachChild(node, visit)
  }
  visit(ast)
  assert.equal(found.length, names.length)
  return transpile(found.join('\n'))
}

test('actual fade/dither drivers and successful output callers prove explicit effects; missing, truncated and wrong-owner output fail', async () => {
  const hooks = {},
    causes = []
  const observer = new Function(
    'globalThis',
    'options',
    `return (${createScriptCausalObserver})(options)`,
  )(hooks, {
    append: (list, e) => {
      const record = structuredClone({ ...e, order: causes.length + 1 })
      list.push(record)
      causes.push(record)
    },
    context: () => ({ scene: 's003', sceneVisit: 1, tick: 1, poses: {} }),
    snapshotGame: () => {},
    fail: (e) => {
      throw e
    },
    scenes: ['s003'],
  })
  const waitCode = source('script-work-queue').replaceAll('export ', '')
  const wait = new Function(`${transpile(waitCode)};return scriptWorkWait`)()
  const load = (name, names) =>
    new Function(
      'globalThis',
      'scriptWorkWait',
      `${declarations(instrumentPresentationEvidence(source(name), `packages/reforge/src/${name}.ts`).code, names)};return ${names.at(-1)}`,
    )(hooks, wait)
  const Fade = load('fade-driver', ['fadeAbortError', 'SupersedingFadeDriver'])
  const drawScriptFade = load('fade-driver', ['drawScriptFade'])
  const Dither = load('dither-transition', ['ditherAbortError', 'DitherTransitionController'])
  const main = instrumentPresentationEvidence(source('main'), 'packages/reforge/src/main.ts').code
  const runner = {},
    controller = new AbortController(),
    frames = { now: 0 },
    fade = new Fade(0)
  const ctx = {
    canvas: { width: 1, height: 1 },
    paint: '',
    set fillStyle(value) {
      this.paint = value === 'rgba(0,0,0,1.000)' ? '#000000' : value
    },
    get fillStyle() {
      return this.paint
    },
    save() {},
    restore() {},
    fillRect() {},
    getImageData: () => ({ data: new Uint8ClampedArray([20, 94, 221, 255]) }),
    putImageData(image) {
      this.painted = [...image.data]
    },
  }
  const renderFade = new Function(
    'globalThis',
    'fadeDriver',
    'frames',
    'ctx',
    'drawScriptFade',
    'fadeCurtain',
    'fadeDirection',
    `${declarations(main, ['drawFadeCurtain'])};return drawFadeCurtain`,
  )
  hooks.__openingCauseRun(runner, controller.signal, {})
  const command = (c) =>
    hooks.__openingCauseStep(runner, {
      timing: 'interactive',
      command: { kind: 'leaf', command: c },
    })
  for (const [dir, color] of [
    ['out', undefined],
    ['in', undefined],
    ['out', [190, 73, 60]],
    ['in', [190, 73, 60]],
  ]) {
    command({ kind: 'fade', dir, ms: 600, color })
    const render = renderFade(hooks, fade, frames, ctx, drawScriptFade, color ?? 'black', dir)
    const start = frames.now,
      pending = fade.begin(dir === 'out' ? 1 : 0, start, 600, controller.signal)
    for (const time of [0, 300, 600]) {
      frames.now = start + time
      fade.advance(frames.now)
      await Promise.resolve() // Runtime drains script work after advance, before presentation.
      if (time < 600 || dir === 'in') render()
      if (color && time === 300)
        assert.deepEqual(ctx.painted, dir === 'out' ? [148, 73, 93, 255] : [62, 94, 188, 255])
    }
    await pending
  }
  command({ kind: 'ditherScreen', ms: 720 })
  const dither = new Dither(),
    pending = dither.beginSnapshot(() => ({ data: 'source' }), 720, {}, controller.signal)
  const ast = ts.createSourceFile('main.ts', main, ts.ScriptTarget.Latest, true)
  let statements
  const visit = (node) => {
    if (ts.isIfStatement(node) && node.expression.getText(ast) === 'dither.output') {
      const list = node.parent.statements,
        index = list.indexOf(node)
      statements = [node.getText(ast), list[index + 1].getText(ast)].join('\n')
    }
    ts.forEachChild(node, visit)
  }
  visit(ast)
  assert(statements)
  let pixels = 0
  const output = new Function(
    'globalThis',
    'ctx',
    'dither',
    'step',
    'pr',
    'elapsedStep',
    'isZeroFrame',
    'performance',
    transpile(statements),
  )
  for (const step of [0, 36, 72]) {
    Object.assign(dither.active, { lastStep: step, output: { data: step }, startedAt: 0 })
    const draw = (putImageData) =>
      output(hooks, { putImageData }, dither.active, step, step / 72, step, step === 0, {
        now: () => step * 10,
      })
    if (step === 36) {
      // Exercise the registered effect before this step is recorded or deduplicated.
      const before = causes.length
      const error = new Error('output failed')
      assert.throws(
        () =>
          draw(() => {
            throw error
          }),
        (e) => e === error,
      )
      assert.equal(causes.length, before, 'failed pixel output cannot leave a success receipt')
    }
    draw((image) => {
      assert.equal(image, dither.active.output)
      pixels++
    })
  }
  dither.finish()
  await pending
  hooks.__openingCauseSettled(runner, { decision: 'continue' })
  hooks.__openingCauseEnded(runner, { resolved: true, aborted: false })
  const trace = { causes: observer.read() }
  assert.equal(pixels, 3)
  const proof = checkPresentationEffects(trace)
  assert.equal(proof.status, 'proved')
  assert.deepEqual(proof.final, { commands: 5, draws: 11 })
  const counter = (rule, change, status = 'rejected') => {
    const broken = structuredClone(trace)
    change(broken)
    const result = checkPresentationEffects(broken)
    assert.equal(result.status, status, rule)
    assert.equal(result.witness.rule, rule)
  }
  counter('fade-ramp-output', (t) => {
    t.causes.find((e) => e.phase === 'presentation-draw' && e.presentation.ramp).presentation.ramp
      .distance++
  })
  counter(
    'presentation-actual-output',
    (t) => {
      t.causes = t.causes.filter((e) => e.phase !== 'presentation-draw')
    },
    'unknown',
  )
  counter('presentation-occurrence-order', (t) => {
    t.causes.find((e) => e.phase === 'presentation-draw').effectId++
  })
  counter('dither-output-trajectory', (t) => {
    t.causes.find(
      (e) => e.phase === 'presentation-draw' && e.presentation.step === 72,
    ).presentation.step = 36
  })
  counter('fade-output-trajectory', (t) => {
    t.causes.find(
      (e) => e.phase === 'presentation-draw' && e.presentation.value === 0.5,
    ).presentation.value = 0
  })
  counter(
    'presentation-lifetime-evidence',
    (t) => {
      t.causes = t.causes.filter((e) => e.phase !== 'presentation-end')
    },
    'unknown',
  )
  counter('presentation-success', (t) => {
    t.causes.find((e) => e.phase === 'presentation-end').presentation.error = 'cancelled'
  })
  counter('dither-elapsed-time', (t) => {
    t.causes.find(
      (e) => e.phase === 'presentation-draw' && e.presentation.step === 72,
    ).presentation.sampledAt = 360
  })

  counter(
    'presentation-effect-identity',
    ({ causes }) => {
      const first = causes.find((e) => e.phase === 'presentation-start').effectId
      for (const e of causes) if (e.effectId === first) delete e.effectId
    },
    'unknown',
  )
  counter(
    'fade-progress-output',
    (t) => {
      const mid = t.causes.find(
        (e) => e.phase === 'presentation-draw' && e.presentation.value === 0.5,
      )
      t.causes = t.causes.filter((e) => e !== mid)
    },
    'unknown',
  )
  // Keep a valid intermediate frame: rejecting a late receipt must not rely on missing progress.
  counter('presentation-occurrence-order', ({ causes }) => {
    const first = causes.find((e) => e.phase === 'presentation-start').effectId
    const end = causes.findIndex((e) => e.phase === 'presentation-end' && e.effectId === first)
    const draw = causes.find((e) => e.phase === 'presentation-draw' && e.effectId === first)
    causes.splice(end + 1, 0, { ...draw })
    causes.forEach((e, i) => {
      e.order = i + 1
    })
  })
})
