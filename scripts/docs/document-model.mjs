import { createHash } from 'node:crypto'
import { dirname, posix } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { parseTestingFrontMatter } from './check-testing.mjs'
import { currentNativeControlIssues } from './current-native-control.mjs'
import { currentReviewLedgerIssues } from './current-review-ledger.mjs'
import {
  frozenBindingTemplate,
  frozenDocumentBaseline,
  inspectFrozenBaselineView,
  inspectFrozenDocumentBaseline,
  readFrozenBaselineRoot,
} from './frozen-document-source.mjs'
import { historicalDocumentDeliveryIssues } from './historical-document-delivery-native.mjs'
import {
  historicalDocumentReceiptIssues,
  historicalReceiptKind,
} from './historical-document-receipt.mjs'
import { historicalHtmlIssues } from './historical-html-native.mjs'
import { historicalNativeArtifactIssues } from './historical-native-artifact.mjs'
import { historicalNativeFamilyIssues } from './historical-native-family.mjs'
import { historicalVitestNativeIssues } from './historical-vitest-native.mjs'
import { incrementalDocumentIssues } from './incremental-review.mjs'
import { mainSuccessorDocumentIssues } from './main-successor-document.mjs'
import { markdownLinks, withoutFences } from './markdown.mjs'
import { rollforwardDocumentIssues } from './rollforward-document-contract.mjs'
import { isTestingBattleEvidencePath } from './testing-battle-publication.mjs'
import { isTestingE2EStoryReceipt } from './testing-e2e-story-source.mjs'
import { testingEvidenceLineageIssues } from './testing-evidence-lineage.mjs'
import { isTestingStageEvidencePath } from './testing-source-bridge.mjs'

function templateContract(template, variant) {
  if (!variant) return template
  const variants = template?.variants
  return variants && Object.hasOwn(variants, variant) ? variants[variant] : undefined
}

