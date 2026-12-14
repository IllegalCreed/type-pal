import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { createContext, runInContext } from 'node:vm'
import { islandReforgeBattlePlugin } from './island-reforge-battle.mjs'

test('007 binds the observed hostile to the original encounter abort signal', async () => {
  const file = new URL('../../packages/reforge/src/main.ts', import.meta.url)
  const source = await readFile(file, 'utf8')
  const observer = islandReforgeBattlePlugin()
  const { code } = observer.transform(source, file.pathname)
  const continuation = code.slice(code.indexOf('  async function runHostileEncounter('))
  const signal = 'const encounterSignal = encounterController.signal'
  const registration = 'trackHostile(encounterSignal, {'
  const launch = 'await runtime.host.startBattle('
  assert.equal(continuation.split(registration).length - 1, 1)
  assert(continuation.indexOf(signal) >= 0)
  assert(continuation.indexOf(signal) < continuation.indexOf(registration))
  assert(continuation.indexOf(registration) < continuation.indexOf(launch))
  assert(continuation.includes('abort: () => encounterController.abort()'))
  assert.throws(
    () =>
      observer.transform(
        source.replace(signal, 'const encounterSignal = unrelated.signal'),
        file.pathname,
      ),
    /007 Reforge battle source anchor changed/,
  )
})

function battleProbe() {
  const plugin = islandReforgeBattlePlugin()
  const binding = plugin.load(plugin.resolveId('virtual:island-reforge-battle'))
  const world = createContext({})
  const protocol = runInContext(
    `${binding.replace('export const', 'const')}
    ;({ trackHostile, trackBattle, offerVictory, releaseBattle })`,
    world,
  )
  const enter = () => {
    const signal = new AbortController().signal
    const session = {
      islandSettlementScreen: () => null,
      islandEnemyRoster: () => [{ id: 'enemy-499', hp: 12 }],
      enemySlotDefs: () => [{ id: 'enemy-499' }],
    }
    protocol.trackHostile(signal, {
      entityId: 'e207',
      teamId: 'team-15',
      sceneId: 's015',
      isCurrent: () => true,
      readParty: () => [{ template: 'li-xiaoyao' }],
    })
    protocol.trackBattle(session, signal, 'team-15', {}, () => {})
    protocol.offerVictory(
      session,
      () => true,
      () => {},
    )
    return session
  }
  return { world, enter, controller: world.__islandBattle, release: protocol.releaseBattle }
}

test('verification is opt-in even when the battle module is loaded before the observer', () => {
  const { world, enter, controller } = battleProbe()
  enter()
  assert.equal(controller.read(), null)
  world.__islandVerify = true
  assert.equal(controller.read(), null)
  enter()
  assert.equal(controller.read().ready, true)
  assert.equal(controller.request(), true)
  world.__islandVerify = undefined
  assert.equal(controller.read(), null)
})

test('the observer releases even an unpublished battle during host cleanup', async () => {
  const file = new URL('../../packages/reforge/src/battle/battle-host.ts', import.meta.url)
  const observer = islandReforgeBattlePlugin()
  const { code } = observer.transform(await readFile(file, 'utf8'), file.pathname)
  const cleanup = code.indexOf("signal.removeEventListener('abort', abort)")
  const published = code.indexOf('if (this.#active === session)', cleanup)
  assert(cleanup >= 0 && published > cleanup)
  assert.match(code.slice(cleanup, published), /releaseBattle\(session\)/)
})

test('a late release cannot clear a replacement or transfer the first request', () => {
  const { world, enter, controller, release } = battleProbe()
  world.__islandVerify = true
  const first = enter()
  assert.equal(controller.request(), true)
  const second = enter()
  release(first)
  const active = controller.read()
  assert.equal(active.ready, true)
  assert.equal(active.requested, false)
  release(second)
  assert.equal(controller.read(), null)
})
