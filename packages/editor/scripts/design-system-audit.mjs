import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { validateActionGroupAdoption } from './action-group-audit.mjs'
import {
  cachedScopedFunctions,
  cachedScopedValues,
  classTokens,
  hasVisibleLocalBinding,
  intrinsicClassSelector,
  isStaticStyle,
  jsxElementFacts,
  jsxTag,
  literalAttribute,
  namedFunctionBodies,
  namedFunctionParameters,
  reachableClassTokens,
  resolveScopedFunctionAt,
  resolveScopedValueAt,
  shortFound,
} from './design-system-audit-ast.mjs'
import {
  cssElementScrollContracts as deriveCssElementScrollContracts,
  parsedCssScrollRules,
} from './design-system-audit-css.mjs'
import { createDesignSystemAuditReport } from './design-system-audit-report.mjs'
import { evaluateAllowlist, validateAllowlist } from './design-system-audit-rules.mjs'
import { registeredRouteRoots } from './design-system-dispatch.mjs'
import { auditEffectCards } from './design-system-effect-cards.mjs'

import {
  overlayExceptionKindForElement,
  overlayKinds,
  overlayOwnerForElement,
  validateOverlayExceptions,
} from './design-system-overlay-owners.mjs'
import { reachableRenderFlow } from './design-system-render-flow.mjs'
import {
  callsiteBaseIdentity,
  governedCatalogScrollTags,
  indexCatalogScrollOwners,
  validateCatalogScrollOwners,
} from './design-system-scroll-owners.mjs'
import {
  staticBooleanValue,
  staticMemberExpression,
  staticPrimitiveValue,
  staticUndefinedExpression,
  staticUnknown,
  unwrapExpression,
} from './design-system-static-values.mjs'

import { createTextOverflowAudit } from './design-system-text-overflow.mjs'

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const repositoryRoot = join(packageRoot, '../..')
const uiRoot = join(packageRoot, 'src/ui')
const allowlistPath = join(uiRoot, 'design-system/design-system-allowlist.json')
const adoptionPath = join(uiRoot, 'design-system/design-system-adoption.json')
const textOverflowAdoptionPath = join(uiRoot, 'design-system/text-overflow-adoption.json')
const effectCardAdoptionPath = join(uiRoot, 'design-system/effect-card-adoption.json')
const actionGroupAdoptionPath = join(uiRoot, 'design-system/action-group-adoption.json')
const legacyTokens = new Set([
  'in',
  'tool',
  'btn',
  'mini',
  'mini-txt',
  'pv-btn',
  'item-action-button',
  'mini-icon',
  'media-zoom-controls',
])

function filesUnder(directory) {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry)
    return statSync(path).isDirectory() ? filesUnder(path) : [path]
  })
}

function productionSources() {
  return filesUnder(uiRoot)
    .filter(
      (path) =>
        path.endsWith('.tsx') && !path.endsWith('.test.tsx') && !path.includes('/design-system/'),
    )
    .sort()
}

export function validateEffectCardAdoption(document, overrides = {}) {
  return auditEffectCards(document, {
    sources: productionSources().map((path) => relative(uiRoot, path)),
    read: (source) => readUiSource(source, overrides),
    parse: parsedReachableModule,
    sites: (sources) => effectCardSites(overrides, sources),
  })
}

const uiSourceContentCache = new Map()

function readUiSource(sourcePath, overrides = {}) {
  if (Object.hasOwn(overrides, sourcePath)) return overrides[sourcePath]
  const absolutePath = join(uiRoot, sourcePath)
  const stats = statSync(absolutePath)
  const cached = uiSourceContentCache.get(sourcePath)
  if (cached?.mtimeMs === stats.mtimeMs && cached?.size === stats.size) return cached.content
  const content = readFileSync(absolutePath, 'utf8')
  uiSourceContentCache.set(sourcePath, { content, mtimeMs: stats.mtimeMs, size: stats.size })
  return content
}

const navigationActionWords = /(?:打开|查看|预览|跳转|定位|管理|编辑|引用|返回)/
const embeddedNavigationGlyphs = /[←-⇿]/u

/** Standard navigation actions use DsIcon(open); directional controls may still use arrow glyphs. */
export function isEmbeddedNavigationGlyphAction(tag, sourceText) {
  return (
    ['DsActionLink', 'DsButton', 'DsDiagnosticRow', 'DsPressable', 'DsReferenceRow'].includes(
      tag,
    ) &&
    embeddedNavigationGlyphs.test(sourceText) &&
    navigationActionWords.test(sourceText)
  )
}

function embeddedNavigationGlyphNodes(source) {
  const matches = []
  const visit = (node) => {
    const tagNode = ts.isJsxElement(node)
      ? node.openingElement
      : ts.isJsxSelfClosingElement(node)
        ? node
        : undefined
    if (tagNode && isEmbeddedNavigationGlyphAction(jsxTag(tagNode), node.getText(source)))
      matches.push(tagNode)
    ts.forEachChild(node, visit)
  }
  visit(source)
  return matches
}

