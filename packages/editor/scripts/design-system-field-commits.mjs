import { readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import {
  cachedScopedValues,
  hasCanonicalNamedImport,
  jsxTag,
  literalAttribute,
  resolveScopedValueAt,
  topLevelFunctionDefinitions,
} from './design-system-audit-ast.mjs'
import { staticMemberExpression, unwrapExpression } from './design-system-static-values.mjs'

const packageRoot = dirname(dirname(fileURLToPath(import.meta.url)))
const uiRoot = join(packageRoot, 'src/ui')

export function verificationTestPaths(text) {
  const names = text.split(/[\s+;；]+/u).filter((name) => /\.test\.tsx?$/.test(name))
  return names.map((file) => {
    const absolute = resolve(uiRoot, file)
    const local = relative(packageRoot, absolute)
    if (
      isAbsolute(file) ||
      local.startsWith(`..${sep}`) ||
      isAbsolute(local) ||
      file.includes('\\')
    ) {
      throw new Error(`verification escapes editor package: ${file}`)
    }
    return absolute
  })
}

export function isTestFile(path) {
  return realpathSync(path) === path && statSync(path).isFile()
}

export function readFieldSources() {
  const sources = new Map()
  function walk(folder) {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name)
      if (entry.isDirectory()) {
        if (entry.name !== 'design-system') walk(path)
      } else if (entry.name.endsWith('.tsx') && !entry.name.endsWith('.test.tsx')) {
        const file = relative(uiRoot, path).split(sep).join('/')
        sources.set(
          file,
          ts.createSourceFile(
            file,
            readFileSync(path, 'utf8'),
            ts.ScriptTarget.Latest,
            true,
            ts.ScriptKind.TSX,
          ),
        )
      }
    }
  }
  walk(uiRoot)
  return sources
}

// A draft belongs to a component only if that component declares it. Neighboring
// helpers, references in strings and similarly named values cannot own the draft.
export function sourceDeclaresControlOwner(source, owner) {
  const [name, local, ...rest] = owner.split('.')
  const component = topLevelFunctionDefinitions(source).get(name)
  if (!component || rest.length) return false
  if (local === undefined) return true
  return (
    cachedScopedValues(source)
      .get(local)
      ?.some(
        ({ scope, declaration }) =>
          scope === component.body && ts.isVariableDeclaration(declaration),
      ) ?? false
  )
}

const controls = [
  'TextInput',
  'TextArea',
  'NumberInput',
  'TextField',
  'NumberField',
  'TextAreaField',
]
const draftControls = new Set(controls.map((kind) => `DsDraft${kind}`))
const continuousControls = new Set([...controls.map((kind) => `Ds${kind}`), 'textarea'])
const discreteInputs = new Set(['checkbox', 'radio', 'file', 'range', 'color', 'button', 'submit'])

function isContinuousControl(node) {
  const tag = jsxTag(node)
  if (tag !== 'input') return continuousControls.has(tag)
  return !discreteInputs.has(literalAttribute(node, 'type'))
}

export function hasDraftControl(source) {
  function visit(node) {
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      draftControls.has(jsxTag(node))
    )
      return true
    return ts.forEachChild(node, visit)
  }
  return Boolean(visit(source))
}

function propertyName(expression) {
  if (ts.isPropertyAccessExpression(expression)) return expression.name.text
  if (
    ts.isElementAccessExpression(expression) &&
    ts.isStringLiteralLike(expression.argumentExpression)
  )
    return expression.argumentExpression.text
}

// DsField passes only id, aria-describedby and aria-invalid to its render prop.
function isFieldMetadata(parameter, bindings) {
  if (!parameter || !ts.isParameter(parameter)) return false
  const callback = parameter.parent
  if (
    !ts.isArrowFunction(callback) ||
    callback.parameters[0] !== parameter ||
    !ts.isJsxExpression(callback.parent)
  )
    return false
  const element = callback.parent.parent
  if (!ts.isJsxElement(element)) return false
  const tag = element.openingElement.tagName
  return (
    ts.isIdentifier(tag) &&
    !resolveScopedValueAt(bindings, tag.text, tag) &&
    hasCanonicalNamedImport(tag.getSourceFile(), tag.text, 'DsField', './design-system/index.js')
  )
}

