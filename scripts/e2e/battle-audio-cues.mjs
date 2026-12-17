import { animationMatches, BATTLE_FRAME_MS, frameStamp } from './battle-rendered-frames.mjs'

const AUDIO_SOURCE = {
  game: {
    'sfx-decoded': 'game:AudioManager.loadSfx:decodeAudioData',
    'sfx-request': 'game:AudioManager.playSfx',
    'sfx-start': 'game:AudioManager.play:AudioBufferSourceNode.start',
  },
  reforge: {
    'sfx-decoded': 'reforge:SfxPlayer.ensureDecoded:decode',
    'sfx-request': 'reforge:SfxPlayer.play',
    'sfx-start': 'reforge:browserAdapter.play:AudioBufferSourceNode.start',
  },
}
const CASUALTY_SOUNDS = new Set(['player-dying', 'player-death'])
export const isCasualtySound = (kind) => CASUALTY_SOUNDS.has(kind)
const CUE_KINDS = new Set([
  'player-windup',
  'player-weapon',
  'enemy-windup',
  'enemy-impact',
  'cast-windup',
  'spell-effect',
  'item',
  'enemy-death',
  ...CASUALTY_SOUNDS,
])
const PAL_SOUND_SAMPLE_RATE = 22050

function cueRenderWindow(cue, action, animation, frames, deaths) {
  if (cue.kind === 'enemy-death') {
    const death = deaths.find(({ enemyId }) => enemyId === (cue.targetId ?? action.targetId))
    return death && { first: death.start, through: death.gone, slot: death.slot }
  }
  if (!animation) return undefined
  // Frame compression can omit an unchanged pose while an animation cue is playing.
  const next = frames.find((frame) => frame.seq > animation.seq && !animationMatches(frame, action))
  return next && { first: frameStamp(animation), through: frameStamp(next) }
}

function soundPath(engine, assetId) {
  const chunk = assetId.slice(-3)
  return engine === 'game'
    ? `/extracted/sounds/${Number(chunk)}.wav`
    : `assets/migrated/sounds/${chunk}.wav`
}

// Native cue and decoded-buffer IDs each start at zero on a fresh battle page.
function indexBattleSounds(trace, fail) {
  const audioEvents = trace.audioEvents
  const firstCommand = trace.commands?.[0]
  if (!Array.isArray(audioEvents) || !audioEvents.length || !firstCommand) {
    fail('integrity', 'audio-evidence-missing')
    return undefined
  }
  const source = AUDIO_SOURCE[trace.engine]
  const badSource = audioEvents.findIndex(
    (entry) => !Object.hasOwn(source, entry?.kind) || entry.source !== source[entry.kind],
  )
  if (badSource !== -1) {
    fail('integrity', 'audio-native-source', { event: audioEvents[badSource] })
    return undefined
  }
  const decoded = audioEvents.filter(({ kind }) => kind === 'sfx-decoded')
  const allRequests = audioEvents.filter(({ kind }) => kind === 'sfx-request')
  const allStarts = audioEvents.filter(({ kind }) => kind === 'sfx-start')
  if (
    !decoded.every(({ bufferId }, index) => bufferId === index) ||
    !allRequests.every(({ cueId }, index) => cueId === index)
  ) {
    fail('integrity', 'audio-native-identities')
    return undefined
  }
  const startsByCue = new Map()
  for (const start of allStarts) {
    const request = allRequests[start.cueId]
    const buffer = decoded[start.bufferId]
    if (!request || !buffer || request.order >= start.order || buffer.order >= start.order) {
      fail('integrity', 'audio-start-provenance', { start, request, buffer })
      return undefined
    }
    if (startsByCue.has(start.cueId)) {
      fail('business', 'audio-cue-start-count', { request, start })
      return undefined
    }
    startsByCue.set(start.cueId, start)
  }
  return { decoded, allRequests, allStarts, startsByCue }
}

