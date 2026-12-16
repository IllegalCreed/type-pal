import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { instrumentOpeningTrace } from './opening-trace-plugin.mjs'

const file = 'packages/reforge/src/world-motion-runtime.ts'
const source = await readFile(new URL(`../../${file}`, import.meta.url), 'utf8')

test('running the recorder twice cannot emit two observations per queue change', () => {
  const observed = instrumentOpeningTrace(source, file)
  assert.equal(observed.anchors['move-slot-register'], 1)
  assert.throws(() => instrumentOpeningTrace(observed.code, file), /motion slots already traced/)
})

test('two queue writes cannot share a single registration probe', () => {
  const write = 'registry.set(id, entry)'
  assert(source.includes(write))
  const changed = source.replace(write, `${write};${write}`)
  assert.throws(() => instrumentOpeningTrace(changed, file), /motion slot anchors changed/)
})
