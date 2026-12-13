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

test('the existing Reforge battle protocol admits 007 after the page has initialized', () => {
  const probe = islandReforgeBattlePlugin()
  const binding = probe.load(probe.resolveId('virtual:island-reforge-battle'))
  const world = createContext({ AbortController })
  runInContext(binding.replace('export const', 'const'), world)
  const receipt = runInContext(
    `
    const signal = new AbortController().signal;
    const entity = {
      entityId: 'e206', teamId: 'team-16', sceneId: 's015',
      isCurrent: () => true, readParty: () => [{ template: 'li-xiaoyao' }],
    };
    const session = {
      islandSettlementScreen: () => null,
      islandEnemyRoster: () => [],
      enemySlotDefs: () => [{ id: 'enemy-499' }, { id: 'enemy-499' }],
    };
    const observe = () => {
      trackHostile(signal, entity);
      trackBattle(session, signal, 'team-16', {}, () => {});
      offerVictory(session, () => true, () => {});
      return __islandBattle.read();
    };
    const before = observe();
    globalThis.__islandVerify = true;
    const ready = observe().ready;
    const request = __islandBattle.request();
    globalThis.__islandVerify = undefined;
    ({ before, ready, request, after: __islandBattle.read() });
  `,
    world,
  )
  assert.deepEqual(structuredClone(receipt), {
    before: null,
    ready: true,
    request: true,
    after: null,
  })
})