// JSX keeps the last property assignment. An unresolvable spread after the
// last known handler leaves this control unaudited and must be made explicit.
function changeExpression(node, bindings) {
  for (const attribute of [...node.attributes.properties].reverse()) {
    if (ts.isJsxAttribute(attribute)) {
      if (attribute.name.getText() !== 'onChange') continue
      const value = attribute.initializer
      return value && ts.isJsxExpression(value) ? value.expression : undefined
    }
    let spread = unwrapExpression(attribute.expression)
    if (ts.isIdentifier(spread)) {
      const declaration = resolveScopedValueAt(bindings, spread.text, spread)?.declaration
      if (isFieldMetadata(declaration, bindings)) continue
      if (
        declaration &&
        ts.isVariableDeclaration(declaration) &&
        ts.isIdentifier(declaration.name) &&
        ts.isVariableDeclarationList(declaration.parent) &&
        declaration.parent.flags & ts.NodeFlags.Const
      ) {
        spread = declaration.initializer
      }
    }
    const field = staticMemberExpression(spread, 'onChange')
    if (!field.known)
      throw new Error(
        `Unresolved field spread: ${node.getSourceFile().fileName} ${attribute.getText()}`,
      )
    if (!field.absent) return field.expression
  }
}

function destructuredProperty(pattern, name) {
  for (const entry of pattern.elements) {
    if (!ts.isIdentifier(entry.name) || entry.name.text !== name) continue
    const key = entry.propertyName
    if (key && (ts.isIdentifier(key) || ts.isStringLiteral(key))) return key.text
  }
}

// Resolve local callbacks in lexical scope. Follow invoked helpers and callbacks
// passed to calls, but never treat a declaration alone as an executed body.
function handlerTargets(node, bindings) {
  const targets = new Set()
  const visited = new Set()
  function follow(input) {
    const ref = unwrapExpression(input)
    if (!ref || visited.has(ref)) return
    visited.add(ref)
    if (ts.isIdentifier(ref)) {
      targets.add(ref.text)
      const declaration = resolveScopedValueAt(bindings, ref.text, ref)?.declaration
      if (!declaration) return
      if (ts.isFunctionDeclaration(declaration) && declaration.body) visit(declaration.body)
      if (ts.isVariableDeclaration(declaration) && ts.isIdentifier(declaration.name))
        follow(declaration.initializer)
      if (
        (ts.isParameter(declaration) || ts.isVariableDeclaration(declaration)) &&
        ts.isObjectBindingPattern(declaration.name)
      ) {
        const property = destructuredProperty(declaration.name, ref.text)
        if (property) targets.add(property)
      }
      return
    }
    if (ts.isConditionalExpression(ref)) {
      follow(ref.whenTrue)
      follow(ref.whenFalse)
    } else if (ts.isArrowFunction(ref) || ts.isFunctionExpression(ref)) visit(ref.body)
    else if (ts.isNonNullExpression(ref)) follow(ref.expression)
    else if (ts.isCallExpression(ref)) visit(ref)
    else {
      const name = propertyName(ref)
      if (name) targets.add(name)
    }
  }
  function visit(candidate) {
    if (ts.isFunctionLike(candidate)) return
    if (ts.isCallExpression(candidate)) {
      const callee = unwrapExpression(candidate.expression)
      if (['call', 'apply', 'bind'].includes(propertyName(callee))) follow(callee.expression)
      else follow(callee)
      for (const arg of candidate.arguments)
        if (ts.isFunctionExpression(arg) || ts.isArrowFunction(arg)) follow(arg)
    }
    ts.forEachChild(candidate, visit)
  }
  follow(changeExpression(node, bindings))
  return targets
}
const indirectProjectMutations = new Set([
  'on',
  'onChange',
  'patch',
  'patchResource',
  'patchSeed',
  'patchStats',
  'setAction',
  'setCostItems',
  'setDefeatedReward',
  'setEffect',
  'setRules',
  'setStat',
])

// Only exempt the registered component body. Dispatch is never a draft operation.
export function violationsInSource(source, file, enforceIndirect, aggregateControlOwners) {
  const definitions = topLevelFunctionDefinitions(source)
  const aggregateBodies = new Set(
    [...aggregateControlOwners].map((name) => definitions.get(name)?.body),
  )
  function belongsToAggregate(node) {
    for (let current = node; current; current = current.parent) {
      if (aggregateBodies.has(current)) return true
      if (ts.isFunctionLike(current) && (current.name || ts.isVariableDeclaration(current.parent)))
        return false
    }
    return false
  }
  const failures = []
  const bindings = cachedScopedValues(source)
  function visit(node) {
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      isContinuousControl(node)
    ) {
      const targets = handlerTargets(node, bindings)
      if (
        targets.has('dispatch') ||
        (enforceIndirect &&
          !belongsToAggregate(node) &&
          [...targets].some((name) => indirectProjectMutations.has(name)))
      ) {
        failures.push({
          file,
          line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
          rule: 'continuous-onchange-project-mutation',
        })
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return failures
}
