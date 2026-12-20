import { readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import {
  hasCanonicalNamedImport,
  hasVisibleLocalBinding,
  namedFunctionBodies,
  resolveScopedFunctionAt,
  resolveScopedValueAt,
  scopedFunctionDefinitions,
  scopedValueBindings,
  topLevelFunctionDefinitions,
} from './design-system-audit-ast.mjs'
import { reachableRenderFlow } from './design-system-render-flow.mjs'
import { unwrapExpression } from './design-system-static-values.mjs'

const uiRoot = fileURLToPath(new URL('../src/ui', import.meta.url))
const navigationPath = join(uiRoot, 'editor-navigation.ts')
const dataModePath = join(uiRoot, 'DataMode.tsx')
const appPath = join(uiRoot, 'App.tsx')
function objectProperty(object, name) {
  return object.properties.find(
    (property) =>
      ts.isPropertyAssignment(property) &&
      ((ts.isIdentifier(property.name) && property.name.text === name) ||
        (ts.isStringLiteral(property.name) && property.name.text === name)),
  )
}

function stringProperty(object, name) {
  const value = unwrapExpression(objectProperty(object, name)?.initializer)
  return value && ts.isStringLiteral(value) ? value.text : undefined
}

function registeredSubpages(sourceOverride) {
  const source = ts.createSourceFile(
    navigationPath,
    sourceOverride ?? readFileSync(navigationPath, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  )
  const declarations = source.statements.flatMap((statement) => {
    if (
      !ts.isVariableStatement(statement) ||
      !statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)
    )
      return []
    return statement.declarationList.declarations.filter(
      (declaration) =>
        ts.isIdentifier(declaration.name) && declaration.name.text === 'EDITOR_MODULES',
    )
  })
  if (declarations.length !== 1)
    throw new Error('editor-navigation.ts must expose one top-level exported EDITOR_MODULES')
  const modules = unwrapExpression(declarations[0].initializer)
  if (!modules || !ts.isArrayLiteralExpression(modules))
    throw new Error('editor-navigation.ts must expose EDITOR_MODULES as an array literal')
  return modules.elements.flatMap((moduleNode) => {
    const module = unwrapExpression(moduleNode)
    if (!module || !ts.isObjectLiteralExpression(module)) return []
    const moduleId = stringProperty(module, 'id')
    const subpages = unwrapExpression(objectProperty(module, 'subpages')?.initializer)
    if (!moduleId || !subpages || !ts.isArrayLiteralExpression(subpages)) return []
    return subpages.elements.flatMap((subpageNode) => {
      const subpage = unwrapExpression(subpageNode)
      if (!subpage || !ts.isObjectLiteralExpression(subpage)) return []
      const id = stringProperty(subpage, 'id')
      if (!id) return []
      return [
        {
          registry: `${moduleId}/${id}`,
          kind: stringProperty(subpage, 'kind'),
          dataPage: stringProperty(subpage, 'dataPage'),
          projectPage: stringProperty(subpage, 'projectPage'),
        },
      ]
    })
  })
}

function directConstDeclaration(body, predicate) {
  if (!body || !ts.isBlock(body)) return undefined
  for (const statement of body.statements) {
    if (
      !ts.isVariableStatement(statement) ||
      (statement.declarationList.flags & ts.NodeFlags.Const) === 0
    )
      continue
    for (const declaration of statement.declarationList.declarations)
      if (predicate(declaration)) return declaration
  }
  return undefined
}

function objectBindingOwnsName(pattern, name) {
  return pattern.elements.some(
    (element) =>
      !element.dotDotDotToken &&
      ts.isIdentifier(element.name) &&
      element.name.text === name &&
      (!element.propertyName || element.propertyName.getText() === name),
  )
}

function objectBindingMapsName(pattern, propertyName, localName) {
  return pattern.elements.some(
    (element) =>
      !element.dotDotDotToken &&
      ts.isIdentifier(element.name) &&
      element.name.text === localName &&
      (element.propertyName?.getText() ?? element.name.text) === propertyName,
  )
}

function objectBindingOwnsRest(pattern, name) {
  return pattern.elements.some(
    (element) =>
      Boolean(element.dotDotDotToken) &&
      ts.isIdentifier(element.name) &&
      element.name.text === name,
  )
}

function projectPageDispatchRoots(sourceOverride) {
  const sourcePath = 'ProjectWorkbenchTab.tsx'
  const source = ts.createSourceFile(
    sourcePath,
    sourceOverride ?? readFileSync(join(uiRoot, sourcePath), 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const functions = namedFunctionBodies(source)
  const topLevelDefinitions = topLevelFunctionDefinitions(source)
  const scopedDefinitions = scopedFunctionDefinitions(source)
  const body = functions.get('ProjectWorkbenchTab')
  if (!body || !ts.isBlock(body)) throw new Error('ProjectWorkbenchTab must be a named function')
  const roots = new Map()
  const register = (page, tag) => {
    if (roots.has(page))
      throw new Error(`ProjectWorkbenchTab.tsx has multiple top-level routes for ${page}`)
    roots.set(page, tag)
  }
  const returnedTag = (statement) => {
    const expression = ts.isReturnStatement(statement)
      ? unwrapExpression(statement.expression)
      : ts.isBlock(statement)
        ? unwrapExpression(statement.statements.find(ts.isReturnStatement)?.expression)
        : undefined
    if (expression && (ts.isJsxElement(expression) || ts.isJsxSelfClosingElement(expression))) {
      const opening = ts.isJsxElement(expression) ? expression.openingElement : expression
      const tag = opening.tagName.getText(source)
      const canonical = topLevelDefinitions.get(tag)
      const resolved = resolveScopedFunctionAt(scopedDefinitions, tag, opening)
      if (!canonical || !resolved || canonical.declaration !== resolved.declaration)
        throw new Error(
          `ProjectWorkbenchTab.tsx route ${tag} must resolve to its canonical top-level page`,
        )
      return tag
    }
    return undefined
  }
  for (const [index, statement] of body.statements.entries()) {
    if (ts.isIfStatement(statement) && ts.isBinaryExpression(statement.expression)) {
      const { left, right, operatorToken } = statement.expression
      if (
        operatorToken.kind !== ts.SyntaxKind.EqualsEqualsEqualsToken ||
        !ts.isPropertyAccessExpression(left) ||
        left.expression.getText(source) !== 'props' ||
        left.name.text !== 'page' ||
        !ts.isStringLiteral(right) ||
        !ts.isReturnStatement(statement.thenStatement)
      )
        throw new Error('ProjectWorkbenchTab.tsx has non-canonical top-level route control flow')
      const tag = returnedTag(statement.thenStatement)
      if (!tag)
        throw new Error(`ProjectWorkbenchTab.tsx route ${right.text} must directly return JSX`)
      register(right.text, tag)
      continue
    }
    if (ts.isReturnStatement(statement)) {
      const tag = returnedTag(statement)
      if (index !== body.statements.length - 1)
        throw new Error('ProjectWorkbenchTab.tsx fallback return must be the final statement')
      if (!tag)
        throw new Error('ProjectWorkbenchTab.tsx overview fallback must directly return JSX')
      register('overview', tag)
      continue
    }
    throw new Error('ProjectWorkbenchTab.tsx has non-canonical top-level dispatcher statements')
  }
  if (
    JSON.stringify([...roots.keys()]) !==
    JSON.stringify(['entrypoint', 'startup', 'advanced', 'overview'])
  )
    throw new Error(
      'ProjectWorkbenchTab.tsx must expose entrypoint/startup/advanced/overview routes',
    )
  return roots
}

function directWorkspaceKindLiteral(node, source) {
  const expression = unwrapExpression(node)
  if (
    expression &&
    ts.isBinaryExpression(expression) &&
    [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken].includes(
      expression.operatorToken.kind,
    )
  ) {
    if (
      ts.isPropertyAccessExpression(expression.left) &&
      expression.left.getText(source) === 'activeSubpage.kind' &&
      ts.isStringLiteral(expression.right)
    )
      return expression.right.text
    if (
      ts.isPropertyAccessExpression(expression.right) &&
      expression.right.getText(source) === 'activeSubpage.kind' &&
      ts.isStringLiteral(expression.left)
    )
      return expression.left.text
  }
  return undefined
}

function workspaceKindLiteral(node, source) {
  const expression = unwrapExpression(node)
  const direct = expression ? directWorkspaceKindLiteral(expression, source) : undefined
  if (direct) return direct
  if (
    !expression ||
    !ts.isBinaryExpression(expression) ||
    expression.operatorToken.kind !== ts.SyntaxKind.AmpersandAmpersandToken
  )
    return undefined
  const leftKind = directWorkspaceKindLiteral(expression.left, source)
  const rightKind = directWorkspaceKindLiteral(expression.right, source)
  const kind = leftKind ?? rightKind
  const guard = unwrapExpression(leftKind ? expression.right : expression.left)
  if (!kind || (leftKind && rightKind) || !guard) return undefined
  // MapMode requires the current scene. Other predicates could hide a registered workspace.
  if (kind === 'map') return ts.isIdentifier(guard) && guard.text === 'scene' ? kind : undefined
  const requiredGuard =
    kind === 'project'
      ? 'activeSubpage.projectPage'
      : kind === 'data'
        ? 'activeSubpage.dataPage'
        : undefined
  return requiredGuard && guard.getText(source) === requiredGuard ? kind : undefined
}

function returnedJsxOpening(expression) {
  const root = unwrapExpression(expression)
  if (root && ts.isJsxElement(root)) return root.openingElement
  if (root && ts.isJsxSelfClosingElement(root)) return root
  return undefined
}

function hasNonNestedExit(root) {
  if (
    ts.isFunctionDeclaration(root) ||
    ts.isFunctionExpression(root) ||
    ts.isArrowFunction(root) ||
    ts.isMethodDeclaration(root)
  )
    return false
  let found = false
  const visit = (node) => {
    if (found) return
    if (
      node !== root &&
      (ts.isFunctionDeclaration(node) ||
        ts.isFunctionExpression(node) ||
        ts.isArrowFunction(node) ||
        ts.isMethodDeclaration(node))
    )
      return
    if (ts.isReturnStatement(node) || ts.isThrowStatement(node)) {
      found = true
      return
    }
    ts.forEachChild(node, visit)
  }
  visit(root)
  return found
}

function canonicalTopLevelReturnExpression(body, label, allowedExit, source) {
  if (!body || !ts.isBlock(body)) throw new Error(`${label} must use a block body`)
  const last = body.statements.at(-1)
  if (!last || !ts.isReturnStatement(last) || !last.expression)
    throw new Error(`${label} canonical rendered root must be the final top-level return`)
  const prefix = body.statements.slice(0, -1)
  for (const statement of prefix)
    if (hasNonNestedExit(statement) && !allowedExit?.(statement))
      throw new Error(`${label} has a non-continuing path before its canonical rendered root`)
  const prefixFlow = reachableRenderFlow(ts.factory.createBlock(prefix, true), new Map(), {
    source,
  })
  if (!prefixFlow.canContinue || prefixFlow.hasNonRenderExit)
    throw new Error(`${label} has a non-continuing path before its canonical rendered root`)
  return last.expression
}

function jsxCallMetadata(node, source) {
  const attributes = new Map()
  const spreads = []
  for (const property of node.attributes.properties) {
    if (ts.isJsxSpreadAttribute(property)) {
      spreads.push(property.expression.getText(source))
      continue
    }
    const name = property.name.getText(source)
    if (!property.initializer) attributes.set(name, 'true')
    else if (ts.isStringLiteral(property.initializer))
      attributes.set(name, JSON.stringify(property.initializer.text))
    else if (ts.isJsxExpression(property.initializer) && property.initializer.expression)
      attributes.set(name, property.initializer.expression.getText(source))
  }
  return { attributes, spreads }
}

function appWorkspaceDispatchRoots(overrides = {}) {
  const sourcePath = 'App.tsx'
  const source = ts.createSourceFile(
    sourcePath,
    overrides[sourcePath] ?? readFileSync(appPath, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const imports = new Map()
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier))
      continue
    const specifier = statement.moduleSpecifier.text
    if (!specifier.startsWith('./') || !specifier.endsWith('.js')) continue
    const targetSource = `${specifier.slice(2, -3)}.tsx`
    if (!statSync(join(uiRoot, targetSource), { throwIfNoEntry: false })) continue
    for (const element of statement.importClause?.namedBindings?.elements ?? [])
      imports.set(element.name.text, {
        source: targetSource,
        component: element.propertyName?.text ?? element.name.text,
      })
  }
  const functions = namedFunctionBodies(source)
  const body = functions.get('App')
  if (!body) throw new Error('App.tsx must expose named App component')
  const scopedValues = scopedValueBindings(source)
  const activeSubpageDeclaration = directConstDeclaration(
    body,
    (declaration) => ts.isIdentifier(declaration.name) && declaration.name.text === 'activeSubpage',
  )
  const activeSubpageInitializer = unwrapExpression(activeSubpageDeclaration?.initializer)
  if (
    !activeSubpageDeclaration ||
    !activeSubpageInitializer ||
    !ts.isCallExpression(activeSubpageInitializer) ||
    !ts.isIdentifier(activeSubpageInitializer.expression) ||
    activeSubpageInitializer.expression.text !== 'editorSubpage' ||
    activeSubpageInitializer.arguments.length !== 1 ||
    activeSubpageInitializer.arguments[0]?.getText(source) !== 'location' ||
    !hasCanonicalNamedImport(source, 'editorSubpage', 'editorSubpage', './editor-navigation.js') ||
    hasVisibleLocalBinding(scopedValues, 'editorSubpage', activeSubpageInitializer)
  )
    throw new Error('App.tsx activeSubpage must come from canonical editorSubpage(location)')
  const missingTargetDeclaration = directConstDeclaration(
    body,
    (declaration) =>
      ts.isIdentifier(declaration.name) && declaration.name.text === 'objectTargetMissing',
  )
  const missingTargetInitializer = unwrapExpression(missingTargetDeclaration?.initializer)
  if (
    !missingTargetDeclaration ||
    !missingTargetInitializer ||
    !ts.isCallExpression(missingTargetInitializer) ||
    !ts.isIdentifier(missingTargetInitializer.expression) ||
    missingTargetInitializer.expression.text !== 'editorObjectTargetMissing' ||
    missingTargetInitializer.getText(source).replace(/\s+/g, ' ').trim() !==
      'editorObjectTargetMissing(state, location, scriptState?.sharedScripts)' ||
    !hasCanonicalNamedImport(
      source,
      'editorObjectTargetMissing',
      'editorObjectTargetMissing',
      './editor-target.js',
    ) ||
    hasVisibleLocalBinding(scopedValues, 'editorObjectTargetMissing', missingTargetInitializer)
  )
    throw new Error(
      'App.tsx objectTargetMissing must come from canonical editorObjectTargetMissing inputs',
    )
  const appSetupFlow = ts.isBlock(body)
    ? reachableRenderFlow(ts.factory.createBlock(body.statements.slice(0, -1), true), new Map(), {
        source,
      })
    : undefined
  if (
    appSetupFlow &&
    ['activeSubpage', 'objectTargetMissing', 'scene'].some((name) =>
      appSetupFlow.mutatedBindings.has(name),
    )
  )
    throw new Error('App.tsx must not mutate workspace route discriminators')
  const returned = canonicalTopLevelReturnExpression(
    body,
    'App.tsx',
    (statement) => {
      if (
        !ts.isIfStatement(statement) ||
        statement.elseStatement ||
        statement.expression.getText(source).replace(/\s+/g, ' ') !==
          "!scene && activeSubpage.kind !== 'project' && activeSubpage.kind !== 'initial-state'" ||
        !ts.isBlock(statement.thenStatement)
      )
        return false
      const branchStatements = statement.thenStatement.statements
      const branchReturn = branchStatements.at(-1)
      if (
        !branchReturn ||
        !ts.isReturnStatement(branchReturn) ||
        !returnedJsxOpening(branchReturn.expression)
      )
        return false
      return !branchStatements.slice(0, -1).some(hasNonNestedExit)
    },
    source,
  )
  const renderedRoot = unwrapExpression(returned)
  if (!renderedRoot || !ts.isJsxElement(renderedRoot))
    throw new Error('App.tsx rendered workspace root must be a JSX element')
  const bodySections = renderedRoot.children.filter((node) => {
    if (!ts.isJsxElement(node) || node.openingElement.tagName.getText(source) !== 'section')
      return false
    return jsxCallMetadata(node.openingElement, source).attributes.get('ref') === 'bodyRef'
  })
  if (bodySections.length !== 1)
    throw new Error(
      `App.tsx must render exactly one bodyRef workspace section; received ${bodySections.length}`,
    )
  const routeExpressions = bodySections[0].children
    .filter(ts.isJsxExpression)
    .map((child) => unwrapExpression(child.expression))
    .filter(
      (expression) =>
        expression &&
        ts.isConditionalExpression(expression) &&
        expression.condition.getText(source) === 'objectTargetMissing',
    )
  if (routeExpressions.length !== 1)
    throw new Error('App.tsx bodyRef section must contain one direct workspace route expression')
  const missingTargetGuard = routeExpressions[0]
  const candidateRoots = new Map()
  let current = unwrapExpression(missingTargetGuard.whenFalse)
  const routedKinds = []
  while (current && ts.isConditionalExpression(current)) {
    const kind = workspaceKindLiteral(current.condition, source)
    const opening = kind ? returnedJsxOpening(current.whenTrue) : undefined
    const tag = opening?.tagName.getText(source)
    const imported =
      tag && opening && !hasVisibleLocalBinding(scopedValues, tag, opening)
        ? imports.get(tag)
        : undefined
    if (!kind || !opening || !imported) break
    routedKinds.push(kind)
    candidateRoots.set(kind, { ...imported, routeCall: jsxCallMetadata(opening, source) })
    current = unwrapExpression(current.whenFalse)
  }
  if (
    JSON.stringify(routedKinds) !==
    JSON.stringify(['initial-state', 'simulator', 'map', 'actor', 'project', 'data'])
  )
    throw new Error(
      'App.tsx has no canonical initial-state/simulator/map/actor/project/data route chain',
    )
  const initialState = candidateRoots.get('initial-state')
  if (
    initialState.source !== 'InitialStateWorkspace.tsx' ||
    initialState.component !== 'InitialStateWorkspace'
  )
    throw new Error('App.tsx initial-state must render the canonical InitialStateWorkspace')
  const simulator = candidateRoots.get('simulator')
  if (
    simulator.source !== 'BattleSimulatorWorkbench.tsx' ||
    simulator.component !== 'BattleSimulatorWorkbench'
  )
    throw new Error('App.tsx simulator must render the canonical BattleSimulatorWorkbench')
  if (
    simulator.routeCall.attributes.get('directory') !==
    "location.subpage as 'plans' | 'allies' | 'enemies' | 'bags'"
  )
    throw new Error('App.tsx simulator must forward the current directory')
  const routedChain = { roots: candidateRoots, sceneExpression: current }
  const roots = routedChain.roots
  roots.set('scene', {
    source: sourcePath,
    component: 'App',
    initialNode: routedChain.sceneExpression,
  })
  return roots
}

function directImportedRenderTargets(root, overrides = {}) {
  const content = overrides[root.source] ?? readFileSync(join(uiRoot, root.source), 'utf8')
  const source = ts.createSourceFile(
    root.source,
    content,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const imports = new Map()
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier))
      continue
    const specifier = statement.moduleSpecifier.text
    if (!specifier.startsWith('./') || !specifier.endsWith('.js')) continue
    const targetSource = join(dirname(root.source), `${specifier.slice(2, -3)}.tsx`)
    if (!statSync(join(uiRoot, targetSource), { throwIfNoEntry: false })) continue
    if (statement.importClause?.name)
      imports.set(statement.importClause.name.text, {
        source: targetSource,
        component: 'default',
      })
    for (const element of statement.importClause?.namedBindings?.elements ?? [])
      imports.set(element.name.text, {
        source: targetSource,
        component: element.propertyName?.text ?? element.name.text,
      })
  }
  const definition = topLevelFunctionDefinitions(source).get(root.component)
  const body = definition?.body
  if (!body) throw new Error(`${root.source} has no named component ${root.component}`)
  const scopedValues = scopedValueBindings(source)
  const routeBindingName =
    root.component === 'ConnectedProjectWorkbench'
      ? 'page'
      : root.component === 'ConnectedDataMode'
        ? 'tab'
        : undefined
  const propsDeclaration = directConstDeclaration(
    body,
    (declaration) =>
      ts.isObjectBindingPattern(declaration.name) &&
      declaration.initializer?.getText(source) === 'props' &&
      objectBindingOwnsRest(declaration.name, 'staticProps') &&
      (!routeBindingName || objectBindingOwnsName(declaration.name, routeBindingName)),
  )
  if (
    !definition.parameters[0] ||
    !ts.isIdentifier(definition.parameters[0].name) ||
    definition.parameters[0].name.text !== 'props' ||
    !propsDeclaration
  )
    throw new Error(
      `${root.source}@${root.component} must derive staticProps${routeBindingName ? ` and ${routeBindingName}` : ''} from one canonical props destructure`,
    )
  const connectorSetupFlow = ts.isBlock(body)
    ? reachableRenderFlow(ts.factory.createBlock(body.statements.slice(0, -1), true), new Map(), {
        source,
      })
    : undefined
  if (
    connectorSetupFlow &&
    ['page', 'props', 'spriteDomain', 'tab'].some((name) =>
      connectorSetupFlow.mutatedBindings.has(name),
    )
  )
    throw new Error(`${root.source}@${root.component} mutates a forwarded route discriminator`)
  const targets = new Map()
  const returned = canonicalTopLevelReturnExpression(
    body,
    `${root.source}@${root.component}`,
    undefined,
    source,
  )
  const opening = returnedJsxOpening(returned)
  const tag = opening?.tagName.getText(source)
  const imported =
    opening && tag && !hasVisibleLocalBinding(scopedValues, tag, opening)
      ? imports.get(tag)
      : undefined
  if (opening) {
    const staticPropsSpread = opening.attributes.properties.find(
      (property) =>
        ts.isJsxSpreadAttribute(property) && property.expression.getText(source) === 'staticProps',
    )
    if (
      !staticPropsSpread ||
      resolveScopedValueAt(scopedValues, 'staticProps', staticPropsSpread)?.declaration !==
        propsDeclaration
    )
      throw new Error(`${root.source}@${root.component} must forward canonical staticProps`)
    if (routeBindingName) {
      const routeAttribute = opening.attributes.properties.find(
        (property) =>
          ts.isJsxAttribute(property) && property.name.getText(source) === routeBindingName,
      )
      const routeExpression =
        routeAttribute &&
        ts.isJsxAttribute(routeAttribute) &&
        ts.isJsxExpression(routeAttribute.initializer) &&
        routeAttribute.initializer.expression
      if (
        !routeExpression ||
        !ts.isIdentifier(routeExpression) ||
        routeExpression.text !== routeBindingName ||
        resolveScopedValueAt(scopedValues, routeBindingName, routeExpression)?.declaration !==
          propsDeclaration
      )
        throw new Error(
          routeBindingName === 'page'
            ? `${root.source}@${root.component} must forward page={page} to ProjectWorkbenchTab`
            : `${root.source}@${root.component} must forward tab={tab} to DataMode`,
        )
    }
  }
  if (opening && imported)
    targets.set(`${imported.source}@${imported.component}`, [
      { ...imported, ...jsxCallMetadata(opening, source) },
    ])
  return targets
}

