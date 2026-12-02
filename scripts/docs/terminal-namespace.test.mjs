import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  truncateSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { biomeCli, runLintZero } from '../quality/lint-zero.mjs'
import { renderTaskIndex } from './check.mjs'
import {
  docsCliModulePaths,
  installHistoricalLocationFixture,
} from './document-location.test-support.mjs'
import { encodeTerminalArchive } from './terminal-codec.mjs'
import { terminalFixedBaseline } from './terminal-contract.mjs'
import { failure, terminalEnvelopeExamples, zero40, zero64 } from './terminal-format-fixtures.mjs'
import {
  assertTerminalCommit,
  readTerminalGitBlob,
  terminalGitMetadataBytes,
  terminalIndexEntries,
  terminalSnapshotMetadata,
} from './terminal-git.mjs'
import { terminalLimits } from './terminal-json.mjs'
import {
  inspectTerminalNamespace,
  readTerminalPhysicalFile,
  terminalNamespace,
} from './terminal-namespace.mjs'

const repository = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const git = (root, args, input) =>
  execFileSync('git', ['-C', root, ...args], {
    input,
    maxBuffer: 16 * 1024 * 1024,
    env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' },
  })
const gitText = (root, args, input) => git(root, args, input).toString('utf8').trimEnd()
function put(root, path, value) {
  mkdirSync(dirname(join(root, path)), { recursive: true })
  writeFileSync(join(root, path), value)
}
function temporary(t) {
  const directory = realpathSync(mkdtempSync(join(tmpdir(), 'type-pal-terminal-a8-')))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  return directory
}
function commit(root) {
  git(root, ['add', '.'])
  git(root, [
    '-c',
    'user.name=A8 owned fixture',
    '-c',
    'user.email=a8@example.invalid',
    'commit',
    '--no-gpg-sign',
    '-qm',
    'UNAPPROVED format fixture',
  ])
  return gitText(root, ['rev-parse', 'HEAD'])
}
function gitFixture(t) {
  const root = temporary(t)
  git(root, ['init', '-q'])
  // Borrow the real immutable33cc objects, without a fake baseline or an approval profile.
  const common = gitText(repository, ['rev-parse', '--path-format=absolute', '--git-common-dir'])
  put(root, '.git/objects/info/alternates', `${join(common, 'objects')}\n`)
  put(root, '.gitattributes', readFileSync(join(repository, '.gitattributes'), 'utf8'))
  put(root, 'docs/README.md', '# UNAPPROVED format fixture\n')
  const revision = commit(root)
  return { root, revision, path: `${terminalNamespace}/${revision}.json.gz` }
}

function installArchive(fixture) {
  const metadata = terminalSnapshotMetadata(fixture.root, { commit: fixture.revision })
  const value = terminalEnvelopeExamples(fixture.revision, metadata).top
  const bytes = encodeTerminalArchive(value)
  put(fixture.root, fixture.path, bytes)
  return { value, bytes }
}

