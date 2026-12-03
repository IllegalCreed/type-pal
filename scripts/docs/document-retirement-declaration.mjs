// Validate registration shape without loading Git snapshots or review storage.
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const nonempty = (value) => typeof value === 'string' && value.trim().length > 0
const docPath = (value) =>
  typeof value === 'string' &&
  /^docs\/[\w./-]+\.(?:json|md)$/.test(value) &&
  value.split('/').every((part) => part && part !== '.' && part !== '..')
const reviewPath = (path) =>
  docPath(path) && /^docs\/phase-governance\/reviews\/[^/]+\.json$/.test(path)
const sourcePin = (pin) =>
  object(pin) &&
  /^[a-f\d]{40}$/.test(pin.revision ?? '') &&
  /^[a-f\d]{40}$/.test(pin.gitObject ?? '') &&
  /^[a-f\d]{64}$/.test(pin.sha256 ?? '') &&
  Number.isSafeInteger(pin.bytes) &&
  pin.bytes > 0

export function retirementShapeIssues(value) {
  if (value === undefined) return []
  const issues = []
  if (
    !object(value) ||
    value.schemaVersion !== 1 ||
    value.kind !== 'empty-review-ledger-retirement' ||
    !nonempty(value.owner) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value.retiredOn ?? '') ||
    !docPath(value.authorization?.task) ||
    !value.authorization.task.startsWith('docs/ops/tasks/') ||
    !value.authorization.task.endsWith('.md') ||
    !nonempty(value.authorization?.section) ||
    !sourcePin(value.previousRegistry) ||
    !docPath(value.previousRegistry.path) ||
    !Array.isArray(value.entries) ||
    value.entries.length === 0 ||
    !Array.isArray(value.historicalQuotes)
  )
    return ['document retirement declaration incomplete']
  const paths = new Set()
  for (const entry of value.entries) {
    if (!object(entry)) {
      issues.push('document retirement entry must be an object')
      continue
    }
    if (
      !reviewPath(entry.path) ||
      paths.has(entry.path) ||
      !sourcePin(entry.source) ||
      !sourcePin(entry.predecessor) ||
      !nonempty(entry.reason) ||
      !Array.isArray(entry.replacements) ||
      entry.replacements.length === 0 ||
      entry.replacements.some(
        (row) =>
          !object(row) ||
          !docPath(row.path) ||
          !/^[\w.-]+\.json$/.test(row.reviewRecord ?? '') ||
          row.reviewRecord.includes('..'),
      ) ||
      new Set(entry.replacements.map((row) => row.path)).size !== entry.replacements.length
    )
      issues.push(`invalid or duplicate document retirement: ${String(entry.path)}`)
    paths.add(entry.path)
  }
  const quotes = new Set()
  for (const quote of value.historicalQuotes) {
    if (!object(quote)) {
      issues.push('retirement historical quote must be an object')
      continue
    }
    if (
      !docPath(quote.path) ||
      !quote.path.endsWith('.md') ||
      quotes.has(quote.path) ||
      !/^[a-f\d]{64}$/.test(quote.sha256 ?? '')
    )
      issues.push('invalid or duplicate retirement historical quote')
    quotes.add(quote.path)
  }
  return issues
}
