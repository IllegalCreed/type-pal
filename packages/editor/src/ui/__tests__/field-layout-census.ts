import { dirname, join, sep } from 'node:path'
import ts from 'typescript'
import {
  cachedScopedValues,
  enclosingNamedComponent,
  hasVisibleLocalBinding,
  jsxAttribute,
  jsxClassValueTokens,
} from '../../../scripts/design-system-audit-ast.mjs'
import {
  assertOfficialDesignSystemTag,
  componentAliasTarget,
  isLayoutFieldComponent,
  localInitializer,
  namedImports,
  officialDesignSystemBindings,
  portalNames,
  productionSources,
  watchedComponents,
} from './field-layout-source.js'

function staticAttribute(
  opening: ts.JsxOpeningLikeElement,
  name: string,
  sourceFile: ts.SourceFile,
  source: string,
): string | undefined {
  const attribute = jsxAttribute(opening, name)
  if (!attribute) return undefined
  const initializer = attribute.initializer
  if (initializer && ts.isStringLiteral(initializer)) return initializer.text
  if (
    initializer &&
    ts.isJsxExpression(initializer) &&
    initializer.expression &&
    (ts.isStringLiteral(initializer.expression) ||
      ts.isNoSubstitutionTemplateLiteral(initializer.expression))
  )
    return initializer.expression.text
  throw new Error(
    `${source}: ${opening.tagName.getText(sourceFile)} ${name} must be a static string literal; received ${attribute.getText(sourceFile)}`,
  )
}

export function staticFieldGroupLabelTrack(
  opening: ts.JsxOpeningLikeElement,
  sourceFile: ts.SourceFile,
  source: string,
): 'default' | 'wide' {
  const labelTrack = staticAttribute(opening, 'labelTrack', sourceFile, source) ?? 'default'
  if (labelTrack !== 'default' && labelTrack !== 'wide')
    throw new Error(`${source}: unsupported DsFieldGroup labelTrack ${labelTrack}`)
  return labelTrack
}

function namedComponent(node: ts.Node, sourceFile: ts.SourceFile, source: string) {
  const name = enclosingNamedComponent(node)
  if (!name)
    throw new Error(
      `${source}: field layout must belong to a named component near ${node.getText(sourceFile).slice(0, 80)}`,
    )
  return name
}

function hasJsxAncestor(node: ts.Node, tag: string, sourceFile: ts.SourceFile): boolean {
  let current: ts.Node | undefined = node.parent
  while (current) {
    if (ts.isJsxElement(current) && current.openingElement.tagName.getText(sourceFile) === tag)
      return true
    current = current.parent
  }
  return false
}

export function hasExactClassToken(node: ts.JsxAttribute, token: string) {
  return jsxClassValueTokens(node.initializer).includes(token)
}
export function inspectorShellCallsite(
  node: ts.JsxOpeningLikeElement,
  sourceFile: ts.SourceFile,
): boolean {
  let current: ts.Node | undefined = node
  while (current) {
    const opening = ts.isJsxElement(current)
      ? current.openingElement
      : ts.isJsxOpeningElement(current) || ts.isJsxSelfClosingElement(current)
        ? current
        : undefined
    if (opening?.tagName.getText(sourceFile) === 'DsInspectorHost') return true
    if (
      ts.isJsxAttribute(current) &&
      current.name.getText(sourceFile) === 'inspector' &&
      (ts.isJsxOpeningElement(current.parent.parent) ||
        ts.isJsxSelfClosingElement(current.parent.parent)) &&
      current.parent.parent.tagName.getText(sourceFile) === 'DsWorkbench'
    )
      return true
    current = current.parent
  }
  return false
}

