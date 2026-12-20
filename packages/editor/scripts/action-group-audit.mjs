import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { JSDOM } from 'jsdom'
import ts from 'typescript'

const uiRoot = fileURLToPath(new URL('../src/ui/', import.meta.url))

// Registry paths use '/' on every platform. Only open files discovered in the UI tree.
function uiFiles(directory = '') {
  return readdirSync(join(uiRoot, directory), { withFileTypes: true }).flatMap((entry) => {
    const name = directory + entry.name
    if (entry.isSymbolicLink()) throw new Error(`Unexpected link in UI census: ${name}`)
    return entry.isDirectory() ? uiFiles(`${name}/`) : entry.isFile() ? [name] : []
  })
}

function isProduction(name) {
  return name.endsWith('.tsx') && !name.endsWith('.test.tsx') && !name.startsWith('design-system/')
}

function actionGroupSource(name, overrides) {
  return Object.hasOwn(overrides, name) ? overrides[name] : readFileSync(join(uiRoot, name), 'utf8')
}

function actionGroupStaticAttribute(opening, name, sourceFile) {
  const attribute = opening.attributes.properties.find(
    (property) => ts.isJsxAttribute(property) && property.name.getText(sourceFile) === name,
  )
  if (!attribute?.initializer) return undefined
  if (ts.isStringLiteral(attribute.initializer)) return attribute.initializer.text
  if (!ts.isJsxExpression(attribute.initializer) || !attribute.initializer.expression)
    return undefined
  const expression = attribute.initializer.expression
  return ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)
    ? expression.text
    : undefined
}

function actionGroupOpening(element) {
  return ts.isJsxElement(element) ? element.openingElement : element
}

function actionGroupFingerprint(opening, sourceFile) {
  const className = actionGroupStaticAttribute(opening, 'className', sourceFile)
  return className ? `className="${className}"` : undefined
}

function actionGroupFingerprintParts(fingerprint) {
  const match = /^([\w-]+)="([^"]+)"$/.exec(fingerprint)
  return match ? { name: match[1], value: match[2] } : undefined
}

const requiredGeometry = {
  display: 'inline-flex',
  'min-width': 'max-content',
  'flex-wrap': 'nowrap',
  gap: 'var(--ds-space-2)',
  'white-space': 'nowrap',
}

// Read the unconditional rule. The breakpoint-specific reflows are covered by boundary.test.ts.
function equivalentGeometry(css, selector) {
  const dom = new JSDOM('<style></style>')
  try {
    dom.window.document.querySelector('style').textContent = css
    const rules = Array.from(dom.window.document.styleSheets[0]?.cssRules ?? []).filter(
      (rule) => rule.selectorText === selector,
    )
    if (rules.length !== 1) return
    return Object.fromEntries(
      Object.keys(requiredGeometry).map((property) => [
        property,
        rules[0].style.getPropertyValue(property).trim(),
      ]),
    )
  } finally {
    dom.window.close()
  }
}

function checkEquivalentOwner(entry, owner, sourceFile, overrides, problems) {
  const label = `action-group equivalent candidate ${entry.id}`
  const evidence = entry.equivalentEvidence
  const parent = owner.parent
  if (
    !ts.isJsxElement(parent) ||
    parent.openingElement.getText(sourceFile) !== evidence.parentFingerprint
  ) {
    problems.push(`${label} parent evidence is stale`)
  }
  const actual = equivalentGeometry(
    actionGroupSource(evidence.cssSource, overrides),
    evidence.selector,
  )
  if (!actual) problems.push(`${label} CSS owner is stale`)
  for (const [property, value] of Object.entries(requiredGeometry)) {
    if (evidence.requiredDeclarations[property] !== value || actual?.[property] !== value)
      problems.push(`${label} requires ${property}:${value}`)
  }
}

function actionGroupMatchesFingerprint(opening, sourceFile, fingerprint) {
  const parts = actionGroupFingerprintParts(fingerprint)
  if (!parts) return false
  const value = actionGroupStaticAttribute(opening, parts.name, sourceFile)
  if (value === undefined) return false
  return parts.name === 'className'
    ? value.split(/\s+/).filter(Boolean).includes(parts.value)
    : value === parts.value
}