test('nonGit exception requires absent namespace; discovery errors never become the exception', (t) => {
  const root = temporary(t)
  const absent = inspectTerminalNamespace(root)
  assert.equal(absent.ok, true)
  assert.equal(absent.status, 'namespace-not-applicable')
  mkdirSync(join(root, terminalNamespace), { recursive: true })
  assert.equal(inspectTerminalNamespace(root).ok, false)
  rmSync(join(root, '.governance'), { recursive: true })
  put(root, '.git', 'gitdir: missing\n')
  assert.equal(inspectTerminalNamespace(root).ok, false)
})
test('worktree format uses real D/docs/inventory/fixed33cc but grants no approval/current/complete', (t) => {
  const fixture = gitFixture(t)
  installArchive(fixture)
  const result = inspectTerminalNamespace(fixture.root)
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.equal(result.status, 'format-partial')
  assert.equal(result.qualityView, 'worktree')
  for (const key of ['approvalChecked', 'currentChecked', 'completeChecked'])
    assert.equal(result[key], false)
  assert.equal(result.observations.archives[0].baseline.sha256, terminalFixedBaseline.sha256)
  const subdirectory = join(fixture.root, 'docs')
  assert.deepEqual(inspectTerminalNamespace(subdirectory), result)
})
test('Git root discovery supports a real linked worktree gitfile and a child caller', (t) => {
  const fixture = gitFixture(t)
  const linked = temporary(t)
  git(fixture.root, ['worktree', 'add', '--quiet', '--detach', linked, fixture.revision])
  const linkedFixture = { ...fixture, root: linked }
  installArchive(linkedFixture)
  assert.match(readFileSync(join(linked, '.git'), 'utf8'), /^gitdir: /)
  const result = inspectTerminalNamespace(join(linked, 'docs'))
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.equal(result.qualityView, 'worktree')
  assert.equal(result.approvalChecked, false)
})
test('designated metadata rejects actual tags, filename mismatch and wrong raw inventory', (t) => {
  const fixture = gitFixture(t)
  const { value } = installArchive(fixture)
  git(fixture.root, [
    '-c',
    'user.name=A8',
    '-c',
    'user.email=a8@example.invalid',
    'tag',
    '-a',
    'owned-tag',
    '-m',
    'not a commit',
  ])
  const tag = gitText(fixture.root, ['rev-parse', 'owned-tag'])
  assert.throws(() => assertTerminalCommit(fixture.root, tag), failure('GIT_IDENTITY'))
  const wrong = structuredClone(value)
  wrong.snapshot.inventorySha256 = zero64
  put(fixture.root, fixture.path, encodeTerminalArchive(wrong))
  assert.match(inspectTerminalNamespace(fixture.root).issues[0].message, /inventory mismatch/)
  put(fixture.root, fixture.path, encodeTerminalArchive(value))
  const differentName = `${terminalNamespace}/${zero40}.json.gz`
  put(fixture.root, differentName, encodeTerminalArchive(value))
  assert.ok(
    inspectTerminalNamespace(fixture.root).issues.some((issue) => /filename D/.test(issue.message)),
  )
})
test('physical content is sole payload; bad old HEAD/index permit unstaged repair and expose differences', (t) => {
  const fixture = gitFixture(t)
  const { bytes } = installArchive(fixture)
  put(fixture.root, fixture.path, 'NOT_GZIP')
  commit(fixture.root)
  put(fixture.root, fixture.path, bytes)
  const repaired = inspectTerminalNamespace(fixture.root)
  assert.equal(repaired.ok, true, JSON.stringify(repaired))
  assert.equal(repaired.status, 'format-partial')
  const difference = repaired.observations.differences.find((entry) => entry.path === fixture.path)
  assert.equal(difference.indexMatchesWorktree, false)
  assert.equal(difference.headMatchesWorktree, false)
  assert.equal(repaired.currentChecked, false)
  git(fixture.root, ['add', fixture.path])
  put(fixture.root, fixture.path, 'NOT_GZIP')
  assert.ok(
    inspectTerminalNamespace(fixture.root).issues.some(
      (issue) => issue.code === 'TERMINAL_FRAMING',
    ),
  )
})
test('index names/mode/stage/physical existence are enforced without reading its payload', (t) => {
  const fixture = gitFixture(t)
  installArchive(fixture)
  git(fixture.root, ['add', fixture.path])
  unlinkSync(join(fixture.root, fixture.path))
  assert.ok(
    inspectTerminalNamespace(fixture.root).issues.some(
      (issue) => issue.code === 'TERMINAL_NAMESPACE_MISSING',
    ),
  )
  installArchive(fixture)
  git(fixture.root, ['update-index', '--chmod=+x', fixture.path])
  assert.ok(
    inspectTerminalNamespace(fixture.root).issues.some(
      (issue) => issue.code === 'TERMINAL_NAMESPACE_INDEX',
    ),
  )
  git(fixture.root, [
    'update-index',
    '--add',
    '--cacheinfo',
    `160000,${fixture.revision},${fixture.path}`,
  ])
  assert.ok(
    inspectTerminalNamespace(fixture.root).issues.some(
      (issue) => issue.code === 'TERMINAL_NAMESPACE_INDEX',
    ),
  )
  const oid = gitText(fixture.root, ['hash-object', '-w', '--stdin'], Buffer.from('NOT_GZIP'))
  git(fixture.root, ['update-index', '--force-remove', fixture.path])
  git(
    fixture.root,
    ['update-index', '--index-info'],
    `100644 ${oid} 1\t${fixture.path}\n100644 ${oid} 2\t${fixture.path}\n`,
  )
  assert.ok(
    inspectTerminalNamespace(fixture.root).issues.some(
      (issue) => issue.code === 'TERMINAL_NAMESPACE_INDEX',
    ),
  )
})
test('ignored padding, wrong suffix, extra directory and symlink cannot evade physical scan', (t) => {
  for (const kind of ['ignored', 'suffix', 'directory', 'symlink', 'backslash']) {
    const fixture = gitFixture(t)
    installArchive(fixture)
    if (kind === 'ignored') {
      put(fixture.root, '.gitignore', `${terminalNamespace}/padding\n`)
      put(fixture.root, `${terminalNamespace}/padding`, 'ignored')
    } else if (kind === 'suffix') put(fixture.root, `${terminalNamespace}/wrong.json`, '{}')
    else if (kind === 'directory') mkdirSync(join(fixture.root, terminalNamespace, 'extra'))
    else if (kind === 'symlink')
      symlinkSync('missing', join(fixture.root, terminalNamespace, 'link'))
    else put(fixture.root, `${terminalNamespace}/literal\\backslash`, 'invalid name')
    const result = inspectTerminalNamespace(fixture.root)
    if (kind === 'backslash') assert.ok(result.issues.some((issue) => issue.file.includes('\\')))
    assert.ok(
      result.issues.some((issue) => issue.code === 'TERMINAL_NAMESPACE_NAME'),
      kind,
    )
  }
})
test('staged deletion of a HEAD-only leaf is not a new physical quality obligation', (t) => {
  const fixture = gitFixture(t)
  put(fixture.root, fixture.path, 'NOT_GZIP')
  commit(fixture.root)
  git(fixture.root, ['rm', '-q', fixture.path])
  const result = inspectTerminalNamespace(fixture.root)
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.equal(result.observations.head.entries.length, 1)
  assert.equal(result.observations.index.length, 0)
  assert.equal(result.observations.physical.length, 0)
  assert.equal(result.currentChecked, false)
})
test('physical reader rejects executable/symlink parents and size before bounded allocation', (t) => {
  const root = temporary(t)
  const file = `${terminalNamespace}/${zero40}.json.gz`
  put(root, file, 'bounded')
  assert.equal(readTerminalPhysicalFile(root, file).buffer.toString(), 'bounded')
  chmodSync(join(root, file), 0o755)
  assert.throws(() => readTerminalPhysicalFile(root, file), failure('PHYSICAL'))
  chmodSync(join(root, file), 0o644)
  truncateSync(join(root, file), terminalLimits.frameBytes + 1)
  assert.throws(() => readTerminalPhysicalFile(root, file), failure('FRAME_BUDGET'))
  rmSync(join(root, '.governance'), { recursive: true })
  mkdirSync(join(root, 'outside'))
  symlinkSync('outside', join(root, '.governance'))
  assert.throws(() => readTerminalPhysicalFile(root, file), failure('PHYSICAL'))
})
test('explicit Git snapshot API reads exact immutable bytes without physical fallback or tag peeling', (t) => {
  const fixture = gitFixture(t)
  const source = readTerminalGitBlob(fixture.root, {
    revision: fixture.revision,
    path: 'docs/README.md',
  })
  put(fixture.root, 'docs/README.md', 'different worktree')
  assert.equal(source.buffer.toString(), '# UNAPPROVED format fixture\n')
  assert.deepEqual(
    readTerminalGitBlob(fixture.root, {
      revision: fixture.revision,
      path: 'docs/README.md',
      gitObject: source.gitObject,
    }).buffer,
    source.buffer,
  )
  assert.throws(
    () =>
      readTerminalGitBlob(fixture.root, { revision: fixture.revision, path: 'docs/missing.md' }),
    failure('GIT_IDENTITY'),
  )
  assert.throws(
    () =>
      readTerminalGitBlob(fixture.root, {
        revision: fixture.revision,
        path: 'docs/README.md',
        gitObject: zero40,
      }),
    failure('GIT_IDENTITY'),
  )
  assert.throws(
    () =>
      readTerminalGitBlob(fixture.root, { revision: fixture.revision, path: 'docs/README.md' }, 1),
    failure('GIT_BUDGET'),
  )
})
test('actual Git metadata overflow fails the fixed4MiB stdout budget', (t) => {
  const fixture = gitFixture(t)
  const oid = gitText(
    fixture.root,
    ['hash-object', '-w', '--stdin'],
    Buffer.from('metadata fixture'),
  )
  const entries = Array.from(
    { length: 5000 },
    (_, i) =>
      `100644 ${oid}\t${terminalNamespace}/${String(i).padStart(4, '0')}-${'p'.repeat(850)}\n`,
  ).join('')
  assert.ok(Buffer.byteLength(entries) > terminalGitMetadataBytes)
  git(fixture.root, ['update-index', '--index-info'], entries)
  assert.throws(() => terminalIndexEntries(fixture.root, terminalNamespace), failure('GIT_BUDGET'))
})

