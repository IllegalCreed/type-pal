import assert from 'node:assert/strict'
import { decodeTerminalUtf8, parseTerminalJson } from './terminal-json.mjs'
import {
  assertTestingBridgeReference,
  restoreTestingBridgeHistory,
  testingBridgeSources,
} from './testing-source-bridge.mjs'
import { safeTestingPath } from './testing-source-refs.mjs'

// Restore admitted source references and preserve the published record around them.

export const testingCatalogPath = 'docs/testing/catalog.json'

export const battleFoundationPublication = {
  id: 'q2-battle-foundation',
  kind: 'report',
  canonical: 'domains/cross-phase/battle-foundation/report.md',
  index: 'domains/cross-phase/battle-foundation/README.md',
  evidence: 'domains/cross-phase/battle-foundation/evidence.json',
}
export const battleFoundationEvidencePath = `docs/testing/${battleFoundationPublication.evidence}`

export const battleSessionId = 'runtime-battle-session-owners'
export const battleSessionEvidencePath =
  'docs/testing/domains/runtime/battle/battle-session-owners/evidence.json'
export const battleSessionReceipt =
  'docs/tasks/evidence/E2E-Q2-1-battle-session-source-applicability.md'

export function readPublishedTestingMetadata(bytes) {
  const text = decodeTerminalUtf8(bytes)
  const match = /<!-- testing-meta\s*\n(\{[^\n]*\})\n-->/du.exec(text)
  assert(match, 'canonical testing metadata required')
  const [start] = match.indices[1]
  return { text, start, json: Buffer.from(match[1]) }
}

export function reportWithoutTestingMetadata(bytes) {
  const { json, start, text } = readPublishedTestingMetadata(bytes)
  return text.slice(0, start) + text.slice(start + json.toString().length)
}

export function encounterReferences(before, current, paths, { source, fixed, predecessor }, stage) {
  assert.equal(
    current.length,
    before.length,
    'battle encounter source reference membership changed',
  )
  const previous = []
  const clip = (bytes, range) => {
    const [first, last = first] = range.split('-').map(Number)
    return bytes
      .toString('utf8')
      .split('\n')
      .slice(first - 1, last)
      .join('\n')
  }
  for (const [index, old] of before.entries()) {
    const reference = current[index]
    if (!paths.includes(old.path)) {
      assert.deepEqual(reference, old, 'encounter bridge changed an unrelated source reference')
      continue
    }
    const nextRange = stage.ranges.get(old.path)[old.lines]
    assert(nextRange, 'encounter bridge source range was not admitted')
    assert.deepEqual({ ...reference, sha256: old.sha256, lines: old.lines }, old)
    assert.equal(reference.lines, nextRange, 'encounter bridge referenced a different caller range')
    assertTestingBridgeReference(old, predecessor)
    assertTestingBridgeReference(reference, source)
    const actual = source.read(old.path)
    assert(
      actual.equals(fixed.read(old.path)),
      'encounter source differs from the frozen Q2 candidate',
    )
    const excerpt = clip(actual, nextRange)
    assert.equal(
      stage.normalizeExcerpt ? stage.normalizeExcerpt(excerpt, old) : excerpt,
      clip(predecessor.read(old.path), old.lines),
      'encounter bridge changed the accepted caller excerpt',
    )
    previous.push(old)
  }
  assert(previous.length > 0, 'encounter bridge has no approved reference')
  return previous
}

export function encounterHistory(before, current, previous, readSource, stage) {
  const history = restoreTestingBridgeHistory(
    before,
    current,
    previous,
    readSource,
    stage.base,
    stage.receipt ?? battleSessionReceipt,
  )
  const event = current.at(-1)
  assert.equal(event.action, stage.action)
  assert.equal(event.date, stage.date)
  return history
}

