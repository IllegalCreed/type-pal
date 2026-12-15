import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

const commands = [
  'infrastructure-preflight',
  'recompare-recording',
  'trace-prototype-check',
  'continuous-acceptance',
  'continuous-diagnostic-handoff',
  'kitchen-counterexamples',
  'inn-dialogue-review',
]

async function linkedCommands(t) {
  const root = await mkdtemp(join(tmpdir(), 'pal-evidence-entry-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const link = join(root, 'tool directory')
  await symlink(resolve('scripts/e2e'), link, 'junction')
  return link
}

function launch(...args) {
  const child = spawnSync(process.execPath, args, { encoding: 'utf8' })
  if (child.error) throw child.error
  assert.equal(child.signal, null)
  return child
}

test('receipt commands reject missing inputs even when launched through a directory link', async (t) => {
  const directory = await linkedCommands(t)
  for (const name of commands) {
    const child = launch(join(directory, `${name}.mjs`))
    assert.equal(child.status, 1, name)
    const usage =
      name === 'continuous-diagnostic-handoff'
        ? 'expected --controller <continuous-both.json>'
        : `usage: ${name}.mjs`
    assert(child.stderr.includes(usage), child.stderr)
  }
})

test('importing receipt modules with an unrelated application argument does not run their CLI', async (t) => {
  const directory = await linkedCommands(t)
  const urls = commands.map((name) => pathToFileURL(join(directory, `${name}.mjs`)).href)
  const child = launch(
    '--input-type=module',
    '--eval',
    `for (const url of ${JSON.stringify(urls)}) await import(url); console.log("loaded")`,
    join(directory, 'absent.json'),
  )
  assert.equal(child.status, 0, child.stderr)
  assert.equal(child.stderr, '')
  assert.equal(child.stdout, 'loaded\n')
})

test('the trace counter cannot substitute a later fragment comparator for the opening proof model', async () => {
  const { checkTracePrototype } = await import('./trace-prototype-check.mjs')
  await assert.rejects(
    checkTracePrototype('007', 'absent-game.json', 'absent-reforge.json'),
    /unsupported trace counter fragment: 007/u,
  )
})