function entryFixture(t) {
  const fixture = gitFixture(t)
  for (const path of [...docsCliModulePaths, 'scripts/quality/lint-zero.mjs', 'biome.json']) {
    mkdirSync(dirname(join(fixture.root, path)), { recursive: true })
    copyFileSync(join(repository, path), join(fixture.root, path))
  }
  installHistoricalLocationFixture(fixture.root)
  put(fixture.root, '.gitignore', 'node_modules\n')
  symlinkSync(join(repository, 'node_modules'), join(fixture.root, 'node_modules'), 'dir')
  const docs = {
    'docs/README.md':
      '# Owned entry fixture\n\n[tasks](tasks/README.md) [phase2](phase2/README.md)\n',
    'docs/tasks/README.md': '# Tasks\n\n[cards](cards/README.md) [board](board.md)\n',
    'docs/tasks/board.md': '# Board\n',
    'docs/tasks/cards/README.md': '# Tasks\n\n[index](index.md)\n',
    'docs/tasks/cards/index.md': renderTaskIndex([]),
    'docs/phase2/README.md': '# Phase2\n\n[guides](guides/README.md) [specs](specs/README.md)\n',
    'docs/phase2/guides/README.md': '# Guides\n\n[shared](shared-script-author-guide.md)\n',
    'docs/phase2/guides/shared-script-author-guide.md':
      '# Shared\n\ncontent22 SAVE12\n\n### 本次来源与完整原文\n\n````text\ncontent19 SAVE8\n````\n',
    'docs/phase2/specs/README.md':
      '# Specs\n\n' +
      ['script-system', 'content-schema', 'save-system', 'project-lifecycle', 'editor-architecture']
        .map((name) => `[${name}](${name}.md)`)
        .join(' ') +
      '\n',
    'packages/content/README.md': '# Content\n\ncontent22 SAVE12\n',
    'packages/migrate/README.md': '# Migrate\n\ncontent22 SAVE12\n\n## 当前发布模型\n',
    'packages/content/src/character.ts':
      'export const CONTENT_VERSION = 22 as const\nexport const CURRENT_PROJECT_MINIMUM_SAVE_VERSION = 12 as const\n',
    'reference/sdlpal/docs/README.md': '# Reference\n\n[LICENSE](LICENSE)\n',
    'reference/sdlpal/README.md': '# Reference\n\n[authors](AUTHORS.md)\n',
    'reference/sdlpal/.github/PULL_REQUEST_TEMPLATE.md': '[pulls](../pulls)\n',
  }
  for (const name of [
    'script-system',
    'content-schema',
    'save-system',
    'project-lifecycle',
    'editor-architecture',
  ])
    docs[`docs/phase2/specs/${name}.md`] = `# ${name}\n\ncontent22 SAVE12\n`
  for (const [path, text] of Object.entries(docs)) put(fixture.root, path, text)
  // Fixture source formatting uses the real unchanged formatter; no rule/cap override.
  const format = spawnSync(process.execPath, [biomeCli, 'format', '--write', '.'], {
    cwd: fixture.root,
    encoding: 'utf8',
  })
  assert.equal(format.status, 0, format.stderr)
  fixture.revision = commit(fixture.root)
  fixture.path = `${terminalNamespace}/${fixture.revision}.json.gz`
  return fixture
}
const entry = (fixture, path, args = []) =>
  spawnSync(process.execPath, [join(fixture.root, path), ...args], {
    cwd: fixture.root,
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
  })