const workspaceConnectorTargets = {
  actor: { source: 'ActorMode.tsx', component: 'ActorMode' },
  project: { source: 'ProjectWorkbenchTab.tsx', component: 'ProjectWorkbenchTab' },
  data: { source: 'DataMode.tsx', component: 'DataMode' },
}

export function validateWorkspaceConnectors(overrides = {}, workspaceRoots) {
  const problems = []
  let roots
  try {
    roots = workspaceRoots ?? appWorkspaceDispatchRoots(overrides)
  } catch (error) {
    return [error instanceof Error ? error.message : String(error)]
  }
  for (const [kind, expected] of Object.entries(workspaceConnectorTargets)) {
    const root = roots.get(kind)
    if (!root) {
      problems.push(`App workspace connector missing for ${kind}`)
      continue
    }
    let targets
    try {
      targets = directImportedRenderTargets(root, overrides)
    } catch (error) {
      problems.push(error instanceof Error ? error.message : String(error))
      continue
    }
    const identity = `${expected.source}@${expected.component}`
    const calls = targets.get(identity) ?? []
    if (calls.length !== 1)
      problems.push(
        `${root.source}@${root.component} must directly render exactly one canonical ${kind} dispatcher ${identity}; received ${calls.length}`,
      )
    const call = calls[0]
    if (!call?.spreads.includes('staticProps'))
      problems.push(
        `${root.source}@${root.component} must forward staticProps to canonical ${kind} dispatcher`,
      )
    if (kind === 'project' && call?.attributes.get('page') !== 'page')
      problems.push(
        `${root.source}@${root.component} must forward page={page} to ProjectWorkbenchTab`,
      )
    if (kind === 'data' && call?.attributes.get('tab') !== 'tab')
      problems.push(`${root.source}@${root.component} must forward tab={tab} to DataMode`)

    if (
      kind === 'project' &&
      root.routeCall?.attributes.get('page') !== 'activeSubpage.projectPage'
    )
      problems.push('App must pass page={activeSubpage.projectPage} to ConnectedProjectWorkbench')
    if (kind === 'data' && root.routeCall?.attributes.get('tab') !== 'activeSubpage.dataPage')
      problems.push('App must pass tab={activeSubpage.dataPage} to ConnectedDataMode')
  }
  return problems
}

