import { dirname, join, sep } from 'node:path'
import ts from 'typescript'
import {
  cachedScopedValues,
  jsxAttribute,
  resolveScopedValueAt,
} from '../../../scripts/design-system-audit-ast.mjs'
import {
  assertOfficialDesignSystemTag,
  componentAliasTarget,
  namedImports,
  normalized,
  officialDesignSystemBindings,
  portalNames,
  productionSources,
} from './field-layout-source.js'

type Location = 'inside' | 'outside' | 'inherit'
interface InspectorEdge {
  callee?: string
  tag: string
  location: Location
  line: number
  attributes: Record<string, string>
}

interface InspectorGrid {
  location: Location
  line: number
  portal?: number
}

interface InspectorPortal {
  host: string
}

export interface InspectorComponent {
  id: string
  grids: InspectorGrid[]
  edges: InspectorEdge[]
  inspectorRefs: Set<string>
  portals: InspectorPortal[]
  hosts: number
  tabs: number
  hostBindings: Map<string, string>
  refCallbacks: Map<string, string>
}

export function componentIdentity(source: string, component: string): string {
  return `${source}@${component}`
}

function componentFunctionName(node: ts.Node): string | undefined {
  if (ts.isFunctionDeclaration(node) && node.name && /^[A-Z]/.test(node.name.text))
    return node.name.text
  if (
    (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) &&
    ts.isVariableDeclaration(node.parent) &&
    ts.isIdentifier(node.parent.name) &&
    /^[A-Z]/.test(node.parent.name.text)
  )
    return node.parent.name.text
  return undefined
}

function resolveRelativeModule(
  source: string,
  specifier: string,
  knownSources: Set<string>,
): string | undefined {
  if (!specifier.startsWith('.')) return undefined
  const unresolved = join(dirname(source), specifier).split(sep).join('/')
  const base = unresolved.replace(/\.(?:[cm]?[jt]sx?)$/, '')
  return [`${base}.tsx`, `${base}.ts`, `${base}/index.tsx`, `${base}/index.ts`].find((candidate) =>
    knownSources.has(candidate),
  )
}

function jsxExpressionText(attribute: ts.JsxAttribute, sourceFile: ts.SourceFile): string {
  if (!attribute.initializer) return 'true'
  if (ts.isJsxExpression(attribute.initializer) && attribute.initializer.expression)
    return normalized(attribute.initializer.expression.getText(sourceFile))
  return normalized(attribute.initializer.getText(sourceFile))
}