test('actual docs CLI json/index hooks reject canonical-name NOT_GZIP before success output', (t) => {
  const fixture = entryFixture(t)
  const clean = entry(fixture, 'scripts/docs/check.mjs', ['--json'])
  assert.equal(clean.status, 0, clean.stdout + clean.stderr)
  put(fixture.root, fixture.path, 'NOT_GZIP')
  const json = entry(fixture, 'scripts/docs/check.mjs', ['--json'])
  assert.equal(json.status, 1)
  assert.match(JSON.parse(json.stdout).issues[0].message, /terminal framing/)
  const index = entry(fixture, 'scripts/docs/check.mjs', ['--print-task-index'])
  assert.equal(index.status, 1)
  assert.equal(index.stdout, '')
  assert.match(index.stderr, /terminal framing/)
})
test('actual lint export and CLI collect namespace AND unchanged Biome diagnostics', (t) => {
  const fixture = entryFixture(t)
  const clean = runLintZero(fixture.root)
  assert.equal(clean.ok, true, JSON.stringify(clean))
  put(fixture.root, fixture.path, 'NOT_GZIP')
  const result = runLintZero(fixture.root)
  assert.equal(result.ok, false)
  assert.equal(
    result.report.summary.errors + result.report.summary.warnings + result.report.summary.infos,
    0,
  )
  assert.ok(result.namespace.issues.some((issue) => issue.code === 'TERMINAL_FRAMING'))
  const cli = entry(fixture, 'scripts/quality/lint-zero.mjs')
  assert.equal(cli.status, 1)
  assert.match(cli.stderr, /terminal framing/)
  put(fixture.root, 'ordinary.json', `${JSON.stringify({ text: 'a'.repeat(1_048_576) })}\n`)
  const both = runLintZero(fixture.root)
  assert.equal(both.ok, false)
  assert.ok(both.report.summary.warnings > 0)
  assert.ok(both.namespace.issues.some((issue) => issue.code === 'TERMINAL_FRAMING'))
  unlinkSync(join(fixture.root, fixture.path))
  const ordinary = runLintZero(fixture.root)
  assert.equal(ordinary.namespace.ok, true)
  assert.ok(ordinary.report.summary.warnings > 0)
  assert.equal(ordinary.ok, false)
})
test('owned single-hook removals calibrate the exact old falsegreen, then restored hooks refuse', (t) => {
  const fixture = entryFixture(t)
  put(fixture.root, fixture.path, 'NOT_GZIP')
  const paths = ['scripts/docs/check.mjs', 'scripts/quality/lint-zero.mjs']
  const before = new Map(
    paths.map((path) => [path, readFileSync(join(fixture.root, path), 'utf8')]),
  )
  for (const path of paths) {
    const original = before.get(path)
    const call = path.includes('/quality/')
      ? 'inspectTerminalNamespace(cwd)'
      : 'inspectTerminalNamespace(repoRoot)'
    assert.equal(original.split(call).length, 2)
    // Only the owned fixture is mutated; real implementation and its imports stay intact.
    put(
      fixture.root,
      path,
      original.replace(call, '{ ok: Boolean(inspectTerminalNamespace), issues: [] }'),
    )
    const run = entry(fixture, path, path.includes('/quality/') ? [] : ['--json'])
    assert.equal(run.status, 0, run.stderr)
    if (path.includes('/quality/')) {
      put(fixture.root, 'ordinary.json', `${JSON.stringify({ text: 'a'.repeat(1_048_576) })}\n`)
      const oversizeWithoutHook = entry(fixture, path)
      assert.equal(oversizeWithoutHook.status, 1)
      assert.match(oversizeWithoutHook.stderr, /warnings: [1-9]/)
      unlinkSync(join(fixture.root, 'ordinary.json'))
    }
    put(fixture.root, path, original)
    assert.equal(entry(fixture, path, path.includes('/quality/') ? [] : ['--json']).status, 1)
  }
  for (const [path, original] of before)
    assert.equal(readFileSync(join(fixture.root, path), 'utf8'), original)
  assert.ok(existsSync(join(fixture.root, fixture.path)))
})

