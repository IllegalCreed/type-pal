import { execFileSync } from 'node:child_process'
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const compiler = process.env.RIX_EMXX || 'em++'
const version = execFileSync(compiler, ['--version'], { encoding: 'utf8' })
if (!/^em(?:cc|\+\+)(?: \([^\r\n)]*\))?[ \t]+4\.0\.23(?:\s|$)/.test(version))
  throw new Error('RIX requires Emscripten 4.0.23')
const source = resolve(root, 'packages/game/vendor/rix')
const outputSegments = ['packages', 'game', 'src', 'shell', 'rix', 'rix.wasm']
const destination = resolve(root, ...outputSegments)

// A link anywhere below the checkout could redirect publication outside it.
function checkOutputPath() {
  let path = root
  for (const segment of outputSegments) {
    path = resolve(path, segment)
    const entry = lstatSync(path, { throwIfNoEntry: false })
    if (entry?.isSymbolicLink()) throw new Error(`RIX output path contains a symlink: ${path}`)
  }
}

function compile(output) {
  execFileSync(
    compiler,
    [
      `${source}/bridge.cpp`,
      `${source}/rix.cpp`,
      `${source}/player.cpp`,
      '-std=c++17',
      '-O3',
      '-Wall',
      '-Wextra',
      '-Werror',
      '-fno-exceptions',
      '-fno-rtti',
      '-sSTANDALONE_WASM=1',
      '-sFILESYSTEM=0',
      '-sABORTING_MALLOC=0',
      '-sINITIAL_MEMORY=8388608',
      '-sALLOW_MEMORY_GROWTH=0',
      '-sEXPORTED_FUNCTIONS=["_malloc","_free","_rix_create","_rix_play","_rix_render","_rix_destroy"]',
      '--no-entry',
      '-o',
      output,
    ],
    { stdio: 'inherit' },
  )
}

function validateKernel(output) {
  if (!lstatSync(output).isFile()) throw new Error('RIX compiler did not produce a regular file')
  const module = new WebAssembly.Module(readFileSync(output))
  if (WebAssembly.Module.imports(module).length !== 0) {
    throw new Error('RIX must not depend on SDL, filesystem, shared memory or host imports')
  }

  const exports = new Map(WebAssembly.Module.exports(module).map(({ name, kind }) => [name, kind]))
  for (const name of [
    'memory',
    '_initialize',
    'malloc',
    'free',
    'rix_create',
    'rix_play',
    'rix_render',
    'rix_destroy',
  ]) {
    if (exports.get(name) !== (name === 'memory' ? 'memory' : 'function')) {
      throw new Error(`RIX kernel missing export ${name}`)
    }
  }
}

checkOutputPath()
const staging = mkdtempSync(resolve(root, '.rix-build-'))
try {
  const output = resolve(staging, 'rix.wasm')
  compile(output)
  validateKernel(output)
  checkOutputPath()
  mkdirSync(dirname(destination), { recursive: true })
  renameSync(output, destination)
} finally {
  rmSync(staging, { recursive: true, force: true })
}
