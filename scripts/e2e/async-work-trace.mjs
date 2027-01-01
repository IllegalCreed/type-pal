import assert from 'node:assert/strict'
import ts from 'typescript'

// Only the actual final call settles the party promise. A comment, string
// or nested callback mentioning reject must not relabel a successful move.
function partySettlement(statement) {
  assert(ts.isBlock(statement.parent), 'party settlement needs a block')
  const last = statement.parent.statements.at(-1)
  assert(
    ts.isExpressionStatement(last) && ts.isCallExpression(last.expression),
    'party settlement call missing',
  )
  const receiver = last.expression.expression
  assert(
    ts.isIdentifier(receiver) && ['resolve', 'reject'].includes(receiver.text),
    'unknown party settlement',
  )
  return receiver.text === 'reject' ? 'cancelled' : 'settled'
}

/** Read-only lifetimes at actual work/party-slot owners, not command-name permission. */
export function instrumentAsyncWork(code, file) {
  const expected = {
    'packages/reforge/src/script-work-queue.ts': { 'io-start': 1, 'io-end': 1 },
    'packages/reforge/src/world-motion-runtime.ts': { 'party-register': 1, 'party-end': 2 },
    'packages/reforge/src/main.ts': { 'party-step': 1 },
  }[file]
  if (!expected) return { code, anchors: {} }
  const ast = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true),
    edits = [],
    anchors = {}
  const add = (key, at, text) => {
    anchors[key] = (anchors[key] ?? 0) + 1
    edits.push({ at, text })
  }
  const owner = (node) => {
    while (node && !ts.isFunctionDeclaration(node) && !ts.isMethodDeclaration(node))
      node = node.parent
    return node?.name?.getText(ast)
  }
  const settlements = new Set()
  function visit(node) {
    if (
      ts.isCallExpression(node) &&
      ['globalThis.__openingCauseWorkIO', 'globalThis.__openingCausePartyMotion'].includes(
        node.expression.getText(ast),
      )
    )
      assert.fail('async work already traced')
    const write = ts.isExpressionStatement(node) ? node.expression.getText(ast) : null
    const name = write || ts.isVariableStatement(node) ? owner(node) : null
    if (file.endsWith('/script-work-queue.ts') && name === 'scriptWorkIO') {
      if (
        ts.isVariableStatement(node) &&
        node.declarationList.getText(ast) === 'let settled = false'
      )
        add(
          'io-start',
          node.end,
          '\nconst __workIO=globalThis.__openingCauseWorkIO?.("start",signal);\n',
        )
      if (write === 'settled = true')
        add('io-end', node.end, '\nglobalThis.__openingCauseWorkIO?.("end",signal,__workIO);\n')
    }
    if (file.endsWith('/world-motion-runtime.ts') && name === 'schedulePartyMove') {
      if (write === 'this.partySlot = entry')
        add(
          'party-register',
          node.end,
          '\nglobalThis.__openingCausePartyMotion?.("registered",entry,signal,{to,speed});\n',
        )
      if (write === 'settled = true') {
        const phase = partySettlement(node)
        assert(!settlements.has(phase), 'party settlement branch duplicated')
        settlements.add(phase)
        add(
          'party-end',
          node.end,
          `\nglobalThis.__openingCausePartyMotion?.(${JSON.stringify(phase)},entry,signal);\n`,
        )
      }
    }
    if (
      file.endsWith('/main.ts') &&
      name === 'advancePartyStep' &&
      write === 'facing = result.facing'
    )
      add(
        'party-step',
        node.end,
        '\nglobalThis.__openingCausePartyMotion?.("step",mv,undefined,{from,to:result.pos,facing:result.facing,done:result.done});\n',
      )
    ts.forEachChild(node, visit)
  }
  visit(ast)
  assert.deepEqual(anchors, expected, `async work anchors changed: ${file}`)
  for (const edit of edits.sort((a, b) => b.at - a.at))
    code = code.slice(0, edit.at) + edit.text + code.slice(edit.at)
  return { code, anchors }
}
