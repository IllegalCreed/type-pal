import { cssElementScrollContracts } from './design-system-audit-css.mjs'

const governedCatalogScrollRoles = new Map([
  ['DsCatalogGroupList', new Set(['catalog'])],
  ['DsCatalogWorkspace', new Set(['catalog', 'scroll'])],
  ['DsInspectorTabs', new Set(['scroll'])],
  ['DsObjectWorkspaceContent', new Set(['scroll'])],
  ['DsVirtualList', new Set(['catalog', 'scroll'])],
])

const governedScrollAxes = new Map([
  ['DsCatalogWorkspace', new Set(['y'])],
  ['DsInspectorTabs', new Set(['y'])],
  ['DsObjectWorkspaceContent', new Set(['y'])],
  ['DsVirtualList', new Set(['y'])],
])

export const governedCatalogScrollTags = new Set(governedCatalogScrollRoles.keys())

function callsiteIdentity(value) {
  return `${value.source}@${value.component}#${value.callsite}@${value.occurrence ?? 1}`
}

export function callsiteBaseIdentity(value) {
  return `${value.source}@${value.component}#${value.callsite}`
}

function validateCatalogScrollRecord(record, context) {
  const problems = []
  const keys = [
    'axis',
    'callsite',
    'component',
    'owner',
    'reason',
    'region',
    'source',
    'verification',
  ].sort()
  const optionalKeys = ['boundaryKind', 'condition', 'nestedWithin', 'occurrence', 'variant']
  const actualKeys = record && typeof record === 'object' ? Object.keys(record).sort() : []
  if (
    !record ||
    typeof record !== 'object' ||
    actualKeys.some((key) => !keys.includes(key) && !optionalKeys.includes(key)) ||
    keys.some((key) => !actualKeys.includes(key))
  )
    return [`${context} must use ${keys.join(', ')} with optional ${optionalKeys.join(', ')}`]
  for (const key of [
    'callsite',
    'component',
    'owner',
    'reason',
    'region',
    'source',
    'verification',
  ])
    if (typeof record[key] !== 'string' || !record[key].trim())
      problems.push(`${context}.${key} must be non-empty`)
  if (!['none', 'x', 'y', 'both'].includes(record.axis)) problems.push(`${context}.axis is invalid`)
  if (
    typeof record.region === 'string' &&
    !/^(?:catalog|drawer|inspector|main|overlay)(?:\.|$)/.test(record.region)
  )
    problems.push(`${context}.region must start with catalog, drawer, inspector, main, or overlay`)
  if (typeof record.source === 'string' && !record.source.endsWith('.tsx'))
    problems.push(`${context}.source must be a TSX path`)
  if (
    typeof record.callsite === 'string' &&
    !/^(?:tag|class):[A-Za-z0-9_-]+$/.test(record.callsite)
  )
    problems.push(`${context}.callsite must be a stable tag: or class: selector`)
  if (
    record.occurrence !== undefined &&
    (!Number.isInteger(record.occurrence) || record.occurrence < 1)
  )
    problems.push(`${context}.occurrence must be a positive integer`)
  if (
    record.variant !== undefined &&
    (typeof record.variant !== 'string' || !record.variant.trim())
  )
    problems.push(`${context}.variant must be non-empty`)
  if (
    record.condition !== undefined &&
    (typeof record.condition !== 'string' || !record.condition.trim())
  )
    problems.push(`${context}.condition must be non-empty`)
  if (
    typeof record.condition === 'string' &&
    record.condition.trim() !== 'default' &&
    !record.condition
      .split(' && ')
      .every((clause) => /^@(media|container|supports)\s+\S/.test(clause.trim()))
  )
    problems.push(`${context}.condition must be default or a CSS at-rule condition`)
  if (
    record.condition !== undefined &&
    typeof record.owner === 'string' &&
    !record.owner.startsWith('custom:.')
  )
    problems.push(`${context}.condition is only supported for custom CSS owners`)
  if ((record.nestedWithin === undefined) !== (record.boundaryKind === undefined))
    problems.push(`${context}.nestedWithin and boundaryKind must be declared together`)
  if (
    record.nestedWithin !== undefined &&
    (typeof record.nestedWithin !== 'string' || !record.nestedWithin.trim())
  )
    problems.push(`${context}.nestedWithin must be non-empty`)
  if (record.boundaryKind !== undefined && record.boundaryKind !== 'bounded-subviewport')
    problems.push(`${context}.boundaryKind must be bounded-subviewport`)
  return problems
}

