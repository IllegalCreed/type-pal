import ts from 'typescript'
import { unwrapExpression } from './design-system-static-values.mjs'

export function hasCanonicalNamedImport(source, localName, exportedName, moduleSpecifier) {
  return source.statements.some(
    (statement) =>
      ts.isImportDeclaration(statement) &&
      ts.isStringLiteral(statement.moduleSpecifier) &&
      statement.moduleSpecifier.text === moduleSpecifier &&
      !statement.importClause?.isTypeOnly &&
      (statement.importClause?.namedBindings?.elements ?? []).some(
        (element) =>
          !element.isTypeOnly &&
          element.name.text === localName &&
          (element.propertyName?.text ?? element.name.text) === exportedName,
      ),
  )
}

export function jsxTag(node) {
  return node.tagName.getText()
}

export function jsxAttribute(node, name) {
  return node.attributes.properties.find(
    (property) => ts.isJsxAttribute(property) && property.name.getText() === name,
  )
}

export function literalAttribute(node, name) {
  const initializer = jsxAttribute(node, name)?.initializer
  return initializer && ts.isStringLiteral(initializer) ? initializer.text : undefined
}

export function classTokens(node) {
  const initializer = jsxAttribute(node, 'className')?.initializer
  if (!initializer) return []
  return initializer
    .getText()
    .replace(/[{}'"`]/g, ' ')
    .split(/[^A-Za-z0-9_-]+/)
    .filter(Boolean)
}

function literalClassTokens(node) {
  const initializer = jsxAttribute(node, 'className')?.initializer
  if (
    !initializer ||
    (!ts.isStringLiteral(initializer) && !ts.isNoSubstitutionTemplateLiteral(initializer))
  )
    return []
  return initializer.text.split(/\s+/).filter(Boolean)
}

export function reachableClassTokens(node) {
  return jsxClassValueTokens(jsxAttribute(node, 'className')?.initializer)
}

export function jsxClassValueTokens(initializer) {
  if (!initializer) return []
  if (ts.isStringLiteral(initializer) || ts.isNoSubstitutionTemplateLiteral(initializer))
    return initializer.text.split(/\s+/).filter(Boolean)
  if (!ts.isJsxExpression(initializer) || !initializer.expression) return []
  const tokens = new Set()
  const collect = (expression) => {
    const current = unwrapExpression(expression)
    if (!current) return
    if (ts.isStringLiteral(current) || ts.isNoSubstitutionTemplateLiteral(current)) {
      for (const token of current.text.split(/\s+/).filter(Boolean)) tokens.add(token)
      return
    }
    if (ts.isTemplateExpression(current)) {
      for (const token of current.head.text.split(/\s+/).filter(Boolean)) tokens.add(token)
      for (const span of current.templateSpans) {
        collect(span.expression)
        for (const token of span.literal.text.split(/\s+/).filter(Boolean)) tokens.add(token)
      }
      return
    }
    if (
      ts.isCallExpression(current) &&
      ts.isIdentifier(current.expression) &&
      ['classes', 'dsClasses'].includes(current.expression.text)
    ) {
      for (const argument of current.arguments) collect(argument)
      return
    }
    if (
      ts.isBinaryExpression(current) &&
      current.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
    ) {
      collect(current.right)
      return
    }
    if (ts.isConditionalExpression(current)) {
      collect(current.whenTrue)
      collect(current.whenFalse)
      return
    }
    if (ts.isBinaryExpression(current) && current.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      collect(current.left)
      collect(current.right)
    }
  }
  collect(initializer.expression)
  return [...tokens]
}

function reachableClassVariants(node) {
  const initializer = jsxAttribute(node, 'className')?.initializer
  if (!initializer) return { truncated: false, variants: [[]] }
  let truncated = false
  const merge = (left, right) => {
    const values = []
    for (const prefix of left)
      for (const suffix of right) {
        values.push(`${prefix}${suffix}`)
        if (values.length > 32) {
          truncated = true
          return undefined
        }
      }
    return values
  }
  const resolve = (expression) => {
    const current = unwrapExpression(expression)
    if (!current) return ['']
    if (ts.isStringLiteral(current) || ts.isNoSubstitutionTemplateLiteral(current))
      return [current.text]
    if (ts.isNumericLiteral(current)) return [current.text]
    if (
      current.kind === ts.SyntaxKind.FalseKeyword ||
      current.kind === ts.SyntaxKind.NullKeyword ||
      (ts.isIdentifier(current) && current.text === 'undefined')
    )
      return ['']
    if (ts.isConditionalExpression(current)) {
      const whenTrue = resolve(current.whenTrue)
      const whenFalse = resolve(current.whenFalse)
      return whenTrue && whenFalse ? [...whenTrue, ...whenFalse] : undefined
    }
    if (ts.isBinaryExpression(current)) {
      if (current.operatorToken.kind === ts.SyntaxKind.PlusToken) {
        const left = resolve(current.left)
        const right = resolve(current.right)
        return left && right ? merge(left, right) : undefined
      }
      if (current.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
        const right = resolve(current.right)
        return right ? ['', ...right] : undefined
      }
      if (
        current.operatorToken.kind === ts.SyntaxKind.BarBarToken ||
        current.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken
      ) {
        const left = resolve(current.left)
        const right = resolve(current.right)
        return left && right ? [...left, ...right] : undefined
      }
    }
    if (ts.isTemplateExpression(current)) {
      let values = [current.head.text]
      for (const span of current.templateSpans) {
        const expressions = resolve(span.expression)
        if (!expressions) return undefined
        const withExpression = merge(values, expressions)
        if (!withExpression) return undefined
        const withLiteral = merge(withExpression, [span.literal.text])
        if (!withLiteral) return undefined
        values = withLiteral
      }
      return values
    }
    return undefined
  }
  const values = ts.isStringLiteral(initializer)
    ? [initializer.text]
    : ts.isJsxExpression(initializer)
      ? resolve(initializer.expression)
      : undefined
  if (!values) return { truncated, variants: [reachableClassTokens(node)] }
  const unique = new Map()
  for (const value of values) {
    const tokens = value.split(/\s+/).filter(Boolean)
    unique.set([...tokens].sort().join('.'), tokens)
  }
  return { truncated, variants: [...unique.values()] }
}

function reachableStaticAttributes(node) {
  const attributes = {}
  for (const property of node.attributes.properties) {
    if (!ts.isJsxAttribute(property)) continue
    const name = property.name.getText()
    if (name === 'className') continue
    if (!property.initializer) {
      attributes[name] = ''
      continue
    }
    if (ts.isStringLiteral(property.initializer)) {
      attributes[name] = property.initializer.text
      continue
    }
    if (!ts.isJsxExpression(property.initializer) || !property.initializer.expression) continue
    const expression = unwrapExpression(property.initializer.expression)
    if (ts.isStringLiteral(expression) || ts.isNumericLiteral(expression))
      attributes[name] = expression.text
    else if (expression.kind === ts.SyntaxKind.TrueKeyword) attributes[name] = ''
    else if (expression.kind === ts.SyntaxKind.FalseKeyword) continue
  }
  return attributes
}

function reachableAttributeNames(node) {
  return node.attributes.properties
    .filter(ts.isJsxAttribute)
    .map((property) => property.name.getText())
    .sort()
}

const inlineScrollStyleProperties = new Map([
  ['blockSize', 'block-size'],
  ['height', 'height'],
  ['maxBlockSize', 'max-block-size'],
  ['maxHeight', 'max-height'],
  ['overflow', 'overflow'],
  ['overflowX', 'overflow-x'],
  ['overflowY', 'overflow-y'],
])

function inlineScrollStyle(node) {
  const initializer = jsxAttribute(node, 'style')?.initializer
  if (!initializer) return { declarations: [], uncertain: false }
  if (!ts.isJsxExpression(initializer) || !initializer.expression)
    return { declarations: [], uncertain: true }
  const expression = unwrapExpression(initializer.expression)
  if (!expression || !ts.isObjectLiteralExpression(expression))
    return { declarations: [], uncertain: true }
  const declarations = []
  let uncertain = false
  for (const property of expression.properties) {
    if (ts.isSpreadAssignment(property)) {
      uncertain = true
      continue
    }
    if (!('name' in property) || !property.name) {
      uncertain = true
      continue
    }
    const name = unwrapExpression(property.name)
    const propertyName =
      ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)
        ? name.text
        : undefined
    if (propertyName === undefined) {
      uncertain = true
      continue
    }
    const cssProperty = inlineScrollStyleProperties.get(propertyName)
    if (!cssProperty) continue
    if (!ts.isPropertyAssignment(property)) {
      uncertain = true
      continue
    }
    const value = unwrapExpression(property.initializer)
    if (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value)) {
      declarations.push({ property: cssProperty, value: value.text })
      continue
    }
    if (ts.isNumericLiteral(value)) {
      const numeric = Number(value.text)
      declarations.push({
        property: cssProperty,
        value:
          cssProperty.includes('height') || cssProperty.includes('size')
            ? numeric === 0
              ? '0'
              : `${numeric}px`
            : value.text,
      })
      continue
    }
    uncertain = true
  }
  return { declarations, uncertain }
}

