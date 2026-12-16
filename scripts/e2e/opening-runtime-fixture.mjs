import { evidenceObserverScript } from './evidence-recorder.mjs'
import { installOpeningMatrix } from './opening-matrix-observer.mjs'
import { createScriptCausalObserver } from './script-causal-observer.mjs'
import { tracedStoryRuntime } from './story-runtime-test-fixture.mjs'

export function collector(clock = performance) {
  const host = { __e2eGameLeaderSprite: () => 2 }
  new Function(
    'globalThis',
    'performance',
    evidenceObserverScript(installOpeningMatrix, createScriptCausalObserver),
  )(host, clock)
  return host
}

// Inject the browser collector only for this server. Restore descriptors even if setup fails.
export async function pageLifecycleRuntime(t, { clock, root = 'workspace' } = {}) {
  const server = await tracedStoryRuntime(t, root)
  const host = collector(clock)
  const old = new Map()
  t.after(() => {
    for (const [key, descriptor] of old) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete globalThis[key]
    }
  })
  for (const [key, value] of Object.entries(host)) {
    old.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    globalThis[key] = value
  }
  return { server, host }
}
