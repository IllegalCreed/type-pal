import ts from 'typescript'

export function unwrapExpression(expression) {
  let current = expression
  while (
    current &&
    (ts.isAsExpression(current) ||
      ts.isSatisfiesExpression(current) ||
      ts.isParenthesizedExpression(current))
  )
    current = current.expression
  return current
}

export const staticUnknown = Symbol('static-unknown')
export const staticUndefinedExpression = ts.factory.createIdentifier('undefined')

function staticAccessPath(expression) {
  const current = unwrapExpression(expression)
  if (!current) return undefined
  if (ts.isIdentifier(current)) return current.text
  if (ts.isPropertyAccessExpression(current)) {
    const base = staticAccessPath(current.expression)
    return base ? `${base}.${current.name.text}` : undefined
  }
  if (ts.isElementAccessExpression(current)) {
    const base = staticAccessPath(current.expression)
    const argument = unwrapExpression(current.argumentExpression)
    return base && argument && (ts.isStringLiteral(argument) || ts.isNumericLiteral(argument))
      ? `${base}.${argument.text}`
      : undefined
  }
  return undefined
}

// Omitting a property in a later spread keeps the previous value.
// Writing an explicit undefined replaces it. An unresolved spread can do either.
const missing = { known: true, absent: true, expression: staticUndefinedExpression }
const unknown = { known: false }

function staticObjectMember(object, key, bindings, resolving) {
  for (const property of [...object.properties].reverse()) {
    if (ts.isSpreadAssignment(property)) {
      const member = staticMemberExpression(property.expression, key, bindings, resolving)
      if (!member.absent) return member
      continue
    }
    const name = unwrapExpression(property.name)
    if (!name) return unknown
    let text
    if (ts.isComputedPropertyName(name)) {
      const value = staticPrimitiveValue(name.expression, bindings, resolving)
      if (value === staticUnknown) return unknown
      text = String(value)
    } else text = name.text
    if (text !== key) continue
    if (ts.isPropertyAssignment(property)) return { known: true, expression: property.initializer }
    if (ts.isShorthandPropertyAssignment(property))
      return { known: true, expression: property.name }
    return unknown
  }
  return missing
}

export function staticMemberExpression(baseExpression, key, bindings, resolving = new Set()) {
  const path = staticAccessPath(baseExpression)
  const directKey = path ? `${path}.${key}` : undefined
  if (directKey && bindings?.has(directKey))
    return { known: true, expression: bindings.get(directKey), bindingKey: directKey }

  let base = unwrapExpression(baseExpression)
  if (path && bindings?.has(path)) {
    if (resolving.has(path)) return unknown
    resolving = new Set([...resolving, path])
    base = unwrapExpression(bindings.get(path))
  }
  if (base && ts.isObjectLiteralExpression(base))
    return staticObjectMember(base, key, bindings, resolving)
  if (base && ts.isArrayLiteralExpression(base) && /^(?:0|[1-9]\d*)$/.test(key)) {
    const index = Number(key)
    if (base.elements.some((element, i) => i <= index && ts.isSpreadElement(element)))
      return unknown
    const element = base.elements[index]
    return element && !ts.isOmittedExpression(element)
      ? { known: true, expression: element }
      : missing
  }
  return unknown
}

export function bindStaticPattern(pattern, initializer, bindings) {
  if (ts.isIdentifier(pattern)) {
    bindings.set(pattern.text, initializer)
    return
  }
  if (!ts.isObjectBindingPattern(pattern)) return
  for (const element of pattern.elements) {
    if (element.dotDotDotToken) continue
    const sourceName =
      element.propertyName?.getText() ??
      (ts.isIdentifier(element.name) ? element.name.text : undefined)
    if (!sourceName) continue
    const member = staticMemberExpression(initializer, sourceName, bindings)
    if (!member.known) continue
    let value = member.expression ?? staticUndefinedExpression
    if (element.initializer && staticPrimitiveValue(value, bindings) === undefined)
      value = element.initializer
    bindStaticPattern(element.name, value, bindings)
  }
}

