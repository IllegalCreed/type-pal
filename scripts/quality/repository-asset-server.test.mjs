import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const cases = [
  ['normal', 'dev and preview serve exact bytes and resource headers'],
  ['missing', 'a file disappearing after stat reports failure and leaves the server usable'],
  ['abort', 'a disconnected client releases its in-flight native file stream'],
  [
    'late-error',
    'a read failure after headers closes the response and leaves later requests usable',
  ],
]

// Keep uncaught stream errors fatal in the isolated child. The parent owns cleanup.
const child = fileURLToPath(new URL('./fixtures/asset-server.mjs', import.meta.url))
for (const application of ['game', 'editor', 'reforge']) {
  for (const [mode, title] of cases) {
    test(`${application} asset server: ${title}`, () => {
      const directory = mkdtempSync(join(tmpdir(), 'type-pal-asset-server-'))
      try {
        const result = spawnSync(process.execPath, [child, mode, directory, application], {
          encoding: 'utf8',
          timeout: 10000,
        })
        assert.equal(result.error, undefined, result.error?.message)
        assert.equal(result.signal, null, result.stderr)
        assert.equal(result.status, 0, result.stderr || result.stdout)
        assert.equal(result.stderr, '', 'the surviving server must not leave uncaught diagnostics')
        assert.deepEqual(JSON.parse(result.stdout), {
          application,
          mode,
          hooks: ['dev', 'preview'],
        })
      } finally {
        rmSync(directory, { recursive: true, force: true })
      }
    })
  }
}