function staticBranches(sourceFile: ts.SourceFile) {
  const localBindings = cachedScopedValues(sourceFile)
  const isAssignmentOperator = (kind: ts.SyntaxKind): boolean =>
    kind >= ts.SyntaxKind.FirstAssignment && kind <= ts.SyntaxKind.LastAssignment
  const isBindingWrite = (identifier: ts.Identifier): boolean => {
    const parent = identifier.parent
    return (
      (ts.isBinaryExpression(parent) &&
        parent.left === identifier &&
        isAssignmentOperator(parent.operatorToken.kind)) ||
      ((ts.isPrefixUnaryExpression(parent) || ts.isPostfixUnaryExpression(parent)) &&
        parent.operand === identifier &&
        (parent.operator === ts.SyntaxKind.PlusPlusToken ||
          parent.operator === ts.SyntaxKind.MinusMinusToken)) ||
      ((ts.isForInStatement(parent) || ts.isForOfStatement(parent)) &&
        parent.initializer === identifier)
    )
  }
  const writtenBindings = new Set<ts.VariableDeclaration>()
  function collectBindingWrites(node: ts.Node): void {
    if (ts.isIdentifier(node) && isBindingWrite(node)) {
      const declaration = resolveScopedValueAt(localBindings, node.text, node)?.declaration
      if (declaration && ts.isVariableDeclaration(declaration)) writtenBindings.add(declaration)
    }
    ts.forEachChild(node, collectBindingWrites)
  }
  collectBindingWrites(sourceFile)
  const staticBooleanAt = (
    node: ts.Node | undefined,
    resolving = new Set<ts.VariableDeclaration>(),
  ): boolean | undefined => {
    if (!node) return undefined
    if (
      ts.isParenthesizedExpression(node) ||
      ts.isAsExpression(node) ||
      ts.isSatisfiesExpression(node) ||
      ts.isTypeAssertionExpression(node) ||
      ts.isNonNullExpression(node)
    )
      return staticBooleanAt(node.expression, resolving)
    if (node.kind === ts.SyntaxKind.TrueKeyword) return true
    if (node.kind === ts.SyntaxKind.FalseKeyword) return false
    if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) {
      const operand = staticBooleanAt(node.operand, resolving)
      return operand === undefined ? undefined : !operand
    }
    if (!ts.isIdentifier(node)) return undefined
    const binding = resolveScopedValueAt(localBindings, node.text, node)
    const declaration = binding?.declaration
    if (
      !declaration ||
      !ts.isVariableDeclaration(declaration) ||
      !declaration.initializer ||
      declaration.pos >= node.pos ||
      !ts.isVariableDeclarationList(declaration.parent) ||
      (declaration.parent.flags & ts.NodeFlags.Const) === 0 ||
      writtenBindings.has(declaration) ||
      resolving.has(declaration)
    )
      return undefined
    const nextResolving = new Set(resolving).add(declaration)
    return staticBooleanAt(declaration.initializer, nextResolving)
  }

  // The portal scan and the render scan must agree about conditional reachability.
  return function visitBranch(node: ts.Node, visit: (child: ts.Node) => void): boolean {
    if (ts.isIfStatement(node) || ts.isConditionalExpression(node)) {
      const test = ts.isIfStatement(node) ? node.expression : node.condition
      const condition = staticBooleanAt(test)
      const otherwise = ts.isIfStatement(node) ? node.elseStatement : node.whenFalse
      if (condition !== false) visit(ts.isIfStatement(node) ? node.thenStatement : node.whenTrue)
      if (condition !== true && otherwise) visit(otherwise)
      return true
    }
    if (ts.isBinaryExpression(node)) {
      const op = node.operatorToken.kind
      if (op === ts.SyntaxKind.AmpersandAmpersandToken || op === ts.SyntaxKind.BarBarToken) {
        visit(node.left)
        const condition = staticBooleanAt(node.left)
        if (condition === undefined || condition === (op === ts.SyntaxKind.AmpersandAmpersandToken))
          visit(node.right)
        return true
      }
    }
    if (ts.isBlock(node)) {
      for (const statement of node.statements) {
        visit(statement)
        if (ts.isReturnStatement(statement) || ts.isThrowStatement(statement)) break
      }
      return true
    }
    return false
  }
}

function stateNames(node: ts.VariableDeclaration) {
  if (
    !ts.isArrayBindingPattern(node.name) ||
    !node.initializer ||
    !ts.isCallExpression(node.initializer) ||
    node.initializer.expression.getText() !== 'useState'
  )
    return
  const [state, setter] = node.name.elements
  if (
    state &&
    setter &&
    ts.isBindingElement(state) &&
    ts.isBindingElement(setter) &&
    ts.isIdentifier(state.name) &&
    ts.isIdentifier(setter.name)
  )
    return { value: state.name.text, setter: setter.name.text }
}

function forwardedSetter(node: ts.VariableDeclaration) {
  if (
    !node.initializer ||
    !ts.isIdentifier(node.name) ||
    !ts.isCallExpression(node.initializer) ||
    node.initializer.expression.getText() !== 'useCallback'
  )
    return
  const callback = node.initializer.arguments[0]
  if (
    !callback ||
    (!ts.isArrowFunction(callback) && !ts.isFunctionExpression(callback)) ||
    callback.parameters.length !== 1
  )
    return
  const parameter = callback.parameters[0]?.name
  if (!parameter || !ts.isIdentifier(parameter)) return
  let body: ts.Expression | undefined
  if (ts.isBlock(callback.body)) {
    const [statement] = callback.body.statements
    if (
      !statement ||
      callback.body.statements.length !== 1 ||
      (!ts.isReturnStatement(statement) && !ts.isExpressionStatement(statement))
    )
      return
    body = statement.expression
  } else body = callback.body
  if (
    !body ||
    !ts.isCallExpression(body) ||
    !ts.isIdentifier(body.expression) ||
    body.arguments.length !== 1
  )
    return
  const arg = body.arguments[0]
  if (arg && ts.isIdentifier(arg) && arg.text === parameter.text)
    return { callback: node.name.text, setter: body.expression.text }
}

