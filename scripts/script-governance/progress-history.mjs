import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { once } from 'node:events'
import {
  closeSync,
  lstatSync,
  openSync,
  readFileSync,
  realpathSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { decodeTerminalUtf8, parseTerminalJson } from '../docs/terminal-json.mjs'
import {
  assertAppendOnly,
  parseProgressDocument,
  readProgressSnapshot,
  validateLedger,
} from './progress.mjs'
import { assertPartDirectory, PROGRESS_PATH, packProgress, root } from './progress-storage.mjs'

const documentPath = join(root, PROGRESS_PATH)

export function readGitFile(revision, path) {
  return execFileSync('git', ['show', `${revision}:${path}`], {
    cwd: root,
    maxBuffer: 600 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

function previousLedger(against) {
  const revision = execFileSync(
    'git',
    ['rev-parse', '--verify', '--end-of-options', `${against}^{commit}`],
    { cwd: root, encoding: 'utf8' },
  ).trim()
  assert(/^[a-f0-9]{40}$/.test(revision), 'against must resolve to a fixed Git commit')
  // A first ledger has no predecessor. An unreadable existing blob must fail the check.
  const predecessor = execFileSync('git', ['ls-tree', '-z', revision, '--', PROGRESS_PATH], {
    cwd: root,
  })
  if (!predecessor.length) return { ledger: { events: [] } }
  return readProgressSnapshot(decodeTerminalUtf8(readGitFile(revision, PROGRESS_PATH)), (path) =>
    readGitFile(revision, path),
  )
}

function readIndex() {
  assert(
    realpathSync(documentPath) === documentPath && lstatSync(documentPath).isFile(),
    'expected ordinary ledger index inside checkout',
  )
  return decodeTerminalUtf8(readFileSync(documentPath))
}

export function currentSnapshot() {
  const text = readIndex()
  const { block, ledger } = readProgressSnapshot(text)
  if (block.data.version === 2) assertPartDirectory(root, block.data)
  return { text, block, ledger }
}

export function checkHistory(snapshot, against) {
  const previous = previousLedger(against)
  assertAppendOnly(previous.ledger, snapshot.ledger)
  if (previous.block?.data.version === 2) {
    const oldParts = previous.block.data.parts
    assert.deepEqual(
      snapshot.block.data.parts?.slice(0, oldParts.length),
      oldParts,
      'sealed ledger parts changed',
    )
  }
  return previous.ledger.events.length
}

function append(events) {
  assert(Array.isArray(events) && events.length, 'expected a nonempty JSON array of events')
  const snapshot = currentSnapshot()
  const lock = `${documentPath}.lock`
  const fd = openSync(lock, 'wx')
  const created = []
  try {
    const { text, block, ledger } = snapshot
    assert.equal(block.data.version, 2, 'append requires the current ledger index')
    checkHistory(snapshot, 'HEAD')
    const candidate = { ...ledger, events: ledger.events.concat(events) }
    validateLedger(candidate)
    const { parts, files } = packProgress(events, ledger.events.length)
    const next = block.replace({
      ...block.data,
      eventCount: candidate.events.length,
      parts: block.data.parts.concat(parts),
    })
    // Exclusive creation protects prior parts. Publish the index only after a full disk round trip.
    for (const [path, bytes] of files) {
      const target = join(root, path)
      const part = openSync(target, 'wx')
      created.push(target)
      try {
        writeFileSync(part, bytes)
      } finally {
        closeSync(part)
      }
    }
    writeFileSync(fd, next)
    assert.deepEqual(parseProgressDocument(readFileSync(lock, 'utf8')), candidate)
    assert(readIndex() === text, 'ledger changed during append')
    renameSync(lock, documentPath)
  } catch (error) {
    for (const file of created) unlinkSync(file)
    unlinkSync(lock)
    throw error
  } finally {
    closeSync(fd)
  }
}

async function run(args) {
  const [command, value] = args
  if (command === 'verify' && args.length === 2) {
    const snapshot = currentSnapshot()
    assert.equal(snapshot.block.data.version, 2, 'expected current ledger index')
    const prior = checkHistory(snapshot, value)
    console.log(
      JSON.stringify({
        prior,
        total: snapshot.ledger.events.length,
        parts: snapshot.block.data.parts.length,
      }),
    )
  } else if (command === 'append' && args.length === 2) {
    const events = parseTerminalJson(readFileSync(value))
    append(events)
    console.log(JSON.stringify({ appended: events.length }))
  } else if (command === 'export' && args.length === 1) {
    for (const event of currentSnapshot().ledger.events)
      if (!process.stdout.write(`${JSON.stringify(event)}\n`)) await once(process.stdout, 'drain')
  } else throw new Error('usage: verify COMMIT | append EVENTS.json | export')
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  await run(process.argv.slice(2))