export function restoreEncounterSourceBindings(
  path,
  currentBytes,
  { readSource, readBase, readFixed },
  stage,
  bindings,
) {
  if (!path.startsWith('docs/testing/')) return currentBytes
  const binding = bindings.get(path.slice('docs/testing/'.length))
  if (!binding && path !== testingCatalogPath) return currentBytes
  const baseBytes = readBase(path)
  const before = parseTerminalJson(baseBytes)
  const current = parseTerminalJson(currentBytes)
  const sources = {
    source: testingBridgeSources(readSource),
    fixed: testingBridgeSources(readFixed),
    predecessor: testingBridgeSources(readBase),
  }
  if (path === testingCatalogPath) {
    for (const { id, paths } of bindings.values()) {
      const index = before.entries.findIndex((entry) => entry.id === id)
      const old = before.entries[index]
      const entry = current.entries[index]
      assert(
        index >= 0 && entry.id === old.id,
        'encounter bridge changed catalog identity or order',
      )
      const previous = encounterReferences(old.sourceRefs, entry.sourceRefs, paths, sources, stage)
      const history = encounterHistory(
        old.revision.history,
        entry.revision.history,
        previous,
        readSource,
        stage,
      )
      assert.deepEqual(
        { ...entry, sourceRefs: old.sourceRefs, revision: { ...entry.revision, history } },
        old,
      )
      current.entries[index] = old
    }
    return Buffer.from(JSON.stringify(current))
  }

  assert.equal(before.id, binding.id)
  assert.equal(current.id, binding.id)
  const previous = encounterReferences(
    before.sourceRefs,
    current.sourceRefs,
    binding.paths,
    sources,
    stage,
  )
  const history = encounterHistory(before.history, current.history, previous, readSource, stage)
  if (binding.artifactClaims) {
    // Its claims cite execution artifacts, with no live source-coordinate pointer.
    assert.deepEqual({ ...current, sourceRefs: before.sourceRefs, history }, before)
    return baseBytes
  }
  const claimIndex = before.claims.findIndex(
    ({ id, result }) => id === `${binding.id}-source-contract` && result === 'source-backed',
  )
  assert(claimIndex >= 0, 'encounter bridge source claim missing')
  for (const old of previous) {
    const reference = current.sourceRefs[before.sourceRefs.indexOf(old)]
    const pointer = `${old.path}:${old.lines}`
    const previousPointers = before.claims[claimIndex].evidence
    const pointerIndex = previousPointers.indexOf(pointer)
    assert(pointerIndex >= 0 && previousPointers.lastIndexOf(pointer) === pointerIndex)
    const pointers = current.claims[claimIndex].evidence
    assert.equal(pointers[pointerIndex], `${reference.path}:${reference.lines}`)
    pointers[pointerIndex] = pointer
  }
  assert.deepEqual({ ...current, sourceRefs: before.sourceRefs, history }, before)
  return baseBytes
}

export function restorePublishedSourceBindings(
  path,
  bytes,
  inputs,
  stage,
  bindings,
  additionalReports,
) {
  const evidence =
    path === `docs/testing/${battleFoundationPublication.canonical}`
      ? battleFoundationPublication.evidence
      : additionalReports?.get(path)
  if (!evidence) return restoreEncounterSourceBindings(path, bytes, inputs, stage, bindings)
  const priorBytes = inputs.readBase(path)
  const before = parseTerminalJson(readPublishedTestingMetadata(priorBytes).json)
  const current = parseTerminalJson(readPublishedTestingMetadata(bytes).json)
  const previous = encounterReferences(
    before.sourceRefs,
    current.sourceRefs,
    bindings.get(evidence).paths,
    {
      source: testingBridgeSources(inputs.readSource),
      fixed: testingBridgeSources(inputs.readFixed),
      predecessor: testingBridgeSources(inputs.readBase),
    },
    stage,
  )
  const history = encounterHistory(
    before.revision.history,
    current.revision.history,
    previous,
    inputs.readSource,
    stage,
  )
  assert.deepEqual(
    { ...current, sourceRefs: before.sourceRefs, revision: { ...current.revision, history } },
    before,
  )
  return priorBytes
}

/** Restore the exact prior carrier only after comparing every field and the report outside metadata. */
export function createPublicationReplay(catalog, readBase, entries, expectedRecord) {
  const carriers = new Map()
  const expectedCatalog = {
    ...catalog,
    entries: catalog.entries.map((entry) => {
      if (!entries.has(entry.id)) return entry
      for (const [path, kind] of [
        [entry.canonical, 'report'],
        [entry.evidence, 'evidence'],
      ]) {
        assert(safeTestingPath(path), 'invalid publication carrier')
        const fullPath = `docs/testing/${path}`
        assert(!carriers.has(fullPath), 'reused publication carrier')
        carriers.set(fullPath, { id: entry.id, kind })
      }
      return expectedRecord(entry, entry.id, 'catalog')
    }),
  }
  return (path, current) => {
    if (path === testingCatalogPath) {
      assert.deepEqual(
        parseTerminalJson(current),
        expectedCatalog,
        'catalog changed outside the admitted binding',
      )
      return readBase(path)
    }
    const carrier = carriers.get(path)
    if (!carrier) return current
    const previous = readBase(path)
    if (carrier.kind === 'report') {
      assert.equal(
        readPublishedTestingMetadata(current).start,
        readPublishedTestingMetadata(previous).start,
        'report text changed',
      )
      assert.equal(
        reportWithoutTestingMetadata(current),
        entries.get(carrier.id).expectedReportText ?? reportWithoutTestingMetadata(previous),
        'report text changed',
      )
      const metadata = (bytes) => parseTerminalJson(readPublishedTestingMetadata(bytes).json)
      assert.deepEqual(
        metadata(current),
        expectedRecord(metadata(previous), carrier.id, 'report'),
        'report metadata changed outside the admitted binding',
      )
    } else {
      assert.deepEqual(
        parseTerminalJson(current),
        expectedRecord(parseTerminalJson(previous), carrier.id, 'evidence'),
        'evidence changed outside the admitted binding',
      )
    }
    return previous
  }
}