// The mutation suite replaces individual files. Imports by name depend only on
// the fixed file list. A default import also depends on the target's export name.
const isolatedComponents = new WeakMap<ts.SourceFile, InspectorComponent[]>()

export function inspectorComponents(overrides: Record<string, string> = {}) {
  const sourceFiles = productionSources(overrides)
  const knownSources = new Set(sourceFiles.keys())
  const componentNodes = new Map<string, Map<string, ts.FunctionLikeDeclaration>>()
  const defaultExports = new Map<string, string>()

  for (const [source, sourceFile] of sourceFiles) {
    const nodes = new Map<string, ts.FunctionLikeDeclaration>()
    function collectTopLevel(node: ts.Node): void {
      const name = componentFunctionName(node)
      if (
        name &&
        (ts.isFunctionDeclaration(node) ||
          ts.isArrowFunction(node) ||
          ts.isFunctionExpression(node))
      )
        nodes.set(name, node)
      if (
        ts.isFunctionDeclaration(node) &&
        node.name &&
        node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.DefaultKeyword)
      )
        defaultExports.set(source, node.name.text)
      if (ts.isExportAssignment(node) && ts.isIdentifier(node.expression))
        defaultExports.set(source, node.expression.text)
    }
    for (const statement of sourceFile.statements) {
      collectTopLevel(statement)
      if (ts.isVariableStatement(statement))
        for (const declaration of statement.declarationList.declarations)
          if (declaration.initializer) collectTopLevel(declaration.initializer)
    }
    componentNodes.set(source, nodes)
  }

  const components = new Map<string, InspectorComponent>()

  for (const [source, sourceFile] of sourceFiles) {
    const cached = isolatedComponents.get(sourceFile)
    if (cached) {
      for (const component of cached) components.set(component.id, component)
      continue
    }
    const localComponents =
      componentNodes.get(source) ?? new Map<string, ts.FunctionLikeDeclaration>()

    const scope = renderScope(sourceFile, localComponents, knownSources, defaultExports)
    const current = [...localComponents].map(([name, node]) => renderComponent(name, node, scope))
    for (const component of current) components.set(component.id, component)
    if (
      !sourceFile.statements.some((node) => ts.isImportDeclaration(node) && node.importClause?.name)
    )
      isolatedComponents.set(sourceFile, current)
  }

  return components
}