export function findEmbeddedNavigationGlyphActions(sourceText) {
  const source = ts.createSourceFile(
    'NavigationGlyphFixture.tsx',
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  return embeddedNavigationGlyphNodes(source).map((node) => ({
    line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
    tag: jsxTag(node),
  }))
}

function collectViolations() {
  const failures = []
  const add = (path, source, node, rule, recommendation) => {
    const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1
    failures.push({
      file: relative(uiRoot, path),
      line,
      rule,
      found: shortFound(node, source),
      recommendation,
    })
  }

  for (const path of productionSources()) {
    const source = ts.createSourceFile(
      path,
      readFileSync(path, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    )
    for (const node of embeddedNavigationGlyphNodes(source))
      add(
        path,
        source,
        node,
        'embedded-navigation-glyph',
        'use DsIcon/DsButton icon="open" with plain action text; do not encode navigation icons in the label',
      )
    const visit = (node) => {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const tag = jsxTag(node)
        const tokens = classTokens(node)
        for (const token of tokens) {
          if (!legacyTokens.has(token)) continue
          add(
            path,
            source,
            node,
            `legacy-class:${token}`,
            'use the matching DsButton/DsIconButton/DsCatalogRow owner and remove the legacy token',
          )
        }
        if (tag === 'select' || tag === 'datalist')
          add(path, source, node, 'native-choice', 'use DsSelect on DsFloatingLayer')
        if (tag === 'textarea')
          add(path, source, node, 'native-form-control', 'use DsTextArea or DsDraftTextArea')
        if (tag === 'input') {
          const type = literalAttribute(node, 'type') ?? 'text'
          add(
            path,
            source,
            node,
            type === 'checkbox' ? 'native-checkbox' : `native-input:${type}`,
            type === 'checkbox'
              ? 'use DsCheckbox'
              : type === 'file'
                ? 'use DsFileInput or document a semantic file-input exception'
                : type === 'range'
                  ? 'use DsRangeInput'
                  : 'use the matching design-system control',
          )
        }
        if (tag === 'button')
          add(
            path,
            source,
            node,
            tokens.includes('danger') ? 'native-danger-action' : 'native-button',
            tokens.includes('danger')
              ? 'use DsButton variant="danger"'
              : 'use DsButton/DsIconButton for actions or DsPressable for a rich selection surface',
          )
        if (tag === 'dialog') add(path, source, node, 'private-overlay', 'use DsDialog or DsDrawer')
        if (isStaticStyle(node))
          add(
            path,
            source,
            node,
            'static-inline-style',
            'move visual constants to a shared token/recipe class; dynamic geometry stays exempt',
          )
      }
      if (
        ts.isCallExpression(node) &&
        ((ts.isIdentifier(node.expression) && node.expression.text === 'createPortal') ||
          (ts.isPropertyAccessExpression(node.expression) &&
            node.expression.name.text === 'createPortal'))
      )
        add(path, source, node, 'private-overlay-portal', 'use DsFloatingLayer or DsDialog')
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
  return failures.sort(
    (left, right) =>
      left.file.localeCompare(right.file) ||
      left.line - right.line ||
      left.rule.localeCompare(right.rule),
  )
}

const provenRenderPropConsumers = new Set(['DsField'])
const provenDesignSystemChildrenConsumers = new Set([
  'DsActionGroup',
  'DsActionLink',
  'DsButton',
  'DsCard',
  'DsCatalogGroupEmpty',
  'DsCatalogGroupList',
  'DsCatalogWorkspace',
  'DsDiagnosticList',
  'DsDiagnosticPanel',
  'DsDialog',
  'DsDrawer',
  'DsField',
  'DsFieldGroup',
  'DsFieldMeasure',
  'DsFloatingLayer',
  'DsHelpTip',
  'DsInspectorHost',
  'DsInspectorPortal',
  'DsInspectorSection',
  'DsMediaViewport',
  'DsObjectWorkspace',
  'DsObjectWorkspaceContent',
  'DsPressable',
  'DsPropertyGrid',
  'DsPropertyRow',
  'DsReadoutList',
  'DsReadoutRow',
  'DsReferenceGroup',
  'DsReferenceList',
  'DsReferencePanel',
  'DsReorderCollection',
  'DsReorderItem',
  'DsRepeatRow',
  'DsStatus',
  'DsTag',
  'DsTooltip',
  'DsWorkbenchSection',
])
const provenDesignSystemRenderNodeProps = new Map([
  ['DsCard', new Set(['actions'])],
  ['DsCatalogControls', new Set(['filters', 'scope'])],
  ['DsCatalogGroupHeader', new Set(['actions'])],
  ['DsCatalogWorkspace', new Set(['header'])],
  ['DsControlGroup', new Set(['control', 'actions'])],
  ['DsInspectorSection', new Set(['actions'])],
  ['DsObjectHero', new Set(['actions', 'media', 'meta', 'summary', 'title'])],
  ['DsObjectWorkspace', new Set(['hero'])],
  ['DsInspectorTabs', new Set(['items'])],
  ['DsToolbar', new Set(['trailing'])],
  ['DsWorkbenchSection', new Set(['actions'])],
])
const semanticFieldOwnerSources = new Map([['MediaAssetNameField', 'MediaAssetLifecycle.tsx']])

const reachableModuleSourceCache = new Map()
const reachableNamedFunctionBodiesCache = new WeakMap()
const reachableNamedFunctionParametersCache = new WeakMap()

function parsedReachableModule(sourcePath, content) {
  const candidates = reachableModuleSourceCache.get(sourcePath) ?? []
  const cached = candidates.find((candidate) => candidate.content === content)
  if (cached) return cached.source
  const source = ts.createSourceFile(
    sourcePath,
    content,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  candidates.unshift({ content, source })
  if (candidates.length > 4) candidates.length = 4
  reachableModuleSourceCache.set(sourcePath, candidates)
  return source
}

function cachedNamedFunctionBodies(source) {
  if (!reachableNamedFunctionBodiesCache.has(source))
    reachableNamedFunctionBodiesCache.set(source, namedFunctionBodies(source))
  return reachableNamedFunctionBodiesCache.get(source)
}

function cachedNamedFunctionParameters(source) {
  if (!reachableNamedFunctionParametersCache.has(source))
    reachableNamedFunctionParametersCache.set(source, namedFunctionParameters(source))
  return reachableNamedFunctionParametersCache.get(source)
}

// A Provider forwards its children only when its binding resolves to the React context.
// Treating every tag ending in ".Provider" as transparent would give dead routes credit.
function rendersContextChildren(module, node) {
  const tag = node.tagName
  if (
    !ts.isPropertyAccessExpression(tag) ||
    tag.name.text !== 'Provider' ||
    !ts.isIdentifier(tag.expression)
  )
    return false
  const declaration = resolveScopedValueAt(
    module.scopedValues,
    tag.expression.text,
    node,
  )?.declaration
  if (
    !declaration ||
    !ts.isVariableDeclaration(declaration) ||
    !(declaration.parent.flags & ts.NodeFlags.Const)
  )
    return false
  const init = declaration.initializer
  return Boolean(
    init &&
      ts.isCallExpression(init) &&
      ts.isIdentifier(init.expression) &&
      module.contextFactories.has(init.expression.text) &&
      !hasVisibleLocalBinding(module.scopedValues, init.expression.text, init),
  )
}

function reachableJsxOwners(sourcePath, rootComponent, options = {}) {
  const modules = new Map()
  const loadModule = (componentSource) => {
    if (modules.has(componentSource)) return modules.get(componentSource)
    const absoluteSource = join(uiRoot, componentSource)
    const sourceOverride = options.overrides?.[componentSource]
    if (sourceOverride === undefined && !statSync(absoluteSource, { throwIfNoEntry: false }))
      return undefined
    const source = parsedReachableModule(
      componentSource,
      sourceOverride ?? readUiSource(componentSource, options.overrides),
    )
    const imports = new Map()
    const designSystemImports = new Set()
    const fragmentTags = new Set()
    const contextFactories = new Set()
    const reactClones = new Set()
    for (const statement of source.statements) {
      if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier))
        continue
      const specifier = statement.moduleSpecifier.text
      if (specifier === 'react') {
        const bindings = statement.importClause?.namedBindings
        if (bindings && ts.isNamedImports(bindings) && !statement.importClause.isTypeOnly)
          for (const element of bindings.elements) {
            if (element.isTypeOnly) continue
            const name = element.propertyName?.text ?? element.name.text
            if (name === 'Fragment') fragmentTags.add(element.name.text)
            if (name === 'cloneElement') reactClones.add(element.name.text)
            if (name === 'createContext') contextFactories.add(element.name.text)
          }
        if (bindings && ts.isNamespaceImport(bindings))
          fragmentTags.add(`${bindings.name.text}.Fragment`)
      }
      if (!specifier.startsWith('./') || !specifier.endsWith('.js')) continue
      const targetSource = join(dirname(componentSource), `${specifier.slice(2, -3)}.tsx`)
      if (targetSource.startsWith('design-system/')) {
        if (statement.importClause?.name) designSystemImports.add(statement.importClause.name.text)
        for (const element of statement.importClause?.namedBindings?.elements ?? [])
          designSystemImports.add(element.name.text)
        continue
      }
      if (
        options.overrides?.[targetSource] === undefined &&
        !statSync(join(uiRoot, targetSource), { throwIfNoEntry: false })
      )
        continue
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
    const module = {
      source,
      functions: cachedNamedFunctionBodies(source),
      parameters: cachedNamedFunctionParameters(source),
      scopedFunctions: cachedScopedFunctions(source),
      scopedValues: cachedScopedValues(source),
      imports,
      designSystemImports,
      fragmentTags,
      contextFactories,
      reactClones,
    }
    modules.set(componentSource, module)
    return module
  }
  const rootModule = loadModule(sourcePath)
  if (!rootModule?.functions.has(rootComponent))
    throw new Error(`${sourcePath} has no named component ${rootComponent}`)
  const tags = new Set()
  const ownerSources = new Set()
  const visitedSources = new Set()
  const callsiteMetadata = new Map()
  // Metadata identities are immutable within this traversal; never share call state across roots.
  const ownerBaseBySite = new Map()
  const elementMetadata = new Map()
  const elementSiteIds = new Map()
  const activeCollects = new Map()
  const recursiveCollects = new Set()
  const uncertainties = new Set()
  const elementNamespace = `${sourcePath}@${rootComponent}#${
    options.initialNode ? `${options.initialNode.pos}:${options.initialNode.end}` : 'root'
  }`
  const scopedFunctionAt = (module, name, usage) =>
    resolveScopedFunctionAt(module.scopedFunctions, name, usage)
  const hasLocalShadow = (module, tag, usage) =>
    hasVisibleLocalBinding(module.scopedValues, tag.split('.')[0], usage)
  const resolveBoundExpression = (expression, bindings, resolving = new Set()) => {
    if (Array.isArray(expression)) return expression
    const current = unwrapExpression(expression)
    if (!current) return expression
    const bindingKey = ts.isIdentifier(current)
      ? current.text
      : ts.isPropertyAccessExpression(current) && ts.isIdentifier(current.expression)
        ? `${current.expression.text}.${current.name.text}`
        : undefined
    if (!bindingKey || !bindings.has(bindingKey) || resolving.has(bindingKey)) return current
    resolving.add(bindingKey)
    const resolved = resolveBoundExpression(bindings.get(bindingKey), bindings, resolving)
    resolving.delete(bindingKey)
    return resolved
  }
  const bindCallParameters = (parameters, argumentsList, bindings) => {
    const next = new Map(bindings)
    for (const [index, parameter] of parameters.entries()) {
      const argument = argumentsList[index]
      if (ts.isIdentifier(parameter.name)) {
        next.delete(parameter.name.text)
        next.set(
          parameter.name.text,
          argument
            ? resolveBoundExpression(argument, bindings)
            : parameter.initializer
              ? parameter.initializer
              : staticUndefinedExpression,
        )
        continue
      }
      if (!ts.isObjectBindingPattern(parameter.name)) continue
      const object = argument
        ? unwrapExpression(resolveBoundExpression(argument, bindings))
        : undefined
      for (const element of parameter.name.elements) {
        if (!ts.isIdentifier(element.name)) continue
        const sourceName = element.propertyName?.getText() ?? element.name.text
        const property =
          object && ts.isObjectLiteralExpression(object)
            ? object.properties.find(
                (candidate) =>
                  ts.isPropertyAssignment(candidate) &&
                  candidate.name.getText().replace(/^['"]|['"]$/g, '') === sourceName,
              )
            : undefined
        next.delete(element.name.text)
        next.set(
          element.name.text,
          property && ts.isPropertyAssignment(property)
            ? resolveBoundExpression(property.initializer, bindings)
            : (element.initializer ?? staticUndefinedExpression),
        )
      }
    }
    return next
  }
  const jsxAttributeValue = (attribute) => {
    if (!attribute.initializer) return undefined
    if (ts.isJsxExpression(attribute.initializer)) return attribute.initializer.expression
    return attribute.initializer
  }
  const bindJsxComponentProps = (opening, parameters, body, bindings) => {
    const next = new Map(bindings)
    const parameter = parameters?.[0]
    if (!parameter) return next
    const values = new Map()
    let hasUnknownSpread = false
    const addObjectProperties = (expression, resolving = new Set()) => {
      const current = resolveBoundExpression(expression, bindings, resolving)
      if (!current || Array.isArray(current) || !ts.isObjectLiteralExpression(current)) return false
      for (const property of current.properties) {
        if (ts.isSpreadAssignment(property)) {
          if (!addObjectProperties(property.expression, resolving)) return false
          continue
        }
        if (!property.name) continue
        const name = property.name.getText().replace(/^['"]|['"]$/g, '')
        if (ts.isPropertyAssignment(property))
          values.set(name, resolveBoundExpression(property.initializer, bindings))
        else if (ts.isShorthandPropertyAssignment(property))
          values.set(name, resolveBoundExpression(property.name, bindings))
      }
      return true
    }
    for (const attribute of opening.attributes.properties) {
      if (ts.isJsxSpreadAttribute(attribute)) {
        if (!addObjectProperties(attribute.expression)) hasUnknownSpread = true
        continue
      }
      if (!ts.isJsxAttribute(attribute)) continue
      const value = jsxAttributeValue(attribute)
      if (value) values.set(attribute.name.getText(), resolveBoundExpression(value, bindings))
    }
    if (ts.isJsxElement(opening.parent)) {
      const renderedChildren = opening.parent.children
        .map((child) =>
          ts.isJsxExpression(child)
            ? child.expression
            : ts.isJsxText(child) && !child.getText().trim()
              ? undefined
              : child,
        )
        .filter(Boolean)
      if (renderedChildren.length)
        values.set(
          'children',
          renderedChildren.length === 1
            ? resolveBoundExpression(renderedChildren[0], bindings)
            : renderedChildren.map((child) => resolveBoundExpression(child, bindings)),
        )
    }
    if (ts.isIdentifier(parameter.name)) {
      for (const key of [...next.keys()])
        if (key === parameter.name.text || key.startsWith(`${parameter.name.text}.`))
          next.delete(key)
      for (const [name, value] of values) next.set(`${parameter.name.text}.${name}`, value)
      if (!hasUnknownSpread && body) {
        const referenced = new Set()
        const visit = (node) => {
          if (
            ts.isPropertyAccessExpression(node) &&
            ts.isIdentifier(node.expression) &&
            node.expression.text === parameter.name.text
          )
            referenced.add(node.name.text)
          ts.forEachChild(node, visit)
        }
        visit(body)
        for (const name of referenced)
          if (!values.has(name))
            next.set(`${parameter.name.text}.${name}`, staticUndefinedExpression)
      }
    } else if (ts.isObjectBindingPattern(parameter.name))
      for (const element of parameter.name.elements) {
        if (!ts.isIdentifier(element.name)) continue
        const sourceName = element.propertyName?.getText() ?? element.name.text
        const value = values.get(sourceName)
        next.delete(element.name.text)
        next.set(element.name.text, value ?? element.initializer ?? staticUndefinedExpression)
      }
    return next
  }
  const collect = (
    componentSource,
    component,
    initialNode,
    inheritedBindings = new Map(),
    inheritedRenderCounts = new Map(),
    inheritedAncestorSites = [],
  ) => {
    const module = loadModule(componentSource)
    const body = initialNode ?? module?.functions.get(component)
    if (!body) return
    const identity = `${componentSource}@${component}#${body.pos}`
    const publicComponent = component.split('@')[0]
    if (activeCollects.has(identity)) {
      recursiveCollects.add(identity)
      return
    }
    activeCollects.set(identity, new Map(inheritedRenderCounts))
    visitedSources.add(componentSource)
    let currentRenderCounts = inheritedRenderCounts
    let currentAncestorSites = inheritedAncestorSites
    const withRenderCounts = (counts, action) => {
      const previous = currentRenderCounts
      currentRenderCounts = counts
      try {
        return action()
      } finally {
        currentRenderCounts = previous
      }
    }
    const withAncestorSites = (ancestorSites, action) => {
      const previous = currentAncestorSites
      currentAncestorSites = ancestorSites
      try {
        return action()
      } finally {
        currentAncestorSites = previous
      }
    }
    const mergeAlternativeCounts = (actions) => {
      const target = currentRenderCounts
      const base = new Map(target)
      const alternatives = actions.map((action) => {
        const counts = new Map(base)
        withRenderCounts(counts, action)
        return counts
      })
      const states = [base, ...alternatives]
      const ownerBase = (site) => {
        if (ownerBaseBySite.has(site)) return ownerBaseBySite.get(site)
        const metadata = callsiteMetadata.get(site)
        if (!metadata) return site
        const identity = `${metadata.source}@${metadata.component}#${metadata.callsite}`
        ownerBaseBySite.set(site, identity)
        return identity
      }
      const sitesByBase = new Map()
      const seenSites = new Set()
      for (const counts of states)
        for (const site of counts.keys()) {
          if (seenSites.has(site)) continue
          seenSites.add(site)
          const identity = ownerBase(site)
          const sites = sitesByBase.get(identity) ?? new Set()
          sites.add(site)
          sitesByBase.set(identity, sites)
        }
      target.clear()
      for (const sites of sitesByBase.values()) {
        let selected = base
        let bestTotal = 0
        for (const site of sites) bestTotal += base.get(site) ?? 0
        for (const candidate of alternatives) {
          let total = 0
          for (const site of sites) total += candidate.get(site) ?? 0
          // Keep the existing first-state tie break and the selected state's whole owner group.
          if (total > bestTotal) {
            selected = candidate
            bestTotal = total
          }
        }
        for (const site of sites) {
          const count = selected.get(site) ?? 0
          if (count > 0) target.set(site, count)
        }
      }
    }
    const elementSiteFor = (node) => {
      const key = `${identity}#${node.getStart(module.source)}#anc:${currentAncestorSites.join('>')}`
      if (!elementSiteIds.has(key))
        elementSiteIds.set(key, `${elementNamespace}:element:${elementSiteIds.size + 1}`)
      return elementSiteIds.get(key)
    }
    const recordElement = (node, tag) => {
      const elementSite = elementSiteFor(node)
      if (!elementMetadata.has(elementSite)) {
        elementMetadata.set(elementSite, {
          source: componentSource,
          component: publicComponent,
          tag,
          ...jsxElementFacts(node),
          position: node.getStart(module.source),
          elementSite,
          ancestorSites: [...currentAncestorSites],
        })
      }
      return elementSite
    }
    const recordCallsite = (node, callsite, tag, governed) => {
      const elementSite = recordElement(node, tag)
      const renderSite = `${elementSite}#${callsite}`
      const renderVisit = (currentRenderCounts.get(renderSite) ?? 0) + 1
      currentRenderCounts.set(renderSite, renderVisit)
      if (!callsiteMetadata.has(renderSite)) {
        const element = elementMetadata.get(elementSite)
        callsiteMetadata.set(renderSite, {
          source: componentSource,
          component: publicComponent,
          callsite,
          tag,
          governed,
          attributes: element.attributes,
          attributeNames: element.attributeNames,
          classes: element.classes,
          classVariants: element.classVariants,
          classVariantsTruncated: element.classVariantsTruncated,
          inlineScrollStyle: element.inlineScrollStyle,
          position: node.getStart(module.source),
          elementSite,
          ancestorSites: [...currentAncestorSites],
        })
      }
    }
    const visitReachableReturns = (flow, visitedInitializers) => {
      if (flow.returns.length === 1) {
        const rendered = flow.returns[0]
        visit(rendered.expression, rendered.bindings, visitedInitializers)
      } else if (flow.returns.length > 1)
        mergeAlternativeCounts(
          flow.returns.map(
            (rendered) => () =>
              visit(rendered.expression, rendered.bindings, new Set(visitedInitializers)),
          ),
        )
    }
    const visit = (node, bindings = inheritedBindings, visitedInitializers = new Set()) => {
      if (Array.isArray(node)) {
        for (const child of node) visit(child, bindings, visitedInitializers)
        return
      }
      const owningSource = node?.getSourceFile?.()?.fileName
      if (owningSource && owningSource !== componentSource) {
        collect(
          owningSource,
          `__bound_${node.pos}_${node.end}`,
          node,
          bindings,
          currentRenderCounts,
          currentAncestorSites,
        )
        return
      }
      const expression = unwrapExpression(node)
      if (expression !== node) {
        visit(expression, bindings, visitedInitializers)
        return
      }
      if (ts.isFunctionLike(node)) return
      if (ts.isJsxExpression(node)) {
        const child = unwrapExpression(node.expression)
        const parentTag = ts.isJsxElement(node.parent)
          ? node.parent.openingElement.tagName.getText(module.source)
          : undefined
        const provenConsumer =
          provenRenderPropConsumers.has(parentTag) &&
          module.designSystemImports.has(parentTag) &&
          !hasLocalShadow(module, parentTag, node.parent.openingElement)
        if (
          child &&
          (ts.isArrowFunction(child) || ts.isFunctionExpression(child)) &&
          provenConsumer
        ) {
          visitReachableReturns(
            reachableRenderFlow(child.body, bindings, { source: module.source }),
            visitedInitializers,
          )
          return
        }
      }
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        ts.isIdentifier(node.expression.expression)
      ) {
        const binding = bindings.get(
          `${node.expression.expression.text}.${node.expression.name.text}`,
        )
        const callback = unwrapExpression(binding)
        if (callback && (ts.isArrowFunction(callback) || ts.isFunctionExpression(callback))) {
          const callbackBindings = bindCallParameters(callback.parameters, node.arguments, bindings)
          visitReachableReturns(
            reachableRenderFlow(callback.body, callbackBindings, {
              source: callback.getSourceFile(),
            }),
            visitedInitializers,
          )
          return
        }
      }
      if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
        const key = ts.isPropertyAccessExpression(node)
          ? node.name.text
          : staticPrimitiveValue(node.argumentExpression, bindings)
        if (key === staticUnknown) return
        const member = staticMemberExpression(node.expression, String(key), bindings)
        if (!member.known || member.absent) return
        const identity = member.bindingKey ?? node
        if (visitedInitializers.has(identity)) return
        visitedInitializers.add(identity)
        visit(member.expression, bindings, visitedInitializers)
        visitedInitializers.delete(identity)
        return
      }
      if (ts.isIdentifier(node)) {
        const initializer = bindings.get(node.text)
        if (initializer && !visitedInitializers.has(node.text)) {
          visitedInitializers.add(node.text)
          visit(initializer, bindings, visitedInitializers)
          visitedInitializers.delete(node.text)
        }
        return
      }
      if (ts.isJsxElement(node)) {
        visit(node.openingElement, bindings, visitedInitializers)
        const tag = node.openingElement.tagName.getText(module.source)
        const elementSite = recordElement(node.openingElement, tag)
        const localShadow = hasLocalShadow(module, tag, node.openingElement)
        const directChildrenAreRendered =
          /^[a-z]/.test(tag) ||
          (module.fragmentTags.has(tag) && !localShadow) ||
          rendersContextChildren(module, node.openingElement) ||
          (module.designSystemImports.has(tag) &&
            !localShadow &&
            provenDesignSystemChildrenConsumers.has(tag))
        if (directChildrenAreRendered)
          withAncestorSites([...currentAncestorSites, elementSite], () => {
            for (const child of node.children) visit(child, bindings, visitedInitializers)
          })
        return
      }
      if (ts.isJsxFragment(node)) {
        for (const child of node.children) visit(child, bindings, visitedInitializers)
        return
      }
      if (ts.isConditionalExpression(node)) {
        const condition = staticBooleanValue(node.condition, bindings)
        if (condition === true) visit(node.whenTrue, bindings, visitedInitializers)
        else if (condition === false) visit(node.whenFalse, bindings, visitedInitializers)
        else
          mergeAlternativeCounts([
            () => visit(node.whenTrue, bindings, new Set(visitedInitializers)),
            () => visit(node.whenFalse, bindings, new Set(visitedInitializers)),
          ])
        return
      }
      if (ts.isBinaryExpression(node)) {
        const operator = node.operatorToken.kind
        if (operator === ts.SyntaxKind.CommaToken) {
          visit(node.right, bindings, visitedInitializers)
          return
        }
        if (operator === ts.SyntaxKind.AmpersandAmpersandToken) {
          if (staticBooleanValue(node.left, bindings) !== false)
            visit(node.right, bindings, visitedInitializers)
          return
        }
        if (operator === ts.SyntaxKind.BarBarToken) {
          const left = staticBooleanValue(node.left, bindings)
          if (left === true) visit(node.left, bindings, visitedInitializers)
          else if (left === false) visit(node.right, bindings, visitedInitializers)
          else
            mergeAlternativeCounts([
              () => visit(node.left, bindings, new Set(visitedInitializers)),
              () => visit(node.right, bindings, new Set(visitedInitializers)),
            ])
          return
        }
        if (operator === ts.SyntaxKind.QuestionQuestionToken) {
          const left = staticPrimitiveValue(node.left, bindings)
          if (left === staticUnknown) {
            mergeAlternativeCounts([
              () => visit(node.left, bindings, new Set(visitedInitializers)),
              () => visit(node.right, bindings, new Set(visitedInitializers)),
            ])
          } else if (left === null || left === undefined)
            visit(node.right, bindings, visitedInitializers)
          else visit(node.left, bindings, visitedInitializers)
          return
        }
      }
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
        // DsField supplies control attributes to an existing element. Follow its
        // identity, never props as rendered children or a shadowing local helper.
        if (
          module.reactClones.has(node.expression.text) &&
          !hasLocalShadow(module, node.expression.text, node) &&
          node.arguments.length === 2
        ) {
          const element = resolveBoundExpression(node.arguments[0], bindings)
          if (element && ts.isJsxSelfClosingElement(element))
            visit(element, bindings, visitedInitializers)
          return
        }
        const definition = scopedFunctionAt(module, node.expression.text, node)
        if (definition) {
          collect(
            componentSource,
            `${node.expression.text}@${definition.declaration.pos}`,
            definition.body,
            bindCallParameters(definition.parameters, node.arguments, bindings),
            currentRenderCounts,
            currentAncestorSites,
          )
          return
        }
      }
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
        const callback = unwrapExpression(bindings.get(node.expression.text))
        if (callback && (ts.isArrowFunction(callback) || ts.isFunctionExpression(callback))) {
          const callbackBindings = bindCallParameters(callback.parameters, node.arguments, bindings)
          visitReachableReturns(
            reachableRenderFlow(callback.body, callbackBindings, {
              source: callback.getSourceFile(),
            }),
            visitedInitializers,
          )
          return
        }
      }
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        ['map', 'flatMap'].includes(node.expression.name.text)
      ) {
        const resolveStaticArrayExpression = (expression, usage, resolving = new Set()) => {
          const current = unwrapExpression(resolveBoundExpression(expression, bindings))
          if (!current || !ts.isIdentifier(current)) return current
          const binding = resolveScopedValueAt(module.scopedValues, current.text, usage)
          if (
            !binding ||
            binding.declaration.pos > usage.pos ||
            !ts.isVariableDeclaration(binding.declaration) ||
            !binding.declaration.initializer
          )
            return current
          const key = `${current.text}@${binding.declaration.pos}`
          if (resolving.has(key)) return current
          resolving.add(key)
          const resolved = resolveStaticArrayExpression(
            binding.declaration.initializer,
            binding.declaration,
            resolving,
          )
          resolving.delete(key)
          return resolved
        }
        const staticArraySlots = (expression, usage, resolving = new Set()) => {
          const array = resolveStaticArrayExpression(expression, usage, resolving)
          if (!array || !ts.isArrayLiteralExpression(array)) return undefined
          const slots = []
          for (const element of array.elements) {
            if (ts.isOmittedExpression(element)) {
              slots.push(undefined)
              continue
            }
            if (!ts.isSpreadElement(element)) {
              slots.push(element)
              continue
            }
            const key = `spread@${element.pos}`
            if (resolving.has(key)) return undefined
            resolving.add(key)
            const spreadSlots = staticArraySlots(element.expression, element, resolving)
            resolving.delete(key)
            if (!spreadSlots) return undefined
            for (const slot of spreadSlots) slots.push(slot ?? staticUndefinedExpression)
          }
          return slots
        }
        const receiver = resolveStaticArrayExpression(
          node.expression.expression,
          node.expression.expression,
        )
        const slots = staticArraySlots(node.expression.expression, node.expression.expression)
        const elements = slots
          ?.map((element, index) => ({ element, index }))
          .filter(({ element }) => element !== undefined)
        const visitCallbackReturns = (body, callbackBindings, source) => {
          const returns = reachableRenderFlow(body, callbackBindings, { source }).returns
          if (returns.length === 1) {
            const rendered = returns[0]
            visit(rendered.expression, rendered.bindings)
          } else if (returns.length > 1)
            mergeAlternativeCounts(
              returns.map(
                (rendered) => () =>
                  visit(rendered.expression, rendered.bindings, new Set(visitedInitializers)),
              ),
            )
        }
        const visitMapArgument = (argument, element, index, knownElement) => {
          const callbackArguments = knownElement
            ? [element, ts.factory.createNumericLiteral(index), receiver]
            : []
          if (ts.isArrowFunction(argument) || ts.isFunctionExpression(argument)) {
            const callbackBindings = knownElement
              ? bindCallParameters(argument.parameters, callbackArguments, bindings)
              : bindings
            visitCallbackReturns(argument.body, callbackBindings, argument.getSourceFile())
          } else if (ts.isIdentifier(argument)) {
            const definition = scopedFunctionAt(module, argument.text, node)
            if (definition)
              collect(
                componentSource,
                `${argument.text}@${definition.declaration.pos}`,
                definition.body,
                knownElement
                  ? bindCallParameters(definition.parameters, callbackArguments, bindings)
                  : bindings,
                currentRenderCounts,
                currentAncestorSites,
              )
          }
        }
        if (elements) {
          elements.forEach(({ element, index }) => {
            const callback = node.arguments[0]
            if (callback) visitMapArgument(callback, element, index, true)
          })
          return
        }

        const snapshots = {
          metadata: new Map(callsiteMetadata),
          uncertainties: new Set(uncertainties),
        }
        const probeCounts = new Map(currentRenderCounts)
        withRenderCounts(probeCounts, () => {
          const callback = node.arguments[0]
          if (callback) visitMapArgument(callback, undefined, 0, false)
        })
        const changedSites = [...probeCounts].filter(
          ([site, count]) => count > (currentRenderCounts.get(site) ?? 0),
        )
        const hasPotentialOwner = changedSites.some(([site]) => {
          const metadata = callsiteMetadata.get(site)
          return (
            metadata?.governed ||
            (metadata && cssElementOwnsVerticalScroll(metadata, elementMetadata, options.overrides))
          )
        })
        const hasNestedUncertainty = [...uncertainties].some(
          (uncertainty) => !snapshots.uncertainties.has(uncertainty),
        )
        const restoreSet = (target, snapshot) => {
          target.clear()
          for (const value of snapshot) target.add(value)
        }
        const restoreMap = (target, snapshot) => {
          target.clear()
          for (const [key, value] of snapshot) target.set(key, value)
        }
        restoreSet(uncertainties, snapshots.uncertainties)
        restoreMap(callsiteMetadata, snapshots.metadata)
        if (hasPotentialOwner || hasNestedUncertainty)
          uncertainties.add(
            `cannot prove catalog/scroll owner cardinality for dynamic ${node.expression.name.text} at ${componentSource}@${publicComponent}:${node.getStart(module.source)}`,
          )
        return
      }
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === 'useMemo'
      ) {
        const factory = unwrapExpression(node.arguments[0])
        if (factory && (ts.isArrowFunction(factory) || ts.isFunctionExpression(factory)))
          visitReachableReturns(
            reachableRenderFlow(factory.body, bindings, {
              source: factory.getSourceFile(),
            }),
            visitedInitializers,
          )
        return
      }
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === 'createPortal'
      ) {
        if (node.arguments[0])
          withAncestorSites([], () => visit(node.arguments[0], bindings, visitedInitializers))
        return
      }
      if (ts.isCallExpression(node)) {
        const callee = unwrapExpression(node.expression)
        if (callee && (ts.isArrowFunction(callee) || ts.isFunctionExpression(callee))) {
          visitReachableReturns(
            reachableRenderFlow(callee.body, bindings, {
              source: callee.getSourceFile(),
            }),
            visitedInitializers,
          )
          return
        }
        return
      }
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const tag = node.tagName.getText(module.source)
        const elementSite = recordElement(node, tag)
        const localShadow = hasLocalShadow(module, tag, node)
        const imported = localShadow ? undefined : module.imports.get(tag)
        const governedOwner = tag.startsWith('Ds')
          ? module.designSystemImports.has(tag) && !localShadow
          : semanticFieldOwnerSources.get(tag) === imported?.source ||
            (semanticFieldOwnerSources.get(tag) === componentSource &&
              Boolean(scopedFunctionAt(module, tag, node)))
        elementMetadata.get(elementSite).governed = governedOwner
        if (tag === 'DsDialog' && governedOwner)
          elementMetadata.get(elementSite).canonicalTopLayer = true
        if (!fieldOwnerTokenForTag(tag) || governedOwner) tags.add(tag)
        if (fieldOwnerTokenForTag(tag) && governedOwner) ownerSources.add(componentSource)
        if (tag === 'DsObjectWorkspace' && governedOwner) {
          const contentMode = node.attributes.properties.find(
            (attribute) =>
              ts.isJsxAttribute(attribute) &&
              attribute.name.getText(module.source) === 'contentMode',
          )
          const mode =
            contentMode &&
            ts.isJsxAttribute(contentMode) &&
            contentMode.initializer &&
            ts.isStringLiteral(contentMode.initializer)
              ? contentMode.initializer.text
              : 'wrapped'
          if (mode !== 'manual')
            recordCallsite(node, 'tag:DsObjectWorkspaceContent', 'DsObjectWorkspaceContent', true)
        } else if (governedCatalogScrollTags.has(tag) && governedOwner)
          recordCallsite(node, `tag:${tag}`, tag, true)
        for (const token of reachableClassTokens(node))
          recordCallsite(node, `class:${token}`, tag, false)
        if (/^[A-Z][A-Za-z0-9_]*$/.test(tag)) {
          const definition = scopedFunctionAt(module, tag, node)
          if (definition)
            collect(
              componentSource,
              `${tag}@${definition.declaration.pos}`,
              definition.body,
              bindJsxComponentProps(node, definition.parameters, definition.body, bindings),
              currentRenderCounts,
              currentAncestorSites,
            )
          else {
            if (imported) {
              const targetModule = loadModule(imported.source)
              collect(
                imported.source,
                imported.component,
                undefined,
                bindJsxComponentProps(
                  node,
                  targetModule?.parameters.get(imported.component),
                  targetModule?.functions.get(imported.component),
                  bindings,
                ),
                currentRenderCounts,
                currentAncestorSites,
              )
            }
          }
        }
        if (module.designSystemImports.has(tag) && !localShadow) {
          const renderedProps = provenDesignSystemRenderNodeProps.get(tag) ?? new Set()
          for (const attribute of node.attributes.properties)
            if (
              ts.isJsxAttribute(attribute) &&
              renderedProps.has(attribute.name.getText()) &&
              attribute.initializer
            )
              visit(attribute.initializer, bindings, visitedInitializers)
        }
        return
      }
      if (ts.isJsxClosingElement(node) || ts.isJsxSpreadAttribute(node)) return
      ts.forEachChild(node, (child) => visit(child, bindings, visitedInitializers))
    }
    const renderFlow =
      initialNode && !ts.isBlock(initialNode)
        ? { returns: [{ expression: initialNode, bindings: new Map(inheritedBindings) }] }
        : reachableRenderFlow(body, inheritedBindings, { source: module.source })
    if (renderFlow.returns.length === 1) {
      const rendered = renderFlow.returns[0]
      visit(rendered.expression, rendered.bindings)
    } else if (renderFlow.returns.length > 1)
      mergeAlternativeCounts(
        renderFlow.returns.map((rendered) => () => visit(rendered.expression, rendered.bindings)),
      )
    if (recursiveCollects.has(identity)) {
      const baseline = activeCollects.get(identity) ?? new Map()
      const hasPotentialOwner = [...inheritedRenderCounts].some(([site, count]) => {
        if (count <= (baseline.get(site) ?? 0)) return false
        const metadata = callsiteMetadata.get(site)
        return (
          metadata?.governed ||
          (metadata && cssElementOwnsVerticalScroll(metadata, elementMetadata, options.overrides))
        )
      })
      if (hasPotentialOwner)
        uncertainties.add(
          `cannot prove catalog/scroll owner cardinality through recursive render ${componentSource}@${publicComponent}`,
        )
      recursiveCollects.delete(identity)
    }
    activeCollects.delete(identity)
  }
  const rootRenderCounts = new Map()
  collect(sourcePath, rootComponent, options.initialNode, new Map(), rootRenderCounts)
  const expandedCallsites = []
  for (const [renderSite, count] of rootRenderCounts) {
    const metadata = callsiteMetadata.get(renderSite)
    if (!metadata) continue
    for (let renderVisit = 1; renderVisit <= count; renderVisit++)
      expandedCallsites.push({
        ...metadata,
        renderVisit,
        trace: `${renderSite}#render:${renderVisit}`,
        elementTrace: `${metadata.elementSite}#render:${renderVisit}`,
      })
  }
  const groupedCallsites = new Map()
  for (const callsite of expandedCallsites) {
    const identity = `${callsite.source}@${callsite.component}#${callsite.callsite}`
    const entries = groupedCallsites.get(identity) ?? []
    entries.push(callsite)
    groupedCallsites.set(identity, entries)
  }
  const numberedCallsites = []
  for (const entries of groupedCallsites.values()) {
    entries.sort(
      (left, right) =>
        left.position - right.position ||
        left.renderVisit - right.renderVisit ||
        left.trace.localeCompare(right.trace),
    )
    entries.forEach((entry, index) => {
      numberedCallsites.push({ ...entry, occurrence: index + 1 })
    })
  }
  return {
    tags,
    ownerSources,
    visitedSources,
    elements: [...elementMetadata.values()],
    callsites: numberedCallsites,
    uncertainties: [...uncertainties].sort(),
  }
}

