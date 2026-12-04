import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

test('the retained-artifact command validates arguments when launched through a linked directory', (t) => {
  const temp = mkdtempSync(join(tmpdir(), 'type-pal-retained-artifact-'))
  t.after(() => rmSync(temp, { recursive: true }))
  const actual = fileURLToPath(new URL('.', import.meta.url))
  const linked = join(temp, 'docs-tools')
  symlinkSync(actual, linked, process.platform === 'win32' ? 'junction' : 'dir')
  const filename = 'read-retained-artifact.mjs'

  for (const directory of [actual, linked]) {
    const result = spawnSync(process.execPath, [join(directory, filename)], { encoding: 'utf8' })
    assert.ifError(result.error)
    assert.equal(result.status, 1, directory)
    assert.match(result.stderr, /Usage: node scripts\/docs\/read-retained-artifact\.mjs/u)
    assert.equal(result.stdout, '')
  }
})
