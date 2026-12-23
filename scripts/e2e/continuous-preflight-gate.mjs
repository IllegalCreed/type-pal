import assert from 'node:assert/strict'

const engines = ['game', 'reforge']
const release = 'preflight'

/** Report only paired boundaries released in this execution, including on an interrupted run. */
export function continuousRunProgress(plan, { boundaries, comparisons, barriers }) {
  const passed = boundaries.map((row) => row.fragment)
  assert.deepEqual(passed, plan.slice(0, passed.length))
  assert.deepEqual(
    comparisons.map((row) => row.fragment),
    plan.slice(0, comparisons.length),
  )
  for (const row of comparisons) {
    assert.deepEqual([...barriers[row.fragment]].sort(), engines)
    assert(row.verdict && engines.every((id) => row.inputs[id]), 'chapter lacks paired receipts')
  }
  assert.deepEqual(
    comparisons.filter((row) => row.status === 'passed').map((row) => row.fragment),
    passed,
  )
  const next = plan[passed.length] ?? null
  const unresolved = comparisons.slice(passed.length)
  assert(unresolved.length <= 1 && unresolved.every((row) => row.status === 'needs-review'))
  return {
    passed: passed.length,
    planned: plan.length,
    lastPassed: passed.at(-1) ?? null,
    next,
    stoppedAt: unresolved[0]?.fragment ?? null,
  }
}

/** A story barrier must never include the other engine's offline verification. */
export function createContinuousPreflightGate(send) {
  const ready = new Set()
  let released = false
  return {
    ready(engine) {
      assert(engines.includes(engine), 'unknown continuous preflight participant')
      assert(!ready.has(engine), 'duplicate continuous preflight readiness')
      ready.add(engine)
      if (ready.size === engines.length) {
        released = true
        for (const participant of engines) send(participant, { release })
      }
    },
    receipt: () => ({ ready: [...ready], released }),
  }
}

// Subscribe before announcing readiness. The IPC send can throw during serialization
// or fail asynchronously after the parent has already disconnected.
async function sendAndWaitForRelease(channel, message, expected, timeoutMs) {
  if (!channel.send) return
  const preflight = expected === release
  const { promise, resolve, reject } = Promise.withResolvers()
  const interrupt = () =>
    reject(
      new Error(
        preflight
          ? 'continuous preflight interrupted'
          : `continuous runner interrupted at ${expected}`,
      ),
    )
  const disconnect = () => reject(new Error(`continuous ${expected} parent disconnected`))
  const receive = (reply) => {
    if (preflight && !Object.hasOwn(reply ?? {}, 'release')) return
    if (reply?.release === expected) resolve()
    else
      reject(
        new Error(`unexpected ${preflight ? 'preflight' : 'barrier'} release ${reply?.release}`),
      )
  }
  const timer =
    timeoutMs === undefined
      ? undefined
      : setTimeout(() => reject(new Error(`barrier release timeout ${expected}`)), timeoutMs)
  channel.on('message', receive)
  channel.once('disconnect', disconnect)
  channel.once('SIGTERM', interrupt)
  channel.once('SIGINT', interrupt)
  try {
    channel.send(message, (error) => {
      if (error) reject(error)
    })
    await promise
  } finally {
    clearTimeout(timer)
    channel.off('message', receive)
    channel.off('disconnect', disconnect)
    channel.off('SIGTERM', interrupt)
    channel.off('SIGINT', interrupt)
  }
}

// Offline verification shares the journey deadline but has no fragment timer.
export function waitContinuousPreflightRelease(channel = process, recording) {
  return sendAndWaitForRelease(
    channel,
    { preflightReady: true, ...(recording && { recording }) },
    release,
  )
}

export function waitContinuousFragmentRelease(
  channel,
  { fragment, receipt, hold, terminal, reviewHold },
) {
  return sendAndWaitForRelease(
    channel,
    { checkpoint: fragment, receipt },
    hold && terminal ? 'finish' : fragment,
    hold || reviewHold ? 12 * 60 * 60 * 1000 : 180000,
  )
}

/** Both engines wait here after writing their raw evidence and before accepting the next input. */
export function createContinuousFragmentGate({ plan, compare, persist, release }) {
  const arrivals = new Map()
  const comparisons = []
  const boundaries = []
  let blocked = false
  return {
    async arrive(engine, fragment, input) {
      assert(!blocked, 'chapter comparison already stopped')
      assert.equal(fragment, plan[comparisons.length], 'out-of-order fragment arrival')
      assert(engines.includes(engine), 'unknown continuous participant')
      assert(input.receipt, 'fragment lacks a bound stage receipt')
      const pair = arrivals.get(fragment) ?? new Map()
      assert(!pair.has(engine), `duplicate live handoff ${engine}/${fragment}`)
      pair.set(engine, input)
      arrivals.set(fragment, pair)
      if (pair.size < engines.length) return

      const inputs = engines.map((participant) => pair.get(participant))
      const detail = await compare(fragment, inputs)
      assert.equal(detail.fragment, fragment, 'wrong-fragment comparison')
      assert(Array.isArray(detail.findings), 'fragment lacks a comparison verdict')
      const passed =
        detail.status === 'passed' &&
        !detail.findings.length &&
        detail.boundary?.fragment === fragment
      blocked = !passed
      const verdict = await persist(detail)
      comparisons.push({
        fragment,
        status: passed ? 'passed' : 'needs-review',
        verdict,
        inputs: Object.fromEntries(
          engines.map((participant, i) => [participant, inputs[i].receipt]),
        ),
      })
      if (passed) {
        boundaries.push(detail.boundary)
        for (const participant of engines) release(participant, fragment)
      }
      return { detail, passed, verdict }
    },
    receipt() {
      return {
        barriers: Object.fromEntries(
          [...arrivals].map(([fragment, pair]) => [fragment, [...pair.keys()]]),
        ),
        comparisons,
        boundaries,
      }
    },
  }
}
