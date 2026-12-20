import ts from 'typescript'
import {
  cachedScopedAliases,
  cachedScopedFunctions,
  cachedScopedValues,
  resolveScopedConstAliasAt,
  resolveScopedFunctionAt,
  resolveScopedValueAt,
} from './design-system-audit-ast.mjs'
import {
  bindStaticPattern,
  staticBooleanValue,
  staticPrimitiveValue,
  staticUnknown,
  unwrapExpression,
} from './design-system-static-values.mjs'

function switchStart(clauses, value, bindings) {
  if (value === staticUnknown) return undefined
  for (const [index, clause] of clauses.entries()) {
    if (!ts.isCaseClause(clause)) continue
    const label = staticPrimitiveValue(clause.expression, bindings)
    if (label === staticUnknown) return undefined
    if (label === value) return index
  }
  return clauses.findIndex(ts.isDefaultClause)
}

export function reachableRenderFlow(body, initialBindings = new Map(), options = {}) {
  const returns = []
  let completedReturns = 0
  let hasNonRenderExit = false
  const source = options.source
  const scopedFunctions =
    options.scopedFunctions ?? (source ? cachedScopedFunctions(source) : new Map())
  const scopedAliases = options.scopedAliases ?? (source ? cachedScopedAliases(source) : new Map())
  const scopedValues = options.scopedValues ?? (source ? cachedScopedValues(source) : new Map())
  const callableBindings = options.callableBindings ?? new Map()
  const callStack = options.callStack ?? new Set()
  const mutatedBindings = new Set()
  const visitStatements = (statements, inheritedBindings) => {
    const bindings = new Map(inheritedBindings)
    let canContinue = true
    for (const statement of statements) {
      if (!canContinue) break
      canContinue = visitStatement(statement, bindings)
    }
    return canContinue
  }
  const bindingRoot = (expression) => {
    let current = unwrapExpression(expression)
    while (
      current &&
      (ts.isPropertyAccessExpression(current) || ts.isElementAccessExpression(current))
    )
      current = unwrapExpression(current.expression)
    return current && ts.isIdentifier(current) ? current.text : undefined
  }
  const hasReachableLoopBreak = (statement, bindings) => {
    if (ts.isBreakStatement(statement)) return !statement.label
    if (ts.isBlock(statement))
      return statement.statements.some((child) => hasReachableLoopBreak(child, bindings))
    if (ts.isIfStatement(statement)) {
      const condition = staticBooleanValue(statement.expression, bindings)
      if (condition === true) return hasReachableLoopBreak(statement.thenStatement, bindings)
      if (condition === false)
        return statement.elseStatement
          ? hasReachableLoopBreak(statement.elseStatement, bindings)
          : false
      return (
        hasReachableLoopBreak(statement.thenStatement, bindings) ||
        (statement.elseStatement ? hasReachableLoopBreak(statement.elseStatement, bindings) : false)
      )
    }
    if (ts.isTryStatement(statement))
      return (
        hasReachableLoopBreak(statement.tryBlock, bindings) ||
        (statement.catchClause
          ? hasReachableLoopBreak(statement.catchClause.block, bindings)
          : false) ||
        (statement.finallyBlock ? hasReachableLoopBreak(statement.finallyBlock, bindings) : false)
      )
    return false
  }
  const invalidateBinding = (name, bindings) => {
    const invalid = new Set()
    let current = name
    while (current && !invalid.has(current)) {
      invalid.add(current)
      const initializer = unwrapExpression(bindings.get(current))
      current = initializer && ts.isIdentifier(initializer) ? initializer.text : undefined
    }
    for (const candidate of invalid) {
      mutatedBindings.add(candidate)
      bindings.delete(candidate)
      for (const key of bindings.keys()) if (key.startsWith(`${candidate}.`)) bindings.delete(key)
    }
  }
  const forgetAssignedBinding = (expression, bindings) => {
    const current = unwrapExpression(expression)
    if (!current) return
    if (
      ts.isBinaryExpression(current) &&
      current.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
      current.operatorToken.kind <= ts.SyntaxKind.LastAssignment
    )
      invalidateBinding(bindingRoot(current.left), bindings)
    if (
      (ts.isPrefixUnaryExpression(current) || ts.isPostfixUnaryExpression(current)) &&
      [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(current.operator) &&
      bindingRoot(current.operand)
    )
      invalidateBinding(bindingRoot(current.operand), bindings)
    if (ts.isDeleteExpression(current)) invalidateBinding(bindingRoot(current.expression), bindings)
    if (
      ts.isCallExpression(current) &&
      ts.isPropertyAccessExpression(current.expression) &&
      [
        'add',
        'clear',
        'copyWithin',
        'delete',
        'fill',
        'pop',
        'push',
        'reverse',
        'set',
        'shift',
        'sort',
        'splice',
        'unshift',
      ].includes(current.expression.name.text)
    )
      invalidateBinding(bindingRoot(current.expression.expression), bindings)
    if (!ts.isFunctionLike(current))
      ts.forEachChild(current, (child) => forgetAssignedBinding(child, bindings))
  }
  const executeReachableCalls = (expression, bindings) => {
    if (!source) return true
    const current = unwrapExpression(expression)
    if (!current || ts.isFunctionLike(current)) return true
    if (ts.isConditionalExpression(current)) {
      if (!executeReachableCalls(current.condition, bindings)) return false
      const condition = staticBooleanValue(current.condition, bindings)
      if (condition === true) return executeReachableCalls(current.whenTrue, bindings)
      if (condition === false) return executeReachableCalls(current.whenFalse, bindings)
      const whenTrueContinues = executeReachableCalls(current.whenTrue, bindings)
      const whenFalseContinues = executeReachableCalls(current.whenFalse, bindings)
      return whenTrueContinues || whenFalseContinues
    }
    if (ts.isBinaryExpression(current)) {
      if (!executeReachableCalls(current.left, bindings)) return false
      if (current.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
        const left = staticBooleanValue(current.left, bindings)
        if (left === false) return true
        const rightContinues = executeReachableCalls(current.right, bindings)
        return left === true ? rightContinues : true
      }
      if (current.operatorToken.kind === ts.SyntaxKind.BarBarToken) {
        const left = staticBooleanValue(current.left, bindings)
        if (left === true) return true
        const rightContinues = executeReachableCalls(current.right, bindings)
        return left === false ? rightContinues : true
      }
      if (current.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken) {
        const left = staticPrimitiveValue(current.left, bindings)
        if (left !== staticUnknown && left !== null && left !== undefined) return true
        const rightContinues = executeReachableCalls(current.right, bindings)
        return left === null || left === undefined ? rightContinues : true
      }
      return executeReachableCalls(current.right, bindings)
    }
    if (ts.isCallExpression(current)) {
      if (!executeReachableCalls(current.expression, bindings)) return false
      for (const argument of current.arguments)
        if (!executeReachableCalls(argument, bindings)) return false
      const directCallee = unwrapExpression(current.expression)
      let definition =
        directCallee && (ts.isArrowFunction(directCallee) || ts.isFunctionExpression(directCallee))
          ? {
              body: directCallee.body,
              parameters: directCallee.parameters,
              declaration: directCallee,
            }
          : undefined
      if (ts.isIdentifier(current.expression)) {
        let calledName = current.expression.text
        let resolutionSite = current
        const seenAliases = new Set()
        while (!seenAliases.has(calledName)) {
          seenAliases.add(calledName)
          const visibleValue = resolveScopedValueAt(scopedValues, calledName, resolutionSite)
          const callable = visibleValue
            ? unwrapExpression(callableBindings.get(visibleValue.declaration))
            : undefined
          if (callable) {
            if (ts.isIdentifier(callable)) {
              calledName = callable.text
              resolutionSite = callable
              continue
            }
            if (ts.isArrowFunction(callable) || ts.isFunctionExpression(callable)) {
              definition = {
                body: callable.body,
                parameters: callable.parameters,
                declaration: callable,
              }
              break
            }
          }
          const scopedDefinition = resolveScopedFunctionAt(
            scopedFunctions,
            calledName,
            resolutionSite,
          )
          if (
            scopedDefinition &&
            (!visibleValue || visibleValue.declaration === scopedDefinition.declaration)
          ) {
            definition = scopedDefinition
            break
          }
          const alias = resolveScopedConstAliasAt(scopedAliases, calledName, resolutionSite)
          if (!alias || (visibleValue && visibleValue.declaration !== alias.declaration)) break
          calledName = alias.target
          resolutionSite = alias.declaration
        }
      }
      const identity = definition
        ? `${definition.declaration.pos}:${definition.declaration.end}`
        : undefined
      if (definition && identity && !callStack.has(identity)) {
        const helperBindings = new Map(bindings)
        const helperCallableBindings = new Map(callableBindings)
        for (const [index, parameter] of definition.parameters.entries())
          if (ts.isIdentifier(parameter.name)) {
            const argument = current.arguments[index]
            if (argument) {
              helperBindings.set(parameter.name.text, argument)
              helperCallableBindings.set(parameter, argument)
            } else if (parameter.initializer) {
              helperBindings.set(parameter.name.text, parameter.initializer)
              helperCallableBindings.set(parameter, parameter.initializer)
            }
          }
        const helperFlow = reachableRenderFlow(definition.body, helperBindings, {
          source,
          scopedFunctions,
          scopedAliases,
          scopedValues,
          callableBindings: helperCallableBindings,
          callStack: new Set(callStack).add(identity),
        })
        for (const name of helperFlow.mutatedBindings) invalidateBinding(name, bindings)
        if (helperFlow.hasNonRenderExit) hasNonRenderExit = true
        return helperFlow.canContinue || helperFlow.completedReturns > 0
      }
      return true
    }
    let canContinue = true
    ts.forEachChild(current, (child) => {
      if (canContinue) canContinue = executeReachableCalls(child, bindings)
    })
    return canContinue
  }
  const visitStatement = (statement, bindings) => {
    const canContinue = visitStatementBody(statement, bindings)
    if (canContinue)
      for (const name of mutatedBindings) if (bindings.has(name)) invalidateBinding(name, bindings)
    return canContinue
  }
  const visitStatementBody = (statement, bindings) => {
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (declaration.initializer && !executeReachableCalls(declaration.initializer, bindings))
          return false
        if (declaration.initializer && (statement.declarationList.flags & ts.NodeFlags.Const) !== 0)
          bindStaticPattern(declaration.name, declaration.initializer, bindings)
      }
      return true
    }
    if (ts.isExpressionStatement(statement)) {
      const callsContinue = executeReachableCalls(statement.expression, bindings)
      forgetAssignedBinding(statement.expression, bindings)
      return callsContinue
    }
    if (ts.isReturnStatement(statement)) {
      if (statement.expression) {
        if (!executeReachableCalls(statement.expression, bindings)) return false
        returns.push({ expression: statement.expression, bindings: new Map(bindings) })
      }
      completedReturns += 1
      return false
    }
    if (ts.isThrowStatement(statement)) {
      if (statement.expression && !executeReachableCalls(statement.expression, bindings))
        return false
      hasNonRenderExit = true
      return false
    }
    if (ts.isBlock(statement)) return visitStatements(statement.statements, bindings)
    if (ts.isIfStatement(statement)) {
      if (!executeReachableCalls(statement.expression, bindings)) return false
      const condition = staticBooleanValue(statement.expression, bindings)
      if (condition === true) return visitStatement(statement.thenStatement, new Map(bindings))
      if (condition === false)
        return statement.elseStatement
          ? visitStatement(statement.elseStatement, new Map(bindings))
          : true
      const thenContinues = visitStatement(statement.thenStatement, new Map(bindings))
      const elseContinues = statement.elseStatement
        ? visitStatement(statement.elseStatement, new Map(bindings))
        : true
      return thenContinues || elseContinues
    }
    if (ts.isSwitchStatement(statement)) {
      if (!executeReachableCalls(statement.expression, bindings)) return false
      const discriminant = staticPrimitiveValue(statement.expression, bindings)
      const knownStart = switchStart(statement.caseBlock.clauses, discriminant, bindings)
      if (knownStart !== undefined) {
        if (knownStart < 0) return true
        const switchBindings = new Map(bindings)
        for (const clause of statement.caseBlock.clauses.slice(knownStart))
          for (const child of clause.statements) {
            if (ts.isBreakStatement(child) && !child.label) return true
            if (!visitStatement(child, switchBindings)) return false
          }
        return true
      }
      const clauses = statement.caseBlock.clauses
      let canContinue = !clauses.some(ts.isDefaultClause)
      const pathStarts = new Set()
      for (const [start] of clauses.entries()) {
        let firstExecutable = start
        while (firstExecutable < clauses.length && clauses[firstExecutable].statements.length === 0)
          firstExecutable += 1
        pathStarts.add(firstExecutable)
      }
      for (const start of pathStarts) {
        if (start === clauses.length) {
          canContinue = true
          continue
        }
        const switchBindings = new Map(bindings)
        let pathContinues = true
        for (const clause of clauses.slice(start)) {
          for (const child of clause.statements) {
            if (ts.isBreakStatement(child) && !child.label) {
              pathContinues = true
              break
            }
            if (!visitStatement(child, switchBindings)) {
              pathContinues = false
              break
            }
          }
          if (
            !pathContinues ||
            clause.statements.some((child) => ts.isBreakStatement(child) && !child.label)
          )
            break
        }
        canContinue ||= pathContinues
      }
      return canContinue
    }
    if (ts.isTryStatement(statement)) {
      const beforeTry = returns.length
      const beforeCompletions = completedReturns
      const tryContinues = visitStatement(statement.tryBlock, new Map(bindings))
      const catchContinues = statement.catchClause
        ? visitStatement(statement.catchClause.block, new Map(bindings))
        : false
      const beforeFinally = returns.length
      const beforeFinalCompletions = completedReturns
      const finallyContinues = statement.finallyBlock
        ? visitStatement(statement.finallyBlock, new Map(bindings))
        : true
      if (!finallyContinues) {
        // A non-continuing finally overrides every return from try and catch.
        returns.splice(beforeTry, beforeFinally - beforeTry)
        completedReturns -= beforeFinalCompletions - beforeCompletions
      }
      return finallyContinues && (tryContinues || catchContinues)
    }
    if (
      ts.isWhileStatement(statement) ||
      ts.isDoStatement(statement) ||
      ts.isForStatement(statement) ||
      ts.isForInStatement(statement) ||
      ts.isForOfStatement(statement)
    ) {
      const postTest = ts.isDoStatement(statement)
      const condition = ts.isForStatement(statement) ? statement.condition : statement.expression
      const collection = ts.isForInStatement(statement) || ts.isForOfStatement(statement)
      if (
        ts.isForStatement(statement) &&
        statement.initializer &&
        !executeReachableCalls(statement.initializer, bindings)
      )
        return false
      if (!postTest && condition && !executeReachableCalls(condition, bindings)) return false
      const loopCondition = collection
        ? undefined
        : condition
          ? staticBooleanValue(condition, bindings)
          : true
      if (!postTest && loopCondition === false) return true
      const bodyContinues = visitStatement(statement.statement, new Map(bindings))
      if (collection || hasReachableLoopBreak(statement.statement, bindings)) return true
      if (!bodyContinues) return !postTest && loopCondition !== true
      if (postTest && !executeReachableCalls(condition, bindings)) return false
      if (loopCondition !== false) hasNonRenderExit = true
      return loopCondition !== true
    }
    if (ts.isLabeledStatement(statement) || ts.isWithStatement(statement))
      return visitStatement(statement.statement, new Map(bindings))
    return true
  }
  const canContinue = ts.isBlock(body)
    ? visitStatements(body.statements, initialBindings)
    : ts.isStatement(body)
      ? visitStatement(body, new Map(initialBindings))
      : (() => {
          if (!executeReachableCalls(body, new Map(initialBindings))) return false
          returns.push({ expression: body, bindings: new Map(initialBindings) })
          completedReturns += 1
          return false
        })()
  return {
    returns,
    expressions: returns.map((entry) => entry.expression),
    completedReturns,
    canContinue,
    hasNonRenderExit,
    mutatedBindings,
  }
}