function dataModeDispatchRoots(sourceOverride) {
  const source = ts.createSourceFile(
    'DataMode.tsx',
    sourceOverride ?? readFileSync(dataModePath, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const imports = new Map()
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier))
      continue
    const module = statement.moduleSpecifier.text
    if (!module.startsWith('./') || !module.endsWith('.js')) continue
    for (const element of statement.importClause?.namedBindings?.elements ?? [])
      imports.set(element.name.text, `${module.slice(2, -3)}.tsx`)
  }
  const dispatched = new Map()
  const routeVariants = new Map()
  const definition = topLevelFunctionDefinitions(source).get('DataMode')
  const body = definition?.body
  if (!body) throw new Error('DataMode.tsx must expose named DataMode component')
  const scopedValues = scopedValueBindings(source)
  const propsDeclaration = directConstDeclaration(
    body,
    (declaration) =>
      ts.isObjectBindingPattern(declaration.name) &&
      declaration.initializer?.getText(source) === 'props' &&
      objectBindingOwnsName(declaration.name, 'tab') &&
      objectBindingMapsName(declaration.name, 'spriteDomain', 'controlledSpriteDomain'),
  )
  const spriteStateDeclaration = directConstDeclaration(
    body,
    (declaration) =>
      ts.isArrayBindingPattern(declaration.name) &&
      ts.isBindingElement(declaration.name.elements[0]) &&
      ts.isIdentifier(declaration.name.elements[0].name) &&
      declaration.name.elements[0].name.text === 'spriteDomain' &&
      ts.isBindingElement(declaration.name.elements[1]) &&
      ts.isIdentifier(declaration.name.elements[1].name) &&
      declaration.name.elements[1].name.text === 'setSpriteDomain',
  )
  const spriteStateInitializer = unwrapExpression(spriteStateDeclaration?.initializer)
  const spriteInitialState =
    spriteStateInitializer && ts.isCallExpression(spriteStateInitializer)
      ? spriteStateInitializer.arguments[0]
      : undefined
  const spriteInitialStateText = spriteInitialState?.getText(source) ?? ''
  if (
    !definition.parameters[0] ||
    !ts.isIdentifier(definition.parameters[0].name) ||
    definition.parameters[0].name.text !== 'props' ||
    !propsDeclaration ||
    !spriteStateDeclaration ||
    !spriteStateInitializer ||
    !ts.isCallExpression(spriteStateInitializer) ||
    !ts.isIdentifier(spriteStateInitializer.expression) ||
    spriteStateInitializer.expression.text !== 'useState' ||
    !hasCanonicalNamedImport(source, 'useState', 'useState', 'react') ||
    hasVisibleLocalBinding(scopedValues, 'useState', spriteStateInitializer) ||
    ![
      'controlledSpriteDomain',
      'focusObjectId',
      'battleSprites',
      'assetCatalog',
      "'battle'",
      "'world'",
    ].every((token) => spriteInitialStateText.includes(token))
  )
    throw new Error(
      'DataMode.tsx tab and spriteDomain must come from canonical props/state bindings',
    )
  const canonicalRouteBinding = (name, usage) =>
    resolveScopedValueAt(scopedValues, name, usage)?.declaration ===
    (name === 'tab' ? propsDeclaration : spriteStateDeclaration)
  const directEquality = (node, identifier) => {
    const expression = unwrapExpression(node)
    if (
      expression &&
      ts.isBinaryExpression(expression) &&
      [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken].includes(
        expression.operatorToken.kind,
      )
    ) {
      if (
        ts.isIdentifier(expression.left) &&
        expression.left.text === identifier &&
        ts.isStringLiteral(expression.right)
      )
        return canonicalRouteBinding(identifier, expression.left)
          ? expression.right.text
          : undefined
      if (
        ts.isIdentifier(expression.right) &&
        expression.right.text === identifier &&
        ts.isStringLiteral(expression.left)
      )
        return canonicalRouteBinding(identifier, expression.right)
          ? expression.left.text
          : undefined
    }
    return undefined
  }
  const routeCondition = (node) => {
    const expression = unwrapExpression(node)
    const tab = directEquality(expression, 'tab')
    if (tab) return { tab, variant: 'default' }
    if (
      !expression ||
      !ts.isBinaryExpression(expression) ||
      expression.operatorToken.kind !== ts.SyntaxKind.AmpersandAmpersandToken
    )
      return undefined
    const leftTab = directEquality(expression.left, 'tab')
    const rightTab = directEquality(expression.right, 'tab')
    const routedTab = leftTab ?? rightTab
    const guard = leftTab ? expression.right : expression.left
    return routedTab === 'sprite' && directEquality(guard, 'spriteDomain') === 'battle'
      ? { tab: routedTab, variant: 'battle' }
      : undefined
  }
  const returnedComponent = (expression) => {
    const root = unwrapExpression(expression)
    if (root && (ts.isJsxElement(root) || ts.isJsxSelfClosingElement(root))) {
      const opening = ts.isJsxElement(root) ? root.openingElement : root
      const tag = opening.tagName.getText(source)
      const componentSource =
        /^[A-Z]/.test(tag) && !hasVisibleLocalBinding(scopedValues, tag, opening)
          ? imports.get(tag)
          : undefined
      return componentSource ? { source: componentSource, component: tag } : undefined
    }
    return undefined
  }
  let routingStarted = false
  let fallbackStarted = false
  const setupPrefix = []
  const fallbackPrefix = []
  const statements = ts.isBlock(body) ? body.statements : []
  for (const [index, node] of statements.entries()) {
    if (ts.isIfStatement(node)) {
      const route = routeCondition(node.expression)
      if (route) {
        if (fallbackStarted)
          throw new Error('DataMode.tsx route appears after fallback control flow')
        routingStarted = true
        const variants = routeVariants.get(route.tab) ?? new Set()
        if (variants.has(route.variant) || (route.tab !== 'sprite' && variants.size > 0))
          throw new Error(`DataMode.tsx has multiple top-level routes for ${route.tab}`)
        variants.add(route.variant)
        routeVariants.set(route.tab, variants)
        const roots = dispatched.get(route.tab) ?? new Map()
        const routeFlow = reachableRenderFlow(node.thenStatement, new Map(), { source })
        const returns = routeFlow.expressions.map(returnedComponent)
        for (const root of returns) if (root) roots.set(`${root.source}@${root.component}`, root)
        const expectedReturns = route.tab === 'scripts' ? 2 : 1
        if (
          routeFlow.canContinue ||
          routeFlow.hasNonRenderExit ||
          returns.length !== expectedReturns ||
          returns.filter(Boolean).length !== 1
        )
          throw new Error(
            `DataMode.tsx route ${route.tab}/${route.variant} must have ${expectedReturns} reachable return(s) and exactly one imported dispatcher`,
          )
        dispatched.set(route.tab, roots)
        continue
      }
    }
    if (routingStarted) {
      fallbackStarted = true
      if (ts.isReturnStatement(node)) {
        const fallback = unwrapExpression(node.expression)
        if (
          index !== statements.length - 1 ||
          !fallback ||
          (!ts.isJsxElement(fallback) &&
            !ts.isJsxSelfClosingElement(fallback) &&
            !ts.isJsxFragment(fallback))
        )
          throw new Error('DataMode.tsx fallback must be the final direct JSX return')
        continue
      }
      fallbackPrefix.push(node)
      const fallbackFlow = reachableRenderFlow(
        ts.factory.createBlock(fallbackPrefix, true),
        new Map(),
        { source },
      )
      if (!fallbackFlow.canContinue || fallbackFlow.hasNonRenderExit || fallbackFlow.returns.length)
        throw new Error('DataMode.tsx has non-continuing fallback setup')
      continue
    }
    setupPrefix.push(node)
    const setupFlow = reachableRenderFlow(ts.factory.createBlock(setupPrefix, true), new Map(), {
      source,
    })
    if (['spriteDomain', 'tab'].some((name) => setupFlow.mutatedBindings.has(name)))
      throw new Error('DataMode.tsx mutates a route discriminator before canonical routes')
    if (!setupFlow.canContinue || setupFlow.hasNonRenderExit || setupFlow.returns.length)
      throw new Error('DataMode.tsx has non-continuing setup before canonical routes')
  }
  if (!fallbackStarted) throw new Error('DataMode.tsx must end with a canonical fallback return')
  return dispatched
}

