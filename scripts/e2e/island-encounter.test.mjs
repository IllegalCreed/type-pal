import assert from 'node:assert/strict'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { waitForRouteOrEncounter } from './island-encounter.mjs'

function crossing(source, read) {
  const route = Promise.withResolvers()
  const pending = new Set()
  const window = {
    __routeWait: () => route.promise,
    __islandBattle: { read },
    __tpObserve: { readRuntime: () => ({ battleActive: read() }) },
    __tpgs: {
      get mode() {
        return read() ? 'battle' : 'scene'
      },
    },
  }
  // Match page.evaluate: browser callbacks cannot capture Node imports.
  const wait = runInNewContext(`(${waitForRouteOrEncounter})`, {
    window,
    setTimeout(callback) {
      pending.add(callback)
      return callback
    },
    clearTimeout(callback) {
      pending.delete(callback)
    },
  })
  return {
    route,
    pending,
    result: wait(source),
    tick() {
      const [callback] = pending
      assert(pending.delete(callback), 'expected another encounter sample')
      callback()
    },
  }
}

test('a later observer error reaches the held-key owner before the walk can complete', async () => {
  const failure = new Error('battle runtime disconnected')
  for (const source of [undefined, 'game', 'reforge']) {
    let connected = true
    const walk = crossing(source, () => {
      if (!connected) throw failure
      return null
    })
    connected = false
    walk.tick()
    await assert.rejects(walk.result, (error) => error === failure)
    assert.equal(walk.pending.size, 0)
  }
})

test('a completed or failed walk cancels outstanding battle sampling', async () => {
  const done = crossing('game', () => false)
  const end = { throughOrder: 12 }
  done.route.resolve(end)
  assert.equal(await done.result, end)
  assert.equal(done.pending.size, 0)
  const stopped = crossing('reforge', () => false)
  stopped.route.reject(new Error('movement interrupted'))
  await assert.rejects(stopped.result, /movement interrupted/)
  assert.equal(stopped.pending.size, 0)
})

test('settlement retains the encounter identity, while scripted flight needs only entry', async () => {
  const enemy = { entityId: 'e206', teamId: 'team-16', allowed: true }
  const first = crossing(undefined, () => enemy)
  assert.equal((await first.result).battle, enemy)
  for (const source of ['game', 'reforge']) {
    let fighting = false
    const later = crossing(source, () => fighting)
    fighting = true
    later.tick()
    assert.equal((await later.result).battle, true)
    assert.equal(later.pending.size, 0)
  }
})
