import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync, gzipSync } from 'node:zlib'
import { withoutFences } from '../docs/markdown.mjs'
import { parseTerminalJson } from '../docs/terminal-json.mjs'

export const PROGRESS_PATH = 'docs/testing/e2e/cross-stage/script-progress.md'
export const PART_DIRECTORY = PROGRESS_PATH.slice(0, -3)
export const root = fileURLToPath(new URL('../../', import.meta.url))
export const byteHash = (bytes) => createHash('sha256').update(bytes).digest('hex')
const maxBytes = 4 * 1024 * 1024
const maxEvents = 1024
const partName = (first) => `${String(first).padStart(8, '0')}.jsonl.gz`

/** Only the named block is machine input. Keep prose and other examples intact on append. */
export function readProgressBlock(text) {
  assert(typeof text === 'string', 'progress document must be text')
  const lines = text.split(/\r?\n/)
  const starts = []
  withoutFences(lines.join('\n'), (index) => {
    if (lines[index] === '```json script-progress-ledger') starts.push(index)
  })
  assert.equal(starts.length, 1, 'progress document requires exactly one named ledger block')
  const first = starts[0] + 1
  const end = lines.indexOf('```', first)
  assert(end >= first, 'progress ledger block is not closed')
  const source = lines.slice(first, end).join('\n')
  // Historical inline Git ledgers can exceed the input budget for new indexes.
  const parsed = JSON.parse(source)
  return {
    data: parsed?.version === 2 ? parseTerminalJson(Buffer.from(source)) : parsed,
    replace(data) {
      const newline = text.includes('\r\n') ? '\r\n' : '\n'
      return [
        ...lines.slice(0, first),
        ...JSON.stringify(data, null, 2).split('\n'),
        ...lines.slice(end),
      ].join(newline)
    },
  }
}

export function assertPartDirectory(repo, data) {
  assert.equal(data.version, 2, 'expected current ledger index')
  const path = join(repo, PART_DIRECTORY)
  assert(lstatSync(path).isDirectory(), 'expected ledger part directory')
  const actual = readdirSync(path)
    .filter((name) => !name.startsWith('.'))
    .sort()
  assert.deepEqual(
    actual,
    data.parts.map((part) => part.file).sort(),
    'unlisted or missing ledger parts',
  )
}

function localPart(path) {
  assert(lstatSync(join(root, PART_DIRECTORY)).isDirectory(), 'expected ledger part directory')
  const file = join(root, path)
  assert(lstatSync(file).isFile(), `expected ordinary ledger part: ${path}`)
  return readFileSync(file)
}

/** Rebuild the original logical ledger before validating any transitions across parts. */
export function expandProgress(data, readPart = localPart) {
  if (data?.version !== 2) return data
  const events = []
  for (const lines of progressPartLines(data, readPart)) {
    for (const line of lines) events.push(parseProgressLine(line))
  }
  return { kind: data.kind, version: 1, project: data.project, scope: data.scope, events }
}

export function parseProgressLine(line) {
  const event = JSON.parse(line)
  assert(JSON.stringify(event) === line, 'noncanonical progress event')
  return event
}

/** Expose authenticated lines for literal reference searches without retaining the whole history. */
export function* progressPartLines(data, readPart = localPart) {
  const { version, parts, eventCount } = data
  assert.equal(version, 2)
  assert(!Object.hasOwn(data, 'events'), 'cannot mix inline events and parts')
  assert.deepEqual(
    Object.keys(data).sort(),
    ['eventCount', 'kind', 'parts', 'project', 'scope', 'version'],
    'invalid ledger index fields',
  )
  assert(Array.isArray(parts) && parts.length > 0, 'missing ledger parts')
  let seen = 0
  for (const part of parts) {
    assert.deepEqual(Object.keys(part).sort(), ['count', 'file', 'sha256'], 'invalid part fields')
    const { file, count, sha256 } = part
    assert.equal(file, partName(seen + 1), 'unexpected ledger part name or order')
    assert(Number.isInteger(count) && count > 0 && count <= maxEvents, `invalid count: ${file}`)
    const bytes = readPart(`${PART_DIRECTORY}/${file}`)
    assert.equal(byteHash(bytes), sha256, `ledger part digest mismatch: ${file}`)
    const raw = gunzipSync(bytes, { maxOutputLength: maxBytes })
    const lines = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(raw).split('\n')
    assert.equal(lines.pop(), '', `missing final newline: ${file}`)
    assert.equal(lines.length, count, `ledger part count mismatch: ${file}`)
    seen += count
    yield lines
  }
  assert.equal(seen, eventCount, 'ledger event count mismatch')
}

/** New batches always begin a new part, even if the preceding part has spare room. */
export function packProgress(events, offset) {
  const parts = []
  const files = new Map()
  let lines = []
  let size = 0
  let first = offset + 1
  function flush() {
    const file = partName(first)
    const bytes = gzipSync(lines.join(''), { level: 9 })
    files.set(`${PART_DIRECTORY}/${file}`, bytes)
    parts.push({ file, count: lines.length, sha256: byteHash(bytes) })
    first += lines.length
    lines = []
    size = 0
  }
  for (const event of events) {
    const line = `${JSON.stringify(event)}\n`
    const length = Buffer.byteLength(line)
    assert(length <= maxBytes, 'single ledger event exceeds part limit')
    if (lines.length === maxEvents || size + length > maxBytes) flush()
    lines.push(line)
    size += length
  }
  if (lines.length) flush()
  return { parts, files }
}
