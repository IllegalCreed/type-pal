import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import {
  existsSync,
  lstatSync,
  readFileSync,
  realpathSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  assertPartDirectory,
  PROGRESS_PATH,
  parseProgressLine,
  progressPartLines,
  readProgressBlock,
} from '../script-governance/progress-storage.mjs'
import { digest, fingerprint, inspectFragment, ordinary } from './fragment-retention-plan.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const pin = /^[0-9a-f]{64}$/u

function receiptLine(snapshot, seal) {
  const { preserved, retired } = snapshot
  const body = {
    fragment: preserved.fragment,
    split: preserved.video.sha256,
    inputs: digest(preserved),
    game: preserved.pair[0].verification.save,
    reforge: preserved.pair[1].verification.save,
    removed: retired.length,
    bytes: retired.reduce((n, row) => n + row.bytes, 0),
    held: preserved.held.length,
    plan: seal,
  }
  return `E2E-Retention: ${JSON.stringify({ ...body, checksum: digest(body) })}`
}

// CI checks the portable summary. Only local verification can attest to files
// in the ignored checkout, so no local or absolute path is required in CI.
export function readRetentionLine(line) {
  assert(line.startsWith('E2E-Retention: '))
  const { checksum, ...body } = JSON.parse(line.slice('E2E-Retention: '.length))
  assert.equal(checksum, digest(body), 'retention summary changed')
  assert.deepEqual(Object.keys(body), [
    'fragment',
    'split',
    'inputs',
    'game',
    'reforge',
    'removed',
    'bytes',
    'held',
    'plan',
  ])
  assert.match(body.fragment, /^\d{3,}(?:-[a-z0-9]+)*$/u)
  for (const key of ['split', 'inputs', 'game', 'reforge', 'plan']) assert.match(body[key], pin)
  for (const n of [body.removed, body.bytes, body.held]) assert(Number.isSafeInteger(n) && n >= 0)
  assert.equal(body.removed === 0, body.bytes === 0)
  assert(body.removed <= body.bytes)
  return body
}

// A matching literal in documentation or code needs a human disposition.
// Indirect consumers and archives other than the script ledger still need review.
function checkReferences(repo, rows) {
  if (!rows.length) return
  const search = rows.flatMap((row) => [row.sha256, row.path.split(sep).join('/')])
  const result = spawnSync(
    'git',
    ['grep', '--untracked', '-l', '-F', '-f', '-', '--', 'docs', 'scripts'],
    {
      cwd: repo,
      input: search.join('\n'),
      encoding: 'utf8',
    },
  )
  if (result.error) throw result.error
  assert(
    result.status === 1 && !result.stderr,
    `check references and protect affected takes: ${result.stderr}${result.stdout}`,
  )

  // Git grep cannot see compressed events. Read each part once from the checkout being cleaned.
  function readLocal(path) {
    const file = resolve(repo, path)
    ordinary(repo, file)
    return readFileSync(file)
  }
  const text = new TextDecoder('utf-8', { fatal: true }).decode(readLocal(PROGRESS_PATH))
  const { data } = readProgressBlock(text)
  assertPartDirectory(repo, data)
  for (const lines of progressPartLines(data, readLocal)) {
    for (const line of lines) {
      const event = parseProgressLine(line)
      const match = search.find((term) => line.includes(term))
      if (match)
        assert.fail(
          `check references and protect affected takes: ${PROGRESS_PATH} (${event.id}) ${match}`,
        )
    }
  }
}

function protectedTakes(entries) {
  const keep = new Map()
  for (const [name, reason] of entries) {
    assert(
      !keep.has(name) && typeof reason === 'string' && reason.trim(),
      'each exception needs a reason',
    )
    keep.set(name, reason)
  }
  return keep
}

function verify(root, receipt, seal) {
  const file = `${receipt}.retention.json`
  ordinary(root, file)
  const { snapshot, keep } = JSON.parse(readFileSync(file))
  assert.match(seal, pin)
  assert.equal(digest({ snapshot, keep }), seal, 'retention plan changed')
  const after = inspectFragment(root, receipt, protectedTakes(keep))
  assert.deepEqual(after.preserved, snapshot.preserved, 'retained evidence changed')
  assert.equal(after.retired.length, 0, 'capture intermediates remain')
  for (const row of snapshot.retired)
    assert(!lstatSync(resolve(root, row.path), { throwIfNoEntry: false }), row.path)
  return receiptLine(snapshot, seal)
}

export function runRetention(repo, args) {
  const [action, input, seal, ...extra] = args
  assert(
    ['plan', 'apply', 'verify'].includes(action) && input,
    'usage: plan SPLIT.json [TAKE=REASON ...] | apply SPLIT.json SHA [TAKE=REASON ...] | verify SPLIT.json SHA',
  )
  const base = resolve(repo, 'build/e2e')
  const receipt = resolve(repo, input),
    file = `${receipt}.retention.json`
  assert(
    receipt.startsWith(base + sep) && realpathSync(base) === base,
    'use this checkout’s build/e2e',
  )
  assert.equal(
    execFileSync('git', ['ls-files', '-z', '--', 'build/e2e'], { cwd: repo }).length,
    0,
    'tracked evidence in build/e2e',
  )
  if (action === 'verify') {
    assert(!extra.length)
    return verify(base, receipt, seal)
  }
  const keep = args.slice(action === 'plan' ? 2 : 3).map((item) => {
    const i = item.indexOf('=')
    assert(i > 0, 'expected TAKE=REASON')
    return [item.slice(0, i), item.slice(i + 1)]
  })
  const snapshot = inspectFragment(base, receipt, protectedTakes(keep))
  const plan = { snapshot, keep }
  const id = digest(plan)
  if (action === 'plan') return JSON.stringify({ id, ...plan }, null, 2)
  checkReferences(repo, snapshot.retired)
  if (lstatSync(file, { throwIfNoEntry: false })) {
    // A stopped run may only resume the same sealed operation. Reconstruct
    // the remaining subset from live capture reports, never from stored paths.
    ordinary(base, file)
    const earlier = JSON.parse(readFileSync(file))
    assert.equal(digest(earlier), seal, 'wrong recovery plan')
    assert.deepEqual(earlier.keep, keep)
    assert.deepEqual(earlier.snapshot.preserved, snapshot.preserved)
    const present = earlier.snapshot.retired.filter((row) =>
      lstatSync(resolve(base, row.path), { throwIfNoEntry: false }),
    )
    assert.deepEqual(present, snapshot.retired, 'changed recovery targets')
  } else {
    assert.equal(seal, id, 'plan changed; review new candidates before applying')
    writeFileSync(file, `${JSON.stringify(plan)}\n`, { flag: 'wx', flush: true })
  }
  for (const row of snapshot.retired) {
    const path = resolve(base, row.path)
    assert.equal(fingerprint(base, path).sha256, row.sha256)
    const s = ordinary(base, path)
    assert(
      s.dev === row.dev && s.ino === row.ino && s.ctimeMs === row.ctime && s.size === row.bytes,
      `stale target: ${path}`,
    )
    unlinkSync(path)
  }
  return verify(base, receipt, seal)
}

if (
  process.argv[1] &&
  existsSync(process.argv[1]) &&
  realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  console.log(runRetention(root, process.argv.slice(2)))
}
