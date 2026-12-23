// A CDP binding notifies Node on the last commit of a real keyboard hold.
// During a slow transport turn, yield the next callback to Chromium's input
// queue. Neither the recorder nor native clocks are parked or rebased. The
// next callback gets its actual RAF timestamp, including the whole delay.
export function observeRouteRelease() {
  const watch = globalThis.__routeWatchNativeKeyup
  const wait = globalThis.__routeWait
  const samples = []
  let target, pending
  const delivered = (e) => {
    if (!pending || !e.isTrusted || e.repeat) return
    if (e.type === 'keyup' && e.key === pending.key && !pending.up) pending.up = performance.now()
    else if (e.type === 'keydown' && pending.up && pending.turn && e.key.startsWith('Arrow'))
      pending.down = performance.now()
    else throw new Error('unexpected input during physical key release')
    const receipt = { route: pending.id, atMs: pending.down ?? pending.up }
    if (pending.up && (!pending.turn || pending.down)) {
      samples.push(pending)
      pending = undefined
    }
    return receipt
  }
  globalThis.__routeWatchNativeKeyup = (request) => {
    target = { key: request.key, turn: Boolean(request.steps?.length) }
    return watch(request)
  }
  globalThis.__routeWait = async (id) => {
    const result = await wait(id)
    if (id !== undefined && target && !result.error) {
      if (pending) throw new Error('overlapping route releases')
      pending = { ...target, id, notified: performance.now(), callbacks: 0 }
    }
    target = undefined
    return result
  }
  globalThis.__chapterInputTurn = {
    delivered,
    pending() {
      if (!pending) return false
      if (performance.now() - pending.notified > 250)
        throw new Error('physical key release timeout')
      pending.callbacks++
      return true
    },
    close() {
      if (pending) throw new Error('unfinished physical key release')
      globalThis.__routeWatchNativeKeyup = watch
      globalThis.__routeWait = wait
      globalThis.__chapterInputTurn = undefined
      return samples
    },
  }
}