export function intrinsicClassSelector(node) {
  const tag = jsxTag(node)
  const classes = literalClassTokens(node)
  return /^[a-z]/.test(tag) && classes.length ? `${tag}.${classes.join('.')}` : undefined
}

function isStaticLiteral(expression) {
  if (
    ts.isStringLiteral(expression) ||
    ts.isNumericLiteral(expression) ||
    ts.isNoSubstitutionTemplateLiteral(expression) ||
    expression.kind === ts.SyntaxKind.TrueKeyword ||
    expression.kind === ts.SyntaxKind.FalseKeyword
  )
    return true
  return (
    ts.isPrefixUnaryExpression(expression) &&
    (expression.operator === ts.SyntaxKind.MinusToken ||
      expression.operator === ts.SyntaxKind.PlusToken) &&
    ts.isNumericLiteral(expression.operand)
  )
}

export function isStaticStyle(node) {
  const initializer = jsxAttribute(node, 'style')?.initializer
  if (!initializer || !ts.isJsxExpression(initializer)) return false
  const expression = initializer.expression
  if (!expression || !ts.isObjectLiteralExpression(expression) || !expression.properties.length)
    return false
  return expression.properties.every(
    (property) => ts.isPropertyAssignment(property) && isStaticLiteral(property.initializer),
  )
}