function actionGroupContains(ancestor, node) {
  let current = node
  while (current) {
    if (current === ancestor) return true
    current = current.parent
  }
  return false
}

function hasAttribute(opening, name) {
  return opening.attributes.properties.some(
    (prop) => ts.isJsxAttribute(prop) && prop.name.text === name,
  )
}

function unparenthesized(expression) {
  return ts.isParenthesizedExpression(expression) ? expression.expression : expression
}

function jsxChildren(node) {
  return node.children.filter((child) => !ts.isJsxText(child) || !!child.text.trim())
}

// DS-C.4e renders the trigger in the header. Only status text and a separate
// native dialog may accompany it. Do not infer a wrapper's mode from its name.
function hasSinglePickerTrigger(overrides) {
  const file = 'design-system/add-picker.tsx'
  const source = ts.createSourceFile(
    file,
    actionGroupSource(file, overrides),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const picker = source.statements.find(
    (node) => ts.isFunctionDeclaration(node) && node.name?.text === 'DsAddPickerDialog',
  )
  const result = picker?.body?.statements.find(ts.isReturnStatement)?.expression
  if (!result) return false
  const root = unparenthesized(result)
  if (!ts.isJsxElement(root) || root.openingElement.tagName.getText(source) !== 'span') return false
  const children = jsxChildren(root)
  if (children.length !== 3) return false
  const [trigger, status, dialog] = children
  if (
    !ts.isJsxElement(trigger) ||
    !ts.isJsxElement(dialog) ||
    !ts.isJsxExpression(status) ||
    !status.expression ||
    !ts.isConditionalExpression(status.expression)
  )
    return false
  const text = unparenthesized(status.expression.whenTrue)
  if (
    !ts.isJsxElement(text) ||
    text.openingElement.tagName.getText(source) !== 'span' ||
    status.expression.whenFalse.kind !== ts.SyntaxKind.NullKeyword
  )
    return false
  return (
    trigger.openingElement.tagName.getText(source) === 'DsButton' &&
    !trigger.openingElement.attributes.properties.some(ts.isJsxSpreadAttribute) &&
    actionGroupStaticAttribute(trigger.openingElement, 'icon', source) === 'add' &&
    trigger.children
      .map((child) => child.getText(source))
      .join('')
      .trim() === '{props.triggerLabel}' &&
    text.children
      .map((child) => child.getText(source))
      .join('')
      .trim() === '{ownerStatusMessage}' &&
    dialog.openingElement.tagName.getText(source) === 'DsDialog'
  )
}

function actionGroupMode(element, sourceFile, problems, pickerVerified) {
  const sourceName = sourceFile.fileName
  const modes = []
  for (const child of jsxChildren(element)) {
    if (ts.isJsxExpression(child) && !child.expression) continue
    if (!ts.isJsxElement(child) && !ts.isJsxSelfClosingElement(child)) {
      problems.push(`${sourceName}: DsActionGroup children must remain statically auditable`)
      continue
    }
    const opening = actionGroupOpening(child)
    const tag = opening.tagName.getText(sourceFile)
    if (hasAttribute(opening, 'size'))
      problems.push(`${sourceName}: ${tag} size must be owned by DsActionGroup density`)
    if (tag === 'DsAddPickerDialog') {
      if (
        !pickerVerified ||
        !ts.isJsxSelfClosingElement(child) ||
        !actionGroupStaticAttribute(opening, 'adoptionId', sourceFile) ||
        !actionGroupStaticAttribute(opening, 'triggerLabel', sourceFile)
      ) {
        problems.push(`${sourceName}: picker must expose a single add action outside its dialog`)
      }
      if (hasAttribute(opening, 'triggerSize'))
        problems.push(`${sourceName}: triggerSize must be owned by DsActionGroup density`)
      modes.push('icon-text')
    } else if (tag === 'DsIconButton' || tag === 'DsReorderMoveButton') modes.push('icon-only')
    else if (tag === 'DsButton') {
      const icon = hasAttribute(opening, 'icon')
      if (icon && !actionGroupStaticAttribute(opening, 'icon', sourceFile))
        problems.push(`${sourceName}: DsButton icon must be static`)
      modes.push(icon ? 'icon-text' : 'text')
    } else problems.push(`${sourceName}: DsActionGroup contains non-action child ${tag}`)
  }
  const distinct = [...new Set(modes)]
  if (distinct.length !== 1)
    problems.push(`${sourceName}: DsActionGroup must use one action presentation mode`)
  return distinct.length === 1 ? distinct[0] : 'mixed'
}

const expectedBaseline = {
  groups: 20,
  moveButtons: 42,
  adoptedMoveButtons: 26,
  rawMoveButtons: 16,
  candidateSurfaces: 8,
}
const commonKeys = ['id', 'source', 'fingerprint', 'occurrence', 'verification', 'moveButtonCount']
const adoptedKeys = [...commonKeys, 'density', 'actionMode'].sort()
const candidateKeys = [...commonKeys, 'owner', 'reason', 'disposition']
const nonempty = (value) => typeof value === 'string' && !!value.trim()
const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

function validateCandidate(entry, files, problems) {
  const label = `action-group candidate ${entry.id}`
  const expectedKeys = [...candidateKeys]
  if (entry.disposition === 'deferred') {
    expectedKeys.push('removalCondition')
    if (!nonempty(entry.removalCondition))
      problems.push(`action-group deferred candidate ${entry.id} needs a removalCondition`)
  } else if (entry.disposition === 'equivalent-owner') {
    expectedKeys.push('equivalentEvidence')
    const evidence = entry.equivalentEvidence
    if (
      !record(evidence) ||
      evidence.parentSource !== entry.source ||
      !nonempty(evidence.parentFingerprint) ||
      !files.has(evidence.cssSource) ||
      !evidence.cssSource.endsWith('.css') ||
      evidence.selector !== `.${entry.owner}` ||
      !record(evidence.requiredDeclarations) ||
      !nonempty(evidence.responsiveEvidence)
    )
      problems.push(`action-group equivalent candidate ${entry.id} needs structured evidence`)
  } else if (entry.disposition !== 'N/A') problems.push(`${label} has invalid disposition`)
  if (!isDeepStrictEqual(Object.keys(entry).sort(), expectedKeys.sort()))
    problems.push(`${label} must use exactly ${expectedKeys.join(', ')}`)
  if (entry.moveButtonCount !== 2) problems.push(`${label} must own exactly two move buttons`)
  for (const key of ['owner', 'reason'])
    if (!nonempty(entry[key])) problems.push(`${label} ${key} must be non-empty`)
}

function validateAdopted(entry, problems) {
  const label = `action-group ${entry.id}`
  if (!isDeepStrictEqual(Object.keys(entry).sort(), adoptedKeys))
    problems.push(`${label} must use exactly ${adoptedKeys.join(', ')}`)
  if (!['default', 'compact'].includes(entry.density)) problems.push(`${label} has invalid density`)
  if (!['icon-only', 'icon-text', 'text'].includes(entry.actionMode))
    problems.push(`${label} has invalid actionMode`)
  if (!Number.isInteger(entry.moveButtonCount) || entry.moveButtonCount < 0)
    problems.push(`${label} moveButtonCount must be a non-negative integer`)
}

function registryProblems(document, files) {
  if (
    document?.version !== 1 ||
    !record(document.baseline) ||
    !Array.isArray(document.adopted) ||
    !Array.isArray(document.candidates)
  )
    return [
      'action-group-adoption.json must contain { version: 1, baseline: {}, adopted: [], candidates: [] }',
    ]
  const problems = []
  if (!isDeepStrictEqual(document.baseline, expectedBaseline))
    problems.push(`action-group baseline must equal ${JSON.stringify(expectedBaseline)}`)
  const ids = new Set()
  for (const section of ['adopted', 'candidates']) {
    const identities = new Set()
    for (const [index, entry] of document[section].entries()) {
      const location = `action-group ${section}[${index}]`
      if (!record(entry)) {
        problems.push(`${location} must be an object`)
        continue
      }
      if (!nonempty(entry.id) || !nonempty(entry.source) || !nonempty(entry.fingerprint)) {
        problems.push(`${location} needs a nonempty id, source and fingerprint`)
        continue
      }
      if (ids.has(entry.id)) problems.push(`duplicate action-group id ${entry.id}`)
      ids.add(entry.id)
      const label =
        section === 'adopted' ? `action-group ${entry.id}` : `action-group candidate ${entry.id}`
      if (!Number.isInteger(entry.occurrence) || entry.occurrence < 1)
        problems.push(`${label} occurrence must be a positive integer`)
      if (!actionGroupFingerprintParts(entry.fingerprint))
        problems.push(`${label} fingerprint must be a static JSX attribute`)
      const identity = JSON.stringify([entry.source, entry.fingerprint, entry.occurrence])
      if (identities.has(identity)) problems.push(`duplicate action-group identity ${identity}`)
      identities.add(identity)
      if (
        !files.has(entry.verification) ||
        !/\.test\.tsx?$/.test(entry.verification) ||
        !readFileSync(join(uiRoot, entry.verification), 'utf8').trim()
      )
        problems.push(`${label} verification must resolve to a non-empty test`)
      if (section === 'adopted') validateAdopted(entry, problems)
      else validateCandidate(entry, files, problems)
    }
  }
  return problems
}

const auditedTags = new Set(['DsActionGroup', 'DsReorderMoveButton'])
function rejectAlias(node, name, problems) {
  if (
    ts.isImportSpecifier(node) &&
    auditedTags.has(node.propertyName?.text) &&
    node.name.text !== node.propertyName.text
  )
    problems.push(`${name}: ${node.propertyName.text} import aliases evade the action-group gate`)
  const value = ts.isVariableDeclaration(node) ? node.initializer : undefined
  const alias = ts.isBindingElement(node)
    ? node.propertyName?.text
    : value && ts.isPropertyAccessExpression(value)
      ? value.name.text
      : value && ts.isIdentifier(value)
        ? value.text
        : undefined
  if (auditedTags.has(alias)) problems.push(`${name}: ${alias} variable aliases evade the gate`)
}

function collectGroup(node, sourceFile, occurrences, problems, pickerVerified) {
  const source = sourceFile.fileName
  if (ts.isJsxSelfClosingElement(node)) {
    problems.push(`${source}: DsActionGroup cannot be self-closing`)
    return
  }
  const opening = node.openingElement
  if (
    opening.attributes.properties.some(
      (property) => ts.isJsxAttribute(property) && property.name.getText(sourceFile) === 'role',
    )
  )
    problems.push(`${source}: DsActionGroup must remain a neutral layout wrapper`)
  const density = actionGroupStaticAttribute(opening, 'density', sourceFile)
  if (!['default', 'compact'].includes(density))
    problems.push(`${source}: DsActionGroup density must be static default|compact`)
  const fingerprint = actionGroupFingerprint(opening, sourceFile)
  if (!fingerprint) problems.push(`${source}: DsActionGroup needs a static className fingerprint`)
  const occurrence = (occurrences.get(fingerprint) ?? 0) + 1
  occurrences.set(fingerprint, occurrence)
  return {
    source,
    fingerprint,
    occurrence,
    density,
    actionMode: actionGroupMode(node, sourceFile, problems, pickerVerified),
    moveButtonCount: 0,
  }
}

function censusFile(name, source, census, problems) {
  const sourceFile = ts.createSourceFile(
    name,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const elements = []
  census.files.set(name, { sourceFile, elements })
  const occurrences = new Map()
  function visit(node) {
    rejectAlias(node, name, problems)
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const opening = actionGroupOpening(node)
      const tag = opening.tagName.getText(sourceFile)
      elements.push(node)
      if (tag.endsWith('.DsActionGroup') || tag.endsWith('.DsReorderMoveButton'))
        problems.push(`${name}: namespace action-group tags evade the gate: ${tag}`)
      // JSX passed in a prop is not a direct button child. Still visit it for raw move ownership.
      const parentGroup = census.groups.get(node.parent)
      if (
        (auditedTags.has(tag) || parentGroup) &&
        opening.attributes.properties.some(ts.isJsxSpreadAttribute)
      )
        problems.push(`${name}: ${tag} spread props evade the gate`)
      if (tag === 'DsActionGroup') {
        const group = collectGroup(node, sourceFile, occurrences, problems, census.pickerVerified)
        if (group) census.groups.set(node, group)
      }
      if (tag === 'DsReorderMoveButton') {
        if (parentGroup) parentGroup.moveButtonCount++
        else census.rawMoves.push({ source: name, node })
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
}

function compareAdoptions(document, groups, rawMoves, problems) {
  const adopted = groups.reduce((n, group) => n + group.moveButtonCount, 0)
  for (const [key, description, count] of [
    ['groups', 'production groups', groups.length],
    ['moveButtons', 'production move buttons', adopted + rawMoves.length],
    ['adoptedMoveButtons', 'adopted move buttons', adopted],
    ['rawMoveButtons', 'raw move buttons', rawMoves.length],
    ['candidateSurfaces', 'candidate surfaces', document.candidates.length],
  ]) {
    if (count !== document.baseline[key])
      problems.push(`action-group ${description} ${count} != ${document.baseline[key]}`)
  }

  const matchedGroups = new Set()
  for (const entry of document.adopted) {
    const matches = groups.filter(
      (group) =>
        group.source === entry.source &&
        group.fingerprint === entry.fingerprint &&
        group.occurrence === entry.occurrence,
    )
    if (matches.length !== 1) {
      problems.push(`action-group ${entry.id} must bind exactly one production group`)
      continue
    }
    const group = matches[0]
    matchedGroups.add(group)
    if (group.density !== entry.density)
      problems.push(`action-group ${entry.id} density ${group.density} != ${entry.density}`)
    if (group.actionMode !== entry.actionMode)
      problems.push(
        `action-group ${entry.id} action mode ${group.actionMode} != ${entry.actionMode}`,
      )
    if (group.moveButtonCount !== entry.moveButtonCount)
      problems.push(
        `action-group ${entry.id} owns ${group.moveButtonCount} move buttons, expected ${entry.moveButtonCount}`,
      )
  }
  for (const group of groups)
    if (!matchedGroups.has(group))
      problems.push(
        `unregistered action-group ${group.source}:${group.fingerprint}:${group.occurrence}`,
      )
}

function compareCandidates(document, { rawMoves, files }, overrides, problems) {
  const rawMoveOwners = new Map(rawMoves.map((move) => [move, []]))
  for (const entry of document.candidates) {
    const file = files.get(entry.source)
    if (!file) {
      problems.push(`action-group candidate ${entry.id} source is not production TSX`)
      continue
    }
    const owners = file.elements.filter((element) =>
      actionGroupMatchesFingerprint(
        actionGroupOpening(element),
        file.sourceFile,
        entry.fingerprint,
      ),
    )
    const owner = owners[entry.occurrence - 1]
    if (!owner) {
      problems.push(`stale action-group candidate ${entry.id}`)
      continue
    }
    if (entry.disposition === 'equivalent-owner')
      checkEquivalentOwner(entry, owner, file.sourceFile, overrides, problems)
    const ownedMoves = rawMoves.filter(
      (move) => move.source === entry.source && actionGroupContains(owner, move.node),
    )
    if (ownedMoves.length !== entry.moveButtonCount)
      problems.push(
        `action-group candidate ${entry.id} owns ${ownedMoves.length} move buttons, expected ${entry.moveButtonCount}`,
      )
    for (const move of ownedMoves) rawMoveOwners.get(move)?.push(entry.id)
  }

  for (const [move, owners] of rawMoveOwners)
    if (owners.length !== 1)
      problems.push(`${move.source}: raw move button must map to exactly one candidate owner`)
}

/** Validate registry inputs before using their paths or matching JSX ownership. */
export function validateActionGroupAdoption(document, overrides = {}) {
  const files = new Set(uiFiles())
  const problems = registryProblems(document, files)
  if (problems.length) return problems
  const census = {
    pickerVerified: hasSinglePickerTrigger(overrides),
    files: new Map(),
    groups: new Map(),
    rawMoves: [],
  }
  for (const name of Array.from(files).filter(isProduction).sort()) {
    censusFile(name, actionGroupSource(name, overrides), census, problems)
  }
  compareAdoptions(document, Array.from(census.groups.values()), census.rawMoves, problems)
  compareCandidates(document, census, overrides, problems)
  return problems
}
