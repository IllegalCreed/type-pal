import { isDeepStrictEqual as same } from 'node:util'
import {
  canonicalSnapshot,
  isRecord,
  isSafeCount,
  isText,
  requireMove,
  requireRound,
  requireSnapshot,
  requireValue,
} from './battle-trace-values.mjs'

function jsonFact(value, depth = 0, ancestors = new Set()) {
  if (value === null || ['string', 'boolean'].includes(typeof value)) return true
  if (typeof value === 'number') return Number.isFinite(value)
  if (depth > 24 || (!isRecord(value) && !Array.isArray(value)) || ancestors.has(value))
    return false
  ancestors.add(value)
  const valid = Array.isArray(value)
    ? Object.keys(value).length === value.length &&
      value.every((entry) => jsonFact(entry, depth + 1, ancestors))
    : Object.values(value).every((entry) => jsonFact(entry, depth + 1, ancestors))
  ancestors.delete(value)
  return valid
}

function validAudioEvent(entry) {
  if (!isRecord(entry) || !isText(entry.assetId)) return false
  switch (entry.kind) {
    case 'sfx-request':
      return isSafeCount(entry.cueId)
    case 'sfx-decoded':
      return (
        isSafeCount(entry.bufferId) &&
        isText(entry.path) &&
        isSafeCount(entry.channels, 1) &&
        isSafeCount(entry.sampleRate, 1) &&
        isSafeCount(entry.frames, 1) &&
        Number.isFinite(entry.peak) &&
        entry.peak >= 0
      )
    case 'sfx-start':
      return (
        isSafeCount(entry.cueId) &&
        isSafeCount(entry.bufferId) &&
        isText(entry.contextState) &&
        Number.isFinite(entry.audioTimeSeconds) &&
        entry.audioTimeSeconds >= 0
      )
    default:
      return false
  }
}

function isScriptedEnemyPass(engine, entry) {
  const enemy = entry.before.enemies.find((unit) => unit?.id === entry.actorId)
  const { native } = entry
  if (
    entry.actorSide !== 'enemy' ||
    entry.kind !== 'pass' ||
    native?.inaction !== 'scripted-pass' ||
    !enemy?.alive ||
    enemy.statuses.sleep > 0 ||
    enemy.statuses.paralyzed > 0 ||
    enemy.statuses.confused > 0 ||
    !entry.before.players.some(({ hp }) => hp > 0) ||
    !same(canonicalSnapshot(entry.before), canonicalSnapshot(entry.after))
  )
    return false
  if (engine === 'game')
    return (
      !enemy.statuses.silence &&
      native.scriptedPass?.magic === 0xffff &&
      native.command?.type === 'pass' &&
      entry.before.players.some(({ slot, hp }) => slot === native.command.target && hp > 0)
    )
  return (
    native.scriptedPass?.fallback?.action?.kind === 'pass' &&
    native.scriptedPass.fallback.chancePercent === 100 &&
    native.lastAction?.kind === 'pass' &&
    native.lastAction.side === 'enemy' &&
    native.lastAction.idx === enemy.slot
  )
}

