import ts from 'typescript'
import { enclosingNamedComponent, jsxClassValueTokens } from './design-system-audit-ast.mjs'
import {
  deriveTextOverflowCssCensus as cssCensus,
  selectorClassTokens,
} from './design-system-audit-css.mjs'

const textOverflowCssSources = [
  'design-system/tokens.css',
  'design-system/primitives.css',
  'design-system/recipes.css',
  'design-system/reorder.css',
  'editor.css',
  'design-system/form-scope.css',
]
const policyKinds = new Map([
  ['selection-summary', 'selection-summary'],
  ['informational-truncate', 'identifier-path-hash'],
  ['command-label', 'command'],
  ['structural-nowrap', 'layout-structure'],
  ['compact-token', 'compact-token'],
])

// Registration names the component supplying the selector's first class.
// A different export in the same module cannot authorize its declarations.
function producersIn(sourcePath, content) {
  const file = ts.createSourceFile(
    sourcePath,
    content,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const producers = new Map()
  function visit(node) {
    if (
      ts.isJsxAttribute(node) &&
      ['className', 'contentClassName'].includes(node.name.getText(file))
    ) {
      const component = enclosingNamedComponent(node)
      if (component)
        for (const token of jsxClassValueTokens(node.initializer)) {
          producers.set(`${component}#${token}`, {
            source: sourcePath,
            component,
            callsite: `class:${token}`,
          })
        }
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return [...producers.values()]
}

function producerIndex(routes, sources, getProducers) {
  const classes = new Map()
  for (const source of sources) {
    for (const producer of getProducers(source)) {
      if (!reachable(routes, producer)) continue
      const candidates = classes.get(producer.callsite) ?? []
      candidates.push(producer)
      classes.set(producer.callsite, candidates)
    }
  }
  return classes
}

function reachable(routes, producer) {
  return producer.source.startsWith('design-system/')
    ? routes.canonicalDesignSystemTags.has(producer.component)
    : routes.components.has(`${producer.source}@${producer.component}`)
}

function seed({ source, selectorText, condition, declarations, specificity }, producers) {
  const callsite = `class:${selectorClassTokens(selectorText)[0]}`
  const candidates = producers.get(callsite) ?? []
  const preferred = candidates.find(
    (candidate) =>
      candidate.source.startsWith('design-system/') === source.startsWith('design-system/'),
  )
  return {
    source,
    selectorText,
    condition,
    declarations,
    specificity,
    producer: preferred ?? candidates[0] ?? { source: '', component: '', callsite: '' },
  }
}

function producerProblems({ producer, selectorText }, routes, producers) {
  const problems = []
  if (!/^class:[A-Za-z0-9_-]+$/.test(producer.callsite))
    problems.push('.producer.callsite must be an exact class: token')
  if (`class:${selectorClassTokens(selectorText)[0]}` !== producer.callsite)
    problems.push('.producer selector must be anchored to the first class in the selector')
  if (!reachable(routes, producer))
    problems.push('.producer is not reachable from a registered editor route')
  const owners = producers.get(producer.callsite)
  if (
    !owners?.some(
      (owner) => owner.source === producer.source && owner.component === producer.component,
    )
  )
    problems.push('.producer class owner is missing from rendered class attributes')
  return problems
}

const declarationKinds = new Set(['text-overflow:ellipsis', 'white-space:nowrap'])
const stringKeys = [
  'condition',
  'contentKind',
  'policy',
  'reason',
  'reveal',
  'selectorText',
  'source',
  'verification',
]
const entryKeys = [...stringKeys, 'producer', 'declarations', 'specificity'].sort()
const producerKeys = ['callsite', 'component', 'source']

function sameArray(left, right) {
  return (
    Array.isArray(left) &&
    left.length === right.length &&
    left.every((value, index) => value === right[index])
  )
}
function hasKeys(value, keys) {
  return value !== null && typeof value === 'object' && sameArray(Object.keys(value).sort(), keys)
}
function isText(value) {
  return typeof value === 'string' && value.trim().length > 0
}

function entryProblems(entry) {
  if (!hasKeys(entry, entryKeys)) return [` must use exactly ${entryKeys.join(', ')}`]
  const problems = []
  for (const key of stringKeys) if (!isText(entry[key])) problems.push(`.${key} must be non-empty`)
  if (!textOverflowCssSources.includes(entry.source))
    problems.push('.source is outside the governed editor CSS set')
  if (!Array.isArray(entry.declarations) || !entry.declarations.length)
    problems.push('.declarations must be a non-empty array')
  else if (entry.declarations.some((value) => !declarationKinds.has(value)))
    problems.push('.declarations contains an unsupported declaration')
  if (
    !Array.isArray(entry.specificity) ||
    entry.specificity.length !== 3 ||
    entry.specificity.some((value) => !Number.isInteger(value) || value < 0)
  )
    problems.push('.specificity must contain three non-negative integers')
  if (!hasKeys(entry.producer, producerKeys))
    problems.push(`.producer must use exactly ${producerKeys.join(', ')}`)
  else
    for (const key of producerKeys)
      if (!isText(entry.producer[key])) problems.push(`.producer.${key} must be non-empty`)
  return problems
}

function policyProblems({ policy, contentKind, producer, reveal, declarations }) {
  const issues = []
  if (policy === 'wrap-required' || policy === 'stale-css')
    return [` ${policy} must be fixed in CSS instead of registered`]
  if (!policyKinds.has(policy)) return ['.policy is invalid']
  if (policyKinds.get(policy) !== contentKind) issues.push('.contentKind does not match policy')
  if (!['none', 'DsOverflowText', 'lazy', 'selected-detail'].includes(reveal))
    issues.push('.reveal is invalid')
  switch (policy) {
    case 'informational-truncate':
      if (
        reveal !== 'DsOverflowText' ||
        producer.callsite !== 'class:ds-overflow-text' ||
        producer.component !== 'DsOverflowText'
      )
        issues.push(' informational-truncate must use same-value DsOverflowText reveal')
      break
    case 'selection-summary':
      if (!['lazy', 'selected-detail'].includes(reveal))
        issues.push(' selection-summary reveal must be lazy or selected-detail')
      break
    default:
      if (reveal !== 'none') issues.push(` ${policy} must use reveal=none`)
      if (declarations.includes('text-overflow:ellipsis'))
        issues.push(` ${policy} must not use text-overflow:ellipsis`)
  }
  return issues
}

// Match a declared, directly runnable test. Imports, comments and test.skip titles are not evidence.
function verificationTitles(source, text) {
  const file = ts.createSourceFile(source, text, ts.ScriptTarget.Latest, true)
  const titles = new Set()
  function visit(node) {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      ['test', 'it'].includes(node.expression.text) &&
      node.arguments.length >= 2 &&
      ts.isStringLiteral(node.arguments[0])
    )
      titles.add(node.arguments[0].text)
    ts.forEachChild(node, visit)
  }
  visit(file)
  return titles
}

function verificationProblems(value, read, titles) {
  const match = value.match(/^((?:[\w-]+\/)*[\w.-]+\.test\.tsx?)#(.+)$/)
  if (!match) return ['.verification must use a UI test source#marker']
  try {
    const [, source, marker] = match
    if (!titles.has(source)) titles.set(source, verificationTitles(source, read(source)))
    return titles.get(source).has(marker) ? [] : ['.verification marker is stale']
  } catch (error) {
    if (error.code === 'ENOENT') return ['.verification source does not exist']
    throw error
  }
}
function identity({ source, condition, selectorText }) {
  return JSON.stringify([source, condition, selectorText])
}

function compareCensus(actual, census) {
  const problems = []
  const seen = new Set()
  for (const css of census) {
    const key = identity(css)
    if (seen.has(key)) problems.push(`duplicate text-overflow CSS selector ${key}`)
    seen.add(key)
    const registered = actual.get(key)
    if (!registered) problems.push(`unregistered text-overflow CSS selector ${key}`)
    else {
      if (!sameArray(registered.declarations, css.declarations))
        problems.push(`${key} declaration signature is stale`)
      if (!sameArray(registered.specificity, css.specificity))
        problems.push(`${key} specificity is stale`)
    }
  }
  for (const key of actual.keys())
    if (!seen.has(key)) problems.push(`stale text-overflow registry ${key}`)
  return problems
}

export function createTextOverflowAudit({ readUiSource, routeTruth, componentSources }) {
  const producerCache = new Map()
  function producers(routes, overrides) {
    return producerIndex(routes, componentSources(), (source) => {
      const content = readUiSource(source, overrides)
      const prior = producerCache.get(source)
      if (prior?.content === content) return prior.entries
      const entries = producersIn(source, content)
      producerCache.set(source, { content, entries })
      return entries
    })
  }
  function deriveTextOverflowCssCensus(overrides = {}) {
    return cssCensus(
      textOverflowCssSources.map((source) => ({ source, css: readUiSource(source, overrides) })),
    )
  }
  // A seed contains mechanical evidence only. The author must assign a disclosure policy.
  function deriveTextOverflowAdoptionSeed(overrides = {}) {
    const live = producers(routeTruth(overrides), overrides)
    return deriveTextOverflowCssCensus(overrides).map((entry) => seed(entry, live))
  }
  function validateTextOverflowAdoption(document, overrides = {}) {
    if (document?.version !== 1 || !Array.isArray(document.entries))
      return ['text-overflow-adoption.json must contain { version: 1, entries: [] }']
    const titles = new Map()
    const actual = new Map()
    const problems = []
    const routes = routeTruth(overrides)
    const live = producers(routes, overrides)
    for (const [index, entry] of document.entries.entries()) {
      const issues = entryProblems(entry)
      if (!issues.length) {
        issues.push(
          ...producerProblems(entry, routes, live),
          ...policyProblems(entry),
          ...verificationProblems(
            entry.verification,
            (source) => readUiSource(source, overrides),
            titles,
          ),
        )
        const key = identity(entry)
        if (actual.has(key)) problems.push(`duplicate text-overflow registry ${key}`)
        actual.set(key, entry)
      }
      for (const issue of issues) problems.push(`entries[${index}]${issue}`)
    }
    return [...problems, ...compareCensus(actual, deriveTextOverflowCssCensus(overrides))]
  }
  return {
    deriveTextOverflowCssCensus,
    deriveTextOverflowAdoptionSeed,
    validateTextOverflowAdoption,
  }
}
