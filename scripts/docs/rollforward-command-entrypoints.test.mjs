import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const docsTools = fileURLToPath(new URL('.', import.meta.url))

for (const [name, args, reason] of [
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
]) {
  test(`${name} validates conflicting or missing arguments through a symlinked CLI path`, (t) => {
    const scratch = mkdtempSync(join(tmpdir(), 'rollforward-cli-test-'))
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
