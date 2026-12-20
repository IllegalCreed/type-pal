import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const kernel = 'packages/game/src/shell/rix/rix.wasm'
const rebuild = 'scripts/audio/build-rix.mjs'
const original = Buffer.from('last working kernel')

// Keep CI independent of the C++ toolchain. Only the compiler is replaced.
const compiler = `#!/usr/bin/env node
const fs = require('node:fs')
const args = process.argv.slice(2)
const mode = process.env.OUTPUT_CASE
if (args[0] === '--version') {
  const version = mode === 'wrong-version' ? '4.0.230' : '4.0.23'
  console.log('emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) ' + version + ' (test)')
  process.exit(0)
}
fs.writeFileSync('compiled', '')
const file = args[args.indexOf('-o') + 1]
if (mode === 'partial') {
  fs.writeFileSync(file, 'partial')
  process.exit(9)
}
if (mode === 'empty-module') fs.writeFileSync(file, Buffer.from('0061736d01000000', 'hex'))
else fs.copyFileSync(process.env.SAMPLE, file)
`

function build(t, mode) {
  const cwd = mkdtempSync(join(tmpdir(), 'rix-build-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const repo = join(cwd, 'app')
  const script = join(repo, rebuild)
  const emxx = join(cwd, 'compiler.cjs')
  const output = join(repo, kernel)
  const shared = join(cwd, 'external')
  mkdirSync(dirname(script), { recursive: true })
  copyFileSync(join(root, rebuild), script)
  writeFileSync(emxx, compiler, { mode: 0o700 })
  const shell = dirname(dirname(output))
  mkdirSync(dirname(shell), { recursive: true })
  if (mode === 'linked-parent') {
    mkdirSync(join(shared, 'rix'), { recursive: true })
    symlinkSync(shared, shell, 'dir')
  } else {
    mkdirSync(dirname(output), { recursive: true })
    if (mode === 'linked-file') symlinkSync(shared, output)
  }
  writeFileSync(output, original)
  const sample = join(root, kernel)
  const result = spawnSync(process.execPath, [script], {
    cwd,
    env: { ...process.env, RIX_EMXX: emxx, OUTPUT_CASE: mode, SAMPLE: sample },
    encoding: 'utf8',
  })
  assert.ifError(result.error)
  assert.equal(result.signal, null)
  const external = mode === 'linked-parent' ? join(shared, 'rix/rix.wasm') : shared
  assert.deepEqual(readdirSync(repo).sort(), ['packages', 'scripts'])
  assert.deepEqual(readdirSync(dirname(output)), ['rix.wasm'])
  return { ...result, compiled: existsSync(join(cwd, 'compiled')), output, external, sample }
}

for (const mode of ['linked-parent', 'linked-file']) {
  test(`RIX rejects ${mode} before invoking the compiler on sources`, (t) => {
    const result = build(t, mode)
    assert.ok(readFileSync(result.external).equals(original), 'the external bytes changed')
    assert.equal(result.compiled, false)
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /symlink/)
  })
}

for (const [mode, diagnostic] of [
  ['wrong-version', /requires Emscripten 4\.0\.23/],
  ['partial', /Command failed/],
  ['empty-module', /missing export memory/],
]) {
  test(`RIX preserves the last kernel on ${mode}`, (t) => {
    const result = build(t, mode)
    assert.ok(readFileSync(result.output).equals(original), 'the output bytes changed')
    assert.equal(result.compiled, mode !== 'wrong-version')
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, diagnostic)
  })
}

test('RIX publishes a kernel with the real playback interface', (t) => {
  const result = build(t, 'ready')
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.compiled, true)
  assert.ok(readFileSync(result.output).equals(readFileSync(result.sample)))
})
