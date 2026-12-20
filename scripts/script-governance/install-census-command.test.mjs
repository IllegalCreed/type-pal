import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { loadCanonicalScenes } from './run.mjs'

const checkout = fileURLToPath(new URL('../../', import.meta.url))
const reportPath = 'build/script-governance/install-census.json'
const manifestPath = 'projects/pal/content/scenes/index.json'

function censusCommandFixture(t) {
  const temporary = mkdtempSync(join(realpathSync(tmpdir()), 'type-pal-census-command-'))
  t.after(() => rmSync(temporary, { recursive: true, force: true }))
  const root = join(temporary, 'checkout with spaces')
  const outside = join(temporary, 'other-checkout')
  mkdirSync(root)
  mkdirSync(outside)
  for (const path of ['node_modules', 'packages'])
    symlinkSync(join(checkout, path), join(root, path))
  const write = (path, value) => {
    const target = join(root, path)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, value)
  }
  for (const name of ['run.mjs', 'install-census.mjs', 'install-source.mjs']) {
    const path = `scripts/script-governance/${name}`
    write(path, readFileSync(join(checkout, path)))
  }
  write(
    'data/extracted/events/all.json',
    JSON.stringify({
      segments: [
        {
          name: 'all',
          commands: [
            { op: 'end' },
            { op: 'raw', opcode: 0x25, operands: [192, 3, 0] },
            { op: 'end' },
            { op: 'showDialog', messageIndex: 100, text: 'Private fixture dialogue' },
            { op: 'end' },
          ],
        },
      ],
    }),
  )
  write(
    'data/extracted/data/scene/s010.json',
    JSON.stringify({
      sceneId: 10,
      eventObjects: [{ id: 191, triggerLabel: 'L_1' }],
    }),
  )
  for (const name of [
    'items',
    'object-magics',
    'enemy-objects',
    'object-players',
    'object-poisons',
  ])
    write(`data/extracted/data/${name}.json`, '[]')
  write(manifestPath, '{"scenes":[]}')
  write('projects/pal/content/items.json', '[]')
  const run = (...args) => {
    const result = spawnSync(
      process.execPath,
      [join(root, 'scripts/script-governance/run.mjs'), ...args],
      {
        cwd: root,
        encoding: 'utf8',
      },
    )
    assert.ifError(result.error)
    assert.equal(result.signal, null)
    return result
  }
  return { root, outside, write, run }
}

test('CLI rejects path overrides and repair before creating a report', (t) => {
  const { root, run } = censusCommandFixture(t)
  const output = 'projects/pal/content/scenes/s010.json'
  for (const option of ['--repair', '--input=missing.json', `--out=${output}`]) {
    const result = run(option)
    assert.equal(result.status, 1, option)
    assert.equal(result.stdout, '', option)
    assert.match(result.stderr, /No input, output, repair, or write-project overrides/)
    assert.equal(existsSync(join(root, 'build')), false, option)
    assert.equal(existsSync(join(root, output)), false, option)
  }
})

test('the manifest selects the scene file and its body must identify the requested scene', async () => {
  const scene = { id: 's010', entities: [] }
  const path = 'content/scenes/custom.json'
  const index = { scenes: [{ id: scene.id, path }] }
  const calls = []
  const scenes = await loadCanonicalScenes(index, async (file) => {
    calls.push(file)
    return scene
  })
  assert.deepEqual(calls, [path])
  assert.deepEqual(scenes, [scene])
  await assert.rejects(
    loadCanonicalScenes(index, async () => ({ id: 's999' })),
    /identity mismatch: s010/,
  )
})

test('a duplicate scene ID, shared path or directory escape fails before reading the offending file', async () => {
  const first = { id: 's010', path: 'content/scenes/a.json' }
  for (const [next, error] of [
    [{ id: first.id, path: 'content/scenes/b.json' }, /Duplicate/],
    [{ id: 's011', path: first.path }, /Duplicate/],
    [{ id: 's011', path: 'content/scenes/../../index.json' }, /outside/],
  ]) {
    const calls = []
    await assert.rejects(
      loadCanonicalScenes({ scenes: [first, next] }, async (path) => {
        calls.push(path)
        return { id: first.id }
      }),
      error,
    )
    assert.deepEqual(calls, [first.path], JSON.stringify(next))
  }
})