for (const path of ['scripts/docs/check.mjs', 'scripts/quality/lint-zero.mjs'])
  test(`actual ${path} CLI directory alias cannot bypass the namespace hook`, (t) => {
    const fixture = entryFixture(t)
    put(fixture.root, fixture.path, 'NOT_GZIP')
    const alias = join(temporary(t), 'project-alias')
    symlinkSync(fixture.root, alias, 'dir')
    const args = path.includes('/quality/') ? [] : ['--json']
    const run = spawnSync(process.execPath, [join(alias, path), ...args], {
      cwd: fixture.root,
      encoding: 'utf8',
    })
    assert.equal(run.status, 1, 'a legal directory alias must execute the actual CLI gate')
    assert.match(run.stdout + run.stderr, /terminal framing/)
    unlinkSync(join(fixture.root, fixture.path))
    const clean = spawnSync(process.execPath, [join(alias, path), ...args], {
      cwd: fixture.root,
      encoding: 'utf8',
    })
    assert.equal(clean.status, 0, clean.stderr)
    if (args.length) assert.deepEqual(JSON.parse(clean.stdout).issues, [])
    else assert.match(clean.stdout, /lint: PASS .*0 errors \/ 0 warnings \/ 0 infos/)
  })

test('public runLintZero directory-alias cwd keeps the legal caller and checks real namespace bytes', (t) => {
  const fixture = entryFixture(t)
  const alias = join(temporary(t), 'public-cwd-alias')
  symlinkSync(fixture.root, alias, 'dir')
  const physical = runLintZero(fixture.root)
  const aliased = runLintZero(alias)
  for (const result of [physical, aliased]) {
    assert.ok(result.report.summary.unchanged > 0)
    for (const field of [
      'errors',
      'warnings',
      'infos',
      'skipped',
      'changed',
      'diagnosticsNotPrinted',
    ])
      assert.equal(result.report.summary[field], 0, field)
  }
  assert.equal(physical.ok, true, JSON.stringify(physical))
  assert.equal(aliased.ok, true, 'a legal public cwd alias must match the clean physical caller')
  assert.deepEqual(aliased.namespace, physical.namespace)
  put(fixture.root, fixture.path, 'NOT_GZIP')
  for (const cwd of [fixture.root, alias]) {
    const result = runLintZero(cwd)
    assert.equal(result.ok, false)
    assert.ok(result.namespace.issues.some((issue) => issue.code === 'TERMINAL_FRAMING'))
    assert.equal(
      result.report.summary.errors + result.report.summary.warnings + result.report.summary.infos,
      0,
    )
  }
  unlinkSync(join(fixture.root, fixture.path))
  assert.equal(runLintZero(alias).ok, true)
})

test('unresolvable public cwd aliases fail explicitly instead of taking the nonGit exception', (t) => {
  const parent = temporary(t)
  const cycle = join(parent, 'cycle-a')
  symlinkSync('cycle-b', cycle)
  symlinkSync('cycle-a', join(parent, 'cycle-b'))
  const missing = join(parent, 'missing-alias')
  symlinkSync('missing-target', missing)
  for (const [cwd, code] of [
    [cycle, 'ELOOP'],
    [missing, 'ENOENT'],
  ]) {
    const result = runLintZero(cwd)
    assert.equal(result.ok, false)
    assert.equal(result.namespace.status, 'format-rejected')
    assert.ok(
      result.namespace.issues.some((issue) => issue.code === code),
      JSON.stringify(result),
    )
    assert.equal(result.namespace.approvalChecked, false)
    assert.equal(result.namespace.currentChecked, false)
    assert.equal(result.namespace.completeChecked, false)
  }
})
