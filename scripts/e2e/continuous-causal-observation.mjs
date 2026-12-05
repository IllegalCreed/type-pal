import assert from 'node:assert/strict'
import { createScriptCausalObserver } from './script-causal-observer.mjs'

const standard = String(createScriptCausalObserver)
const frameTap = 'globalThis.__openingCauseFrame = (data) => {\n    snapshotReforge()'
const snapshotTap = 'const snapshotReforge = () => {'
const sparse = standard.replace(frameTap, 'globalThis.__openingCauseFrame = (data) => {')
const maze = sparse.replace(snapshotTap, `${snapshotTap}\n    if (skipMazeCausalSnapshot) return`)
const variants = [
  [standard, '{ clockSnapshots: true }'],
  [sparse, '{ clockSnapshots: false }'],
  [maze, '{ clockSnapshots: false, skipSnapshot: () => skipMazeCausalSnapshot }'],
]

/** Move the evidence destination at a story boundary while native owners stay alive. */
function installLiveCausalObserver(factory) {
  const errors = []
  let core, destination
  const state = {
    startSegment() {
      destination = undefined
    },
    bind(options, settings) {
      const segment = { options, settings, causes: [] }
      destination = segment
      core ??= factory({
        append(_list, row, limit) {
          destination?.options.append(destination.causes, row, limit)
        },
        context(includePoses) {
          return destination?.options.context(includePoses) ?? { scene: null }
        },
        snapshotGame(...args) {
          destination?.options.snapshotGame(...args)
        },
        fail(error) {
          if (destination) destination.options.fail(error)
          else errors.push(String(error))
        },
        scenes: { includes: (scene) => destination?.options.scenes.includes(scene) ?? false },
        includeFullReforgeSnapshot: () =>
          destination?.options.includeFullReforgeSnapshot?.() ?? Boolean(destination),
      })
      return { ...core, read: () => segment.causes }
    },
    clockSnapshots: () => destination?.settings.clockSnapshots ?? false,
    skipSnapshot: () => !destination || destination.settings.skipSnapshot?.(),
    errors,
  }
  return state
}

export function liveCausalObserverEntry() {
  assert(
    standard.includes(frameTap) && standard.includes(snapshotTap),
    'native causal taps changed',
  )
  const factory = standard
    .replace(
      frameTap,
      'globalThis.__openingCauseFrame = (data) => {\n    if (globalThis.__liveCausality.clockSnapshots()) snapshotReforge()',
    )
    .replace(
      snapshotTap,
      `${snapshotTap}\n    if (globalThis.__liveCausality.skipSnapshot()) return`,
    )
  return `globalThis.__liveCausality ??= (${installLiveCausalObserver})(${factory});
    globalThis.__liveCausality.startSegment();`
}

export function retainLiveScriptOwners(source) {
  if (!source.includes('function createScriptCausalObserver(')) return source
  const inputs = variants.filter(([definition]) => source.includes(definition))
  assert.equal(inputs.length, 1, 'unrecognized continuous causal observer')
  const [[definition, settings]] = inputs
  assert.equal(source.split(definition).length, 2, 'multiple causal producers in one live segment')
  return source.replace(
    definition,
    `(options) => globalThis.__liveCausality.bind(options, ${settings})`,
  )
}