function checkEnvelope(trace, scenario) {
  requireValue(
    isRecord(trace) &&
      trace.schemaVersion === 1 &&
      trace.kind === 'battle-foundation-trace' &&
      ['game', 'reforge'].includes(trace.engine) &&
      isText(trace.runId) &&
      trace.scenarioId === scenario.id,
    'integrity',
    'trace-identity',
    'trace',
    'versioned battle run matching scenario',
    trace,
  )
  requireValue(
    isRecord(trace.random) &&
      isText(trace.random.algorithm) &&
      isSafeCount(trace.random.seed) &&
      trace.random.seed <= 0xffffffff,
    'integrity',
    'random-configuration',
    'random',
    'algorithm and uint32 seed',
    trace.random,
  )
  requireValue(
    same(trace.random, scenario.random),
    'business',
    'random-input',
    'random',
    scenario.random,
    trace.random,
  )
  requireValue(
    Array.isArray(trace.errors) && trace.errors.length === 0 && trace.overflow === false,
    'integrity',
    'collector-integrity',
    'trace',
    'no collector error or overflow',
    { errors: trace.errors, overflow: trace.overflow },
  )
  requireValue(
    isRecord(trace.start) && isRecord(trace.terminal),
    'integrity',
    'start-terminal-present',
    'trace',
    'start and terminal receipts',
    { start: trace.start, terminal: trace.terminal },
  )
  requireValue(
    trace.start.kind === 'battle-start',
    'integrity',
    'start-kind',
    'start.kind',
    'battle-start',
    trace.start.kind,
  )
  requireSnapshot(trace.start.state, 'start.state')
  requireSnapshot(trace.terminal.after, 'terminal.after')
  const traceLists = ['commands', 'actions', 'randomDraws', 'presentations']
  if (Object.hasOwn(trace, 'rounds')) traceLists.push('rounds')
  if (Object.hasOwn(trace, 'audioEvents')) traceLists.push('audioEvents')
  for (const key of traceLists)
    requireValue(
      Array.isArray(trace[key]) && trace[key].length <= 16000,
      'integrity',
      'trace-list',
      key,
      'bounded evidence list',
      trace[key],
    )
  requireValue(
    trace.randomDraws.length > 0,
    'integrity',
    'random-evidence-present',
    'randomDraws',
    'actual random calls',
    trace.randomDraws,
  )
}

function checkNativeMoves(trace) {
  for (const [i, entry] of trace.commands.entries())
    requireMove(entry, `commands[${i}]`, 'integrity', 'command')
  for (const [i, entry] of trace.actions.entries()) {
    requireMove(entry, `actions[${i}]`, 'integrity', 'execution')
    requireSnapshot(entry.before, `actions[${i}].before`)
    requireSnapshot(entry.after, `actions[${i}].after`)
    if (entry.native?.inaction === 'scripted-pass')
      requireValue(
        isScriptedEnemyPass(trace.engine, entry),
        'integrity',
        'scripted-enemy-pass-producer',
        `actions[${i}]`,
        'unchanged battle state and a live enemy using a native skip instruction',
        entry,
      )
  }
  const rounds = trace.rounds ?? []
  for (const [i, entry] of rounds.entries()) {
    const path = `rounds[${i}]`
    requireRound(entry, path, 'integrity')
    if (Object.hasOwn(entry, 'clockMs'))
      requireValue(
        Number.isFinite(entry.clockMs) && entry.clockMs >= 0,
        'integrity',
        'round-clock',
        `${path}.clockMs`,
        'nonnegative native render-clock time',
        entry.clockMs,
      )
    requireValue(
      isRecord(entry.native) &&
        Array.isArray(entry.native.poisonsBefore) &&
        Array.isArray(entry.native.poisonsAfter),
      'integrity',
      'round-native-poisons',
      `${path}.native`,
      'native before and after poison slots',
      entry.native,
    )
  }
}

function checkDraws(draws) {
  for (const [i, entry] of draws.entries())
    requireValue(
      isRecord(entry) &&
        entry.kind === 'random-draw' &&
        entry.index === i &&
        Number.isFinite(entry.value) &&
        entry.value >= 0 &&
        entry.value < 1 &&
        (['spell-damage-variance', 'status-resistance', 'poison-resistance'].includes(entry.purpose)
          ? isRecord(entry.target) &&
            !Object.hasOwn(entry, 'queue') &&
            isSafeCount(entry.target.turn, 1) &&
            entry.target.side === 'enemy' &&
            isSafeCount(entry.target.slot) &&
            entry.target.slot < 5
          : !Object.hasOwn(entry, 'target')),
      'integrity',
      'random-draw',
      `randomDraws[${i}]`,
      'random draw with contiguous index and value in [0,1)',
      entry,
    )
}

function checkPresentation(trace) {
  for (const [i, entry] of trace.presentations.entries())
    requireValue(
      isRecord(entry) && isText(entry.kind),
      'integrity',
      'presentation-shape',
      `presentations[${i}]`,
      'classified fact receipt',
      entry,
    )
  const audioEvents = trace.audioEvents ?? []
  for (const [i, entry] of audioEvents.entries())
    requireValue(
      validAudioEvent(entry),
      'integrity',
      'audio-event',
      `audioEvents[${i}]`,
      'native sound request, decoded buffer, or AudioBufferSourceNode start',
      entry,
    )
}