export function shortFound(node, source) {
  return node.getText(source).split('\n')[0].trim().slice(0, 96)
}

const jsxElementFactsCache = new WeakMap()

export function jsxElementFacts(node) {
  const cached = jsxElementFactsCache.get(node)
  if (cached) return cached
  const classVariantAnalysis = reachableClassVariants(node)
  const facts = {
    attributes: reachableStaticAttributes(node),
    attributeNames: reachableAttributeNames(node),
    classes: reachableClassTokens(node),
    classVariants: classVariantAnalysis.variants,
    classVariantsTruncated: classVariantAnalysis.truncated,
    inlineScrollStyle: inlineScrollStyle(node),
  }
  jsxElementFactsCache.set(node, facts)
  return facts
}

function functionLikeDefinition(node) {
  if (ts.isFunctionDeclaration(node) && node.name && node.body)
    return {
      name: node.name.text,
      body: node.body,
      parameters: node.parameters,
      declaration: node,
      hoisted: true,
    }
  if (!ts.isVariableDeclaration(node) || !ts.isIdentifier(node.name) || !node.initializer)
    return undefined
  let initializer = unwrapExpression(node.initializer)
  if (
    ts.isCallExpression(initializer) &&
    ts.isIdentifier(initializer.expression) &&
    ['memo', 'forwardRef'].includes(initializer.expression.text)
  )
    initializer = unwrapExpression(initializer.arguments[0])
  if (!initializer || (!ts.isArrowFunction(initializer) && !ts.isFunctionExpression(initializer)))
    return undefined
  return {
    name: node.name.text,
    body: initializer.body,
    parameters: initializer.parameters,
    declaration: node,
    hoisted: false,
  }
}