const reachableOwnerCache = new Map()

function cssScrollRuleIdentity(rule) {
  return JSON.stringify({
    condition: rule.condition,
    declarations: rule.declarations,
    order: rule.order,
    selector: rule.selector,
    specificity: rule.specificity,
  })
}

function changedCssScrollRuleTargets(leftCss, rightCss) {
  const counts = new Map()
  const rules = new Map()
  const add = (css, direction) => {
    for (const rule of parsedCssScrollRules(css).rules) {
      const identity = cssScrollRuleIdentity(rule)
      counts.set(identity, (counts.get(identity) ?? 0) + direction)
      rules.set(identity, rule)
    }
  }
  add(leftCss, 1)
  add(rightCss, -1)
  return [...counts]
    .filter(([, count]) => count !== 0)
    .map(([identity]) => rules.get(identity).requiredTargetClasses)
}

function changedScrollRulesCanReachCandidate(candidate, changedRuleTargets) {
  if (!changedRuleTargets.length) return false
  const sourceContents = [...candidate.fingerprints.values()]
  return changedRuleTargets.some(
    (requiredClasses) =>
      requiredClasses.length === 0 ||
      requiredClasses.every((token) => sourceContents.some((content) => content.includes(token))),
  )
}

function reachableVerticalScrollSignature(result, overrides) {
  const elements = new Map((result.elements ?? []).map((element) => [element.elementSite, element]))
  return [...elements.values()]
    .filter((element) => cssElementOwnsVerticalScroll(element, elements, overrides))
    .map((element) => element.elementSite)
    .sort()
    .join('\n')
}