function canonicalFieldRoots(registryEntry, projectRoots, dataRoots, workspaceRoots) {
  if (!registryEntry) return []
  if (registryEntry.projectPage) {
    const component = projectRoots.get(registryEntry.projectPage)
    return component ? [{ source: 'ProjectWorkbenchTab.tsx', component }] : []
  }
  if (registryEntry.kind === 'data' && registryEntry.dataPage)
    return [...(dataRoots.get(registryEntry.dataPage)?.values() ?? [])].sort((left, right) =>
      `${left.source}@${left.component}`.localeCompare(`${right.source}@${right.component}`),
    )
  const root = workspaceRoots.get(registryEntry.kind)
  return root ? [root] : []
}

export function registeredRouteRoots(overrides) {
  const entries = registeredSubpages(overrides['editor-navigation.ts'])
  const project = projectPageDispatchRoots(overrides['ProjectWorkbenchTab.tsx'])
  const data = dataModeDispatchRoots(overrides['DataMode.tsx'])
  const workspace = appWorkspaceDispatchRoots(overrides)
  const problems = validateWorkspaceConnectors(overrides, workspace)
  for (const { registry: registryId, kind, dataPage } of entries)
    if (kind === 'data' && dataPage && !data.get(dataPage)?.size)
      problems.push(`DataMode has no component return for ${dataPage} (${registryId})`)
  for (const page of data.keys())
    if (!entries.some((entry) => entry.kind === 'data' && entry.dataPage === page))
      problems.push(`DataMode dispatch is not registered: ${page}`)
  if (problems.length) throw new Error(problems.join('\n'))
  const roots = new Map()
  for (const entry of entries) {
    if (roots.has(entry.registry))
      throw new Error(`editor-navigation.ts declares duplicate subpage ${entry.registry}`)
    roots.set(entry.registry, canonicalFieldRoots(entry, project, data, workspace))
  }
  return roots
}
