import assert from 'node:assert/strict'
import ts from 'typescript'
import { source } from './trace-source-fixture.mjs'

// These effects run the original host, without recorder hooks. Resolve its
// declarations in bootWorld so a preview or a nested host cannot stand in.
const file = 'packages/reforge/src/main.ts'
const ast = ts.createSourceFile(file, source(file), ts.ScriptTarget.Latest, true)
assert.equal(ast.parseDiagnostics.length, 0)

function unique(name, matches) {
  assert.equal(matches.length, 1, `expected one ${name} in ${file}`)
  return matches[0]
}
const boot = unique(
  'bootWorld',
  ast.statements.filter(
    (node) => ts.isFunctionDeclaration(node) && node.name?.text === 'bootWorld',
  ),
)
const statements = boot.body.statements
const variables = statements.flatMap((s) =>
  ts.isVariableStatement(s) ? [...s.declarationList.declarations] : [],
)
const host = unique(
  'host: ScriptHost',
  variables.filter(
    (node) => node.name.getText(ast) === 'host' && node.type?.getText(ast) === 'ScriptHost',
  ),
)

export function hostMethodSource(name) {
  const member = unique(
    `host.${name}`,
    host.initializer.properties.filter(
      (p) => ts.isPropertyAssignment(p) && p.name.getText(ast) === name,
    ),
  )
  return member.initializer.getText(ast)
}

export function partyAuthoritySource() {
  const helpers = ['dismountParty', 'detachMountChildrenOf'].map((name) =>
    unique(
      name,
      statements.filter((node) => ts.isFunctionDeclaration(node) && node.name?.text === name),
    ).getText(ast),
  )
  const take = unique(
    'takeByScript',
    variables.filter((node) => node.name.getText(ast) === 'takeByScript'),
  )
  return [
    ...helpers,
    `const ${take.getText(ast)};`,
    ...['mountParty', 'ride'].map((name) => `const ${name} = ${hostMethodSource(name)};`),
  ].join('\n')
}

export function relativePositionSource() {
  const found = []
  function visit(node) {
    if (ts.isPropertyAssignment(node) && node.name.getText(ast) === 'entityPosRelativeToParty')
      found.push(node.initializer)
    ts.forEachChild(node, visit)
  }
  visit(boot.body)
  return unique('entityPosRelativeToParty', found).getText(ast)
}
