import ts from 'typescript'
import { expect, test } from 'vitest'
import {
  jsxElementFacts,
  reachableRenderFlow,
  staticPrimitiveValue,
  staticUnknown,
  topLevelFunctionDefinitions,
} from './design-system-audit-ast.mjs'

function functionFlow(sourceText) {
  const source = ts.createSourceFile(
    'probe.tsx',
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const body = topLevelFunctionDefinitions(source).get('Probe')?.body
  if (!body) throw new Error('Probe body missing')
  return { source, flow: reachableRenderFlow(body, new Map(), { source }) }
}

test('the AST fact layer caches one node while preserving conditional class variants', () => {
  const source = ts.createSourceFile(
    'facts.tsx',
    `const view = <div className={enabled ? 'active' : 'idle'} data-mode="preview" />`,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  let opening
  const visit = (node) => {
    if (ts.isJsxSelfClosingElement(node)) opening = node
    ts.forEachChild(node, visit)
  }
  visit(source)
  expect(opening).toBeDefined()
  const facts = jsxElementFacts(opening)
  expect(jsxElementFacts(opening)).toBe(facts)
  expect(facts.classVariants).toEqual([['active'], ['idle']])
  expect(facts.attributes).toEqual({ 'data-mode': 'preview' })
})

test('unknown switches visit each distinct fall-through body once', () => {
  const { source, flow } = functionFlow(`
    function Probe(kind) {
      switch (kind) {
        case 'a':
        case 'b':
          return <A />
        case 'c':
        case 'd':
          return <B />
        default:
          return <C />
      }
    }
  `)
  expect(flow.expressions.map((expression) => expression.getText(source))).toEqual([
    '<A />',
    '<B />',
    '<C />',
  ])
  expect(flow.canContinue).toBe(false)
})

test('a terminal empty case after default keeps its distinct continuation path', () => {
  const { source, flow } = functionFlow(`
    function Probe(kind) {
      switch (kind) {
        default:
          return <Fallback />
        case 'empty':
      }
      return <After />
    }
  `)
  expect(flow.expressions.map((expression) => expression.getText(source))).toEqual([
    '<Fallback />',
    '<After />',
  ])
})

function expression(text) {
  const source = ts.createSourceFile('fixture.ts', text, ts.ScriptTarget.Latest, true)
  const statement = source.statements[0]
  if (!statement || !ts.isExpressionStatement(statement)) throw new Error('Expression required')
  return statement.expression
}

test('recursive object spread bindings stay unknown without losing explicit local fields', () => {
  const bindings = new Map([['props.context', expression('({ ...props.context, active: false })')]])
  expect(staticPrimitiveValue(expression('props.context.missing'), bindings)).toBe(staticUnknown)
  expect(staticPrimitiveValue(expression('props.context.active'), bindings)).toBe(false)
  expect(staticPrimitiveValue(expression('props.context.missing'), bindings)).toBe(staticUnknown)
})

test('mutually recursive spread aliases terminate while independent fields remain reachable', () => {
  const bindings = new Map([
    ['first', expression('({ ...second, active: true })')],
    ['second', expression('({ ...first, visible: false })')],
  ])
  expect(staticPrimitiveValue(expression('first.missing'), bindings)).toBe(staticUnknown)
  expect(staticPrimitiveValue(expression('first.visible'), bindings)).toBe(false)
  expect(staticPrimitiveValue(expression('second.active'), bindings)).toBe(true)
})