export function staticPrimitiveValue(expression, bindings, resolving = new Set()) {
  const current = unwrapExpression(expression)
  if (!current) return staticUnknown
  if (ts.isPropertyAccessExpression(current) || ts.isElementAccessExpression(current)) {
    const base = unwrapExpression(current.expression)
    if (current.questionDotToken) {
      const baseValue = staticPrimitiveValue(base, bindings, resolving)
      if (baseValue === null || baseValue === undefined) return undefined
    }
    const key = ts.isPropertyAccessExpression(current)
      ? current.name.text
      : staticPrimitiveValue(current.argumentExpression, bindings, resolving)
    if (key === staticUnknown) return staticUnknown
    const member = staticMemberExpression(base, String(key), bindings, resolving)
    if (!member.known || (member.absent && Object.hasOwn(Object.prototype, String(key))))
      return staticUnknown
    const identity = member.bindingKey ?? current
    if (resolving.has(identity)) return staticUnknown
    return staticPrimitiveValue(member.expression, bindings, new Set([...resolving, identity]))
  }
  if (ts.isIdentifier(current) && bindings?.has(current.text)) {
    if (resolving.has(current.text)) return staticUnknown
    resolving.add(current.text)
    const value = staticPrimitiveValue(bindings.get(current.text), bindings, resolving)
    resolving.delete(current.text)
    return value
  }
  if (ts.isIdentifier(current) && current.text === 'undefined') return undefined
  if (current.kind === ts.SyntaxKind.TrueKeyword) return true
  if (current.kind === ts.SyntaxKind.FalseKeyword) return false
  if (current.kind === ts.SyntaxKind.NullKeyword) return null
  if (ts.isNumericLiteral(current)) return Number(current.text)
  if (ts.isStringLiteral(current) || ts.isNoSubstitutionTemplateLiteral(current))
    return current.text
  if (ts.isTemplateExpression(current)) {
    let value = current.head.text
    for (const span of current.templateSpans) {
      const expressionValue = staticPrimitiveValue(span.expression, bindings, resolving)
      if (expressionValue === staticUnknown) return staticUnknown
      value += String(expressionValue) + span.literal.text
    }
    return value
  }
  if (ts.isPrefixUnaryExpression(current) && current.operator === ts.SyntaxKind.ExclamationToken) {
    const operand = staticPrimitiveValue(current.operand, bindings, resolving)
    return operand === staticUnknown ? staticUnknown : !operand
  }
  if (ts.isConditionalExpression(current)) {
    const condition = staticBooleanValue(current.condition, bindings, resolving)
    if (condition === true) return staticPrimitiveValue(current.whenTrue, bindings, resolving)
    if (condition === false) return staticPrimitiveValue(current.whenFalse, bindings, resolving)
    return staticUnknown
  }
  return ts.isBinaryExpression(current)
    ? staticBinaryValue(current, bindings, resolving)
    : staticUnknown
}

// The evaluator only returns primitive values. Numeric conversion applies to
// loose equality across number, boolean and string types, never to null.
function equalPrimitives(left, right, strict) {
  if (strict || typeof left === typeof right) return left === right
  const leftNull = left === null || left === undefined
  const rightNull = right === null || right === undefined
  if (leftNull || rightNull) return leftNull && rightNull
  return Number(left) === Number(right)
}

function staticBinaryValue(current, bindings, resolving) {
  const left = staticPrimitiveValue(current.left, bindings, resolving)
  if (left === staticUnknown) return staticUnknown
  const op = current.operatorToken.kind
  if (op === ts.SyntaxKind.AmpersandAmpersandToken && !left) return left
  if (op === ts.SyntaxKind.BarBarToken && left) return left
  if (op === ts.SyntaxKind.QuestionQuestionToken && left !== null && left !== undefined) return left
  const right = staticPrimitiveValue(current.right, bindings, resolving)
  if (right === staticUnknown) return staticUnknown
  switch (op) {
    case ts.SyntaxKind.AmpersandAmpersandToken:
    case ts.SyntaxKind.BarBarToken:
    case ts.SyntaxKind.QuestionQuestionToken:
      return right
    case ts.SyntaxKind.PlusToken:
      return typeof left === 'string' || typeof right === 'string'
        ? String(left) + String(right)
        : Number(left) + Number(right)
    case ts.SyntaxKind.EqualsEqualsEqualsToken:
      return equalPrimitives(left, right, true)
    case ts.SyntaxKind.EqualsEqualsToken:
      return equalPrimitives(left, right, false)
    case ts.SyntaxKind.ExclamationEqualsEqualsToken:
      return !equalPrimitives(left, right, true)
    case ts.SyntaxKind.ExclamationEqualsToken:
      return !equalPrimitives(left, right, false)
    default:
      return staticUnknown
  }
}

export function staticBooleanValue(expression, bindings, resolving = new Set()) {
  const value = staticPrimitiveValue(expression, bindings, resolving)
  return value === staticUnknown ? undefined : Boolean(value)
}