function cachedReachableJsxOwners(sourcePath, rootComponent, options = {}) {
  const initialAnchor = options.initialNode
    ? `${options.initialNode.getSourceFile().fileName}:${options.initialNode.pos}:${options.initialNode.end}`
    : 'function-root'
  const key = `${sourcePath}@${rootComponent}#${initialAnchor}`
  const candidates = reachableOwnerCache.get(key) ?? []
  const contentFor = (source) => readUiSource(source, options.overrides)
  const manifest =
    options.manifest ??
    productionSources()
      .map((source) => relative(uiRoot, source))
      .join('\n')
  const css = readUiSource('editor.css', options.overrides)
  for (const candidate of candidates) {
    const sourcesMatch =
      candidate.manifest === manifest &&
      [...candidate.fingerprints].every(([source, content]) => contentFor(source) === content)
    if (!sourcesMatch) continue
    if (candidate.css === css) return candidate.result
    const changedRuleTargets = changedCssScrollRuleTargets(candidate.css, css)
    if (!changedScrollRulesCanReachCandidate(candidate, changedRuleTargets)) {
      candidates.unshift({ ...candidate, css })
      if (candidates.length > 12) candidates.length = 12
      return candidate.result
    }
    const baselineScrollSignature =
      candidate.scrollSignature ??
      reachableVerticalScrollSignature(candidate.result, { 'editor.css': candidate.css })
    candidate.scrollSignature = baselineScrollSignature
    const scrollSignature = reachableVerticalScrollSignature(candidate.result, options.overrides)
    if (scrollSignature !== baselineScrollSignature) continue
    candidates.unshift({ ...candidate, css, scrollSignature })
    if (candidates.length > 12) candidates.length = 12
    return candidate.result
  }
  const result = reachableJsxOwners(sourcePath, rootComponent, options)
  const fingerprints = new Map(
    [...result.visitedSources].map((source) => [source, contentFor(source)]),
  )
  candidates.unshift({ css, fingerprints, manifest, result })
  if (candidates.length > 12) candidates.length = 12
  reachableOwnerCache.set(key, candidates)
  return result
}