/** These trials have no per-action WAV length oracle. Still bind every audible start to
 * its native request and decoded PAL buffer. A request alone is not proof of playback.
 */
export function battlePlaybackIssue(trace) {
  let failure
  const index = indexBattleSounds(trace, (_domain, rule) => {
    failure = rule
  })
  if (!index) return failure
  const { allStarts, allRequests, decoded } = index
  if (!allStarts.length) return 'audio-start-missing'
  for (const start of allStarts) {
    const request = allRequests[start.cueId]
    const buffer = decoded[start.bufferId]
    const { assetId } = start
    if (
      !/^sound\.pal\.\d{3}$/u.test(assetId) ||
      request.assetId !== assetId ||
      buffer.assetId !== assetId ||
      buffer.path !== soundPath(trace.engine, assetId) ||
      buffer.channels !== 1 ||
      !(buffer.peak > 0)
    )
      return 'audio-decoded-source'
    if (start.contextState !== 'running') return 'audio-start-context'
  }
  return null
}

export function compareAudioCues(
  trace,
  expected,
  frames,
  animations,
  deaths,
  playerCasualties,
  magicCasualties,
  fail,
) {
  const { audioCues, audioSourceFrames } = expected
  if (
    !Array.isArray(audioCues) ||
    !audioCues.length ||
    !audioCues.every(
      (cue) =>
        Number.isSafeInteger(cue?.actionIndex) &&
        expected.actions[cue.actionIndex] &&
        CUE_KINDS.has(cue.kind) &&
        typeof cue.assetId === 'string' &&
        /^sound\.pal\.\d{3}$/u.test(cue.assetId) &&
        Number.isSafeInteger(audioSourceFrames?.[cue.assetId]) &&
        audioSourceFrames[cue.assetId] > 0,
    )
  ) {
    fail('oracle', 'audio-cue-expectation')
    return undefined
  }
  const explicitDeaths = audioCues.filter(
    ({ kind, targetId }) => kind === 'enemy-death' && targetId,
  )
  const deathKeys = new Set()
  for (const cue of explicitDeaths) {
    const { actionIndex, targetId } = cue
    const action = expected.actions[actionIndex]
    const unit = action.before.enemies.find((entry) => entry?.id === targetId)
    const key = `${actionIndex}/${targetId}`
    if (!unit?.alive || action.after.enemies[unit.slot]?.alive || deathKeys.has(key)) {
      fail('oracle', 'enemy-death-cue-target', cue)
      return undefined
    }
    deathKeys.add(key)
  }
  const events = indexBattleSounds(trace, fail)
  if (!events) return undefined
  const { decoded, allRequests, allStarts, startsByCue } = events
  const firstCommand = trace.commands[0]
  const requests = allRequests.filter(({ order }) => order > firstCommand.order)
  const starts = allStarts.filter(({ cueId }) => allRequests[cueId].order > firstCommand.order)
  const result = {
    decoded: decoded.length,
    requested: requests.length,
    started: starts.length,
    beforeFirstCommand: allRequests
      .filter(({ order }) => order < firstCommand.order)
      .map((request) => ({ request, start: startsByCue.get(request.cueId) ?? null })),
    cues: [],
  }
  const inspect = (cue, request, window) => {
    const start = startsByCue.get(request.cueId)
    if (!start) {
      fail('business', 'audio-cue-start-missing', { ...cue, request })
      return undefined
    }
    const buffer = decoded[start.bufferId]
    const action = expected.actions[cue.actionIndex]
    const cold = buffer.order > request.order
    const observed = {
      ...cue,
      turn: action.turn,
      actorId: action.actorId,
      targetId: cue.targetId ?? action.targetId,
      request,
      start,
      buffer,
      cold,
      window,
      requestToStartMs: start.atMs - request.atMs,
    }
    const path = soundPath(trace.engine, cue.assetId)
    const resampledFrames =
      (audioSourceFrames[cue.assetId] * buffer.sampleRate) / PAL_SOUND_SAMPLE_RATE
    if (
      start.assetId !== cue.assetId ||
      buffer.assetId !== cue.assetId ||
      buffer.path !== path ||
      buffer.channels !== 1 ||
      !(buffer.peak > 0) ||
      Math.abs(buffer.frames - resampledFrames) > 1
    )
      fail('business', 'audio-decoded-source', { ...observed, path, resampledFrames })
    if (start.contextState !== 'running') fail('business', 'audio-start-context', observed)
    return observed
  }
  const casualtyCues = new Map()
  if (playerCasualties !== undefined) {
    result.playerCasualties = playerCasualties.flatMap((motion) => {
      const { actionIndex, turn, actorId, targetId, soundKind } = motion
      const cues = audioCues.filter(
        (cue) => cue.actionIndex === actionIndex && cue.kind === soundKind,
      )
      if (
        cues.length !== 1 ||
        audioCues.filter(({ assetId }) => assetId === cues[0].assetId).length !== 1
      ) {
        fail('oracle', 'player-casualty-sound-expectation', { actionIndex, soundKind })
        return []
      }
      const [cue] = cues
      const dead = soundKind === 'player-death'
      const window = dead
        ? { first: motion.knockback, through: motion.recoil }
        : { first: motion.returned, through: motion.finish }
      const identity = { ...cue, turn, actorId, targetId, window }
      const matching = allRequests.filter(({ assetId }) => assetId === cue.assetId)
      if (matching.length !== 1) {
        fail('business', 'player-casualty-sound-count', { ...identity, requests: matching })
        return [{ ...identity, requests: matching }]
      }
      const [request] = matching
      const observed = inspect(cue, request, window)
      casualtyCues.set(cue, observed)
      // CLASSIC queues the death cue between the two recoil draws, and the dying cue after
      // the actual return pose, during action completion (fight.c:5108–5148, 824–850).
      if (request.order <= window.first.order || request.order >= window.through.order)
        fail('business', 'player-casualty-sound-edge', {
          ...identity,
          request,
          start: observed?.start,
          next: motion.next,
        })
      else if (observed) {
        const { start } = observed
        const nextAction = trace.actions?.[actionIndex + 1]
        const draw = dead ? motion.returned : (motion.nextSelection ?? motion.next)
        const startBefore =
          !dead && nextAction?.order < draw.order
            ? { order: nextAction.order, atMs: nextAction.atMs, actorId: nextAction.actorId }
            : draw
        const startThroughMs = request.atMs + BATTLE_FRAME_MS
        if (start.order >= startBefore.order || start.atMs > startThroughMs)
          fail('business', 'player-casualty-sound-start-edge', {
            ...observed,
            startThroughMs,
            startBefore,
          })
      }
      return [observed ?? { ...identity, request }]
    })
  }
  if (magicCasualties !== undefined) {
    result.magicCasualties = magicCasualties.flatMap((motion) => {
      const { actionIndex, soundKind, hit, number, returned, next } = motion
      const cue = audioCues.find(
        (entry) => entry.actionIndex === actionIndex && entry.kind === soundKind,
      )
      if (!cue || audioCues.filter(({ assetId }) => assetId === cue.assetId).length !== 1) {
        fail('oracle', 'magic-casualty-sound-expectation', { actionIndex, soundKind })
        return []
      }
      const matching = allRequests.filter(({ assetId }) => assetId === cue.assetId)
      if (matching.length !== 1) {
        fail('business', 'magic-casualty-sound-count', { ...cue, requests: matching })
        return [{ ...cue, requests: matching }]
      }
      const [request] = matching
      const death = soundKind === 'player-death'
      const edge = death ? hit : returned
      const through = death ? number : next
      const window = { first: edge, through }
      const observed = inspect(cue, request, window)
      casualtyCues.set(cue, observed)
      if (
        !edge ||
        !through ||
        request.order >= through.order ||
        Math.abs(request.atMs - edge.atMs) > BATTLE_FRAME_MS
      )
        fail('business', 'magic-casualty-sound-edge', {
          ...cue,
          request,
          start: observed?.start,
          window,
        })
      else if (
        observed &&
        (observed.start.atMs > request.atMs + BATTLE_FRAME_MS ||
          observed.start.order >= (death ? (returned?.order ?? next.order) : next.order))
      )
        fail('business', 'magic-casualty-sound-start-edge', observed)
      return [observed ?? { ...cue, request, window }]
    })
  }
  let startIndex = 0
  for (let i = 0; i < Math.max(audioCues.length, requests.length); i++) {
    const cue = audioCues[i]
    const request = requests[i]
    if (!cue || !request || request.assetId !== cue.assetId) {
      fail('business', 'audio-cue-sequence', {
        cueIndex: i,
        expected: cue ?? null,
        actual: request ?? null,
      })
      break
    }
    const checkedCasualty = casualtyCues.has(cue)
    const window = checkedCasualty
      ? undefined
      : cueRenderWindow(
          cue,
          expected.actions[cue.actionIndex],
          animations[cue.actionIndex],
          frames,
          deaths,
        )
    const previousCue = audioCues[i - 1]
    if (
      cue.kind === 'enemy-death' &&
      previousCue?.kind === cue.kind &&
      previousCue.actionIndex === cue.actionIndex &&
      previousCue.assetId === cue.assetId
    ) {
      // Each defeated slot requests its sound; the audio hosts suppress simultaneous equal IDs.
      const first = result.cues.at(-1)
      if (
        !window ||
        !first ||
        startsByCue.has(request.cueId) ||
        request.atMs - first.request.atMs > BATTLE_FRAME_MS ||
        Math.abs(request.atMs - window.first.atMs) > BATTLE_FRAME_MS
      )
        fail('business', 'simultaneous-enemy-death-audio', { cue, request, first, window })
      result.cues.push({ ...cue, request, start: null, window })
      continue
    }
    const observed = checkedCasualty ? casualtyCues.get(cue) : inspect(cue, request, window)
    if (!observed) break
    const { start, cold } = observed
    if (starts[startIndex]?.cueId !== request.cueId) {
      fail('business', 'audio-cue-start-order', {
        ...cue,
        request,
        start,
        earlier: starts[startIndex],
      })
      break
    }
    startIndex++
    result.cues.push(observed)
    if (checkedCasualty) continue
    if (!window) {
      fail('integrity', 'audio-cue-render-window-missing', observed)
      continue
    }
    const edgeCue = cue.kind === 'enemy-windup' || cue.kind === 'enemy-death'
    // Audio and paint are compared on the same recorder clock. Cold Game decoding may finish
    // after its cue frame, while a ready buffer must start at the frame that requests it.
    const firstMs = window.first.atMs - BATTLE_FRAME_MS
    const requestThroughMs = (edgeCue ? window.first.atMs : window.through.atMs) + BATTLE_FRAME_MS
    const startThroughMs = (cold ? window.through.atMs : request.atMs) + BATTLE_FRAME_MS
    if (request.atMs < firstMs || request.atMs > requestThroughMs || start.atMs > startThroughMs)
      fail('business', 'audio-cue-render-window', {
        ...observed,
        firstMs,
        requestThroughMs,
        startThroughMs,
      })
  }
  if (expected.throwWindupMs !== undefined) {
    const first = result.cues.find(({ kind }) => kind === 'cast-windup')
    const effect = result.cues.find(({ kind }) => kind === 'spell-effect')
    const elapsed = first && effect && effect.request.atMs - first.request.atMs
    // C waits 8 + 2 gesture frames, then one more frame before the thrown effect.
    if (elapsed === undefined || Math.abs(elapsed - expected.throwWindupMs) > 30)
      fail('business', 'throw-windup-sound-interval', {
        first,
        effect,
        elapsed,
        expected: expected.throwWindupMs,
      })
  }
  return result
}