// A sparse byte array is invalid. Iterating visits holes without allocating a second frame.
function frameBytes(values, count) {
  if (!Array.isArray(values) || values.length !== count) return false
  for (const byte of values) if (!isSafeCount(byte) || byte > 255) return false
  return true
}

function checkResources(resources) {
  requireValue(
    Array.isArray(resources) && resources.length <= 4096,
    'integrity',
    'resource-list',
    'resources',
    'bounded shared-recorder resource list',
    resources,
  )
  for (const [i, entry] of resources.entries()) {
    const path = `resources[${i}]`
    requireValue(
      isRecord(entry) &&
        entry.kind === 'sprite-frame' &&
        isSafeCount(entry.width, 1) &&
        isSafeCount(entry.height, 1),
      'integrity',
      'resource-frame',
      path,
      'positive integer frame dimensions',
      entry,
    )
    const count = entry.width * entry.height
    requireValue(
      isSafeCount(count, 1) && frameBytes(entry.pixels, count) && frameBytes(entry.opaque, count),
      'integrity',
      'resource-frame',
      path,
      'complete decoded frame bytes',
      entry,
    )
  }
}

function checkEventOrder(trace) {
  const { rounds = [], audioEvents = [], resources } = trace
  const eventLists = [
    ['start', [trace.start]],
    ['terminal', [trace.terminal]],
    ['commands', trace.commands],
    ['actions', trace.actions],
    ['rounds', rounds],
    ['randomDraws', trace.randomDraws],
    ['presentations', trace.presentations],
    ['audioEvents', audioEvents],
    ['resources', resources],
  ]
  // The recorder assigns each event exactly one position across all lists.
  // Size the timeline from bounded lists, never from an untrusted order value.
  const all = new Array(eventLists.reduce((total, [, entries]) => total + entries.length, 0))
  for (const [name, entries] of eventLists) {
    for (const [i, entry] of entries.entries()) {
      requireValue(
        isSafeCount(entry.order) && entry.order < all.length && !Object.hasOwn(all, entry.order),
        'integrity',
        'evidence-order',
        `${name}[${i}].order`,
        'unique position within the recorded timeline',
        entry.order,
      )
      all[entry.order] = entry
      requireValue(
        entry.seq === i && (i === 0 || entry.order > entries[i - 1].order),
        'integrity',
        'list-sequence',
        `${name}[${i}]`,
        'contiguous sequence and increasing evidence order',
        entry,
      )
    }
  }
  requireValue(
    isText(trace.terminal.result) && isSafeCount(trace.terminal.settlementCount),
    'integrity',
    'terminal-shape',
    'terminal',
    'result and settlement count',
    trace.terminal,
  )
  const resourceSet = new Set(resources)
  for (const [i, entry] of all.entries())
    requireValue(
      Number.isFinite(entry.atMs) &&
        entry.atMs >= 0 &&
        entry.engine === trace.engine &&
        entry.scenarioId === trace.scenarioId &&
        entry.runId === trace.runId &&
        (resourceSet.has(entry) || isText(entry.source)) &&
        (i === 0 || entry.atMs >= all[i - 1].atMs),
      'integrity',
      'evidence-order',
      `events[${i}]`,
      'complete monotonically timed global order and source',
      entry,
    )
  for (const [i, entry] of all.entries())
    requireValue(
      jsonFact(entry),
      'integrity',
      'serializable-fact',
      `events[${i}]`,
      'detached finite JSON facts',
      entry,
    )
  requireValue(
    trace.terminal.order === all.length - 1 &&
      [...trace.commands, ...trace.actions, ...rounds, ...trace.presentations].every(
        (entry) => entry.order > trace.start.order,
      ) &&
      audioEvents.every((entry) => entry.kind === 'sfx-decoded' || entry.order > trace.start.order),
    'integrity',
    'sealed-boundary',
    'trace',
    'actions after start, terminal last',
    trace.terminal,
  )
}

/** Validate trace provenance and shape before a scenario-specific business oracle. */
export function validateRecording(trace, scenario) {
  checkEnvelope(trace, scenario)
  checkNativeMoves(trace)
  checkDraws(trace.randomDraws)
  checkPresentation(trace)
  checkResources(trace.resources)
  checkEventOrder(trace)
}