const canonicalFieldOwnerTokens = new Set([
  'MediaAssetNameField',
  'DsAddPickerDialog',
  'DsCheckbox',
  'DsColorInput',
  'DsControlGroup',
  'DsDraftNumberField',
  'DsDraftNumberInput',
  'DsDraftTextArea',
  'DsDraftTextAreaField',
  'DsDraftTextField',
  'DsDraftTextInput',
  'DsField',
  'DsFieldGroup',
  'DsFileInput',
  'DsFilePicker',
  'DsMultiSelect',
  'DsNumberField',
  'DsNumberInput',
  'DsPropertyRow',
  'DsRadioGroup',
  'DsRangeInput',
  'DsReadonlyValue',
  'DsReadoutList',
  'DsRepeatRow',
  'DsSelect',
  'DsSelectField',
  'DsSwitch',
  'DsTextArea',
  'DsTextAreaField',
  'DsTextField',
  'DsTextInput',
])

function isFieldOwnerToken(token) {
  return canonicalFieldOwnerTokens.has(token)
}

function fieldOwnerTokenForTag(tag) {
  if (tag === 'DsPropertyGrid' || tag === 'DsPropertyRow') return 'DsPropertyRow'
  if (tag === 'DsReadoutList' || tag === 'DsReadoutRow') return 'DsReadoutList'
  return isFieldOwnerToken(tag) ? tag : undefined
}

function publicRoot(root) {
  return { source: root.source, component: root.component }
}

/** Omit registryId for the complete audit; a named query keeps the same route and traversal checks. */
export function deriveFieldAdoptionTruth(overrides = {}, registryId) {
  const entries = registeredRouteRoots(overrides)
  const registry = [...entries].filter(([id]) => registryId === undefined || id === registryId)
  if (registryId !== undefined && registry.length !== 1)
    throw new Error(`Field registry must identify one registered subpage: ${String(registryId)}`)
  const manifest = productionSources()
    .map((source) => relative(uiRoot, source))
    .join('\n')
  return Object.fromEntries(
    registry.map(([id, roots]) => {
      const owners = new Set()
      const ownerSources = new Set(roots.map((root) => root.source))
      for (const root of roots) {
        const reachable = cachedReachableJsxOwners(root.source, root.component, {
          initialNode: root.initialNode,
          manifest,
          overrides,
        })
        for (const tag of reachable.tags) {
          const owner = fieldOwnerTokenForTag(tag)
          if (owner) owners.add(owner)
        }
        for (const source of reachable.ownerSources) ownerSources.add(source)
      }
      return [
        id,
        {
          components: [...ownerSources].sort(),
          owners: [...owners].sort(),
          evidence: roots.map(publicRoot),
        },
      ]
    }),
  )
}

export function deriveOverlayAdoptionTruth(overrides = {}) {
  const manifest = productionSources()
    .map((source) => relative(uiRoot, source))
    .join('\n')
  return routedOverlays(registeredRouteRoots(overrides), manifest, overrides)
}

function routedOverlays(routes, manifest, overrides) {
  const registry = [...routes]
  return Object.fromEntries(
    registry.map(([id, roots]) => {
      const owners = new Set()
      const components = new Set(roots.map((root) => root.source))
      const evidence = roots.map((root) => {
        const kinds = new Set()
        const reachable = cachedReachableJsxOwners(root.source, root.component, {
          initialNode: root.initialNode,
          manifest,
          overrides,
        })
        for (const element of reachable.elements ?? []) {
          const descriptor = overlayOwnerForElement(element)
          if (descriptor) {
            owners.add(descriptor.owner)
            kinds.add(descriptor.kind)
            components.add(element.source)
          }
          const exceptionKind = overlayExceptionKindForElement(element)
          if (exceptionKind) {
            kinds.add(exceptionKind)
            components.add(element.source)
          }
        }
        if (reachable.visitedSources.has('StampContentEditor.tsx')) {
          kinds.add('shell-slot')
          components.add('StampContentEditor.tsx')
        }
        return { ...publicRoot(root), kinds: [...kinds].sort() }
      })
      return [
        id,
        {
          components: [...components].sort(),
          owners: [...owners].sort(),
          evidence,
        },
      ]
    }),
  )
}

// Evidence for each chain must come from its own registered editor, even if a second
// workspace happens to mount the same component.
function effectCardSites(overrides, sources) {
  // Layout rules are checked separately. They have no effect on the JSX site set.
  const routes = Object.fromEntries(
    Object.entries(overrides).filter(([name]) => !name.endsWith('.css')),
  )
  const roots = registeredRouteRoots(routes)
  const manifest = sources.join('\n')
  const sites = new Map()
  for (const [family, registry] of [
    ['actor', 'actor/workspace'],
    ['item', 'item/item'],
    ['skill', 'battle/skill'],
  ]) {
    const locations = new Map()
    for (const root of roots.get(registry) ?? []) {
      const route = cachedReachableJsxOwners(root.source, root.component, {
        initialNode: root.initialNode,
        manifest,
        overrides: routes,
      })
      for (const element of route.elements) {
        if (!locations.has(element.source)) locations.set(element.source, new Set())
        locations.get(element.source).add(element.position)
      }
    }
    sites.set(family, locations)
  }
  return sites
}

