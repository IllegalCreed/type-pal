import assert from 'node:assert/strict'
import { createSeedableRng } from '../../packages/game/src/core/rng.ts'

const partyIds = ['li-xiaoyao', 'zhao-linger']

export function battleEvents({ events, engine, seed, errors, overflow }, expectedEngine) {
  assert.deepEqual([engine, overflow, errors], [expectedEngine, false, []])
  const of = (kind) => events.filter((event) => event.kind === kind)
  const one = (kind) => {
    const matches = of(kind)
    assert.equal(matches.length, 1, `exactly one ${kind}`)
    return matches[0]
  }
  // A rebuilt checkpoint can be used without a paired recording. Replay
  // observeSuzhouBattle's seed here. Each route specifies its own draw count.
  assert.equal(seed, 4, 'unexpected Suzhou battle seed')
  const rng = createSeedableRng(seed)
  for (const [index, draw] of of('rng').entries()) {
    assert.equal(draw.value, rng.next(), `battle draw ${index + 1}`)
  }
  return { of, one }
}

export function verifyEntryClear(causes, source, path, slots, precedingClear) {
  const commands = causes.filter(
    (t) => t.phase === 'command' && t.occurrence?.command?.kind === 'startBattle',
  )
  const requests = causes.filter(
    (t) => t.phase === 'dialogue-clear-request' && t.source === 'battle-entry',
  )
  assert.deepEqual([commands.length, requests.length], [1, precedingClear ? 0 : 1])
  const [command] = commands
  assert.deepEqual(command.occurrence.path, path)
  // When the author has cleared a page already, the battle host sees empty
  // slots and issues no redundant close. Check the exact command in each case.
  let request
  if (precedingClear) {
    const authored = causes.findLast(
      (t) => t.order < command.order && t.phase === 'command' && t.runId === command.runId,
    )
    assert.deepEqual(authored?.occurrence.path, precedingClear)
    assert.equal(authored.occurrence.command.command.kind, 'clearDialog')
    request = causes.find((t) => t.order > authored.order && t.phase === 'dialogue-clear-request')
    assert.deepEqual(
      [request.source, request.runId, request.occurrence.id],
      ['clearDialog', command.runId, authored.occurrence.id],
    )
  } else {
    request = requests[0]
    assert(command.order < request.order)
    assert.deepEqual(
      [request.occurrence.id, request.runId, request.signalActivityId],
      [command.occurrence.id, command.runId, command.activityId],
    )
  }
  const close = causes.find((t) => t.order > request.order && t.phase === 'dialogue')
  assert(close?.atMs <= source.atMs)
  if (precedingClear) {
    assert(close.order < command.order)
    assert(
      !causes.some(
        (t) => t.phase === 'dialogue' && t.order > close.order && t.order < command.order,
      ),
    )
  }
  assert.deepEqual([close.runId, close.source, close.afterSlots], [command.runId, 'close', []])
  assert.deepEqual(
    close.beforeSlots.map((s) => [s.slot, s.phase, s.pageTextIds, s.portraitAsset]),
    slots,
  )
  return {
    command: command.order,
    request: request.order,
    close: close.order,
    ...(precedingClear ? { explicitRequest: request.order } : {}),
  }
}

// 017's level rolls are part of the real dock saves. Keep their absolute
// values, then compare the gains in this encounter, including hidden stats.
export function partyStats(save, ids = partyIds) {
  if (save.world) {
    assert.deepEqual(
      save.world.party.map((p) => p.id),
      ids,
    )
    return save.world.party.map((p) => [
      p.level,
      p.maxHP,
      p.maxMP,
      p.attack,
      p.magicAttack,
      p.defense,
      p.speed,
      p.luck,
    ])
  }
  const stats = save.gs.PlayerRolesRuntime
  return partyIds.map((_, i) => [
    stats.rgwLevel[i],
    stats.rgwMaxHP[i],
    stats.rgwMaxMP[i],
    stats.rgwAttackStrength[i],
    stats.rgwMagicStrength[i],
    stats.rgwDefense[i],
    stats.rgwDexterity[i],
    stats.rgwFleeRate[i],
  ])
}

export function stock(save) {
  return (save.world ?? save.gs).inventory
    .filter((p) => p.count > 0)
    .map(({ itemId, count }) => ({ itemId: String(itemId), count }))
    .sort((a, b) => Number(a.itemId) - Number(b.itemId))
}

// Six disjoint bands must each flip once from the outgoing image to the battle.
export function verifyEntryBands(of, one, menu) {
  const bands = of('entry-band')
  assert.deepEqual(
    bands.map((t) => [t.band, t.pixels.length]),
    Array.from({ length: 7 }, (_, i) => [i, 6]),
  )
  const source = one('entry-source')
  const destination = one('entry-complete')
  assert(
    source.pixels.length === 6 && destination.pixels.length === 6,
    'expected six lanes at both battle reveal endpoints',
  )
  const draws = [source, ...bands, destination, menu]
  for (const [i, draw] of draws.entries()) {
    assert(
      Number.isSafeInteger(draw.order) &&
        Number.isFinite(draw.atMs) &&
        (!i || (draws[i - 1].order < draw.order && draws[i - 1].atMs <= draw.atMs)),
      'invalid battle reveal order',
    )
  }
  assert(source.pixels.every((p, i) => p !== destination.pixels[i]))
  for (const { band, pixels } of bands) {
    const changed = [0, 3, 1, 5, 2, 4].slice(0, band)
    assert.deepEqual(
      pixels,
      source.pixels.map((p, i) => (changed.includes(i) ? destination.pixels[i] : p)),
      `wrong reveal band ${band}`,
    )
  }
  return source
}

// The observer numbers every request after contact, before the mixer can
// suppress a repeat. A cold Game buffer may start later, so bind by cue
// rather than by adjacency. Each route checks which requests must play.
export function bindBattleSounds(events) {
  const requests = []
  const sounds = []
  const started = new Set()
  let lastOrder = -1
  let lastTime = 0
  for (const event of events) {
    const { kind, cue, asset, order, atMs } = event
    if (kind !== 'sfx-request' && kind !== 'sfx-start') continue
    assert(Number.isSafeInteger(order) && order > lastOrder, 'invalid sound event order')
    assert(Number.isFinite(atMs) && atMs >= lastTime, 'invalid sound event time')
    lastOrder = order
    lastTime = atMs
    if (kind === 'sfx-request') {
      const number = requests.length + 1
      assert.equal(cue, number, `expected sound request ${number}`)
      assert(Number.isSafeInteger(asset) && asset > 0, `invalid sound asset for cue ${cue}`)
      requests.push(event)
      continue
    }
    assert(
      Number.isSafeInteger(cue) && cue > 0 && cue <= requests.length,
      `sound start before request ${cue}`,
    )
    assert(!started.has(cue), `duplicate sound start ${cue}`)
    assert.equal(asset, requests[cue - 1].asset, `wrong sound asset for cue ${cue}`)
    assert.equal(event.context, 'running', `inactive sound context for cue ${cue}`)
    assert(
      Number.isSafeInteger(event.frames) && event.frames > 0,
      `empty sound buffer for cue ${cue}`,
    )
    started.add(cue)
    sounds.push(event)
  }
  return { requests, sounds }
}
