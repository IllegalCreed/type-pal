import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { expect } from 'vitest'
import { required } from './adoption-registry.js'
import { layoutSource, normalized, uiRoot } from './field-layout-source.js'
import { cssRules } from './field-track-css.js'

export const here = join(uiRoot, 'design-system')
export function readUi(path: string) {
  return readFileSync(join(uiRoot, path), 'utf8')
}

const markup = new Map<string, ts.JsxOpeningLikeElement[]>()
export function elements(path: string, tag: string) {
  let nodes = markup.get(path)
  if (!nodes) {
    const result: ts.JsxOpeningLikeElement[] = []
    function visit(node: ts.Node) {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) result.push(node)
      ts.forEachChild(node, visit)
    }
    visit(layoutSource(path, readUi(path)))
    nodes = result
    markup.set(path, nodes)
  }
  return nodes.filter((node) => node.tagName.getText() === tag)
}

export function singleOpening(path: string, tag: string) {
  const matches = elements(path, tag)
  expect(matches.length, `${path} <${tag}>`).toBe(1)
  return required(matches[0], tag)
}

// Key by stylesheet contents so independent mutants cannot share stale declarations.
const sheets = new Map<string, ReturnType<typeof cssRules>>()
export function matchingRules(css: string, selector: string, atRule = '') {
  const rules = sheets.get(css) ?? cssRules(css)
  sheets.set(css, rules)
  return rules.filter(
    (rule) => rule.selector === normalized(selector) && rule.atRules.join(' > ') === atRule,
  )
}

// A selector may be split between a shared block and a specific block. Look up
// the property in that selector only, and detect competing declarations.
export function expectStyle(
  css: string,
  selector: string,
  expected: Record<string, string | undefined | RegExp>,
  atRule = '',
) {
  const matching = matchingRules(css, selector, atRule)
  const scope = `${atRule} ${selector}`.trim()
  expect(matching.length, scope).toBeGreaterThan(0)
  for (const [property, value] of Object.entries(expected)) {
    const values = matching
      .flatMap((rule) => rule.declarations)
      .filter((entry) => entry.property === property)
      .map((entry) => entry.value)
    const label = `${scope} ${property}`
    expect(values, label).toEqual(
      value === undefined ? [] : [value instanceof RegExp ? expect.stringMatching(value) : value],
    )
  }
}
