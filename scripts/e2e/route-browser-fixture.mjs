import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { installCommittedRoutePlayback } from './committed-route.mjs'
export const partyCommit = (order, source, from, to) => ({
  order,
  source,
  scene: 's003',
  kind: 'actor',
  id: 'party',
  before: { position: from },
  state: { position: to },
})

export const routeBrowser = (timers = globalThis) => {
  const target = new EventTarget()
  const host = {
    performance,
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
  }
  new Function(
    'globalThis',
    'setTimeout',
    'clearTimeout',
    `(${installCommittedRoutePlayback.toString()})()`,
  )(host, timers.setTimeout, timers.clearTimeout)
  const point = (
    position,
    {
      source = 'commit:player.input',
      ready = true,
      scene = 's003',
      sceneVisit = 1,
      actors = {},
    } = {},
  ) =>
    host.__routeObserve(source, {
      scene,
      sceneVisit,
      actors: { ...actors, party: { position } },
      routeReady: ready,
      routeDialogue: false,
    })
  const evaluate = (fn, arg) =>
    new Function('window', 'arg', `return (${fn.toString()})(arg)`)(host, arg)
  return { host, point, evaluate, target }
}

export function dispatchRouteKeyup(target, key) {
  const event = new Event('keyup')
  Object.defineProperties(event, { isTrusted: { value: true }, key: { value: key } })
  target.dispatchEvent(event)
}

export function releaseContext(host, verifyIgnored = () => {}) {
  const session = new EventEmitter()
  session.send = async (method, options) => {
    if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'main' } } }
    if (method === 'Runtime.enable') {
      for (const [id, frameId] of [
        [1, 'main'],
        [2, 'child'],
      ]) {
        session.emit('Runtime.executionContextCreated', {
          context: { id, auxData: { isDefault: true, frameId } },
        })
      }
      return
    }
    assert.equal(method, 'Runtime.addBinding')
    const { name } = options
    host[name] = (payload) => {
      session.emit('Runtime.bindingCalled', { name, payload, executionContextId: 2 })
      session.emit('Runtime.bindingCalled', { name, payload: '0', executionContextId: 1 })
      verifyIgnored()
      session.emit('Runtime.bindingCalled', { name, payload, executionContextId: 1 })
    }
  }
  return () => ({ newCDPSession: async () => session })
}
