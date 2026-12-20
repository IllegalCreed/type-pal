import ts from 'typescript'
import {
  cachedScopedValues,
  classTokens,
  enclosingNamedComponent,
  hasCanonicalNamedImport,
  hasVisibleLocalBinding,
  jsxTag,
  literalAttribute,
  namedFunctionBodies,
} from './design-system-audit-ast.mjs'
import { parsedCssScrollRules, selectorClassTokens } from './design-system-audit-css.mjs'

const anchoredOverlayConsumerTags = new Set([
  'DsFloatingLayer',
  'DsHelpTip',
  'DsIconButton',
  'DsMenuBar',
  'DsMultiSelect',
  'DsSelect',
  'DsSelectField',
  'DsTooltip',
])
const modalOverlayConsumerTags = new Set(['DsAddPickerDialog', 'DsDialog', 'DsDrawer'])

export function overlayOwnerForElement(element) {
  if (!element?.governed) return undefined
  if (modalOverlayConsumerTags.has(element.tag)) return { owner: 'DsDialog', kind: 'modal' }
  if (anchoredOverlayConsumerTags.has(element.tag))
    return { owner: 'DsFloatingLayer', kind: 'anchored-popup' }
  if (
    (element.tag === 'DsCatalogControls' || element.tag === 'DsListHeader') &&
    element.attributeNames?.includes('overflowActions')
  )
    return { owner: 'DsFloatingLayer', kind: 'anchored-popup' }
  return undefined
}

export function overlayExceptionKindForElement(element) {
  const classes = new Set(element?.classes ?? [])
  if (classes.has('map-canvas-context-menu')) return 'canvas-local'
  if (classes.has('map-candidate-options')) return 'inline'
  if (
    classes.has('preview-dialog') ||
    classes.has('ambience-scene-preview__overlay') ||
    classes.has('map-viewport-status-cluster')
  )
    return 'preview-hud'
  return undefined
}

export const overlayKinds = new Set([
  'anchored-popup',
  'modal',
  'canvas-local',
  'inline',
  'preview-hud',
  'shell-slot',
])

function canonicalOverlayOwner(node, ownerTag) {
  const source = node.getSourceFile()
  const local = jsxTag(node)
  const module = ownerTag === 'DsDialog' ? 'overlays' : 'floating-layer'
  return (
    !hasVisibleLocalBinding(cachedScopedValues(source), local, node) &&
    (hasCanonicalNamedImport(source, local, ownerTag, './design-system/index.js') ||
      hasCanonicalNamedImport(source, local, ownerTag, `./design-system/${module}.js`))
  )
}

// A popup button may be a sibling. The popup content must be inside the layer itself.
function withinOverlay(node, ownerTag) {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (ts.isJsxElement(parent) && canonicalOverlayOwner(parent.openingElement, ownerTag))
      return true
    if (ts.isFunctionLike(parent)) return false
  }
  return false
}

function componentDirectlyRendersOwner(source, component, ownerTag) {
  const body = namedFunctionBodies(source).get(component)
  if (!body) return false
  const visit = (node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node))
      return canonicalOverlayOwner(node, ownerTag)
    return ts.forEachChild(node, visit)
  }
  return Boolean(visit(body))
}

function overlayExceptionCallsites(sourcePath, source, component) {
  const body = namedFunctionBodies(source).get(component)
  if (!body) return []
  const callsites = []
  const visit = (node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node))
      for (const token of classTokens(node)) callsites.push(`class:${token}`)
    if (
      ts.isCallExpression(node) &&
      ((ts.isIdentifier(node.expression) && node.expression.text === 'createPortal') ||
        (ts.isPropertyAccessExpression(node.expression) &&
          node.expression.name.text === 'createPortal'))
    )
      callsites.push('call:createPortal')
    ts.forEachChild(node, visit)
  }
  visit(body)
  return callsites.map((callsite, index, all) => ({
    source: sourcePath,
    component,
    callsite,
    occurrence: all.slice(0, index + 1).filter((candidate) => candidate === callsite).length,
  }))
}