export function unsafePropertyGridPortals(sourceFile: ts.SourceFile, source: string): string[] {
  const names = portalNames(sourceFile)
  const bindings = cachedScopedValues(sourceFile)
  function containsPropertyGrid(node: ts.Node, seen = new Set<ts.Node>()): boolean {
    if (seen.has(node)) return false
    seen.add(node)
    if (ts.isIdentifier(node)) {
      const declaration = localInitializer(node)
      return declaration !== undefined && containsPropertyGrid(declaration, seen)
    }
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      node.tagName.getText(sourceFile) === 'DsPropertyGrid'
    )
      return true
    return Boolean(ts.forEachChild(node, (child) => containsPropertyGrid(child, seen) || undefined))
  }
  const violations: string[] = []
  function visit(node: ts.Node): void {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      names.has(node.expression.text) &&
      !hasVisibleLocalBinding(bindings, node.expression.text, node) &&
      node.arguments[0] &&
      containsPropertyGrid(node.arguments[0])
    ) {
      const line = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1
      violations.push(`${source}:${line}`)
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return violations
}

const governedInlineStyleKeys = new Set([
  'grid',
  'gridTemplate',
  'gridTemplateColumns',
  '--ds-field-label-track',
  '--ds-field-label-track-wide',
  '--ds-inspector-property-label-track',
])

export function governedInlineStyleViolations(sourceFile: ts.SourceFile, source: string): string[] {
  const violations: string[] = []
  function inspect(expression: ts.Expression, seen = new Set<ts.Node>()): void {
    if (
      ts.isParenthesizedExpression(expression) ||
      ts.isAsExpression(expression) ||
      ts.isSatisfiesExpression(expression)
    ) {
      inspect(expression.expression, seen)
      return
    }
    if (ts.isConditionalExpression(expression)) {
      inspect(expression.whenTrue, seen)
      inspect(expression.whenFalse, seen)
      return
    }
    if (ts.isIdentifier(expression)) {
      if (seen.has(expression)) return
      const declaration = localInitializer(expression)
      if (declaration) inspect(declaration, new Set(seen).add(expression))
      return
    }
    if (!ts.isObjectLiteralExpression(expression)) return
    for (const property of expression.properties) {
      if (ts.isSpreadAssignment(property)) {
        inspect(property.expression, seen)
        continue
      }
      const name =
        property.name && ts.isComputedPropertyName(property.name)
          ? property.name.expression
          : property.name
      const key =
        name && (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name))
          ? name.text
          : undefined
      if (key && governedInlineStyleKeys.has(key)) {
        const line =
          sourceFile.getLineAndCharacterOfPosition(property.getStart(sourceFile)).line + 1
        violations.push(`${source}:${line}:${key}`)
      }
      if (ts.isPropertyAssignment(property)) inspect(property.initializer, seen)
    }
  }

  function visit(node: ts.Node): void {
    if (
      ts.isJsxAttribute(node) &&
      node.name.getText(sourceFile) === 'style' &&
      node.initializer &&
      ts.isJsxExpression(node.initializer) &&
      node.initializer.expression
    )
      inspect(node.initializer.expression)
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return violations
}

