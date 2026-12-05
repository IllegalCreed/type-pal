import assert from 'node:assert/strict'
import { createScriptCausalObserver } from './script-causal-observer.mjs'

const standard = String(createScriptCausalObserver)
const frameTap = 'globalThis.__openingCauseFrame = (data) => {\n    snapshotReforge()'
const snapshotTap = 'const snapshotReforge = () => {'
const observerResult =
  'return { clock: () => causalClock, read: () => causes, gamePageId, reforgePage }'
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
  const activeRunners = new Map()
  const taps = new Map()
  let core, destination
  const state = {
    startSegment() {
      destination = undefined
      for (const [key, observe] of taps) globalThis[key] = observe
    },
    activeRunners() {
      return [...activeRunners].map(([runner, value]) => ({
        runner,
        ...value,
        owner: core.ownerOf(runner),
      }))
    },
    bind(options, settings) {
      const segment = { options, settings, causes: [] }
      destination = segment
      if (!core) {
        const causalKeys = () =>
          Object.keys(globalThis).filter((key) => key.startsWith('__openingCause'))
        const before = new Map(causalKeys().map((key) => [key, globalThis[key]]))
        core = factory({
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
        const start = globalThis.__openingCauseRun
        const end = globalThis.__openingCauseEnded
        globalThis.__openingCauseRun = (runner, signal, data) => {
          start(runner, signal, data)
          if (core.ownerOf(runner)) activeRunners.set(runner, { signal, data })
        }
        globalThis.__openingCauseEnded = (runner, data) => {
          end(runner, data)
          activeRunners.delete(runner)
        }
        for (const key of causalKeys()) {
          const value = globalThis[key]
          if (before.get(key) !== value) taps.set(key, value)
        }
      }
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
    [frameTap, snapshotTap, observerResult].every((anchor) => standard.split(anchor).length === 2),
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
    .replace(
      observerResult,
      `return {
        clock: () => causalClock, read: () => causes, gamePageId, reforgePage,
        ownerOf: (runner) => runners.get(runner)?.identity
      }`,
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
  const connected = source.replace(
    definition,
    `(options) => globalThis.__liveCausality.bind(options, ${settings})`,
  )
  if (definition !== maze) return connected
  const ownerFilter =
    "data.timing === 'auto' && data.self?.scene === 's017' && isMazeRaft(data.self.entity)"
  const samples = 'const ambient = new Map()'
  const signals = 'const ambientSignals = new WeakSet()'
  assert(connected.split(samples).length === 2 && connected.split(signals).length === 2)
  return connected
    .replace(
      samples,
      `${samples}
      for (const { data, owner } of globalThis.__liveCausality.activeRunners())
        if (${ownerFilter}) ambient.set(owner.runId, new Map());`,
    )
    .replace(
      signals,
      `${signals}
      for (const { runner, signal, data } of globalThis.__liveCausality.activeRunners())
        if (${ownerFilter}) {
          ambient.set(runner, { paths: new Set(), repeat: false });
          ambientSignals.add(signal);
        }`,
    )
}
