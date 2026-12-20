import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { jsxClassValueTokens } from '../../../scripts/design-system-audit-ast.mjs'
import {
  isProductionTsx,
  layoutSource,
  normalized,
  recursiveFiles,
  uiPath,
  uiRoot,
} from './field-layout-source.js'

type Declaration = { property: string; value: string }
type CssRule = { selector: string; declarations: Declaration[]; atRules: string[] }

// Keep authored duplicates. CSSOM would expose only the winning declaration.
// The editor uses flat rules within media/container queries, without nesting selectors.
function splitTopLevel(value: string, delimiter: string) {
  const result: string[] = []
  let depth = 0
  let quote = ''
  let start = 0
  for (let index = 0; index < value.length; index++) {
    const ch = value[index]
    if (ch === '\\') {
      index++
      continue
    }
    if (quote) {
      if (ch === quote) quote = ''
    } else if (ch === '"' || ch === "'") quote = ch
    else if (ch === '(' || ch === '[') depth++
    else if (ch === ')' || ch === ']') depth--
    else if (depth === 0 && ch === delimiter) {
      result.push(normalized(value.slice(start, index)))
      start = index + 1
    }
  }
  result.push(normalized(value.slice(start)))
  return result.filter(Boolean)
}

function cssDeclarations(body: string): Declaration[] {
  return splitTopLevel(body, ';').flatMap((declaration) => {
    const colon = declaration.indexOf(':')
    if (colon <= 0) return []
    const name = declaration.slice(0, colon).trim()
    return [
      {
        property: name.startsWith('--') ? name : name.toLowerCase(),
        value: declaration.slice(colon + 1).trim(),
      },
    ]
  })
}
export function cssRules(content: string): CssRule[] {
  const source = content.replace(/\/\*[\s\S]*?\*\//g, '')
  const rules: CssRule[] = []

  function parse(region: string, atRules: string[]): void {
    let cursor = 0
    while (cursor < region.length) {
      let opening = -1
      let quote = ''
      let parenDepth = 0
      for (let index = cursor; index < region.length; index += 1) {
        const character = region[index]
        if (quote) {
          if (character === quote && region[index - 1] !== '\\') quote = ''
          continue
        }
        if (character === '"' || character === "'") quote = character
        else if (character === '(' || character === '[') parenDepth += 1
        else if (character === ')' || character === ']') parenDepth = Math.max(0, parenDepth - 1)
        else if (character === ';' && parenDepth === 0) cursor = index + 1
        else if (character === '{' && parenDepth === 0) {
          opening = index
          break
        }
      }
      if (opening < 0) return

      let depth = 1
      quote = ''
      let closing = opening + 1
      for (; closing < region.length && depth > 0; closing += 1) {
        const character = region[closing]
        if (quote) {
          if (character === quote && region[closing - 1] !== '\\') quote = ''
          continue
        }
        if (character === '"' || character === "'") quote = character
        else if (character === '{') depth += 1
        else if (character === '}') depth -= 1
      }
      if (depth !== 0) throw new Error('Unbalanced CSS block in field-layout census')

      const header = normalized(region.slice(cursor, opening))
      const body = region.slice(opening + 1, closing - 1)
      if (header.startsWith('@')) parse(body, [...atRules, header])
      else {
        const declarations = cssDeclarations(body)
        for (const selector of splitTopLevel(header, ','))
          rules.push({ selector, declarations, atRules })
      }
      cursor = closing
    }
  }

  parse(source, [])
  return rules
}

export function gridTrackDeclarations(rule: CssRule) {
  return rule.declarations.filter((entry) =>
    ['grid-template-columns', 'grid-template', 'grid'].includes(entry.property),
  )
}
function gridColumnTracks({ property, value }: Declaration) {
  if (property === 'grid-template-columns') return splitTopLevel(value, ' ')
  const [, columns] = splitTopLevel(value, '/')
  return columns ? splitTopLevel(columns, ' ') : []
}
export function isPotentialBusinessLabelTrack(selector: string, declaration: Declaration): boolean {
  const tracks = gridColumnTracks(declaration)
  if (tracks.length < 2) return false
  if (/(?:field|form|meta|propert|setting)/i.test(selector)) return true
  const first = tracks[0] ?? ''
  const flexibleFirst = /(?:\b\d*\.?\d+fr\b|minmax\([^)]*fr|repeat\()/i.test(first)
  const flexibleRest = tracks
    .slice(1)
    .some((track) => /(?:\b\d*\.?\d+fr\b|minmax\([^)]*fr)/.test(track))
  return !flexibleFirst && flexibleRest
}

export function selectorClassTokens(selector: string): string[] {
  const unquoted = selector.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '')
  const names = new Set<string>()
  for (const match of unquoted.matchAll(/\.([-_A-Za-z][-_A-Za-z0-9]*)/g))
    if (match[1]) names.add(match[1])
  return [...names].sort()
}

export function containsExactFieldClass(selector: string) {
  return selectorClassTokens(selector).includes('field')
}
export function productionCssRules() {
  return recursiveFiles(uiRoot)
    .filter((file) => file.endsWith('.css'))
    .flatMap((file) => {
      const source = uiPath(file)
      return cssRules(readFileSync(file, 'utf8')).map((rule) => ({ ...rule, source }))
    })
}

function productionClassEvidence(): Map<string, Set<string>> {
  const evidence = new Map<string, Set<string>>()
  const add = (token: string, source: string): void => {
    if (!/^[-_A-Za-z][-_A-Za-z0-9]*$/.test(token)) return
    const sources = evidence.get(token) ?? new Set<string>()
    sources.add(source)
    evidence.set(token, sources)
  }
  for (const file of recursiveFiles(uiRoot).filter(isProductionTsx)) {
    const source = uiPath(file)
    const sourceFile = layoutSource(source, readFileSync(file, 'utf8'))
    function visit(node: ts.Node): void {
      if (ts.isJsxAttribute(node) && /className$/i.test(node.name.getText(sourceFile)))
        for (const token of jsxClassValueTokens(node.initializer)) add(token, source)
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        ts.isPropertyAccessExpression(node.expression.expression) &&
        node.expression.expression.name.text === 'classList' &&
        ['add', 'remove', 'toggle'].includes(node.expression.name.text)
      )
        for (const argument of node.arguments)
          if (ts.isStringLiteral(argument)) add(argument.text, source)
      ts.forEachChild(node, visit)
    }
    visit(sourceFile)
  }
  return evidence
}