let canonicalEditorRouteTruth

function editorRouteTruth(overrides = {}) {
  const hasRouteOverrides = Object.keys(overrides).some(
    (source) => source.endsWith('.tsx') || source === 'editor-navigation.ts',
  )
  if (!hasRouteOverrides && canonicalEditorRouteTruth) return canonicalEditorRouteTruth
  const manifest = productionSources()
    .map((source) => relative(uiRoot, source))
    .join('\n')
  const components = new Set()
  const canonicalDesignSystemTags = new Set()
  const roots = [
    ...[...registeredRouteRoots(overrides).values()].flat(),
    { source: 'App.tsx', component: 'App' },
    { source: 'ProjectPicker.tsx', component: 'ProjectPicker' },
  ]
  const seenRoots = new Set()
  for (const root of roots) {
    const rootIdentity = `${root.source}@${root.component}#${root.initialNode?.pos ?? 'root'}`
    if (seenRoots.has(rootIdentity)) continue
    seenRoots.add(rootIdentity)
    const reachable = cachedReachableJsxOwners(root.source, root.component, {
      initialNode: root.initialNode,
      manifest,
      overrides,
    })
    for (const element of reachable.elements) {
      components.add(`${element.source}@${element.component}`)
      if (element.governed && element.tag.startsWith('Ds'))
        canonicalDesignSystemTags.add(element.tag)
    }
  }
  const result = { components, canonicalDesignSystemTags }
  if (!hasRouteOverrides) canonicalEditorRouteTruth = result
  return result
}

export const {
  deriveTextOverflowCssCensus,
  deriveTextOverflowAdoptionSeed,
  validateTextOverflowAdoption,
} = createTextOverflowAudit({
  readUiSource,
  routeTruth: editorRouteTruth,
  componentSources: () =>
    filesUnder(uiRoot)
      .filter(
        (source) =>
          source.endsWith('.tsx') &&
          !source.endsWith('.test.tsx') &&
          !source.includes('/__tests__/'),
      )
      .map((source) => relative(uiRoot, source))
      .sort(),
})

const reservedBusinessMarkerSourceCache = new Map()

