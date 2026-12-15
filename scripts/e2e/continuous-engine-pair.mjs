/** Own the two child processes and IPC for a single same-page replay. */
export function createContinuousEnginePair() {
  const children = new Map()
  let controllerFailure
  let stopped = false

  function stop() {
    stopped = true
    for (const child of children.values())
      if (!child.killed && child.exitCode === null && child.signalCode === null)
        child.kill('SIGTERM')
  }

  function fail(error) {
    controllerFailure ??= error?.message || String(error)
    stop()
  }

  function send(engine, message) {
    if (stopped) return
    const child = children.get(engine)
    if (!child?.connected || child.exitCode !== null)
      throw new Error(`${engine} disconnected before release`)
    child.send(message, (error) => {
      if (error && !stopped) fail(error)
    })
  }

  async function observe(engine, child, receive) {
    children.set(engine, child)
    const pending = new Set()
    const onMessage = (message) => {
      const task = Promise.resolve()
        .then(() => receive(engine, message))
        .catch(fail)
      pending.add(task)
      void task.then(() => pending.delete(task))
    }
    let childError
    const onError = (error) => {
      childError ??= error.message
      fail(error)
    }
    child.on('message', onMessage)
    child.on('error', onError)
    const { code, signal } = await new Promise((done) => {
      child.once('close', (code, signal) => done({ code, signal }))
    })
    child.off('message', onMessage)
    child.off('error', onError)
    if (code !== 0) stop()
    // close drains the IPC channel, but a comparison may still be persisting its verdict.
    await Promise.all(pending)
    return { engine, code, signal, ...(childError ? { error: childError } : {}) }
  }

  async function run(engines, launch, receive) {
    const exits = []
    let interrupted = false
    const interrupt = () => {
      interrupted = true
      stop()
    }
    process.once('SIGINT', interrupt)
    process.once('SIGTERM', interrupt)
    try {
      for (const engine of engines) {
        if (stopped) break
        try {
          exits.push(observe(engine, launch(engine), receive))
        } catch (error) {
          stop()
          exits.push({ engine, code: null, signal: null, error: String(error) })
          break
        }
      }
      const results = await Promise.all(exits)
      return { results, interrupted, controllerFailure }
    } finally {
      process.off('SIGINT', interrupt)
      process.off('SIGTERM', interrupt)
    }
  }

  return { send, stop, run }
}
