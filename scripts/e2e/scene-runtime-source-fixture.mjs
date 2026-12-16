import assert from 'node:assert/strict'
import ts from 'typescript'
import { instrumentOpeningTrace } from './opening-trace-plugin.mjs'
import { source } from './trace-source-fixture.mjs'

// Both scene fixtures exercise the same save copy and the observer immediately
// after it. Use the full recorder pipeline, in its production order.
const file = 'packages/reforge/src/main.ts'
const { code } = instrumentOpeningTrace(source(file), file)
const ast = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
assert.equal(ast.parseDiagnostics.length, 0)

const declarations = new Map()
const load = []
const cache = []
const advance = []
const autoWait = []

function recordDeclaration(name, node) {
  if (!declarations.has(name)) declarations.set(name, [])
  declarations.get(name).push(node)
}

function visit(node) {
  if (ts.isFunctionDeclaration(node) && node.name) recordDeclaration(node.name.text, node)
  if (
    ts.isVariableDeclaration(node) &&
    ts.isIdentifier(node.name) &&
    ['savedSceneRuntime', 'touchOwnsAutoSafePoint'].includes(node.name.text)
  )
    recordDeclaration(node.name.text, node)
  if (ts.isPropertyAssignment(node) && node.name.getText(ast) === 'advanceEntityActions')
    advance.push(node.initializer)
  if (
    ts.isIfStatement(node) &&
    node.expression.getText(ast) === "command.kind === 'wait' && context.timing === 'auto'"
  )
    autoWait.push(node)
  if (ts.isIfStatement(node) && node.expression.getText(ast) === 'rememberScene') cache.push(node)
  if (
    ts.isExpressionStatement(node) &&
    node.expression.getText(ast) === 'sceneRuntimeStates = structuredClone(payload.sceneRuntime)'
  ) {
    const siblings = node.parent.statements
    const next = siblings[siblings.indexOf(node) + 1]
    assert(
      next &&
        ts.isExpressionStatement(next) &&
        ts.isCallExpression(next.expression) &&
        next.expression.expression.getText(ast) === 'globalThis.__openingCauseRuntimeLoad',
      'scene runtime copy no longer followed by the load observer',
    )
    load.push(`${node.getText(ast)}\n${next.getText(ast)}`)
  }
  ts.forEachChild(node, visit)
}
visit(ast)

function unique(name, nodes) {
  assert.equal(nodes?.length, 1, `expected one main.ts source for ${name}`)
  return nodes[0]
}

export const sceneLoadSource = unique('scene load', load)

// Exercise the checkpoint and timer cleanup around waitAutomaticDelay as one unit.
export function automaticWaitCommandSource() {
  return unique('automatic wait dispatch', autoWait).getText(ast)
}

export function sceneCacheSource() {
  return unique('scene cache', cache).getText(ast)
}
export function pageAdvanceSource() {
  return unique('advanceEntityActions', advance).getText(ast)
}

export function sceneDeclarations(names) {
  return names
    .map((name) => {
      const node = unique(name, declarations.get(name))
      return ts.isVariableDeclaration(node) ? `const ${node.getText(ast)};` : node.getText(ast)
    })
    .join('\n')
}