function scanReservedBusinessMarkers(overrides = {}) {
  const workspace = []
  const forbidden = []
  for (const absolutePath of productionSources()) {
    const sourcePath = relative(uiRoot, absolutePath)
    const content = readUiSource(sourcePath, overrides)
    const cachedCandidates = reservedBusinessMarkerSourceCache.get(sourcePath) ?? []
    const cached = cachedCandidates.find((candidate) => candidate.content === content)
    if (cached) {
      workspace.push(...cached.workspace)
      forbidden.push(...cached.forbidden)
      continue
    }
    const sourceWorkspace = []
    const sourceForbidden = []
    const source = parsedReachableModule(sourcePath, content)
    const scopedValues = cachedScopedValues(source)
    const resolveStaticValue = (expression, usage, resolving = new Set()) => {
      const current = unwrapExpression(expression)
      if (!current) return staticUnknown
      if (ts.isIdentifier(current)) {
        if (current.text === 'undefined') return undefined
        const binding = resolveScopedValueAt(scopedValues, current.text, usage)
        if (
          !binding ||
          binding.declaration.pos > usage.pos ||
          !ts.isVariableDeclaration(binding.declaration) ||
          !binding.declaration.initializer
        )
          return staticUnknown
        const key = `${current.text}@${binding.declaration.pos}`
        if (resolving.has(key)) return staticUnknown
        resolving.add(key)
        const value = resolveStaticValue(
          binding.declaration.initializer,
          binding.declaration,
          resolving,
        )
        resolving.delete(key)
        return value
      }
      if (ts.isStringLiteral(current) || ts.isNoSubstitutionTemplateLiteral(current))
        return current.text
      if (ts.isTemplateExpression(current)) {
        let value = current.head.text
        for (const span of current.templateSpans) {
          const expressionValue = resolveStaticValue(span.expression, usage, resolving)
          if (expressionValue === staticUnknown) return staticUnknown
          value += String(expressionValue) + span.literal.text
        }
        return value
      }
      if (
        ts.isBinaryExpression(current) &&
        current.operatorToken.kind === ts.SyntaxKind.PlusToken
      ) {
        const left = resolveStaticValue(current.left, usage, resolving)
        const right = resolveStaticValue(current.right, usage, resolving)
        if (left === staticUnknown || right === staticUnknown) return staticUnknown
        return typeof left === 'string' || typeof right === 'string'
          ? String(left) + String(right)
          : Number(left) + Number(right)
      }
      if (current.kind === ts.SyntaxKind.TrueKeyword) return true
      if (current.kind === ts.SyntaxKind.FalseKeyword) return false
      if (current.kind === ts.SyntaxKind.NullKeyword) return null
      if (ts.isNumericLiteral(current)) return Number(current.text)
      return staticUnknown
    }
    const staticPropertyName = (name, usage) => {
      const current = unwrapExpression(name)
      if (ts.isIdentifier(current) || ts.isStringLiteral(current) || ts.isNumericLiteral(current))
        return current.text
      if (ts.isComputedPropertyName(current)) {
        const value = resolveStaticValue(current.expression, usage)
        return typeof value === 'string' || typeof value === 'number' ? String(value) : undefined
      }
      return undefined
    }
    const resolveStaticObject = (expression, usage, resolving = new Set()) => {
      const current = unwrapExpression(expression)
      if (current && ts.isIdentifier(current)) {
        const binding = resolveScopedValueAt(scopedValues, current.text, usage)
        if (
          !binding ||
          binding.declaration.pos > usage.pos ||
          !ts.isVariableDeclaration(binding.declaration) ||
          !binding.declaration.initializer
        )
          return undefined
        const key = `${current.text}@${binding.declaration.pos}`
        if (resolving.has(key)) return undefined
        resolving.add(key)
        const result = resolveStaticObject(
          binding.declaration.initializer,
          binding.declaration,
          resolving,
        )
        resolving.delete(key)
        return result
      }
      if (!current || !ts.isObjectLiteralExpression(current)) return undefined
      const properties = new Map()
      for (const property of current.properties) {
        if (ts.isSpreadAssignment(property)) {
          const spread = resolveStaticObject(property.expression, usage, resolving)
          if (!spread) return undefined
          for (const [name, value] of spread) properties.set(name, value)
          continue
        }
        if (!('name' in property) || !property.name) continue
        const name = staticPropertyName(property.name, usage)
        if (!name) return undefined
        if (ts.isPropertyAssignment(property)) properties.set(name, property.initializer)
        else if (ts.isShorthandPropertyAssignment(property)) properties.set(name, property.name)
        else return undefined
      }
      return properties
    }
    const mergeClassValues = (left, right) => {
      const merged = new Set()
      for (const prefix of left)
        for (const suffix of right) {
          merged.add(`${prefix}${suffix}`)
          if (merged.size > 64) return undefined
        }
      return merged
    }
    const resolveStaticClassValues = (expression, usage, resolving = new Set()) => {
      const current = unwrapExpression(expression)
      if (!current) return new Set([''])
      if (ts.isIdentifier(current)) {
        if (current.text === 'undefined') return new Set([''])
        const binding = resolveScopedValueAt(scopedValues, current.text, usage)
        if (
          !binding ||
          binding.declaration.pos > usage.pos ||
          !ts.isVariableDeclaration(binding.declaration) ||
          !binding.declaration.initializer
        )
          return undefined
        const key = `${current.text}@${binding.declaration.pos}`
        if (resolving.has(key)) return undefined
        resolving.add(key)
        const values = resolveStaticClassValues(
          binding.declaration.initializer,
          binding.declaration,
          resolving,
        )
        resolving.delete(key)
        return values
      }
      if (ts.isStringLiteral(current) || ts.isNoSubstitutionTemplateLiteral(current))
        return new Set([current.text])
      if (ts.isNumericLiteral(current)) return new Set([current.text])
      if (current.kind === ts.SyntaxKind.FalseKeyword || current.kind === ts.SyntaxKind.NullKeyword)
        return new Set([''])
      if (ts.isConditionalExpression(current)) {
        const whenTrue = resolveStaticClassValues(current.whenTrue, usage, resolving)
        const whenFalse = resolveStaticClassValues(current.whenFalse, usage, resolving)
        if (!whenTrue || !whenFalse) return undefined
        return new Set([...whenTrue, ...whenFalse])
      }
      if (ts.isBinaryExpression(current)) {
        if (current.operatorToken.kind === ts.SyntaxKind.PlusToken) {
          const left = resolveStaticClassValues(current.left, usage, resolving)
          const right = resolveStaticClassValues(current.right, usage, resolving)
          return left && right ? mergeClassValues(left, right) : undefined
        }
        if (current.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
          const right = resolveStaticClassValues(current.right, usage, resolving)
          return right ? new Set(['', ...right]) : undefined
        }
        if (
          current.operatorToken.kind === ts.SyntaxKind.BarBarToken ||
          current.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken
        ) {
          const left = resolveStaticClassValues(current.left, usage, resolving)
          const right = resolveStaticClassValues(current.right, usage, resolving)
          return left && right ? new Set([...left, ...right]) : undefined
        }
      }
      if (ts.isTemplateExpression(current)) {
        let values = new Set([current.head.text])
        for (const span of current.templateSpans) {
          const expressions = resolveStaticClassValues(span.expression, usage, resolving)
          if (!expressions) return undefined
          const withExpression = mergeClassValues(values, expressions)
          if (!withExpression) return undefined
          const withLiteral = mergeClassValues(withExpression, new Set([span.literal.text]))
          if (!withLiteral) return undefined
          values = withLiteral
        }
        return values
      }
      return undefined
    }
    const readAttributeClassValues = (attribute, usage) => {
      if (!attribute.initializer) return new Set([''])
      if (ts.isStringLiteral(attribute.initializer)) return new Set([attribute.initializer.text])
      if (ts.isJsxExpression(attribute.initializer) && attribute.initializer.expression)
        return resolveStaticClassValues(attribute.initializer.expression, usage)
      return undefined
    }
    const visit = (node) => {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const intrinsic = /^[a-z]/.test(jsxTag(node))
        const tokens = new Set(classTokens(node))
        const markerNames = new Set()
        for (const attribute of node.attributes.properties) {
          if (ts.isJsxAttribute(attribute)) {
            const name = attribute.name.getText(source)
            if (name === 'className') {
              const values = readAttributeClassValues(attribute, node)
              if (!values && intrinsic)
                sourceForbidden.push(
                  `${sourcePath} uses an unverified dynamic intrinsic className; reserved design-system classes must be statically auditable`,
                )
              for (const value of values ?? [])
                for (const token of value.split(/\s+/).filter(Boolean)) tokens.add(token)
            }
            if (name.startsWith('data-ds-scroll-')) markerNames.add(name)
            continue
          }
          const spread = resolveStaticObject(attribute.expression, node)
          if (!spread) {
            if (intrinsic)
              sourceForbidden.push(
                `${sourcePath} uses an unverified intrinsic JSX spread; reserved design-system classes and markers must be statically auditable`,
              )
            continue
          }
          for (const [name, expression] of spread) {
            if (name === 'className') {
              const values = resolveStaticClassValues(expression, node)
              if (!values && intrinsic)
                sourceForbidden.push(
                  `${sourcePath} uses an unverified dynamic intrinsic className; reserved design-system classes must be statically auditable`,
                )
              for (const value of values ?? [])
                for (const token of value.split(/\s+/).filter(Boolean)) tokens.add(token)
            }
            if (name.startsWith('data-ds-scroll-')) markerNames.add(name)
          }
        }
        const selector = intrinsicClassSelector(node)
        for (const token of tokens) {
          if (token === 'ds-object-workspace' || token === 'ds-object-workspace__content')
            sourceWorkspace.push({
              source: sourcePath,
              selector: selector ?? `${jsxTag(node)}[class:${token}]`,
            })
          else if (token.startsWith('ds-catalog-') || token === 'sprite-list')
            sourceForbidden.push(`${sourcePath} uses reserved raw class ${token}`)
        }
        for (const name of markerNames)
          sourceForbidden.push(`${sourcePath} uses reserved raw marker ${name}`)
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
    cachedCandidates.unshift({ content, workspace: sourceWorkspace, forbidden: sourceForbidden })
    if (cachedCandidates.length > 4) cachedCandidates.length = 4
    reservedBusinessMarkerSourceCache.set(sourcePath, cachedCandidates)
    workspace.push(...sourceWorkspace)
    forbidden.push(...sourceForbidden)
  }
  return { workspace, forbidden }
}

function validateWorkspaceLegacyExceptions(entries, production, overrides) {
  const problems = []
  const byId = new Map()
  const expected = new Map()
  const declaredRegistryPairs = new Set()
  const entryKeys = [
    'debtCard',
    'id',
    'reason',
    'registries',
    'removalCondition',
    'selectors',
    'source',
    'verification',
  ].sort()
  const selectorKeys = ['count', 'selector']
  if (!Array.isArray(entries))
    return {
      problems: ['design-system-adoption.json workspaceLegacyExceptions must be an array'],
      byId,
      declaredRegistryPairs,
    }
  const board = readFileSync(join(repositoryRoot, 'docs/tasks/board.md'), 'utf8')
  for (const [index, entry] of entries.entries()) {
    if (!entry || typeof entry !== 'object') {
      problems.push(`workspaceLegacyExceptions[${index}] must be an object`)
      continue
    }
    if (JSON.stringify(Object.keys(entry).sort()) !== JSON.stringify(entryKeys))
      problems.push(`workspaceLegacyExceptions[${index}] must use exactly ${entryKeys.join(', ')}`)
    if (typeof entry.id !== 'string' || !entry.id) {
      problems.push(`workspaceLegacyExceptions[${index}].id must be non-empty`)
      continue
    }
    const initialErrors = problems.length
    if (byId.has(entry.id)) problems.push(`duplicate workspace legacy exception ${entry.id}`)
    if (!production.has(entry.source))
      problems.push(`${entry.id} source must name a production TSX file`)
    if (!Array.isArray(entry.registries) || !entry.registries.length)
      problems.push(`${entry.id} registries must be non-empty`)
    else {
      const seenRegistries = new Set()
      for (const [registryIndex, registryId] of entry.registries.entries()) {
        if (typeof registryId !== 'string' || !registryId.trim()) {
          problems.push(`${entry.id} registries[${registryIndex}] must be non-empty`)
          continue
        }
        if (seenRegistries.has(registryId))
          problems.push(`${entry.id} has duplicate registry ${registryId}`)
        seenRegistries.add(registryId)
        declaredRegistryPairs.add(`${entry.id}@${registryId}`)
      }
    }
    for (const key of ['reason', 'verification', 'removalCondition'])
      if (typeof entry[key] !== 'string' || !entry[key].trim())
        problems.push(`${entry.id} ${key} must be non-empty`)
    if (
      typeof entry.debtCard !== 'string' ||
      !/^docs\/tasks\/(?:cards|archive\/done)\/[A-Za-z0-9_-]+\.md$/.test(entry.debtCard) ||
      !statSync(join(repositoryRoot, entry.debtCard), { throwIfNoEntry: false })
    )
      problems.push(`${entry.id} debtCard must resolve to a task card`)
    else {
      const boardLink = entry.debtCard.slice('docs/tasks/'.length)
      if (!board.includes(`](${boardLink})`))
        problems.push(`${entry.id} debtCard must be listed on docs/tasks/board.md`)
    }
    if (!Array.isArray(entry.selectors) || !entry.selectors.length) {
      problems.push(`${entry.id} selectors must be non-empty`)
      continue
    }
    for (const [selectorIndex, selector] of entry.selectors.entries()) {
      if (
        !selector ||
        typeof selector !== 'object' ||
        JSON.stringify(Object.keys(selector).sort()) !== JSON.stringify(selectorKeys)
      ) {
        problems.push(`${entry.id} selectors[${selectorIndex}] must use exactly count, selector`)
        continue
      }
      if (typeof selector.selector !== 'string' || !selector.selector)
        problems.push(`${entry.id} selectors[${selectorIndex}].selector must be non-empty`)
      if (!Number.isInteger(selector.count) || selector.count < 1)
        problems.push(`${entry.id} selectors[${selectorIndex}].count must be positive`)
      const identity = `${entry.source}#${selector.selector}`
      if (expected.has(identity)) problems.push(`duplicate workspace legacy selector ${identity}`)
      else expected.set(identity, selector.count)
    }
    if (problems.length === initialErrors) byId.set(entry.id, entry)
  }

  const actual = new Map()
  const scan = scanReservedBusinessMarkers(overrides)
  problems.push(...scan.forbidden)
  for (const usage of scan.workspace) {
    const identity = `${usage.source}#${usage.selector}`
    actual.set(identity, (actual.get(identity) ?? 0) + 1)
  }
  for (const [identity, count] of actual)
    if (!expected.has(identity))
      problems.push(`unregistered raw workspace marker ${identity} (${count})`)
  for (const [identity, count] of expected) {
    const actualCount = actual.get(identity) ?? 0
    if (actualCount !== count)
      problems.push(
        `workspace legacy selector ${identity} expected ${count}, rendered ${actualCount}`,
      )
  }
  return { problems, byId, declaredRegistryPairs }
}

function cssElementOwnsVerticalScroll(metadata, elements, overrides = {}) {
  return deriveCssElementScrollContracts(
    metadata,
    elements,
    readUiSource('editor.css', overrides),
  ).some((scenario) => scenario.y.scroll)
}

const actionTags = new Set([
  'DsActionGroup',
  'DsButton',
  'DsIconButton',
  'DsPressable',
  'DsReorderMoveButton',
  'DsToolbar',
])

function validateOwnerSummary(page, role, owners, problems) {
  const summary = page.owners?.[role]
  const expected = [...new Set(owners)].sort().join(' + ')
  if (
    expected ? summary !== expected : typeof summary !== 'string' || !/^N\/A:\s*\S/.test(summary)
  ) {
    problems.push(
      `${page.registry} ${role} owner summary must be ${expected || 'an explained N/A'}`,
    )
  }
}

export function validateAdoption(document, overrides = {}) {
  const problems = []
  if (
    !document ||
    document.version !== 4 ||
    !Array.isArray(document.pages) ||
    !Array.isArray(document.catalogScrollOwners) ||
    !Array.isArray(document.overlayExceptions) ||
    !Array.isArray(document.workspaceLegacyExceptions)
  )
    return [
      'design-system-adoption.json must contain { version: 4, catalogScrollOwners: [], overlayExceptions: [], workspaceLegacyExceptions: [], pages: [] }',
    ]
  const production = new Set(productionSources().map((path) => relative(uiRoot, path)))
  const legacyValidation = validateWorkspaceLegacyExceptions(
    document.workspaceLegacyExceptions,
    production,
    overrides,
  )
  problems.push(...legacyValidation.problems)
  const catalogScrollByRegistry = indexCatalogScrollOwners(document.catalogScrollOwners, problems)
  let expected
  try {
    expected = registeredRouteRoots(overrides)
  } catch (error) {
    return [...problems, error instanceof Error ? error.message : String(error)]
  }
  const sourceManifest = [...production].join('\n')
  let overlayTruth = {}
  try {
    overlayTruth = routedOverlays(expected, sourceManifest, overrides)
    problems.push(
      ...validateOverlayExceptions(
        document.overlayExceptions,
        new Set(expected.keys()),
        overlayTruth,
        production,
        {
          sourceFor: (sourcePath) =>
            parsedReachableModule(sourcePath, readUiSource(sourcePath, overrides)),
          css: readUiSource('editor.css', overrides),
        },
      ),
    )
  } catch (error) {
    problems.push(
      `overlay adoption truth invalid: ${error instanceof Error ? error.message : String(error)}`,
    )
  }
  const actual = new Map()
  const linkedLegacyRegistryPairs = new Set()
  const legacyRegistries = new Set(
    [...legacyValidation.declaredRegistryPairs].map((pair) => pair.slice(pair.indexOf('@') + 1)),
  )
  const ownerKeys = ['action', 'catalog', 'field', 'overlay', 'scroll']
  for (const [index, page] of document.pages.entries()) {
    if (!page || typeof page !== 'object') {
      problems.push(`pages[${index}] must be an object`)
      continue
    }
    if (typeof page.registry !== 'string' || !page.registry)
      problems.push(`pages[${index}].registry must be non-empty`)
    else if (actual.has(page.registry)) problems.push(`duplicate registry ${page.registry}`)
    else actual.set(page.registry, page)
    if (!['unadopted', 'partial', 'adopted', 'exception'].includes(page.status))
      problems.push(`pages[${index}].status is invalid`)
    const expectedStatus = legacyRegistries.has(page.registry) ? 'exception' : 'adopted'
    if (page.status !== expectedStatus)
      problems.push(
        `${page.registry} status must be ${expectedStatus}${expectedStatus === 'exception' ? ' while a workspace legacy exception is linked' : ''}`,
      )
    const routedRoots = expected.get(page.registry)
    if (!routedRoots) continue
    const components = Array.isArray(page.components) ? page.components : []
    if (!components.length) problems.push(`pages[${index}].components must be non-empty`)
    else
      for (const component of components) {
        if (typeof component !== 'string' || !component.endsWith('.tsx'))
          problems.push(`pages[${index}] has invalid component ${String(component)}`)
        else if (!production.has(component))
          problems.push(`pages[${index}] component must be a production TSX path: ${component}`)
      }
    if (
      !page.owners ||
      JSON.stringify(Object.keys(page.owners).sort()) !== JSON.stringify(ownerKeys)
    )
      problems.push(`pages[${index}].owners must use exactly ${ownerKeys.join(', ')}`)
    else
      for (const key of ownerKeys)
        if (typeof page.owners[key] !== 'string' || !page.owners[key].trim())
          problems.push(`pages[${index}].owners.${key} must be non-empty`)
    const expectedOverlay = overlayTruth[page.registry]
    const overlayScopes = page.ownerEvidence?.overlay
    if (!Array.isArray(overlayScopes) || !overlayScopes.length)
      problems.push(`pages[${index}].ownerEvidence.overlay must be a non-empty array`)
    const validOverlayScopes = []
    for (const [scopeIndex, scope] of (Array.isArray(overlayScopes)
      ? overlayScopes
      : []
    ).entries()) {
      if (
        !scope ||
        typeof scope !== 'object' ||
        JSON.stringify(Object.keys(scope).sort()) !==
          JSON.stringify(['component', 'kinds', 'source']) ||
        !Array.isArray(scope.kinds) ||
        scope.kinds.some((kind) => !overlayKinds.has(kind)) ||
        JSON.stringify([...scope.kinds].sort()) !== JSON.stringify(scope.kinds)
      ) {
        problems.push(
          `pages[${index}].ownerEvidence.overlay[${scopeIndex}] must use exactly component, kinds, source with sorted valid kinds`,
        )
        continue
      }
      validOverlayScopes.push(scope)
    }
    if (
      expectedOverlay &&
      JSON.stringify(validOverlayScopes) !== JSON.stringify(expectedOverlay.evidence)
    )
      problems.push(`${page.registry} overlay evidence must exactly match routed overlay truth`)
    const expectedOverlayOwner = expectedOverlay?.owners.length
      ? expectedOverlay.owners.join(' + ')
      : 'N/A: no route-live anchored popup or modal'
    if (page.owners?.overlay !== expectedOverlayOwner)
      problems.push(
        `${page.registry} overlay owner must be ${expectedOverlayOwner}; received ${page.owners?.overlay ?? '(missing)'}`,
      )
    for (const source of expectedOverlay?.components ?? [])
      if (!components.includes(source))
        problems.push(`${page.registry} routed overlay source is not registered: ${source}`)
    if (page.owners && typeof page.owners.field === 'string') {
      const scopes = page.ownerEvidence?.field
      if (!Array.isArray(scopes) || !scopes.length)
        problems.push(`pages[${index}].ownerEvidence.field must be a non-empty array`)
      const validScopes = []
      for (const [scopeIndex, scope] of (Array.isArray(scopes) ? scopes : []).entries()) {
        if (
          !scope ||
          typeof scope !== 'object' ||
          JSON.stringify(Object.keys(scope).sort()) !== JSON.stringify(['component', 'source'])
        ) {
          problems.push(
            `pages[${index}].ownerEvidence.field[${scopeIndex}] must use exactly component, source`,
          )
          continue
        }
        validScopes.push(scope)
      }
      const expectedScopes = routedRoots.map(publicRoot)
      const scopeIdentity = (scope) => `${scope.source}@${scope.component}`
      if (
        JSON.stringify(validScopes.map(scopeIdentity).sort()) !==
        JSON.stringify(expectedScopes.map(scopeIdentity).sort())
      )
        problems.push(
          `${page.registry} field evidence must exactly match routed roots ${expectedScopes.map(scopeIdentity).join(', ') || '(missing)'}`,
        )

      const reachable = new Set()
      const ownerSources = new Set()
      const visitedSources = new Set()
      for (const root of routedRoots) {
        try {
          const result = cachedReachableJsxOwners(root.source, root.component, {
            initialNode: root.initialNode,
            manifest: sourceManifest,
            overrides,
          })
          for (const tag of result.tags) reachable.add(tag)
          for (const source of result.ownerSources) ownerSources.add(source)
          for (const source of result.visitedSources) visitedSources.add(source)
        } catch (error) {
          problems.push(
            `${page.registry} routed field root invalid: ${error instanceof Error ? error.message : String(error)}`,
          )
        }
      }
      const registeredComponents = new Set(components)
      const requiredComponents = new Set([
        ...routedRoots.map((root) => root.source),
        ...ownerSources,
      ])
      for (const source of requiredComponents)
        if (!registeredComponents.has(source))
          problems.push(`${page.registry} routed field source is not registered: ${source}`)
      for (const source of registeredComponents)
        if (!visitedSources.has(source))
          problems.push(
            `${page.registry} component is not reachable from its routed roots: ${source}`,
          )

      const isNotApplicable = page.owners.field.startsWith('N/A:')
      if (isNotApplicable && !page.owners.field.slice('N/A:'.length).trim())
        problems.push(`${page.registry} field owner N/A must include an explanation`)
      const fieldOwnerTokens = isNotApplicable
        ? []
        : page.owners.field
            .split('+')
            .map((token) => token.trim())
            .filter(Boolean)
      if (!isNotApplicable && fieldOwnerTokens.length === 0)
        problems.push(
          `pages[${index}].owners.field must name a production JSX owner or use an explained N/A`,
        )
      for (const token of fieldOwnerTokens)
        if (!isFieldOwnerToken(token))
          problems.push(
            `${page.registry} field owner ${token} is not a governed field/control owner`,
          )
      for (const token of fieldOwnerTokens)
        if (![...reachable].some((tag) => fieldOwnerTokenForTag(tag) === token))
          problems.push(
            `${page.registry} field owner ${token} is not rendered by its routed field root`,
          )
      const renderedFieldOwners = new Set([...reachable].map(fieldOwnerTokenForTag).filter(Boolean))
      if (isNotApplicable && renderedFieldOwners.size)
        problems.push(
          `${page.registry} field owner is N/A but renders ${[...renderedFieldOwners].sort().join(', ')}`,
        )
      for (const token of renderedFieldOwners)
        if (!fieldOwnerTokens.includes(token))
          problems.push(`${page.registry} renders unregistered field/control owner ${token}`)
    }

    const catalogScrollEntry = catalogScrollByRegistry.get(page.registry)
    if (!catalogScrollEntry) {
      problems.push(`${page.registry} catalog/scroll owner truth is missing`)
      continue
    }
    const routedCallsiteCandidates = new Map()
    const routedElementMetadata = new Map()
    const routedUncertainties = new Set()
    for (const root of routedRoots) {
      try {
        const result = cachedReachableJsxOwners(root.source, root.component, {
          initialNode: root.initialNode,
          manifest: sourceManifest,
          overrides,
        })
        for (const callsite of result.callsites) {
          const key = `${callsiteBaseIdentity(callsite)}#${callsite.trace}`
          routedCallsiteCandidates.set(key, callsite)
        }
        for (const element of result.elements ?? []) {
          const existing = routedElementMetadata.get(element.elementSite)
          if (
            existing &&
            (existing.source !== element.source ||
              existing.component !== element.component ||
              existing.position !== element.position ||
              existing.ancestorSites.join('>') !== element.ancestorSites.join('>'))
          )
            problems.push(
              `${page.registry} routed element identity collision: ${element.elementSite}`,
            )
          else routedElementMetadata.set(element.elementSite, element)
        }
        for (const uncertainty of result.uncertainties) routedUncertainties.add(uncertainty)
      } catch (error) {
        problems.push(
          `${page.registry} routed catalog/scroll root invalid: ${error instanceof Error ? error.message : String(error)}`,
        )
      }
    }
    for (const uncertainty of routedUncertainties) problems.push(`${page.registry} ${uncertainty}`)
    const actions = [...routedElementMetadata.values()]
      .filter((e) => e.governed && actionTags.has(e.tag))
      .map((e) => e.tag)
    validateOwnerSummary(page, 'action', actions, problems)
    for (const role of ['catalog', 'scroll'])
      validateOwnerSummary(
        page,
        role,
        catalogScrollEntry[role]
          .map((entry) => entry.owner)
          .filter((owner) => !owner.startsWith('N/A:')),
        problems,
      )
    problems.push(
      ...validateCatalogScrollOwners({
        registry: page.registry,
        catalogScrollEntry,
        routedCallsiteCandidates,
        routedElementMetadata,
        legacyById: legacyValidation.byId,
        linkedLegacyRegistryPairs,
        css: readUiSource('editor.css', overrides),
      }),
    )
  }
  for (const id of expected.keys())
    if (!actual.has(id)) problems.push(`registry page missing: ${id}`)
  for (const id of actual.keys()) if (!expected.has(id)) problems.push(`stale registry page: ${id}`)
  for (const id of expected.keys())
    if (!catalogScrollByRegistry.has(id)) problems.push(`catalog/scroll registry missing: ${id}`)
  for (const id of catalogScrollByRegistry.keys())
    if (!expected.has(id)) problems.push(`stale catalog/scroll registry: ${id}`)
  const allLegacyRegistryPairs = new Set([
    ...legacyValidation.declaredRegistryPairs,
    ...linkedLegacyRegistryPairs,
  ])
  for (const pair of allLegacyRegistryPairs) {
    const declared = legacyValidation.declaredRegistryPairs.has(pair)
    const linked = linkedLegacyRegistryPairs.has(pair)
    if (declared && !linked)
      problems.push(`workspace legacy exception pair is not owner-linked: ${pair}`)
    if (linked && !declared) problems.push(`workspace legacy owner pair is not declared: ${pair}`)
  }
  for (const [id, exception] of legacyValidation.byId)
    for (const registryId of exception.registries)
      if (!expected.has(registryId)) problems.push(`${id} references stale registry ${registryId}`)
  return problems
}

export { validateWorkspaceConnectors } from './design-system-dispatch.mjs'
export { evaluateAllowlist, validateAllowlist }

const report = createDesignSystemAuditReport({
  paths: {
    actionGroup: actionGroupAdoptionPath,
    adoption: adoptionPath,
    allowlist: allowlistPath,
    effectCard: effectCardAdoptionPath,
    textOverflow: textOverflowAdoptionPath,
  },
  collectViolations,
  deriveTextOverflowAdoptionSeed,
  evaluateAllowlist,
  productionSourceCount: () => productionSources().length,
  validateActionGroupAdoption,
  validateAdoption,
  validateEffectCardAdoption,
  validateTextOverflowAdoption,
})

export const { printAdoptionMatrix, printTextOverflowAdoptionDraft, runDesignSystemGate } = report