export function validateOverlayExceptions(
  exceptions,
  expectedRegistries,
  overlayTruth,
  production,
  { sourceFor, css },
) {
  const problems = []
  if (!Array.isArray(exceptions)) return ['overlayExceptions must be an array']
  const requiredKeys = [
    'callsite',
    'component',
    'id',
    'kind',
    'occurrence',
    'reason',
    'registries',
    'removalCondition',
    'source',
    'verification',
  ].sort()
  const seenIds = new Set()
  const seenCallsites = new Set()
  const registeredCallsites = new Set()
  const registeredPositionedClasses = new Set()
  for (const [index, entry] of exceptions.entries()) {
    const context = `overlayExceptions[${index}]`
    if (
      !entry ||
      typeof entry !== 'object' ||
      JSON.stringify(Object.keys(entry).sort()) !== JSON.stringify(requiredKeys)
    ) {
      problems.push(`${context} must use exactly ${requiredKeys.join(', ')}`)
      continue
    }
    for (const key of [
      'callsite',
      'component',
      'id',
      'kind',
      'reason',
      'removalCondition',
      'source',
      'verification',
    ])
      if (typeof entry[key] !== 'string' || !entry[key].trim())
        problems.push(`${context}.${key} must be non-empty`)
    if (!production.has(entry.source))
      problems.push(`${context}.source must be a production TSX path`)
    if (!/^(?:class:[A-Za-z0-9_-]+|call:createPortal)$/.test(entry.callsite))
      problems.push(`${context}.callsite is invalid`)
    if (!Number.isInteger(entry.occurrence) || entry.occurrence < 1)
      problems.push(`${context}.occurrence must be a positive integer`)
    if (!overlayKinds.has(entry.kind)) problems.push(`${context}.kind is invalid`)
    if (!Array.isArray(entry.registries) || !entry.registries.length)
      problems.push(`${context}.registries must be a non-empty array`)
    if (seenIds.has(entry.id)) problems.push(`duplicate overlay exception id ${entry.id}`)
    seenIds.add(entry.id)
    const identity = `${entry.source}@${entry.component}#${entry.callsite}@${entry.occurrence}`
    if (seenCallsites.has(identity))
      problems.push(`duplicate overlay exception callsite ${identity}`)
    seenCallsites.add(identity)
    if (
      !production.has(entry.source) ||
      typeof entry.callsite !== 'string' ||
      !Array.isArray(entry.registries)
    )
      continue
    const token = entry.callsite.slice('class:'.length)
    const liveKind =
      entry.callsite === 'call:createPortal'
        ? 'shell-slot'
        : overlayExceptionKindForElement({ classes: [token] })
    if (entry.kind !== liveKind)
      problems.push(`${context}.kind does not match its registered callsite kind`)
    let source
    try {
      source = sourceFor(entry.source)
    } catch {
      problems.push(`${context}.source does not exist: ${entry.source}`)
      continue
    }
    const live = overlayExceptionCallsites(entry.source, source, entry.component).some(
      (candidate) =>
        `${candidate.source}@${candidate.component}#${candidate.callsite}@${candidate.occurrence}` ===
        identity,
    )
    if (!live) problems.push(`stale overlay exception ${entry.id}: ${identity}`)
    if (live && entry.kind === liveKind) {
      registeredCallsites.add(identity)
      if (['canvas-local', 'preview-hud'].includes(liveKind)) registeredPositionedClasses.add(token)
    }
    for (const registryId of entry.registries) {
      if (!expectedRegistries.has(registryId)) {
        problems.push(`${entry.id} references stale registry ${registryId}`)
        continue
      }
      const truth = overlayTruth[registryId]
      if (!truth?.components.includes(entry.source))
        problems.push(`${entry.id} source is not route-live for ${registryId}`)
      if (!truth?.evidence.some((scope) => scope.kinds.includes(entry.kind)))
        problems.push(`${entry.id} kind ${entry.kind} is not route-live for ${registryId}`)
    }
  }

  for (const sourcePath of production) {
    const source = sourceFor(sourcePath)
    const occurrenceByCallsite = new Map()
    const visit = (node) => {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const tag = jsxTag(node)
        const role = literalAttribute(node, 'role')
        const popup = literalAttribute(node, 'aria-haspopup')
        const component = enclosingNamedComponent(node)
        const rawSemanticRole = ['dialog', 'alertdialog', 'menu', 'listbox', 'tooltip'].includes(
          role,
        )
        if (/^[a-z]/.test(tag) && rawSemanticRole) {
          const ownerTag = ['dialog', 'alertdialog'].includes(role) ? 'DsDialog' : 'DsFloatingLayer'
          const classes = classTokens(node)
          const registered = classes.some((token) => {
            const callsite = `class:${token}`
            const key = `${sourcePath}@${component}#${callsite}`
            const occurrence = (occurrenceByCallsite.get(key) ?? 0) + 1
            occurrenceByCallsite.set(key, occurrence)
            return registeredCallsites.has(`${key}@${occurrence}`)
          })
          if (!registered && !withinOverlay(node, ownerTag))
            problems.push(
              `${sourcePath}@${component ?? '(anonymous)'} renders private ${role} without ${ownerTag} or an evidence-bound exception`,
            )
        }
        if (popup && ['dialog', 'menu', 'listbox'].includes(popup)) {
          const ownerTag = popup === 'dialog' ? 'DsDialog' : 'DsFloatingLayer'
          if (!component || !componentDirectlyRendersOwner(source, component, ownerTag))
            problems.push(
              `${sourcePath}@${component ?? '(anonymous)'} declares aria-haspopup=${popup} without directly rendering ${ownerTag}`,
            )
        }
      }
      if (
        ts.isCallExpression(node) &&
        ((ts.isIdentifier(node.expression) && node.expression.text === 'createPortal') ||
          (ts.isPropertyAccessExpression(node.expression) &&
            node.expression.name.text === 'createPortal'))
      ) {
        const component = enclosingNamedComponent(node)
        const key = `${sourcePath}@${component}#call:createPortal`
        const occurrence = (occurrenceByCallsite.get(key) ?? 0) + 1
        occurrenceByCallsite.set(key, occurrence)
        if (!registeredCallsites.has(`${key}@${occurrence}`))
          problems.push(`${sourcePath}@${component ?? '(anonymous)'} has unregistered createPortal`)
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
  }

  for (const selector of parsedCssScrollRules(css).overlaySelectors)
    if (!selectorClassTokens(selector).some((token) => registeredPositionedClasses.has(token)))
      problems.push(`editor.css has unregistered private overlay geometry: ${selector}`)
  return problems
}