export function forbiddenDesignSystemOwnerAliases(sourceFile: ts.SourceFile): string[] {
  const origins = new Map<string, string>()
  const edges: Array<{ local: string; target: string }> = []
  function visit(node: ts.Node): void {
    if (ts.isImportSpecifier(node) && !node.isTypeOnly && !node.parent.parent.isTypeOnly) {
      const imported = node.propertyName?.text ?? node.name.text
      if (watchedComponents.has(imported) || isLayoutFieldComponent(imported))
        origins.set(node.name.text, imported)
    }
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      const target = componentAliasTarget(node.initializer)
      if (target) edges.push({ local: node.name.text, target })
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  let changed = true
  while (changed) {
    changed = false
    for (const edge of edges) {
      const origin = origins.get(edge.target)
      if (!origin || origins.has(edge.local)) continue
      origins.set(edge.local, origin)
      changed = true
    }
  }
  return [...origins]
    .filter(([local, origin]) => local !== origin && /^[A-Z]/.test(local))
    .map(([local, origin]) => `${origin} as ${local}`)
    .sort()
}

export function productionCensus() {
  const groups: Array<{
    source: string
    component: string
    responsive: number
    stacked: number
    labelTrack?: 'wide'
  }> = []
  const inlineFields: Array<{
    source: string
    component: string
    fieldComponent: string
    label: string
    className: string
  }> = []
  const detachedPropertyGrids: Array<{
    source: string
    component: string
    propertyGrids: number
  }> = []
  const rawFieldClasses: string[] = []
  const businessInspectorHosts: Array<{ source: string; component: string }> = []
  const businessInspectorTabs: Array<{ source: string; component: string }> = []
  const invalidInspectorShells: string[] = []
  const unsafeInspectorPortals: string[] = []
  const inlineLayoutStyles: string[] = []
  const fieldGroupBusinessClasses = new Set<string>()
  const indirectPropertyRowOwners = new Set<string>()
  const componentUsages: Array<{
    component: string
    definitionSource: string
    callsiteSource: string
    insidePropertyGrid: boolean
  }> = []

  for (const [source, sourceFile] of productionSources()) {
    const groupCounts = new Map<
      string,
      {
        component: string
        labelTrack: 'default' | 'wide'
        responsive: number
        stacked: number
      }
    >()
    const detachedCounts = new Map<string, number>()
    const importedComponentSources = new Map<string, { name: string; source: string }>()
    const officialBindings = officialDesignSystemBindings(sourceFile, source)
    const localBindings = cachedScopedValues(sourceFile)
    const aliases = forbiddenDesignSystemOwnerAliases(sourceFile)
    const namespaceTags: string[] = []
    inlineLayoutStyles.push(...governedInlineStyleViolations(sourceFile, source))
    unsafeInspectorPortals.push(...unsafePropertyGridPortals(sourceFile, source))
    for (const statement of sourceFile.statements) {
      if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier))
        continue
      const specifier = statement.moduleSpecifier.text
      if (!specifier.startsWith('.') || !specifier.endsWith('.js')) continue
      const target = `${join(dirname(source), specifier.slice(0, -3)).split(sep).join('/')}.tsx`
      for (const element of namedImports(statement))
        importedComponentSources.set(element.name.text, {
          name: element.propertyName?.text ?? element.name.text,
          source: target,
        })
    }

    function visit(node: ts.Node): void {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        assertOfficialDesignSystemTag(node, sourceFile, source, officialBindings, localBindings)
        const tag = node.tagName.getText(sourceFile)
        const imported = importedComponentSources.get(tag)
        if (/^[A-Z][A-Za-z0-9]*$/.test(tag))
          componentUsages.push({
            component: imported?.name ?? tag,
            definitionSource: imported?.source ?? source,
            callsiteSource: source,
            insidePropertyGrid: hasJsxAncestor(node, 'DsPropertyGrid', sourceFile),
          })
        if (
          [...watchedComponents].some((name) => tag.endsWith(`.${name}`)) ||
          /\.Ds[A-Za-z0-9]*Field$/.test(tag)
        )
          namespaceTags.push(tag)

        const className = jsxAttribute(node, 'className')
        if (className && hasExactClassToken(className, 'field'))
          rawFieldClasses.push(
            `${source}:${sourceFile.getLineAndCharacterOfPosition(node.pos).line + 1}`,
          )

        if (jsxAttribute(node, 'data-ds-inspector-host'))
          throw new Error(
            `${source}: raw data-ds-inspector-host is forbidden; use a public Inspector host`,
          )

        if (tag === 'DsInspectorHost')
          businessInspectorHosts.push({
            source: source,
            component: namedComponent(node, sourceFile, source),
          })
        if (tag === 'DsInspectorTabs')
          businessInspectorTabs.push({
            source: source,
            component: namedComponent(node, sourceFile, source),
          })
        if (
          (tag === 'DsInspectorHost' || tag === 'DsInspectorTabs') &&
          !inspectorShellCallsite(node, sourceFile)
        )
          invalidInspectorShells.push(
            `${source}:${sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1}:${tag}`,
          )

        if (tag === 'DsFieldGroup') {
          if (node.attributes.properties.some(ts.isJsxSpreadAttribute))
            throw new Error(`${source}: DsFieldGroup spread props evade the field-layout gate`)
          const layout = staticAttribute(node, 'layout', sourceFile, source) ?? 'responsive'
          if (layout !== 'responsive' && layout !== 'stacked')
            throw new Error(`${source}: unsupported DsFieldGroup layout ${layout}`)
          const labelTrack = staticFieldGroupLabelTrack(node, sourceFile, source)
          const component = namedComponent(node, sourceFile, source)
          const className = staticAttribute(node, 'className', sourceFile, source)
          for (const token of className?.split(/\s+/).filter(Boolean) ?? [])
            fieldGroupBusinessClasses.add(token)
          const groupKey = `${component}\u0000${labelTrack}`
          const count = groupCounts.get(groupKey) ?? {
            component,
            labelTrack,
            responsive: 0,
            stacked: 0,
          }
          count[layout] += 1
          groupCounts.set(groupKey, count)
        }

        if (isLayoutFieldComponent(tag)) {
          if (node.attributes.properties.some(ts.isJsxSpreadAttribute))
            throw new Error(`${source}: ${tag} spread props evade the field-layout gate`)
          const layout = staticAttribute(node, 'layout', sourceFile, source)
          if (layout === 'inline') {
            inlineFields.push({
              source: source,
              component: namedComponent(node, sourceFile, source),
              fieldComponent: tag,
              label: staticAttribute(node, 'label', sourceFile, source) ?? '',
              className:
                staticAttribute(node, 'className', sourceFile, source) ??
                staticAttribute(node, 'fieldClassName', sourceFile, source) ??
                '',
            })
          }
        }

        if (
          tag === 'DsPropertyGrid' &&
          !hasJsxAncestor(node, 'DsInspectorTabs', sourceFile) &&
          !hasJsxAncestor(node, 'DsInspectorHost', sourceFile)
        ) {
          if (node.attributes.properties.some(ts.isJsxSpreadAttribute))
            throw new Error(`${source}: DsPropertyGrid spread props evade the field-layout gate`)
          const component = namedComponent(node, sourceFile, source)
          detachedCounts.set(component, (detachedCounts.get(component) ?? 0) + 1)
        }
        if (tag === 'DsPropertyRow' && !hasJsxAncestor(node, 'DsPropertyGrid', sourceFile))
          indirectPropertyRowOwners.add(`${source}@${namedComponent(node, sourceFile, source)}`)
      }
      ts.forEachChild(node, visit)
    }
    visit(sourceFile)

    if (aliases.length)
      throw new Error(
        `${source}: design-system field owner aliases are forbidden: ${aliases.join(', ')}`,
      )
    if (namespaceTags.length)
      throw new Error(
        `${source}: namespace field owner tags are forbidden: ${namespaceTags.join(', ')}`,
      )

    for (const counts of groupCounts.values())
      groups.push({
        source: source,
        component: counts.component,
        responsive: counts.responsive,
        stacked: counts.stacked,
        ...(counts.labelTrack === 'wide' ? { labelTrack: counts.labelTrack } : {}),
      })
    for (const [component, propertyGrids] of detachedCounts)
      detachedPropertyGrids.push({ source: source, component, propertyGrids })
  }

  for (const identity of indirectPropertyRowOwners) {
    const separator = identity.lastIndexOf('@')
    const source = identity.slice(0, separator)
    const component = identity.slice(separator + 1)
    const usages = componentUsages.filter(
      (usage) => usage.definitionSource === source && usage.component === component,
    )
    if (!usages.length || usages.some((usage) => !usage.insidePropertyGrid))
      throw new Error(
        `${component}: property-row helper must only be consumed inside DsPropertyGrid; usages=${JSON.stringify(usages)}`,
      )
  }

  return {
    groups,
    inlineFields,
    detachedPropertyGrids,
    rawFieldClasses,
    businessInspectorHosts,
    businessInspectorTabs,
    invalidInspectorShells,
    unsafeInspectorPortals,
    fieldGroupBusinessClasses: [...fieldGroupBusinessClasses].sort(),
    inlineLayoutStyles,
  }
}
