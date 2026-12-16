import assert from 'node:assert/strict'
import ts from 'typescript'
import { instrumentOpeningCausalTrace } from './opening-causal-instrumentation.mjs'
import { createScriptCausalObserver } from './script-causal-observer.mjs'
import { source } from './trace-source-fixture.mjs'

// Evaluate the instrumented declaration inside an isolated observer host.
export function observedDeclaration(name, declaration) {
  const file = `packages/reforge/src/${name}.ts`
  const code = instrumentOpeningCausalTrace(source(file), file).code
  const ast = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
  assert.equal(ast.parseDiagnostics.length, 0, file)
  const matches = []
  function visit(node) {
    if (
      (ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node)) &&
      node.name?.text === declaration
    )
      matches.push(node)
    ts.forEachChild(node, visit)
  }
  visit(ast)
  assert.equal(matches.length, 1, `${file}: expected a single ${declaration}`)
  return ts.transpile(matches[0].getText(ast).replace(/^export /, ''), {
    target: ts.ScriptTarget.ES2022,
  })
}

export function lifecycleObserver(poses = {}) {
  const host = {},
    errors = []
  let order = 0
  const observer = new Function(
    'globalThis',
    'options',
    `return (${createScriptCausalObserver})(options)`,
  )(host, {
    append: (list, value) => list.push(structuredClone({ ...value, order: ++order })),
    context: () => ({ scene: 's003', sceneVisit: 1, tick: 0, poses }),
    snapshotGame() {},
    fail: (error) => errors.push(String(error)),
    scenes: ['s003'],
  })
  return { host, errors, read: () => ({ causes: [...observer.read()] }) }
}

// The scene session can change during a test. Read it again on each snapshot.
export function observeCoordinator(probe) {
  const code = observedDeclaration('motion-runtime-coordinator', 'MotionRuntimeCoordinator')
  const Coordinator = new Function('globalThis', `${code};return MotionRuntimeCoordinator`)(
    probe.host,
  )
  const coordinator = new Coordinator()
  probe.host.__openingCauseLifecycleSnapshot = () => ({
    scene: 's003',
    sceneSession: coordinator.currentSceneSessionId('s003'),
    authority: Object.fromEntries(coordinator.authority),
    epochs: Object.fromEntries(coordinator.authorityEpoch),
    activations: [],
    restored: [],
  })
  return coordinator
}
