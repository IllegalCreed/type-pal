import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

const docsTools = fileURLToPath(new URL('.', import.meta.url))

const commands = [
  [
    'build-rollforward-document-candidates.mjs',
    ['--complete', '--write'],
    '--complete cannot write',
  ],
  ['prepare-rollforward-review-plan.mjs', [], '--input and --out required'],
  [
    'publish-rollforward-documents.mjs',
    ['--inspect', '--publish'],
    'publish/inspect are mutually exclusive',
  ],
  ['build-incremental-document-candidates.mjs', ['--unknown'], 'unknown/duplicate option'],
  ['publish-incremental-documents.mjs', ['--unknown'], 'unknown/duplicate flag'],
  [
    'publish-main-successor-documents.mjs',
    ['--inspect', '--publish'],
    'successor modes are mutually exclusive',
  ],
  [
    'update-current-ledger-candidates.mjs',
    [],
    '--plan <external-json> [--write|--publish] required',
  ],
  [
    'write-native-artifact-candidate.mjs',
    [],
    'Error: usage: write-native-artifact-candidate.mjs --plan <absolute external file> --sha256 <canonical plan SHA> [--write|--verify]',
  ],
  [
    'update-historical-delivery-reviews.mjs',
    [],
    'usage: update-historical-delivery-reviews.mjs --plan <absolute-external-file> --sha256 <canonical-plan-SHA> [--publish]',
  ],
  [
    'update-native-vitest-reviews.mjs',
    [],
    'usage: update-native-vitest-reviews.mjs --plan <file> [--publish]',
  ],
]
for (const [name, args, reason] of commands) {
  test(`${name} validates conflicting or missing arguments through a symlinked CLI path`, (t) => {
    const scratch = mkdtempSync(join(tmpdir(), 'document-publication-cli-test-'))
    t.after(() => rmSync(scratch, { recursive: true, force: true }))
    const alias = join(scratch, 'tools linked')
    symlinkSync(docsTools, alias, 'dir')

    const child = spawnSync(process.execPath, [join(alias, name), ...args], {
      cwd: scratch,
      encoding: 'utf8',
      timeout: 10_000,
    })
    assert.ifError(child.error)
    assert.equal(child.signal, null)
    assert.equal(child.status, 1)
    assert.equal(child.stdout, '')
    assert.equal(child.stderr.split('\n', 1)[0], reason)
    assert.deepEqual(readdirSync(scratch), ['tools linked'])
  })
}

test('publication tools can be imported from a Node command with ordinary URL arguments', () => {
  const urls = commands.map(([name]) => pathToFileURL(join(docsTools, name)).href)
  const child = spawnSync(
    process.execPath,
    [
      '--input-type=module',
      '--eval',
      'for (const url of process.argv.slice(1)) await import(url)',
      ...urls,
    ],
    { encoding: 'utf8', timeout: 10_000 },
  )
  assert.ifError(child.error)
  assert.equal(child.signal, null)
  assert.equal(child.status, 0, child.stderr)
  assert.equal(child.stderr, '')
  assert.equal(child.stdout, '')
})