type Track = { source: string; selector: string; atRule?: string } & Declaration
export function trackIdentity(track: Track) {
  return [
    track.source,
    track.atRule || 'root',
    normalized(track.selector),
    track.property,
    normalized(track.value),
  ].join('|')
}

// A class occurrence in TSX is a source anchor, not proof that the selector matches a mounted node.
export function cssTrackCensus(
  rules: ReturnType<typeof productionCssRules>,
  nonForm: ReadonlySet<string>,
) {
  const classEvidence = productionClassEvidence()
  return rules.flatMap((rule) => {
    const source = rule.source
    return gridTrackDeclarations(rule).map(({ property, value }) => {
      const atRule = rule.atRules.join(' > ') || 'root'
      const identity = trackIdentity({ source, atRule, selector: rule.selector, property, value })
      const classification = nonForm.has(identity)
        ? 'reviewed-non-form'
        : source === 'design-system/primitives.css' && rule.selector.includes('.ds-field')
          ? 'public-main-field'
          : source === 'design-system/recipes.css' &&
              rule.selector.includes('[data-ds-inspector-host]')
            ? 'public-inspector'
            : source === 'design-system/recipes.css' && rule.selector.includes('.ds-readout-row')
              ? 'public-readout'
              : source.startsWith('design-system/')
                ? 'public-structure'
                : rule.atRules.length
                  ? 'business-responsive-structure'
                  : 'business-structure'
      const classTokens = selectorClassTokens(rule.selector)
      const missingTokens = classTokens.filter((token) => !classEvidence.has(token))
      const isPublic = source.startsWith('design-system/')
      const liveness =
        isPublic || classTokens.length === 0 || missingTokens.length === 0 ? 'live' : 'dead'
      const evidence = isPublic
        ? `public-owner:${source}`
        : classTokens.length === 0
          ? `intrinsic-selector:${rule.selector}`
          : missingTokens.length
            ? `missing-class:${missingTokens.join(',')}`
            : classTokens
                .map(
                  (token) => `${token}@${[...(classEvidence.get(token) ?? [])].sort().join(',')}`,
                )
                .join(';')
      return {
        classification,
        evidence,
        liveness,
        source,
        atRule,
        selector: rule.selector,
        property,
        value,
      }
    })
  })
}
