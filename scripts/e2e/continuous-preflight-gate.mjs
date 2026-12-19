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

/** The parent owns peer failure/termination. Offline work has no story deadline;
 * disconnect rejects this wait rather than leaving an orphan waiting for input.
 */
export function waitContinuousPreflightRelease(channel = process, recording) {
  if (!channel.send) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      channel.removeListener('message', onMessage)
      channel.removeListener('disconnect', onDisconnect)
    }
    const onDisconnect = () => {
      cleanup()
      reject(new Error('continuous preflight parent disconnected'))
    }
    const onMessage = (message) => {
      if (!Object.hasOwn(message ?? {}, 'release')) return
      cleanup()
      if (message.release !== release)
        reject(new Error(`unexpected preflight release ${message.release}`))
      else resolve()
    }
    channel.on('message', onMessage)
    channel.once('disconnect', onDisconnect)
    const fail = (error) => {
      cleanup()
      reject(error)
    }
    try {
      channel.send({ preflightReady: true, ...(recording && { recording }) }, (error) => {
        if (error) fail(error)
      })
    } catch (error) {
      // IPC serialization can fail before the completion callback is registered.
      fail(error)
    }
  })
}

function waitRelease(channel, fragment, hold) {
  return new Promise((resolveRelease, reject) => {
    const timer = setTimeout(
      () => finish(new Error(`barrier release timeout ${fragment}`)),
      hold ? 12 * 60 * 60 * 1000 : 180000,
    )
    const interrupted = () => finish(new Error(`continuous runner interrupted at ${fragment}`))
    const onMessage = (message) =>
      finish(
        message?.release === fragment
          ? null
          : new Error(`unexpected barrier release ${message?.release}`),
      )
    const finish = (error) => {
      clearTimeout(timer)
      channel.removeListener('message', onMessage)
      channel.removeListener('disconnect', interrupted)
      channel.removeListener('SIGTERM', interrupted)
      channel.removeListener('SIGINT', interrupted)
      if (error) reject(error)
      else resolveRelease()
    }
    channel.once('message', onMessage)
    channel.once('disconnect', interrupted)
    channel.once('SIGTERM', interrupted)
    channel.once('SIGINT', interrupted)
  })
}

export async function waitContinuousFragmentRelease(channel, { fragment, receipt, hold, terminal }) {
  if (!channel.send) return
  const pending = waitRelease(channel, hold && terminal ? 'finish' : fragment, hold)
  channel.send({ checkpoint: fragment, receipt })
  await pending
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
