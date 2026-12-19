import assert from 'node:assert/strict'
import { assertBossDraws } from './boss-entrances/trace.mjs'
import { verifyEntryBands } from './story-battle-entry.mjs'

// Both inn observers record one native battle in an event-only stream.
// Unlike the foreground boss collector, no sprite group shares its order.
export function verifyInnBattleRecording(recording, engine, seed) {
  assert.equal(recording.engine, engine)
  assert.equal(recording.seed, seed, 'unexpected inn battle seed')
  assert.equal(recording.overflow, false)
  assert.deepEqual(recording.errors, [])
  const { events } = recording
  for (const [index, event] of events.entries()) {
    assert.equal(event.seq, index, 'missing inn battle event')
    assert.equal(event.order, index, 'wrong inn battle event order')
    assert(
      Number.isFinite(event.atMs) && (!index || event.atMs >= events[index - 1].atMs),
      'invalid inn battle clock',
    )
  }
  const byKind = (kind) => events.filter((event) => event.kind === kind)
  const one = (kind) => {
    const matching = byKind(kind)
    assert.equal(matching.length, 1, `expected one native ${kind} event`)
    return matching[0]
  }
  const game = engine === 'game'
  const launches = byKind('script-op').filter((e) =>
    game ? e.opcode === 7 : e.op === 'startBattle',
  )
  assert.equal(launches.length, 1, 'expected one scripted inn battle')
  assertBossDraws(events, game, seed)
  const menu = one('command-menu-drawn')
  const ready = one('entry-complete')
  assert.equal(ready.size, 320 * 200, 'incomplete inn battle picture')
  const entrySource = verifyEntryBands(byKind, one, menu)
  return { byKind, one, menu, ready, entrySource, bands: byKind('entry-band') }
}
