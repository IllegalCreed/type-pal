import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

export const source = (file) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')
export const gameFile = 'packages/game/src/core/event-system.ts'

// Isolate one production declaration so tests inject only its surrounding bindings.
export function actualFunction(code, name) {
  const ast = ts.createSourceFile('real.ts', code, ts.ScriptTarget.Latest, true)
  assert.equal(ast.parseDiagnostics.length, 0)
  const matches = []
  const visit = (node) => {
    if (ts.isFunctionDeclaration(node) && node.name?.text === name) matches.push(node)
    if (
      ts.isVariableStatement(node) &&
      node.declarationList.declarations.some(
        (declaration) =>
          ts.isIdentifier(declaration.name) &&
          declaration.name.text === name &&
          declaration.initializer &&
          ts.isArrowFunction(declaration.initializer),
      )
    )
      matches.push(node)
    ts.forEachChild(node, visit)
  }
  visit(ast)
  assert.equal(matches.length, 1, `real function ${name}`)
  return ts.transpile(
    matches[0]
      .getText(ast)
      .replace(/^export /, '')
      .replaceAll('import.meta', 'testImportMeta'),
    {
      target: ts.ScriptTarget.ES2022,
    },
  )
}
