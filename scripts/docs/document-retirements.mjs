import { createHash } from 'node:crypto'
import { lstatSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { retirementShapeIssues } from './document-retirement-declaration.mjs'
import { inspectFrozenDocumentBaseline } from './frozen-document-source.mjs'
import { readGitDocumentSnapshot } from './git-document-snapshot.mjs'
import { markdownLinks } from './markdown.mjs'
import { readNativeArtifactRetirements } from './native-artifact-retirements.mjs'
import {
  assertReviewRecordSourceUnchanged,
  loadReviewRecordFromGit,
  loadReviewRecords,
  readReviewRecordObject,
} from './review-record-storage.mjs'

const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const nonempty = (value) => typeof value === 'string' && value.trim().length > 0

function quoteRange(text) {
  const startMarker = '<!-- original-source-quote:start -->'
  const endMarker = '<!-- original-source-quote:end -->'
  const start = text.indexOf(startMarker)
  const end = text.indexOf(endMarker)
  if (
    start < 0 ||
    end <= start ||
    start !== text.lastIndexOf(startMarker) ||
    end !== text.lastIndexOf(endMarker) ||
    text.slice(end + endMarker.length).trim() !== ''
  )
    return undefined
  return { start: start + startMarker.length, end, bytes: Buffer.from(text.slice(start)) }
}

/** Validate the lifecycle action independently of content/template review credit. */
export function inspectDocumentRetirements(
  registry,
  {
    cohort,
    readBuffer,
    readSourceBuffer,
    reviewReader,
    historicalReviewReader,
    present = (path) => readBuffer(path) !== undefined,
  },
) {
  const declaration = registry.documentRetirements
  const issues = retirementShapeIssues(declaration)
  const empty = { entries: [], issues, historicalTarget: () => false }
  if (declaration === undefined || issues.length) return empty
  const demand = (condition, message) => {
    if (!condition) throw new Error(message)
  }
  const snapshot = (path, pin) => {
    const source = readSourceBuffer({ ...pin, path })
    demand(
      source?.revision === pin.revision &&
        source.path === path &&
        source.mode === '100644' &&
        source.gitObject === pin.gitObject &&
        Buffer.isBuffer(source.buffer) &&
        source.buffer.length === pin.bytes &&
        hash(source.buffer) === pin.sha256,
      `retirement Git source mismatch: ${path}`,
    )
    return JSON.parse(source.buffer)
  }
  const active = new Map(registry.entries.map((entry) => [entry.path, entry]))
  const retired = new Set(declaration.entries.map((entry) => entry.path))
  const quoteRanges = new Map()
  try {
    const authorization = readBuffer(declaration.authorization.task)?.toString('utf8')
    demand(
      authorization?.includes(`### ${declaration.authorization.section}\n`),
      'retirement authorization section missing',
    )
    const previous = snapshot(declaration.previousRegistry.path, declaration.previousRegistry)
    demand(Array.isArray(previous.entries), 'previous retirement registration entries missing')
    const routing = JSON.parse(
      readBuffer('docs/phase-governance/routing.json')?.toString('utf8') ?? 'null',
    )
    demand(Array.isArray(routing?.migratedDocuments), 'retirement routing unavailable')
    for (const entry of declaration.entries) {
      demand(cohort.has(entry.path), `retirement is outside fixed cohort: ${entry.path}`)
      demand(!active.has(entry.path), `retired document still registered active: ${entry.path}`)
      demand(!present(entry.path), `retired document reappeared: ${entry.path}`)
      demand(
        !routing.migratedDocuments.some((row) => row.path === entry.path),
        `retired document still has migrated route: ${entry.path}`,
      )
      const source = snapshot(entry.path, entry.source)
      const keys = new Set(['schemaVersion', 'id', 'reviewer', 'reviewDate', 'policy', 'entries'])
      demand(
        object(source) &&
          source.schemaVersion === 1 &&
          nonempty(source.id) &&
          Object.keys(source).every((key) => keys.has(key)) &&
          Array.isArray(source.entries) &&
          source.entries.length === 0,
        `retirement source is not an empty header-only review: ${entry.path}`,
      )
      const old = previous.entries.filter((row) => row.path === entry.path)
      demand(old.length === 1, `previous registration not unique: ${entry.path}`)
      const priorPath = `docs/phase-governance/reviews/${old[0].reviewRecord}`
      const priorRecord = historicalReviewReader
        ? historicalReviewReader(declaration.previousRegistry.revision, priorPath)
        : readReviewRecordObject(priorPath, {
            // The logical manifest and every shard must come from the same revision.
            readBuffer: (path) =>
              readSourceBuffer({ revision: declaration.previousRegistry.revision, path })?.buffer,
          })
      const oldPins = priorRecord.entries.filter((row) => row.path === entry.path)
      demand(
        oldPins?.length === 1 && oldPins[0].afterSha256 === entry.source.sha256,
        `previous review does not pin retirement source: ${entry.path}`,
      )
      const predecessor = snapshot(entry.path, entry.predecessor)
      const originals = predecessor.entries?.map((row) => row.path)
      const replacements = new Set(entry.replacements.map((row) => row.path))
      demand(
        Array.isArray(originals) &&
          originals.length > 0 &&
          new Set(originals).size === originals.length &&
          originals.length === replacements.size &&
          originals.every((path) => replacements.has(path)),
        `retirement predecessor/replacement scope mismatch: ${entry.path}`,
      )
      for (const row of entry.replacements) {
        demand(
          readBuffer(row.path) !== undefined &&
            active.get(row.path)?.reviewRecord === row.reviewRecord,
          `retirement replacement missing or rebound: ${row.path}`,
        )
        const reviewPath = `docs/phase-governance/reviews/${row.reviewRecord}`
        const review = reviewReader
          ? reviewReader(reviewPath)
          : readReviewRecordObject(reviewPath, { readBuffer })
        demand(
          review?.entries?.filter((candidate) => candidate.path === row.path).length === 1,
          `retirement replacement review not unique: ${row.path}`,
        )
      }
    }
    for (const quote of declaration.historicalQuotes) {
      const text = readBuffer(quote.path)?.toString('utf8')
      const range = text === undefined ? undefined : quoteRange(text)
      demand(
        range && hash(range.bytes) === quote.sha256,
        `retirement historical quote changed: ${quote.path}`,
      )
      // A declaration must resolve actual archived links, never a blanket skip.
      const links = markdownLinks(text, { positions: true })
      demand(
        links.some(
          (link) =>
            link.start > range.start &&
            link.end < range.end &&
            retired.has(
              resolve(
                '/',
                quote.path,
                '..',
                decodeURIComponent(link.target.split(/[?#]/, 1)[0]),
              ).slice(1),
            ),
        ),
        `retirement historical quote has no matching reference: ${quote.path}`,
      )
      quoteRanges.set(quote.path, range)
    }
  } catch (error) {
    issues.push(error.message)
  }
  if (issues.length) return empty
  return {
    entries: declaration.entries,
    issues,
    historicalTarget: (source, text, link, target) => {
      const range = quoteRanges.get(source)
      const current = quoteRange(text)
      return Boolean(
        retired.has(target) &&
          range &&
          current &&
          link.start > current.start &&
          link.end < current.end &&
          current.bytes.equals(range.bytes),
      )
    },
  }
}

function readEmptyReviewRetirements(root, registry, locations) {
  if (registry.documentRetirements === undefined)
    return { entries: [], issues: [], historicalTarget: () => false }
  const readBuffer = (path) => {
    if (locations) return locations.readBuffer(path)
    try {
      return readFileSync(resolve(root, path))
    } catch {
      return undefined
    }
  }
  const readSourceBuffer = (pin) => readGitDocumentSnapshot(root, pin)
  const present = (path) => {
    try {
      lstatSync(resolve(root, locations?.currentPath(path) ?? path))
      return true
    } catch (error) {
      if (error.code === 'ENOENT') return false
      throw error
    }
  }
  const baseline = inspectFrozenDocumentBaseline(undefined, undefined, {
    readBuffer,
    readSourceBuffer,
  })
  if (baseline.issues.length)
    return { entries: [], issues: baseline.issues, historicalTarget: () => false }
  const reviewSources = new Set()
  const requestedReviews = new Set()
  let reviewGroup
  const reviewReader = (logicalPath) => {
    if (reviewGroup) assertReviewRecordSourceUnchanged(reviewGroup.loadedSource)
    requestedReviews.add(logicalPath)
    if (!reviewGroup?.records.has(logicalPath))
      reviewGroup = loadReviewRecords({ root, logicalPaths: [...requestedReviews] })
    // Keep each loaded group for the final drift check, including before expansion.
    reviewSources.add(reviewGroup.loadedSource)
    assertReviewRecordSourceUnchanged(reviewGroup.loadedSource)
    return reviewGroup.records.get(logicalPath)
  }
  const result = inspectDocumentRetirements(registry, {
    reviewReader,
    historicalReviewReader: (revision, logicalPath) =>
      loadReviewRecordFromGit({ root, revision, logicalPath }).record,
    cohort: new Set(baseline.entries.map((entry) => entry.path)),
    readBuffer,
    readSourceBuffer,
    present,
  })
  for (const source of reviewSources) assertReviewRecordSourceUnchanged(source)
  return result
}

export function readDocumentRetirements(root, registry, locations) {
  const emptyLedgers = readEmptyReviewRetirements(root, registry, locations)
  const native = readNativeArtifactRetirements(root, registry, undefined, locations)
  return {
    ...emptyLedgers,
    nativeEntries: native.entries,
    issues: [...emptyLedgers.issues, ...native.issues],
  }
}
