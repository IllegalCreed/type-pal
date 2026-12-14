import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import { runCheckpointPairs } from './journey-pairs.mjs'

test('each engine keeps its own predecessor and a failed pair stops the next case', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'pal-journey-pair-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const entry = join(directory, 'child.mjs')
  await writeFile(
    entry,
    `const args = process.argv.slice(2)
     process.send({report: args.join(' ')})
     if (args.includes('right') && args.includes('items')) process.exitCode = 17`,
  )
  const signals = ['SIGINT', 'SIGTERM']
  const before = signals.map((key) => process.listeners(key))
  const { interrupted, results } = await runCheckpointPairs({
    options: { '--game-report': 'left', '--reforge-report': 'right', mode: '--headless' },
    entryFor: () => pathToFileURL(entry),
    cases: ['story', 'items', 'saves'],
  })
  assert.equal(interrupted, false)
  assert.deepEqual(
    results.map(({ engine, case: name, code, report }) => [engine, name, code, report]),
    [
      ['game', 'story', 0, '--from left --case story --headless'],
      ['reforge', 'story', 0, '--from right --case story --headless'],
      ['game', 'items', 0, '--from left --case items --headless'],
      ['reforge', 'items', 17, '--from right --case items --headless'],
    ],
  )
  assert.deepEqual(
    signals.map((key) => process.listeners(key)),
    before,
  )
})