function renderScope(
  sourceFile: ts.SourceFile,
  localComponents: Map<string, ts.FunctionLikeDeclaration>,
  knownSources: Set<string>,
  defaultExports: ReadonlyMap<string, string>,
) {
  const source = sourceFile.fileName
  const imports = new Map<string, string>()
  const officialBindings = officialDesignSystemBindings(sourceFile, source)
  const localBindings = cachedScopedValues(sourceFile)

  const visitBranch = staticBranches(sourceFile)
  const ordinaryPortalNames = portalNames(sourceFile)
  for (const statement of sourceFile.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      statement.importClause?.isTypeOnly
    )
      continue
    const targetSource = resolveRelativeModule(source, statement.moduleSpecifier.text, knownSources)
    if (!targetSource || !statement.importClause) continue
    if (statement.importClause.name) {
      const exported = defaultExports.get(targetSource) ?? statement.importClause.name.text
      imports.set(statement.importClause.name.text, componentIdentity(targetSource, exported))
    }
    for (const element of namedImports(statement)) {
      const exported = element.propertyName?.text ?? element.name.text
      imports.set(element.name.text, componentIdentity(targetSource, exported))
    }
  }
  const componentAliasTargets = new Map<ts.Node, string>()
  function collectComponentAliases(node: ts.Node): void {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      ts.isVariableDeclarationList(node.parent) &&
      (node.parent.flags & ts.NodeFlags.Const) !== 0
    ) {
      const target = componentAliasTarget(node.initializer)
      if (target) componentAliasTargets.set(node, target)
    }
    ts.forEachChild(node, collectComponentAliases)
  }
  collectComponentAliases(sourceFile)

  const localComponentDeclarations = new Map<string, ts.Node>(
    [...localComponents].map(([name, node]) => [
      name,
      (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) &&
      ts.isVariableDeclaration(node.parent)
        ? node.parent
        : node,
    ]),
  )
  const resolveComponentReference = (
    name: string,
    usage: ts.Node,
    seen = new Set<string>(),
  ): string | undefined => {
    if (seen.has(name)) return undefined
    const nextSeen = new Set(seen).add(name)
    const localBinding = resolveScopedValueAt(localBindings, name, usage)
    if (localBinding) {
      if (
        (ts.isVariableDeclaration(localBinding.declaration) ||
          ts.isClassDeclaration(localBinding.declaration)) &&
        localBinding.declaration.pos > usage.pos
      )
        return undefined
      const aliasTarget = componentAliasTargets.get(localBinding.declaration)
      if (aliasTarget)
        return resolveComponentReference(aliasTarget, localBinding.declaration, nextSeen)
      if (localComponentDeclarations.get(name) === localBinding.declaration)
        return componentIdentity(source, name)
      return undefined
    }
    return imports.get(name)
  }

  return {
    source,
    sourceFile,
    localBindings,
    officialBindings,
    visitBranch,
    resolveComponentReference,
    ordinaryPortalNames,
  }
}