function scrollOwnerLiveConditions(owner) {
  if (!owner.scrollContracts) return undefined
  return new Set(
    owner.scrollContracts
      .filter((scenario) => scenario.y.scroll && !scenario.y.variantCorrelationUncertain)
      .map((scenario) => scenario.condition),
  )
}

function scrollOwnersCanCoexist(child, parent) {
  const childConditions = scrollOwnerLiveConditions(child)
  const parentConditions = scrollOwnerLiveConditions(parent)
  if (!childConditions || !parentConditions) return true
  if ([...childConditions].some((condition) => parentConditions.has(condition))) return true
  const explicitlyDisabledUnder = (owner, condition) => {
    const scenarios = owner.scrollContracts.filter((scenario) => scenario.condition === condition)
    return (
      condition !== 'default' &&
      scenarios.length > 0 &&
      scenarios.every((scenario) => !scenario.y.scroll && scenario.y.sourceCondition === condition)
    )
  }
  const childDisabledWheneverParentLives = [...parentConditions].every((condition) =>
    explicitlyDisabledUnder(child, condition),
  )
  const parentDisabledWheneverChildLives = [...childConditions].every((condition) =>
    explicitlyDisabledUnder(parent, condition),
  )
  return !childDisabledWheneverParentLives && !parentDisabledWheneverChildLives
}

function isCanonicalInspectorOwnerSwitch(child, parent) {
  if (child.record.owner !== 'DsInspectorTabs' || parent.record.owner !== 'custom:.inspector')
    return false
  if (child.record.region !== parent.record.region || child.record.region !== 'inspector')
    return false
  const variants = parent.callsite.classVariants ?? []
  if (
    !variants.length ||
    !variants.every((classes) => classes.includes('inspector')) ||
    !variants.some((classes) => classes.includes('inspector--tabbed')) ||
    !variants.some((classes) => !classes.includes('inspector--tabbed'))
  )
    return false
  const scenarios = parent.scrollContracts ?? []
  return (
    scenarios.some((scenario) => scenario.y.scroll) &&
    scenarios.some((scenario) => !scenario.y.scroll)
  )
}

function isCanonicalInspectorVariantCallsite(record, callsite) {
  if (record.owner !== 'custom:.inspector' || record.region !== 'inspector' || !record.variant)
    return false
  const variants = callsite.classVariants ?? []
  return (
    variants.length > 1 &&
    variants.every((classes) => classes.includes('inspector')) &&
    variants.some((classes) => classes.includes('inspector--tabbed')) &&
    variants.some((classes) => !classes.includes('inspector--tabbed'))
  )
}

function hasCanonicalTopLayerBetween(child, parent, elements) {
  const ancestors = child.callsite.ancestorSites ?? []
  const parentIndex = ancestors.indexOf(parent.callsite.elementSite)
  if (parentIndex < 0) return false
  return ancestors
    .slice(parentIndex + 1)
    .some((site) => elements.get(site)?.canonicalTopLayer === true)
}

export function indexCatalogScrollOwners(entries, problems) {
  const catalogScrollByRegistry = new Map()
  const catalogScrollKeys = ['catalog', 'registry', 'scroll']
  for (const [index, entry] of entries.entries()) {
    if (
      !entry ||
      typeof entry !== 'object' ||
      JSON.stringify(Object.keys(entry).sort()) !== JSON.stringify(catalogScrollKeys)
    ) {
      problems.push(
        `catalogScrollOwners[${index}] must use exactly ${catalogScrollKeys.join(', ')}`,
      )
      continue
    }
    const normalized = { catalog: [], scroll: [] }
    if (typeof entry.registry !== 'string' || !entry.registry)
      problems.push(`catalogScrollOwners[${index}].registry must be non-empty`)
    else if (catalogScrollByRegistry.has(entry.registry))
      problems.push(`duplicate catalog/scroll registry ${entry.registry}`)
    else catalogScrollByRegistry.set(entry.registry, normalized)
    for (const kind of ['catalog', 'scroll']) {
      if (!Array.isArray(entry[kind]) || !entry[kind].length) {
        problems.push(`catalogScrollOwners[${index}].${kind} must be non-empty`)
        continue
      }
      for (const [recordIndex, record] of entry[kind].entries()) {
        const issues = validateCatalogScrollRecord(
          record,
          `catalogScrollOwners[${index}].${kind}[${recordIndex}]`,
        )
        problems.push(...issues)
        // Keep independent rule findings (e.g. both an invalid condition and an unsupported axis).
        if (
          ['owner', 'region', 'callsite', 'component', 'source'].every(
            (key) => typeof record?.[key] === 'string',
          ) &&
          (record.condition === undefined || typeof record.condition === 'string')
        )
          normalized[kind].push(record)
      }
    }
  }
  return catalogScrollByRegistry
}

