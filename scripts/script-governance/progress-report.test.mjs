import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { inventoryScenes, PROGRESS_PATH } from './progress.mjs'
import { parseArguments } from './progress-report.mjs'

const scenePath = 'projects/pal/content/scenes/s001.json'
const scene = {
  id: 's001',
  mapId: 'map-014',
  entry: { pos: { col: 2, row: 4, height: 0 }, facing: 'down' },
  entities: [],
  hooks: {
    onEnter: {
      initial: 'arrival',
      variants: {
        arrival: {
          label: 'Arrival',
          order: 0,
          flow: {
            kind: 'stages',
            initial: 'first',
            stages: [{ id: 'first', body: [] }],
          },
        },
      },
    },
  },
}

test('read-only report arguments expose scope filters and reject accidental write flags', () => {
  assert.deepEqual(parseArguments(['--scene', 's001', '--entity', 'e10', '--pending', '--json']), {
    limit: 40,
    scene: 's001',
    entity: 'e10',
    pending: true,
    json: true,
  })
  assert.throws(() => parseArguments(['--write']), /unknown argument/)
  assert.throws(() => parseArguments(['--scene']), /missing value/)
  assert.throws(() => parseArguments(['--limit', '0']), /positive integer/)
})

test('the progress CLI permits a commit before ledger creation and rejects a blob as the history base', (t) => {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'type-pal-progress-cli-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const checkout = fileURLToPath(new URL('../../', import.meta.url))
  const write = (path, content) => {
    const target = join(root, path)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, content)
  }
  for (const path of ['node_modules', 'packages'])
    symlinkSync(join(checkout, path), join(root, path))
  for (const path of [
    'scripts/docs/markdown.mjs',
    'scripts/script-governance/progress.mjs',
    'scripts/script-governance/progress-report.mjs',
  ]) {
    const target = join(root, path)
    mkdirSync(dirname(target), { recursive: true })
    copyFileSync(join(checkout, path), target)
  }
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()
  const commit = (...args) =>
    git(
      '-c',
      'user.name=Progress Fixture',
      '-c',
      'user.email=progress@example.test',
      '-c',
      'commit.gpgSign=false',
      'commit',
      '--quiet',
      ...args,
    )
  const document = (...events) =>
    '```json script-progress-ledger\n' +
    JSON.stringify({
      kind: 'type-pal-script-progress',
      version: 1,
      project: 'pal',
      scope: 'scene-hooks-and-entity-behavior-steps',
      events,
    }) +
    '\n```\n'
  const source = JSON.stringify(scene)
  const hash = createHash('sha256').update(source).digest('hex')
  write(scenePath, source)
  write(
    'projects/pal/editor/script-preview.json',
    JSON.stringify({
      kind: 'type-pal-script-preview',
      version: 3,
      schemeDefaults: [],
      states: [],
      bindings: [],
    }),
  )
  write(
    'projects/pal/content/scenes/index.json',
    JSON.stringify({
      scenes: [{ id: 's001', path: 'content/scenes/s001.json' }],
    }),
  )
  git('init', '--quiet')
  git('add', 'projects/pal')
  commit('-m', 'Before creating the history')
  const before = git('rev-parse', 'HEAD')
  const [arrival] = inventoryScenes([scene]).values()
  write(
    PROGRESS_PATH,
    document({
      id: 'arrival-review',
      at: '2026-11-04T00:00:00Z',
      actor: 'fixture-author',
      entry: arrival.entry,
      context: { id: 'first-visit', description: 'first arrival before any commands' },
      axis: 'review',
      from: 'unreviewed',
      to: 'in-review',
      sourceFingerprint: arrival.sourceFingerprint,
      dependencies: [{ path: scenePath, sha256: hash }],
      evidence: [{ path: scenePath, sha256: hash, selector: 'hooks.onEnter' }],
      note: 'Fixture contains an actual authored arrival step.',
    }),
  )
  git('add', PROGRESS_PATH)
  commit('-m', 'Record the first event')

  const run = (against) => {
    const result = spawnSync(
      process.execPath,
      [
        join(root, 'scripts/script-governance/progress-report.mjs'),
        '--check',
        '--against',
        against,
      ],
      { cwd: root, encoding: 'utf8' },
    )
    assert.ifError(result.error)
    assert.equal(result.signal, null)
    return result
  }
  const bootstrap = run(before)
  assert.equal(bootstrap.status, 0, bootstrap.stderr)
  assert.equal(bootstrap.stderr, '')
  assert.equal(JSON.parse(bootstrap.stdout).eventCount, 1)
  const unchanged = run('HEAD')
  assert.equal(unchanged.status, 0, unchanged.stderr)
  assert.deepEqual(JSON.parse(unchanged.stdout), JSON.parse(bootstrap.stdout))

  write(PROGRESS_PATH, document())
  const shortened = run('HEAD')
  assert.equal(shortened.status, 1)
  assert.match(shortened.stderr, /event history was shortened/)
  const blob = run(`HEAD:${PROGRESS_PATH}`)
  assert.equal(blob.status, 1, blob.stdout)
  assert.match(blob.stderr, /commit/)
})