function renderComponent(
  name: string,
  componentNode: ts.FunctionLikeDeclaration,
  scope: ReturnType<typeof renderScope>,
) {
  const {
    source,
    sourceFile,
    localBindings,
    officialBindings,
    visitBranch,
    resolveComponentReference,
    ordinaryPortalNames,
  } = scope
  const id = componentIdentity(source, name)
  const component: InspectorComponent = {
    id,
    grids: [],
    edges: [],
    inspectorRefs: new Set(),
    portals: [],
    hosts: 0,
    tabs: 0,
    hostBindings: new Map(),
    refCallbacks: new Map(),
  }
  const portalFragments = new Map<ts.Node, number>()
  const portalNodes = new Map<ts.JsxElement, number>()
  const nonPortalUses = new Set<ts.Node>()

  function collectPortalFragments(
    node: ts.Node,
    inPortalChild = false,
    portalIndex?: number,
  ): void {
    if (visitBranch(node, (child) => collectPortalFragments(child, inPortalChild, portalIndex)))
      return
    if (ts.isJsxElement(node)) {
      const tag = node.openingElement.tagName.getText(sourceFile)
      if (tag === 'DsInspectorPortal') {
        const host = jsxAttribute(node.openingElement, 'host')
        const index =
          component.portals.push({
            host: host ? jsxExpressionText(host, sourceFile) : '',
          }) - 1
        portalNodes.set(node, index)
        for (const child of node.children) collectPortalFragments(child, true, index)
        for (const attribute of node.openingElement.attributes.properties)
          collectPortalFragments(attribute, false, undefined)
        return
      }
    }
    if (ts.isIdentifier(node)) {
      const binding = resolveScopedValueAt(localBindings, node.text, node)?.declaration
      if (!binding || !ts.isVariableDeclaration(binding) || binding.name === node) return
      if (!inPortalChild) nonPortalUses.add(binding)
      if (inPortalChild && portalIndex !== undefined) {
        const previous = portalFragments.get(binding)
        portalFragments.set(
          binding,
          previous === undefined || previous === portalIndex ? portalIndex : -1,
        )
      }
    }
    ts.forEachChild(node, (child) => collectPortalFragments(child, inPortalChild, portalIndex))
  }
  collectPortalFragments(componentNode)
  for (const [fragment, portalIndex] of [...portalFragments]) {
    if (nonPortalUses.has(fragment) || portalIndex < 0) portalFragments.delete(fragment)
  }

  function recordOpening(
    opening: ts.JsxOpeningLikeElement,
    location: Location,
    portal?: number,
  ): void {
    assertOfficialDesignSystemTag(opening, sourceFile, source, officialBindings, localBindings)
    const tag = opening.tagName.getText(sourceFile)
    const line = sourceFile.getLineAndCharacterOfPosition(opening.getStart(sourceFile)).line + 1
    if (tag === 'DsInspectorHost') component.hosts += 1
    if (tag === 'DsPropertyGrid') component.grids.push({ location, line, portal })
    if (tag === 'DsInspectorTabs') component.tabs += 1
    if (!/^[A-Z][A-Za-z0-9]*$/.test(tag) || tag.startsWith('Ds')) return
    const attributes = Object.fromEntries(
      opening.attributes.properties
        .filter(ts.isJsxAttribute)
        .map((attribute) => [
          attribute.name.getText(sourceFile),
          jsxExpressionText(attribute, sourceFile),
        ]),
    )
    component.edges.push({
      tag,
      location,
      line,
      attributes,
      callee: resolveComponentReference(tag, opening),
    })
  }

  type RenderContext = { location: Location; portal?: number; slot?: 'items' | 'panel' }
  function visitAttributes(opening: ts.JsxOpeningLikeElement, context: RenderContext) {
    const tag = opening.tagName.getText(sourceFile)
    for (const attribute of opening.attributes.properties) {
      const attr = ts.isJsxAttribute(attribute) ? attribute.name.getText(sourceFile) : undefined
      if (tag === 'DsInspectorTabs' && attr === 'items')
        visit(attribute, { ...context, location: 'inside', slot: 'items' })
      else if (tag === 'DsWorkbench' && attr === 'inspector')
        visit(attribute, { ...context, location: 'inside' })
      else visit(attribute, context)
      if (
        context.slot === 'panel' &&
        attr === 'ref' &&
        /^[a-z][a-z0-9-]*$/.test(tag) &&
        ts.isJsxAttribute(attribute) &&
        attribute.initializer
      )
        component.inspectorRefs.add(jsxExpressionText(attribute, sourceFile))
    }
  }
  function visit(node: ts.Node, context: RenderContext) {
    if (visitBranch(node, (child) => visit(child, context))) return
    const { location, portal, slot } = context
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      ordinaryPortalNames.has(node.expression.text) &&
      !resolveScopedValueAt(localBindings, node.expression.text, node.expression)
    ) {
      for (const argument of node.arguments) visit(argument, { location: 'outside' })
      return
    }
    if (slot === 'items' && ts.isPropertyAssignment(node)) {
      const propertyName =
        ts.isIdentifier(node.name) || ts.isStringLiteral(node.name) ? node.name.text : undefined
      visit(node.initializer, {
        location,
        portal,
        slot: propertyName === 'panel' ? 'panel' : undefined,
      })
      return
    }

    if (ts.isVariableDeclaration(node)) {
      const state = stateNames(node)
      if (state) component.hostBindings.set(state.value, state.setter)
      const forward = forwardedSetter(node)
      if (forward) component.refCallbacks.set(forward.callback, forward.setter)
      const index = portalFragments.get(node)
      if (index !== undefined && node.initializer) {
        visit(node.initializer, { location: 'inside', portal: index })
        return
      }
    }
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const opening = ts.isJsxElement(node) ? node.openingElement : node
      recordOpening(opening, location, portal)
      visitAttributes(opening, context)
      if (ts.isJsxElement(node)) {
        const tag = opening.tagName.getText(sourceFile)
        let children = context
        if (tag === 'DsInspectorPortal')
          children = { location: 'inside', portal: portalNodes.get(node) }
        if (tag === 'DsInspectorHost') children = { location: 'inside', portal }
        for (const child of node.children) visit(child, children)
      }
      return
    }
    ts.forEachChild(node, (child) => visit(child, context))
  }
  visit(componentNode, { location: 'inherit' })
  return component
}