export function validateCatalogScrollOwners({
  registry,
  catalogScrollEntry,
  routedCallsiteCandidates,
  routedElementMetadata,
  legacyById,
  linkedLegacyRegistryPairs,
  css,
}) {
  const problems = []
  const groupedRoutedCallsites = new Map()
  for (const callsite of routedCallsiteCandidates.values()) {
    const base = callsiteBaseIdentity(callsite)
    const entries = groupedRoutedCallsites.get(base) ?? []
    entries.push(callsite)
    groupedRoutedCallsites.set(base, entries)
  }
  const routedCallsites = new Map()
  for (const entries of groupedRoutedCallsites.values()) {
    entries.sort(
      (left, right) =>
        left.position - right.position ||
        left.renderVisit - right.renderVisit ||
        left.trace.localeCompare(right.trace),
    )
    entries.forEach((entry, index) => {
      const numbered = { ...entry, occurrence: index + 1 }
      routedCallsites.set(callsiteIdentity(numbered), numbered)
    })
  }
  const registeredEdges = new Set()
  const registeredElementEdges = new Set()
  const registeredScrollOwners = []
  const customBases = new Map([
    ['catalog', new Set()],
    ['scroll', new Set()],
  ])
  for (const kind of ['catalog', 'scroll']) {
    const regionAxes = new Set()
    for (const record of catalogScrollEntry[kind] ?? []) {
      const regionAxis = `${record.region}@${record.axis}@${record.variant ?? 'default'}`
      if (regionAxes.has(regionAxis))
        problems.push(`${registry} has duplicate ${kind} owner region ${regionAxis}`)
      regionAxes.add(regionAxis)
      const identity = callsiteIdentity(record)
      const callsite = routedCallsites.get(identity)
      if (!callsite)
        problems.push(
          `${registry} ${kind} owner ${record.owner} is not rendered by its routed root`,
        )
      let validOwnerBinding = Boolean(callsite)
      let scrollContract
      let variantSpecificOwner = false
      if (governedCatalogScrollTags.has(record.owner)) {
        if (
          record.callsite !== `tag:${record.owner}` ||
          !callsite?.governed ||
          callsite?.tag !== record.owner
        ) {
          problems.push(
            `${registry} ${kind} owner ${record.owner} is not a governed design-system callsite`,
          )
          validOwnerBinding = false
        }
        if (!governedCatalogScrollRoles.get(record.owner)?.has(kind)) {
          problems.push(
            `${registry} ${kind} owner ${record.owner} does not support the ${kind} role`,
          )
          validOwnerBinding = false
        }
        if (
          kind === 'scroll' &&
          record.axis === 'both' &&
          !governedScrollAxes.get(record.owner)?.has('both')
        ) {
          problems.push(
            `${registry} governed scroll owner ${record.owner} declares unsupported axis both`,
          )
          validOwnerBinding = false
        }
      } else if (record.owner?.startsWith('custom:.')) {
        const token = record.owner.slice('custom:.'.length)
        if (record.callsite !== `class:${token}`) {
          problems.push(`${registry} ${kind} custom owner ${record.owner} must bind class:${token}`)
          validOwnerBinding = false
        }
        if (callsite && !/^[a-z]/.test(callsite.tag) && callsite.tag !== 'DsInspectorHost') {
          problems.push(
            `${registry} ${kind} custom owner ${record.owner} must bind an intrinsic JSX class or DsInspectorHost`,
          )
          validOwnerBinding = false
        }
        if (kind === 'scroll' && callsite) {
          const scrollContracts = cssElementScrollContracts(callsite, routedElementMetadata, css)
          const matchingContracts = record.condition
            ? scrollContracts.filter((scenario) => scenario.condition === record.condition)
            : scrollContracts
          const variantEnumerationTruncated = scrollContracts.some(
            (scenario) => scenario.variantEnumerationTruncated,
          )
          const inlineStyleUncertain = matchingContracts.some(
            (scenario) => scenario.inlineStyleUncertain,
          )
          const uncertainVerticalContract = matchingContracts.find(
            (scenario) => scenario.y.scroll && scenario.y.variantCorrelationUncertain,
          )
          const ownsVertical = (scenario) =>
            scenario.y.scroll && !scenario.y.variantCorrelationUncertain
          const canonicalInspectorVariant = isCanonicalInspectorVariantCallsite(record, callsite)
          const expectedVariants = new Set(scrollContracts.map((contract) => contract.classVariant))
          const matchedVariants = new Set(
            matchingContracts.map((contract) => contract.classVariant),
          )
          const allVariants =
            expectedVariants.size > 0 && matchedVariants.size === expectedVariants.size
          const everyClassVariantOwnsVertical = allVariants && matchingContracts.every(ownsVertical)
          const verticalContract =
            everyClassVariantOwnsVertical ||
            (canonicalInspectorVariant &&
              [...matchedVariants].some((variant) =>
                matchingContracts
                  .filter((entry) => entry.classVariant === variant)
                  .every(ownsVertical),
              ))
          variantSpecificOwner = verticalContract && !everyClassVariantOwnsVertical
          const ownsAxes =
            record.axis === 'both'
              ? everyClassVariantOwnsVertical &&
                matchingContracts.every(
                  (entry) => entry.x.scroll && !entry.x.variantCorrelationUncertain,
                )
              : verticalContract
          if (ownsAxes)
            scrollContract = {
              bounded: matchingContracts.filter(ownsVertical).every((contract) => contract.bounded),
            }
          if (variantEnumerationTruncated) {
            problems.push(
              `${registry} scroll custom owner ${record.owner} cannot prove CSS class variants because its routed element path exceeds 256 combinations`,
            )
            validOwnerBinding = false
          }
          if (inlineStyleUncertain) {
            problems.push(
              `${registry} scroll custom owner ${record.owner} has a dynamic inline style that can override its scroll contract`,
            )
            validOwnerBinding = false
          }
          if (!verticalContract && !variantEnumerationTruncated && !inlineStyleUncertain) {
            problems.push(
              uncertainVerticalContract
                ? `${registry} scroll custom owner ${record.owner} relies on an unprovable cross-element class variant correlation`
                : `${registry} scroll custom owner ${record.owner} has no live vertical overflow contract${record.condition ? ` under ${record.condition}` : ''}`,
            )
            validOwnerBinding = false
          }
          if (record.axis === 'both' && verticalContract && !scrollContract) {
            problems.push(
              `${registry} scroll custom owner ${record.owner} declares axis both without a live horizontal overflow contract`,
            )
            validOwnerBinding = false
          }
        }
        customBases.get(kind).add(callsiteBaseIdentity(record))
      } else if (record.owner?.startsWith('N/A:')) {
        if (!record.owner.slice('N/A:'.length).trim()) {
          problems.push(`${registry} ${kind} N/A owner must explain why`)
          validOwnerBinding = false
        }
        if (record.axis !== 'none') {
          problems.push(`${registry} ${kind} N/A owner must use axis none`)
          validOwnerBinding = false
        }
        if (callsite && (callsite.governed || !/^[a-z]/.test(callsite.tag))) {
          problems.push(
            `${registry} ${kind} N/A owner must bind a non-governed intrinsic evidence callsite`,
          )
          validOwnerBinding = false
        }
      } else if (record.owner?.startsWith('legacy-exception:')) {
        const exceptionId = record.owner.slice('legacy-exception:'.length)
        const exception = legacyById.get(exceptionId)
        if (!exception) {
          problems.push(
            `${registry} ${kind} owner references unknown legacy exception ${exceptionId}`,
          )
          validOwnerBinding = false
        } else {
          linkedLegacyRegistryPairs.add(`${exceptionId}@${registry}`)
          if (!exception.registries.includes(registry)) {
            problems.push(`${exceptionId} does not register ${registry}`)
            validOwnerBinding = false
          }
          if (exception.source !== record.source) {
            problems.push(`${exceptionId} owner source must be ${exception.source}`)
            validOwnerBinding = false
          }
          const token = record.callsite?.startsWith('class:')
            ? record.callsite.slice('class:'.length)
            : undefined
          if (
            !token ||
            !exception.selectors.some((selector) =>
              selector.selector.split('.').slice(1).includes(token),
            )
          ) {
            problems.push(`${exceptionId} does not authorize ${record.callsite}`)
            validOwnerBinding = false
          }
          if (callsite && !/^[a-z]/.test(callsite.tag)) {
            problems.push(`${exceptionId} must bind an intrinsic JSX class`)
            validOwnerBinding = false
          }
        }
      } else {
        problems.push(
          `${registry} ${kind} owner ${String(record.owner)} must be governed, custom, N/A, or legacy-exception`,
        )
        validOwnerBinding = false
      }

      const notApplicable = record.owner?.startsWith('N/A:')
      if (kind === 'catalog' && record.axis !== 'none') {
        problems.push(`${registry} catalog owner ${record.owner} must use axis none`)
        validOwnerBinding = false
      }
      if (kind === 'scroll' && !notApplicable && !['y', 'both'].includes(record.axis)) {
        problems.push(`${registry} scroll owner ${record.owner} must own vertical scrolling`)
        validOwnerBinding = false
      }
      if (validOwnerBinding && !notApplicable) {
        const edge = `${kind}@${identity}`
        if (registeredEdges.has(edge))
          problems.push(`${registry} has duplicate ${kind} owner registration ${identity}`)
        registeredEdges.add(edge)
        if (callsite?.elementTrace)
          registeredElementEdges.add(
            `${kind}@${callsite.elementTrace}@${record.condition ?? 'default'}`,
          )
        if (kind === 'scroll' && callsite)
          registeredScrollOwners.push({
            callsite,
            record,
            scrollContract,
            variantSpecificOwner,
            scrollContracts: record.owner.startsWith('custom:.')
              ? cssElementScrollContracts(callsite, routedElementMetadata, css)
              : undefined,
          })
      }
    }
  }
  for (const callsite of routedCallsites.values()) {
    const identity = callsiteIdentity(callsite)
    if (callsite.governed && governedCatalogScrollTags.has(callsite.tag))
      for (const kind of governedCatalogScrollRoles.get(callsite.tag) ?? [])
        if (!registeredEdges.has(`${kind}@${identity}`))
          problems.push(
            `${registry} renders unregistered ${kind} owner ${callsite.tag} at ${identity}`,
          )
    for (const kind of ['catalog', 'scroll'])
      if (
        customBases.get(kind).has(callsiteBaseIdentity(callsite)) &&
        !registeredEdges.has(`${kind}@${identity}`)
      )
        problems.push(`${registry} renders unregistered ${kind} custom owner at ${identity}`)
  }
  const routedElements = new Map()
  for (const callsite of routedCallsites.values()) {
    const element = routedElements.get(callsite.elementTrace) ?? {
      classes: new Set(),
      callsites: [],
    }
    for (const token of callsite.classes) element.classes.add(token)
    element.callsites.push(callsite)
    routedElements.set(callsite.elementTrace, element)
  }
  for (const [elementTrace, element] of routedElements) {
    const evidence = element.callsites.find(
      (callsite) =>
        callsite.callsite.startsWith('class:') &&
        (/^[a-z]/.test(callsite.tag) || callsite.tag === 'DsInspectorHost'),
    )
    if (!evidence) continue
    const scenarios = cssElementScrollContracts(evidence, routedElementMetadata, css)
    if (scenarios.some((scenario) => scenario.variantEnumerationTruncated)) {
      problems.push(
        `${registry} cannot prove live scroll ownership for ${evidence.source}@${evidence.component}#${evidence.callsite} because its routed class variants exceed 256 combinations`,
      )
      continue
    }
    if (
      scenarios.some((scenario) => scenario.inlineStyleUncertain) &&
      scenarios.some((scenario) => scenario.y.scroll)
    ) {
      problems.push(
        `${registry} cannot prove live scroll ownership for ${evidence.source}@${evidence.component}#${evidence.callsite} because a dynamic inline style can override it`,
      )
      continue
    }
    const defaultScenario = scenarios.find(
      (scenario) =>
        scenario.condition === 'default' &&
        scenario.y.scroll &&
        !scenario.y.variantCorrelationUncertain,
    )
    const liveScenarios = defaultScenario
      ? [defaultScenario]
      : [...new Set(scenarios.map((scenario) => scenario.condition))]
          .filter((condition) => condition !== 'default')
          .map((condition) =>
            scenarios.find(
              (scenario) =>
                scenario.condition === condition &&
                scenario.y.scroll &&
                !scenario.y.variantCorrelationUncertain,
            ),
          )
          .filter(Boolean)
    if (
      !liveScenarios.length &&
      scenarios.some((scenario) => scenario.y.scroll && scenario.y.variantCorrelationUncertain)
    ) {
      problems.push(
        `${registry} cannot prove live scroll ownership for ${evidence.source}@${evidence.component}#${evidence.callsite} because its CSS selector crosses correlated class variants`,
      )
      continue
    }
    for (const scenario of liveScenarios) {
      if (registeredElementEdges.has(`scroll@${elementTrace}@${scenario.condition}`)) continue
      const liveOwnerClasses = scenario.y.ownerClasses.length
        ? scenario.y.ownerClasses
        : [...element.classes]
      problems.push(
        `${registry} renders unregistered live custom scroll owner ${evidence.source}@${evidence.component}#${liveOwnerClasses.sort().join('+')}@${evidence.occurrence}${scenario.condition === 'default' ? '' : ` under ${scenario.condition}`}`,
      )
    }
  }
  for (const parent of registeredScrollOwners.filter((owner) => owner.variantSpecificOwner)) {
    const switchOwner = registeredScrollOwners.find(
      (child) =>
        child !== parent &&
        child.callsite.ancestorSites?.includes(parent.callsite.elementSite) &&
        isCanonicalInspectorOwnerSwitch(child, parent),
    )
    if (!switchOwner)
      problems.push(
        `${registry} variant-specific custom:.inspector owner must pair with a routed DsInspectorTabs owner`,
      )
  }
  const declaredNestedOwners = new Set()
  for (const child of registeredScrollOwners) {
    for (const parent of registeredScrollOwners) {
      if (child === parent) continue
      if (!child.callsite.ancestorSites?.includes(parent.callsite.elementSite)) continue
      if (hasCanonicalTopLayerBetween(child, parent, routedElementMetadata)) continue
      if (!scrollOwnersCanCoexist(child, parent)) continue
      if (isCanonicalInspectorOwnerSwitch(child, parent)) continue
      const nestedIdentity = `${child.record.region}@${parent.record.region}`
      declaredNestedOwners.add(nestedIdentity)
      const structurallyDeclared =
        child.record.nestedWithin === parent.record.region &&
        child.record.boundaryKind === 'bounded-subviewport' &&
        child.record.region.startsWith(`${parent.record.region}.`)
      const bounded = child.scrollContract?.bounded === true
      if (!structurallyDeclared || !bounded)
        problems.push(
          `${registry} scroll owner ${child.record.owner} at ${child.record.region} is nested on axis ${child.record.axis} inside ${parent.record.owner} at ${parent.record.region} without a bounded subviewport`,
        )
    }
  }
  for (const owner of registeredScrollOwners) {
    if (!owner.record.nestedWithin) continue
    const nestedIdentity = `${owner.record.region}@${owner.record.nestedWithin}`
    if (!owner.record.region.startsWith(`${owner.record.nestedWithin}.`))
      problems.push(
        `${registry} nested scroll region ${owner.record.region} must be a strict child of ${owner.record.nestedWithin}`,
      )
    if (!declaredNestedOwners.has(nestedIdentity))
      problems.push(
        `${registry} scroll owner ${owner.record.owner} declares nestedWithin ${owner.record.nestedWithin} without a matching DOM ancestor owner`,
      )
    if (owner.scrollContract && !owner.scrollContract.bounded)
      problems.push(
        `${registry} scroll owner ${owner.record.owner} declares a bounded subviewport without a finite block-size contract`,
      )
  }
  return problems
}