test('normal census writes its report and input failure preserves the previous bytes', (t) => {
  const { root, write, run } = censusCommandFixture(t)
  const previous = run()
  assert.equal(previous.status, 0, previous.stderr)
  assert.equal(previous.stderr, '')
  const summary = JSON.parse(previous.stdout)
  assert.equal(summary.output, reportPath)
  assert.equal(summary.rawEdges, 1)
  assert.deepEqual(summary.byChannel, { trigger: 1 })
  const report = join(root, reportPath)
  assert.equal(lstatSync(report).isFile(), true)
  const original = readFileSync(report)
  const parsed = JSON.parse(original)
  assert.equal(parsed.reportVersion, 1)
  assert.equal(parsed.totals.rawEdges, 1)
  assert.deepEqual(parsed.totals.byChannel, { trigger: 1 })
  assert.equal(parsed.edges.length, 1)
  assert.equal(parsed.edges[0].target, 3)
  assert.deepEqual(parsed.edges[0].callers, [{ root: 's010/e191/trigger', entry: 1, owner: 191 }])
  assert.deepEqual(readdirSync(dirname(report)), ['install-census.json'])

  writeFileSync(report, 'Previous generated report')
  chmodSync(report, 0o640)
  const replacement = run()
  assert.equal(replacement.status, 0, replacement.stderr)
  assert.equal(replacement.stderr, '')
  assert.deepEqual(readFileSync(report), original)
  assert.equal(lstatSync(report).mode & 0o777, 0o640)
  assert.deepEqual(readdirSync(dirname(report)), ['install-census.json'])

  write(manifestPath, '{"scenes":[{"id":"s010","path":"content/scenes/missing.json"}]}')
  const failed = run()
  assert.equal(failed.status, 1)
  assert.match(failed.stderr, /ENOENT.*scenes\/missing\.json/)
  assert.equal(failed.stdout, '')
  assert.deepEqual(readFileSync(report), original)
  assert.deepEqual(readdirSync(dirname(report)), ['install-census.json'])
})

test('census refuses an existing report symlink and preserves the target bytes', (t) => {
  const { root, outside, run } = censusCommandFixture(t)
  const original = Buffer.from([0, 255, 10, 32])
  const otherReport = join(outside, 'retained-report.json')
  writeFileSync(otherReport, original)
  const report = join(root, reportPath)
  mkdirSync(dirname(report), { recursive: true })
  symlinkSync(otherReport, report)

  const result = run()
  assert.deepEqual(
    {
      status: result.status,
      sameBytes: readFileSync(otherReport).equals(original),
      printed: result.stdout.length > 0,
    },
    { status: 1, sameBytes: true, printed: false },
  )
  assert.equal(readlinkSync(report), otherReport)
  assert.deepEqual(readdirSync(dirname(report)), ['install-census.json'])
  assert.match(result.stderr, /symlink.*install-census\.json/i)
})

test('census refuses a dangling report symlink before creating its target', (t) => {
  const { root, outside, run } = censusCommandFixture(t)
  const target = join(outside, 'absent.json')
  const report = join(root, reportPath)
  mkdirSync(dirname(report), { recursive: true })
  symlinkSync(target, report)
  const result = run()
  assert.deepEqual(
    {
      status: result.status,
      externalEntries: readdirSync(outside),
      printed: result.stdout.length > 0,
    },
    { status: 1, externalEntries: [], printed: false },
  )
  assert.equal(readlinkSync(report), target)
  assert.match(result.stderr, /symlink.*install-census\.json/i)
})

test('census refuses linked directories before making any report directories', (t) => {
  for (const path of ['build', 'build/script-governance']) {
    const { root, outside, run } = censusCommandFixture(t)
    const marker = join(outside, 'keep.bin')
    const original = Buffer.from([0, 128, 255])
    writeFileSync(marker, original)
    const directory = join(root, path)
    mkdirSync(dirname(directory), { recursive: true })
    symlinkSync(outside, directory, 'dir')

    const result = run()
    assert.equal(result.status, 1, path)
    assert.equal(result.stdout, '', path)
    assert.deepEqual(readdirSync(outside), ['keep.bin'], path)
    assert.deepEqual(readFileSync(marker), original)
    assert.equal(readlinkSync(directory), outside)
    assert.equal(existsSync(join(root, reportPath)), false)
    assert.ok(
      result.stderr.includes(`Refusing a symlinked census report path: ${path}`),
      result.stderr,
    )
  }
})
