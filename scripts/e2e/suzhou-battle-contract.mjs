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

// Before 53de83a15 the Game recorder reused the continuation label for
// a defeated enemy's reward. Bind that spelling to its exact producer.
// A field reward after the battle never substitutes for the enemy drop.
export function defeatedNotices(report, of, finished) {
  const game = report.engine === 'game'
  const legacy =
    game &&
    report.hashes['scripts/e2e/boss-entrances/observe.mjs'] ===
      'd65970e375ee20e82a92deed3bb839259bcee68bd6b6997b065c3f6001d683f2'
  const notes = of(legacy ? 'reward-note-drawn' : 'defeated-note-drawn')
  assert.deepEqual(of(legacy ? 'defeated-note-drawn' : 'reward-note-drawn'), [])
  for (const note of notes) {
    const start = of('defeated-script-start').findLast((q) => q.order < note.order)
    assert(start, 'drop without an enemy script')
    const end = of('defeated-script-end').find((q) => q.order > start.order)
    assert(end && end.id === start.id && end.slot === start.slot, 'drop owner')
    if (game) assert(end.order < note.order && note.order < finished.order, 'Game drop phase')
    else assert(finished.order < start.order && note.order < end.order, 'Reforge drop phase')
  }
  return notes
}

export function verifyEntryClear(causes, source, path, slots, precedingClear, hold) {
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
    const prior = causes.filter(
      (t) => t.order < command.order && t.phase === 'command' && t.runId === command.runId,
    )
    if (hold) {
      const wait = prior.pop()?.occurrence
      assert.deepEqual(
        [wait?.path, wait?.command?.command?.kind, wait?.command?.command?.ms],
        [hold.path, 'wait', hold.ms],
      )
    }
    const authored = prior.at(-1)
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

// The audio context survives a same-page cut. Subtract only the interval
// proven suspended on both sides of the media recorder's acknowledgement.
export function resumeSound(previous, report) {
  if (!previous) return
  assert.equal(report.mode, 'continuous')
  const { last, parked } = previous
  if (report.profile !== 'capture') return last
  const { native, release } = report.frameResume
  const { wallThrough, resumedAt, ...held } = release.media
  assert.deepEqual(held, parked)
  assert.equal(held.id, native.park.id)
  assert(held.playheads.audioSeconds.length)
  assert(last.atMs <= held.wallFrom && held.wallFrom <= held.pausedAt)
  assert(held.pausedAt <= wallThrough && wallThrough <= resumedAt && resumedAt <= native.releasedAt)
  return { ...last, atMs: last.atMs + (wallThrough - held.pausedAt) }
}

// Carry every real start, including non-ambient effects that interrupt an
// earlier cue. Only a bound report from the same page can extend a lifetime.
export function chapterSoundTail(recording, report, previous) {
  assert.equal(recording.engine, report.engine)
  assert.equal(recording.timeOrigin, report.last.document)
  const { sounds } = bindBattleSounds(recording.events)
  const last = sounds.at(-1) ?? resumeSound(previous, report)
  if (last) return { last, parked: report.framePark.media }
}