export function topLevelFunctionDefinitions(source) {
  const definitions = new Map()
  for (const statement of source.statements) {
    if (ts.isFunctionDeclaration(statement)) {
      const definition = functionLikeDefinition(statement)
      if (definition) definitions.set(definition.name, definition)
      continue
    }
    if (!ts.isVariableStatement(statement)) continue
    for (const declaration of statement.declarationList.declarations) {
      const definition = functionLikeDefinition(declaration)
      if (definition) definitions.set(definition.name, definition)
    }
  }
  return definitions
}

function enclosingBlock(node) {
  let current = node.parent
  while (current && !ts.isBlock(current) && !ts.isSourceFile(current)) current = current.parent
  return current
}

export function scopedFunctionDefinitions(source) {
  const definitions = new Map()
  const visit = (node) => {
    const definition = functionLikeDefinition(node)
    if (definition) {
      const entries = definitions.get(definition.name) ?? []
      entries.push({ ...definition, scope: enclosingBlock(node) })
      definitions.set(definition.name, entries)
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return definitions
}

function sameLexicalScope(left, right) {
  return (
    left === right ||
    (left && right && left.kind === right.kind && left.pos === right.pos && left.end === right.end)
  )
}

export function resolveScopedFunctionAt(definitions, name, usage) {
  const candidates = definitions.get(name) ?? []
  let scope = usage
  while (scope) {
    if (ts.isBlock(scope) || ts.isSourceFile(scope)) {
      const visible = candidates
        .filter(
          (definition) =>
            sameLexicalScope(definition.scope, scope) &&
            (ts.isSourceFile(definition.scope) ||
              definition.hoisted ||
              definition.declaration.pos <= usage.pos),
        )
        .sort((left, right) => right.declaration.pos - left.declaration.pos)
      if (visible[0]) return visible[0]
    }
    scope = scope.parent
  }
  return undefined
}

function scopedConstIdentifierAliases(source) {
  const aliases = new Map()
  const visit = (node) => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      ts.isVariableDeclarationList(node.parent) &&
      (node.parent.flags & ts.NodeFlags.Const) !== 0
    ) {
      const target = unwrapExpression(node.initializer)
      if (target && ts.isIdentifier(target)) {
        const entries = aliases.get(node.name.text) ?? []
        entries.push({ scope: enclosingBlock(node), declaration: node, target: target.text })
        aliases.set(node.name.text, entries)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return aliases
}

export function resolveScopedConstAliasAt(aliases, name, usage) {
  const candidates = aliases.get(name) ?? []
  let scope = usage
  while (scope) {
    if (ts.isBlock(scope) || ts.isSourceFile(scope)) {
      const visible = candidates
        .filter(
          (alias) => sameLexicalScope(alias.scope, scope) && alias.declaration.pos <= usage.pos,
        )
        .sort((left, right) => right.declaration.pos - left.declaration.pos)
      if (visible[0]) return visible[0]
    }
    scope = scope.parent
  }
  return undefined
}

export function scopedValueBindings(source) {
  const bindings = new Map()
  const addNames = (name, scope, declaration) => {
    if (ts.isIdentifier(name)) {
      const entries = bindings.get(name.text) ?? []
      entries.push({ scope, declaration })
      bindings.set(name.text, entries)
      return
    }
    if (ts.isObjectBindingPattern(name) || ts.isArrayBindingPattern(name))
      for (const element of name.elements)
        if (ts.isBindingElement(element)) addNames(element.name, scope, declaration)
  }
  const nearestScope = (node) => {
    let current = node.parent
    while (
      current &&
      !ts.isBlock(current) &&
      !ts.isSourceFile(current) &&
      !ts.isFunctionLike(current)
    )
      current = current.parent
    return current
  }
  const nearestFunctionScope = (node) => {
    let current = node.parent
    while (current && !ts.isSourceFile(current) && !ts.isFunctionLike(current))
      current = current.parent
    return current
  }
  const visit = (node) => {
    if (ts.isImportDeclaration(node)) return
    if (ts.isVariableDeclaration(node))
      addNames(
        node.name,
        ts.isVariableDeclarationList(node.parent) &&
          (node.parent.flags & ts.NodeFlags.BlockScoped) === 0
          ? nearestFunctionScope(node)
          : nearestScope(node),
        node,
      )
    else if (ts.isFunctionDeclaration(node) && node.name)
      addNames(node.name, nearestScope(node), node)
    else if (ts.isClassDeclaration(node) && node.name) addNames(node.name, nearestScope(node), node)
    else if (ts.isParameter(node))
      addNames(node.name, ts.isFunctionLike(node.parent) ? node.parent : nearestScope(node), node)
    else if (ts.isCatchClause(node) && node.variableDeclaration)
      addNames(node.variableDeclaration.name, node.block, node.variableDeclaration)
    ts.forEachChild(node, visit)
  }
  visit(source)
  return bindings
}

const scopedFunctionCache = new WeakMap()
const scopedAliasCache = new WeakMap()
const scopedValueCache = new WeakMap()

export function cachedScopedFunctions(source) {
  if (!scopedFunctionCache.has(source))
    scopedFunctionCache.set(source, scopedFunctionDefinitions(source))
  return scopedFunctionCache.get(source)
}

export function cachedScopedAliases(source) {
  if (!scopedAliasCache.has(source))
    scopedAliasCache.set(source, scopedConstIdentifierAliases(source))
  return scopedAliasCache.get(source)
}

export function cachedScopedValues(source) {
  if (!scopedValueCache.has(source)) scopedValueCache.set(source, scopedValueBindings(source))
  return scopedValueCache.get(source)
}

export function hasVisibleLocalBinding(bindings, name, usage) {
  return Boolean(resolveScopedValueAt(bindings, name, usage))
}

export function resolveScopedValueAt(bindings, name, usage) {
  const candidates = bindings.get(name) ?? []
  let scope = usage
  while (scope) {
    if (ts.isBlock(scope) || ts.isSourceFile(scope) || ts.isFunctionLike(scope)) {
      const visible = candidates
        .filter((candidate) => sameLexicalScope(candidate.scope, scope))
        .sort((left, right) => right.declaration.pos - left.declaration.pos)
      if (visible[0]) return visible[0]
    }
    scope = scope.parent
  }
  return undefined
}

export function namedFunctionBodies(source) {
  return new Map(
    [...topLevelFunctionDefinitions(source)].map(([name, definition]) => [name, definition.body]),
  )
}

export function namedFunctionParameters(source) {
  return new Map(
    [...topLevelFunctionDefinitions(source)].map(([name, definition]) => [
      name,
      definition.parameters,
    ]),
  )
}

export function enclosingNamedComponent(node) {
  let current = node
  while (current) {
    if ((ts.isFunctionDeclaration(current) || ts.isFunctionExpression(current)) && current.name)
      return current.name.text
    if (
      (ts.isArrowFunction(current) || ts.isFunctionExpression(current)) &&
      ts.isVariableDeclaration(current.parent) &&
      ts.isIdentifier(current.parent.name)
    )
      return current.parent.name.text
    current = current.parent
  }
  return undefined
}