function documentStatus(text, contract) {
  if (contract.format === 'json') {
    try {
      return JSON.parse(text)?.status
    } catch {
      return undefined
    }
  }
  // The live field belongs to the first root metadata paragraph after the title.
  // Searching all raw lines also matches HTML pre blocks and lazy blockquotes.
  const skipBlankLines = (value) => value.replace(/^(?:[ \t]*\n)+/, '')
  const content = skipBlankLines(withoutFences(text.replace(/^---\s*\n[\s\S]*?\n---\s*\n/, '')))
  if (!/^# [^\n]+\n/.test(content)) return undefined
  const paragraph = skipBlankLines(content.slice(content.indexOf('\n') + 1)).split(
    /\n[ \t]*\n/,
    1,
  )[0]
  if (
    !paragraph.split('\n').every((line) => /^(Status|Owner|Last reviewed|Template): .+/.test(line))
  )
    return undefined
  const fields = [...paragraph.matchAll(/^Status: (.*)$/gm)]
  if (fields.length !== 1) return undefined
  return /^([a-z][a-z-]*)(?=$|[\s（(])/.exec(fields[0][1])?.[1]
}

function publicationIssues(text, contract, read, documentPath) {
  const catalogPath = contract?.statusPolicy?.catalog
  if (!catalogPath) return []
  let catalog
  let id
  try {
    catalog = JSON.parse(read(catalogPath))
    id = contract.format === 'json' ? JSON.parse(text)?.id : parseTestingFrontMatter(text)?.id
  } catch {
    return ['publication status catalog or document identity invalid']
  }
  const entries = catalog?.entries?.filter((entry) => entry.id === id) ?? []
  if (!id || entries.length !== 1) return ['publication status requires one catalog identity']
  const entry = entries[0]
  const lineageIssues = testingEvidenceLineageIssues(entry, (path) =>
    read(posix.join(dirname(catalogPath), path)),
  )
  if (lineageIssues.length) return lineageIssues
  const isHistorical =
    entry.historical?.publication &&
    documentPath === posix.join(dirname(catalogPath), entry.historical.evidence)
  const expectedStatus = isHistorical ? entry.historical.publication.status : entry.status
  return documentStatus(text, contract) === expectedStatus
    ? []
    : ['publication status differs from catalog']
}

function section(text, heading) {
  const lines = withoutFences(text).split('\n')
  const start = lines.indexOf(`## ${heading}`)
  if (start < 0) return undefined
  const tail = lines.slice(start + 1)
  const end = tail.findIndex((line) => /^## /.test(line))
  return tail.slice(0, end < 0 ? undefined : end).join('\n')
}

function machineDeclarationIssues(text, template, version) {
  let metadata
  try {
    metadata = JSON.parse(text)._governance
  } catch {
    /* Body validation reports malformed JSON. */
  }
  return metadata?.templateId === template.templateId && metadata?.templateVersion === version
    ? []
    : ['machine template declaration mismatch']
}

export function checkRouting(config, read) {
  const issues = []
  const entry = read(config.entry)
  const body = entry === undefined ? undefined : section(entry, config.entrySection)
  if (body === undefined) return [`${config.entry}: operation route section missing`]
  const routeNames = new Set()
  for (const route of config.routes) {
    if (routeNames.has(route.operation)) issues.push(`duplicate operation: ${route.operation}`)
    routeNames.add(route.operation)
    const rows = body.split('\n').filter((line) => line.startsWith(`| ${route.operation} |`))
    if (rows.length !== 1) {
      issues.push(`${route.operation}: expected one live route row`)
      continue
    }
    const linked = new Set(
      markdownLinks(rows[0]).map(({ target }) =>
        posix.normalize(posix.join(dirname(config.entry), target.split('#', 1)[0])),
      ),
    )
    for (const path of route.required) {
      if (!linked.has(path)) issues.push(`${route.operation}: mandatory link missing: ${path}`)
      if (read(path) === undefined) issues.push(`${route.operation}: target missing: ${path}`)
    }
    const cells = rows[0].split('|')
    if (!cells.at(-2)?.trim()) issues.push(`${route.operation}: reason missing`)
  }
  for (const path of config.forwardingEntries) {
    const text = read(path)
    if (
      text === undefined ||
      !markdownLinks(text).some(
        ({ target }) =>
          posix.normalize(posix.join(dirname(path), target.split('#', 1)[0])) === config.entry,
      )
    )
      issues.push(`${path}: forwarding link missing`)
  }
  return issues
}

/** Structure checks never grant content-reviewed or execution status. */
export function checkTemplateBody(text, template, { variant, additionalSections = [] } = {}) {
  const issues = []
  const contract = templateContract(template, variant)
  if (!contract) return [`unknown template variant: ${variant}`]
  if (contract.statusPolicy) {
    const status = documentStatus(text, contract)
    if (status === undefined) issues.push('one valid document status required')
    else if (!contract.statuses.includes(status))
      issues.push(`invalid ${contract.statusPolicy.axis} status: ${status}`)
  }
  if (contract.format === 'json') {
    let value
    try {
      value = JSON.parse(text)
    } catch {
      return ['invalid JSON']
    }
    if (value === null || Array.isArray(value) || typeof value !== 'object')
      return ['expected machine evidence object']
    for (const key of contract.requiredFields ?? [])
      if (!Object.hasOwn(value, key)) issues.push(`missing machine field: ${key}`)
    for (const [path, expected] of Object.entries(contract.requiredValues ?? {})) {
      const actual = path.split('.').reduce((object, key) => object?.[key], value)
      if (actual !== expected) issues.push(`machine field mismatch: ${path}`)
    }
    for (const key of new Set([
      ...(!variant && template.defaultRequiredGovernanceFields
        ? template.defaultRequiredGovernanceFields
        : (template.requiredGovernanceFields ?? [])),
      ...(contract.requiredGovernanceFields ?? []),
    ]))
      if (value._governance?.[key] === undefined || value._governance[key] === '')
        issues.push(`missing governance field: ${key}`)
    if (variant && value._governance?.variant !== variant)
      issues.push('governance variant mismatch')
    if (contract.entryReadingsField) {
      const readings = contract.entryReadingsField
        .split('.')
        .reduce((object, key) => object?.[key], value)
      if (!Array.isArray(value.entries) || value.entries.length === 0)
        issues.push('catalog entries must be a non-empty array')
      if (!Array.isArray(readings)) issues.push('catalog entry readings must be an array')
      else {
        const entries = Array.isArray(value.entries) ? value.entries : []
        const ids = new Set(entries.map((entry) => entry?.id))
        const seen = new Set()
        for (const reading of readings) {
          if (!reading || typeof reading !== 'object') {
            issues.push('catalog reading must be an object')
            continue
          }
          if (!ids.has(reading.id) || seen.has(reading.id))
            issues.push(`unknown or duplicate catalog reading: ${reading.id}`)
          seen.add(reading.id)
          if (typeof reading.conclusion !== 'string' || !reading.conclusion.trim())
            issues.push(`catalog reading conclusion missing: ${reading.id}`)
        }
        for (const id of ids) if (!seen.has(id)) issues.push(`catalog reading missing: ${id}`)
      }
    }
    return issues
  }
  const visible = withoutFences(text)
  if ((visible.match(/^# /gm) ?? []).length !== 1) issues.push('expected one document title')
  for (const heading of new Set([
    ...(contract.requiredSections ?? template.requiredSections),
    ...additionalSections,
  ])) {
    const body = section(text, heading)
    if (body === undefined) issues.push(`missing section: ${heading}`)
    else if (!body.replace(/^#{3,}.*$/gm, '').trim()) issues.push(`empty section: ${heading}`)
  }
  return issues
}

function preservedSourceIssues(text, doc, registry, contract, read, options) {
  const { readSource } = options
  if (!contract?.preservedSource) return []
  let value
  try {
    value = JSON.parse(text)
  } catch {
    return [] // The body contract reports malformed JSON.
  }
  if (!value || Array.isArray(value) || typeof value !== 'object') return []
  let pin
  let baseline
  let source
  if (contract.preservedSource.kind === historicalReceiptKind) {
    // Reuse the frozen cohort identity instead of duplicating its source pins.
    if (!readSource) return ['approved historical Git source unavailable']
    baseline = inspectFrozenDocumentBaseline(read, readSource, options)
    if (baseline.issues.length) return baseline.issues
    const bindings = baseline.entries.filter((entry) => entry.path === doc.path)
    if (bindings.length !== 1) return ['historical receipt requires one frozen cohort binding']
    source = readSource({ path: doc.path, revision: frozenDocumentBaseline.revision })
    pin = {
      path: doc.path,
      revision: frozenDocumentBaseline.revision,
      gitObject: source?.gitObject,
      sha256: bindings[0].sourceSha256,
    }
  } else {
    const pins = Array.isArray(registry.historicalSourcePins)
      ? registry.historicalSourcePins.filter((pin) => pin.path === doc.path)
      : []
    if (pins.length !== 1) return ['historical source requires one approved external path pin']
    pin = pins[0]
  }
  if (
    !/^[a-f\d]{40}$/.test(pin.revision ?? '') ||
    !/^[a-f\d]{40}$/.test(pin.gitObject ?? '') ||
    !/^[a-f\d]{64}$/.test(pin.sha256 ?? '')
  )
    return ['approved historical source pin invalid']
  if (contract.preservedSource) {
    if (
      contract.preservedSource.baseline !== frozenDocumentBaseline.path ||
      pin.revision !== frozenDocumentBaseline.revision
    )
      return ['historical source pin is outside the independently frozen snapshot']
    if (!readSource) return ['approved historical Git source unavailable']
    baseline ??= inspectFrozenDocumentBaseline(read, readSource, options)
    if (baseline.issues.length) return baseline.issues
    const bindings = baseline.entries.filter((entry) => entry.path === doc.path)
    if (bindings.length !== 1 || bindings[0].sourceSha256 !== pin.sha256)
      return ['historical source pin differs from frozen baseline']
  }
  const metadata = value._governance
  if (
    metadata?.sourceGitRevision !== pin.revision ||
    metadata?.sourceGitObject !== pin.gitObject ||
    metadata?.sourceSha256 !== pin.sha256
  )
    return ['historical source declaration differs from approved external pin']
  source ??= readSource?.(pin)
  if (!source || typeof source.text !== 'string')
    return ['approved historical Git source unavailable']
  if (
    source.gitObject !== pin.gitObject ||
    createHash('sha256').update(source.text).digest('hex') !== pin.sha256
  )
    return ['approved historical Git source blob or SHA mismatch']
  let original
  try {
    original = JSON.parse(source.text)
  } catch {
    return ['approved historical source is not JSON']
  }
  if (!original || Array.isArray(original) || typeof original !== 'object')
    return ['approved historical source is not an object']
  const issues = []
  if (Object.hasOwn(original, '_governance'))
    issues.push('historical source already contains a governance envelope')
  for (const [path, expected] of Object.entries(contract.preservedSource.requiredValues ?? {})) {
    const actual = path.split('.').reduce((object, key) => object?.[key], original)
    if (actual !== expected) issues.push(`historical source field mismatch: ${path}`)
  }
  const preserved = { ...value }
  delete preserved._governance
  if (!isDeepStrictEqual(preserved, original))
    issues.push('historical original machine fields changed')
  return issues
}

function bindingBaselineIssues(doc, template, contract, options) {
  if (
    doc.path !== frozenDocumentBaseline.path &&
    doc.variant !== frozenBindingTemplate.variant &&
    contract?.preservedSource?.kind !== frozenBindingTemplate.sourceKind
  )
    return undefined
  if (
    doc.path !== frozenDocumentBaseline.path ||
    doc.templateId !== frozenBindingTemplate.templateId ||
    doc.variant !== frozenBindingTemplate.variant ||
    template.format !== 'json' ||
    contract?.format !== 'json' ||
    contract?.preservedSource?.kind !== frozenBindingTemplate.sourceKind
  )
    return ['frozen baseline requires its unique path and typed JSON binding']
  if (typeof options.readBuffer !== 'function' || typeof options.readSourceBuffer !== 'function')
    return ['frozen baseline requires real Buffer readers']
  const root = readFrozenBaselineRoot(options.readSourceBuffer)
  if (root.issues.length) return root.issues
  const view = inspectFrozenBaselineView(options.readBuffer(doc.path), root)
  return view.state === 'governed'
    ? view.issues
    : [...view.issues, 'frozen baseline migration requires governed view']
}

/** The same complete per-document checks serve routing and completion accounting. */
export function checkMigratedDocument(doc, registry, read, options = {}) {
  const locations = options.locations
  const addition = locations?.additions.get(doc.path)
  const change = addition ?? locations?.changes.get(doc.path)
  if (!change) return checkDocumentBody(doc, registry, read, options)
  try {
    const historicalRows = addition
      ? []
      : [...options.reviewGroupReader().records.values()].flatMap((record) =>
          record.entries.filter((row) => row.path === doc.path),
        )
    if (!addition && historicalRows.length !== 1)
      return ['relocated document requires one original review identity']
    // Verify the ACTUAL current bytes first. The separate provenance call below
    // checks the original accepted document; its result never accepts new prose.
    const { current, previous } = locations.assertCurrent(doc.path, historicalRows[0]?.afterSha256)
    const issues = []
    if (!addition) {
      const originalRead = (path) => (path === doc.path ? previous.toString('utf8') : read(path))
      const originalOptions = {
        ...options,
        readBuffer: (path) => (path === doc.path ? previous : options.readBuffer(path)),
      }
      issues.push(
        ...checkDocumentBody(doc, registry, originalRead, originalOptions).map(
          (issue) => `historical acceptance: ${issue}`,
        ),
      )
    }
    // assertCurrent has checked the preserved native facts and the finite source
    // or publication successor. New carriers retain their separate native check;
    // they do not turn the old catalog's audit into another execution receipt.
    if (change.mode === 'testing-source-bridge') return issues
    const currentDoc = {
      ...doc,
      ...(change.templateId
        ? {
            templateId: change.templateId,
            variant: change.variant,
            historyOverlay: Boolean(change.historyOverlay),
          }
        : {}),
      ...(Object.hasOwn(change, 'historyOverlay') ? { historyOverlay: change.historyOverlay } : {}),
    }
    const template = registry.types.find((type) => type.templateId === currentDoc.templateId)
    if (!template) return [...issues, `unknown current template ${currentDoc.templateId}`]
    if (addition && isTestingE2EStoryReceipt(addition.path)) {
      const contract = templateContract(template, currentDoc.variant)
      if (
        contract?.format !== 'json-native' ||
        contract.metadataLocation !== 'existing-current-review'
      )
        issues.push('story receipts require the admitted native evidence contract')
      return issues
    }
    const overlay = registry.types.find(
      (type) => type.templateId === registry.historyOverlayTemplateId,
    )
    const text = current.toString('utf8')
    issues.push(
      ...checkTemplateBody(text, template, {
        variant: currentDoc.variant,
        additionalSections: currentDoc.historyOverlay ? (overlay?.requiredSections ?? []) : [],
      }),
    )
    const contract = templateContract(template, currentDoc.variant)
    if (!contract) return [...issues, 'current body variant missing']
    issues.push(...publicationIssues(text, contract, read, doc.path))
    if (
      addition &&
      (isTestingStageEvidencePath(addition.path) || isTestingBattleEvidencePath(addition.path))
    ) {
      issues.push(
        ...machineDeclarationIssues(
          text,
          template,
          contract.templateVersion ?? template.templateVersion,
        ),
      )
      return issues
    }
    const visible = withoutFences(text)
    if (!/^Last reviewed: \d{4}-\d{2}-\d{2}$/m.test(visible))
      issues.push('current review date missing')
    if (
      !visible.includes(
        `Template: ${template.templateId} / ${contract.templateVersion ?? template.templateVersion}`,
      )
    )
      issues.push('current template declaration mismatch')
    return issues
  } catch (error) {
    return [`document location: ${error.message}`]
  }
}

function checkDocumentBody(doc, registry, read, options) {
  const text = read(doc.path)
  const template = registry.types.find((type) => type.templateId === doc.templateId)
  if (text === undefined) return ['migrated document missing']
  const contract = templateContract(template, doc.variant)
  const checkAdoptedBody = (body, type, bodyOptions) => {
    const bodyContract = templateContract(type, bodyOptions.variant)
    return [
      ...checkTemplateBody(body, type, bodyOptions),
      ...publicationIssues(body, bodyContract, read, doc.path),
      ...machineDeclarationIssues(
        body,
        type,
        bodyContract?.templateVersion ?? type.templateVersion,
      ),
    ]
  }
  const successorIssues = mainSuccessorDocumentIssues(
    doc,
    template,
    read,
    options,
    checkAdoptedBody,
  )
  if (successorIssues !== undefined && (successorIssues.length || doc.path.endsWith('.json')))
    return successorIssues
  const rollingIssues =
    successorIssues === undefined
      ? rollforwardDocumentIssues(doc, template, read, options, checkAdoptedBody)
      : []
  if (rollingIssues !== undefined && (rollingIssues.length || doc.path.endsWith('.json')))
    return rollingIssues
  const incrementalIssues =
    rollingIssues === undefined
      ? incrementalDocumentIssues(doc, template, contract, read, options)
      : undefined
  if (incrementalIssues !== undefined && (incrementalIssues.length || doc.path.endsWith('.json')))
    return incrementalIssues
  const nativeControlIssues = currentNativeControlIssues(doc, template, contract, read, options)
  if (nativeControlIssues !== undefined) return nativeControlIssues
  const controlIssues = currentReviewLedgerIssues(doc, template, contract, read, options)
  if (controlIssues !== undefined) return controlIssues
  const artifactIssues = historicalNativeArtifactIssues(doc, template, contract, read, options)
  if (artifactIssues !== undefined) return artifactIssues
  const htmlIssues = historicalHtmlIssues(doc, template, contract, read, options)
  if (htmlIssues !== undefined) return htmlIssues
  const familyIssues = historicalNativeFamilyIssues(doc, template, contract, read, options)
  if (familyIssues !== undefined) return familyIssues
  const deliveryIssues = historicalDocumentDeliveryIssues(doc, template, contract, read, options)
  if (deliveryIssues !== undefined) return deliveryIssues
  const nativeIssues = historicalVitestNativeIssues(doc, template, contract, read, options)
  if (nativeIssues !== undefined) return nativeIssues
  if (!template) return [`unknown template ${doc.templateId}`]
  const overlay = registry.types.find(
    (type) => type.templateId === registry.historyOverlayTemplateId,
  )
  const issues = checkTemplateBody(text, template, {
    variant: doc.variant,
    additionalSections: doc.historyOverlay ? (overlay?.requiredSections ?? []) : [],
  })
  if (doc.historyOverlay && !overlay?.requiredSections?.length)
    issues.push('history overlay contract missing')
  issues.push(...(historicalDocumentReceiptIssues(text, doc, template, contract, options) ?? []))
  if (contract) {
    issues.push(...publicationIssues(text, contract, read, doc.path))
    const baselineIssues = bindingBaselineIssues(doc, template, contract, options)
    issues.push(
      ...(baselineIssues ?? preservedSourceIssues(text, doc, registry, contract, read, options)),
    )
  }
  if (!contract) issues.push(...(bindingBaselineIssues(doc, template, contract, options) ?? []))
  const format = contract?.format ?? template.format
  const version = contract?.templateVersion ?? template.templateVersion
  if (format === 'json') {
    issues.push(...machineDeclarationIssues(text, template, version))
    return issues
  }
  const visible = withoutFences(text)
  if (!/^Last reviewed: \d{4}-\d{2}-\d{2}$/m.test(visible)) issues.push('review date missing')
  if (!visible.includes(`Template: ${template.templateId} / ${version}`))
    issues.push('template declaration mismatch')
  return issues
}

export function checkDocumentModel(config, registry, read, options = {}) {
  const issues = checkRouting(options.locations?.manifest.routing ?? config, read)
  const paths = new Set()
  for (const doc of config.migratedDocuments) {
    if (paths.has(doc.path)) issues.push(`${doc.path}: duplicate migrated document`)
    paths.add(doc.path)
    for (const issue of checkMigratedDocument(doc, registry, read, options))
      issues.push(`${doc.path}: ${issue}`)
  }
  for (const doc of options.locations?.additions.values() ?? []) {
    if (paths.has(doc.path)) issues.push(`${doc.path}: addition duplicates original identity`)
    for (const issue of checkMigratedDocument(doc, registry, read, options))
      issues.push(`${doc.path}: ${issue}`)
  }
  return issues
}
