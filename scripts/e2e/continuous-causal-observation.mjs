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

// The long chapter collector only appends detached, final causal rows.
// Keep its count visible to the recorder (seq, order and byte limits still
// belong to it), but don't retain half a million live JS object trees.
// Materialize the ordinary archive at the cut, with the same JSON semantics
// as the browser transport. The early story bridge needs random access.
export function chapterCausePages() {
  const encoder = new TextEncoder()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  const pages = []
  let tail = []
  const capacity = 64
  return {
    get length() {
      return pages.length * capacity + tail.length
    },
    push(row) {
      tail.push(row)
      if (tail.length === capacity) {
        pages.push(encoder.encode(JSON.stringify(tail)))
        tail = []
      }
      return this.length
    },
    read() {
      const records = []
      for (const page of pages) records.push(...JSON.parse(decoder.decode(page)))
      records.push(...tail)
      if (records.length !== this.length) throw new Error('incomplete chapter cause archive')
      return records
    },
  }
}

/** Move the evidence destination at a story boundary while native owners stay alive. */
function installLiveCausalObserver(factory, pages) {
  const errors = []
  const activeRunners = new Map()
  const taps = new Map()
  let core, destination, segment, bridge, expandBridge
  let lastOrdinal = -1
  let readingDiagnosticSnapshot = false
  const inEarlyStory = (id) => /^(00[1-7])$/u.test(id)
  const state = {
    startSegment(fragment, prior, diagnosticStart) {
      bridge = undefined
      expandBridge = undefined
      if (diagnosticStart) {
        if (segment || prior || core || lastOrdinal !== -1 || fragment === '001')
          throw new Error('diagnostic entry requires a fresh causal observer')
      } else if (inEarlyStory(fragment) && fragment !== '001') {
        if (destination?.fragment !== prior?.fragment || !Number.isSafeInteger(prior?.last))
          throw new Error('missing prior continuous causal capture')
        const last = destination.causes.at(-1)?.chapterCauseOrder
        if (!Number.isSafeInteger(last) || last < prior.last || last !== lastOrdinal)
          throw new Error('previous causal collector is not continuous through handoff')
        const captured = destination.causes.findIndex(
          (event) => event.chapterCauseOrder === prior.last,
        )
        if (captured < 0) throw new Error('previous raw causal boundary was not recorded here')
        const tail = destination.causes.slice(captured + 1)
        // The old observer owns this bounded tail. Native sampling continues in the
        // destination assigned below while the old snapshot graph waits for export.
        expandBridge = tail.length ? destination.options.expandCausalRecords : undefined
        bridge = {
          document: performance.timeOrigin,
          from: prior.fragment,
          to: fragment,
          afterOrdinal: prior.last,
          throughOrdinal: last,
          causes: tail,
        }
      }
      segment = fragment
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
      const causes = /^0(2[5-9]|3[0-6])$/u.test(segment) ? pages() : []
      const current = { fragment: segment, options, settings, causes }
      destination = current
      if (!core) {
        const causalKeys = () =>
          Object.keys(globalThis).filter((key) => key.startsWith('__openingCause'))
        const before = new Map(causalKeys().map((key) => [key, globalThis[key]]))
        core = factory({
          append(_list, row, limit) {
            if (!destination) return
            const { options, causes, fragment } = destination
            if (!inEarlyStory(fragment)) {
              options.append(causes, row, limit)
              return
            }
            const ordinal = lastOrdinal + 1
            const before = causes.length
            options.append(causes, { ...row, chapterCauseOrder: ordinal }, limit)
            if (causes.length !== before + 1)
              throw new Error(`causal collector dropped native chapter record ${ordinal}`)
            lastOrdinal = ordinal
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
          observeNativeSaveSnapshot: () => !readingDiagnosticSnapshot,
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
      return { ...core, read: () => (Array.isArray(causes) ? causes : causes.read()) }
    },
    bridge() {
      if (expandBridge) {
        bridge.causes = expandBridge(bridge.causes)
        expandBridge = undefined
      }
      return bridge
    },
    readDiagnosticSnapshot(snapshot) {
      if (readingDiagnosticSnapshot) throw new Error('nested chapter diagnostic snapshot')
      readingDiagnosticSnapshot = true
      try {
        return snapshot()
      } finally {
        readingDiagnosticSnapshot = false
      }
    },
    clockSnapshots: () => destination?.settings.clockSnapshots ?? false,
    skipSnapshot: () => !destination || destination.settings.skipSnapshot?.(),
    errors,
  }
  return state
}

export function liveCausalObserverEntry(fragment, prior, diagnosticStart) {
  assert(
    [frameTap, snapshotTap].every((anchor) => standard.split(anchor).length === 2),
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
  return `globalThis.__liveCausality ??= (${installLiveCausalObserver})(${factory}, ${chapterCausePages});
    globalThis.__liveCausality.startSegment(${JSON.stringify(fragment)}, ${JSON.stringify(prior)}, ${JSON.stringify(diagnosticStart)});
    globalThis.__readChapterCausalBridge = () => globalThis.__liveCausality.bridge();`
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
