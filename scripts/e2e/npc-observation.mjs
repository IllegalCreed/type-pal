import { canonicalPosition } from './coordinate-evidence.mjs'
import { originalSpriteNumber } from './game-pose-semantics.mjs'

const ACTOR_FIELDS = [
  'position',
  'visible',
  'state',
  'facing',
  'frame',
  'sprite',
  'walking',
  'stepFrame',
  'trigger',
  'resume',
  'auto',
  'autoIp',
  'triggerMode',
]
// Recorded sequences are ordered. Only adjacent identical samples may collapse.
export function compactChanges(values) {
  return values.filter(
    (value, index) => index === 0 || JSON.stringify(value) !== JSON.stringify(values[index - 1]),
  )
}
const defined = (values) => values.filter((value) => value !== undefined && value !== null),
  normalizeText = (value) => String(value ?? '').replace(/\s+/gu, ''),
  sign = (value) => (value === 0 ? 0 : value > 0 ? 1 : -1)

export function movementDirections(moves) {
  return compactChanges(moves.map((step) => step.delta.map(sign)))
}

export function actorTransitions(trace, id, onlyScene) {
  return (trace.events ?? [])
    .filter(
      (event) =>
        event.kind === 'actor' &&
        event.id === id &&
        event.state &&
        (!onlyScene || event.scene === onlyScene),
    )
    .sort((a, b) => a.order - b.order)
    .map((event) => ({
      order: event.order,
      atMs: event.atMs,
      scene: event.scene,
      sceneVisit: event.sceneVisit ?? null,
      tick: event.tick ?? null,
      source: event.source,
      before: event.before ?? null,
      state: event.state,
    }))
}

export function movementTransitions(trace, id, onlyScene) {
  return movementsFrom(actorTransitions(trace, id, onlyScene))
}

function movementsFrom(transitions) {
  return transitions.flatMap((event) => {
    // A null before is an observed baseline, including scene restoration. It is
    // not a displacement from an earlier visit's last recorded position.
    const from = canonicalPosition(event.before?.position),
      to = canonicalPosition(event.state.position)
    if (!from || !to || JSON.stringify(from) === JSON.stringify(to)) return []
    return [
      {
        order: event.order,
        atMs: event.atMs,
        scene: event.scene,
        sceneVisit: event.sceneVisit,
        tick: event.tick,
        source: event.source,
        from,
        to,
        delta: [to[0] - from[0], to[1] - from[1]],
      },
    ]
  })
}

function stateTimeline(events) {
  const states = Object.fromEntries(ACTOR_FIELDS.map((field) => [field, []]))
  for (const event of events)
    for (const field of ACTOR_FIELDS) {
      const value =
        field === 'frame' ? (event.state.frameRendered ?? event.state.frame) : event.state[field]
      states[field].push(
        field === 'sprite' && value !== undefined
          ? value === null
            ? 0
            : originalSpriteNumber(value)
          : value,
      )
    }
  return states
}

function movementSummary(movement) {
  const intervals = movement
      .slice(1)
      .map((event, index) => event.atMs - movement[index].atMs)
      .filter((ms) => Number.isFinite(ms) && ms > 0),
    sorted = intervals.slice().sort((a, b) => a - b),
    medianIntervalMs = sorted.length ? sorted[Math.floor(sorted.length / 2)] : null
  return {
    count: movement.length,
    directions: movementDirections(movement),
    intervalsMs: intervals,
    minIntervalMs: intervals.length ? Math.min(...intervals) : null,
    medianIntervalMs,
    burstFraction: intervals.length
      ? intervals.filter((interval) => interval < 20).length / intervals.length
      : 0,
    transitions: movement,
  }
}

function controlSequence(trace) {
  return compactChanges(
    (trace.events ?? [])
      .filter((event) => event.kind === 'control')
      .sort((a, b) => a.order - b.order)
      .map((event) => event.state),
  )
}

function dialogueLines(trace) {
  const lines = [],
    previousByInstance = new Map()
  for (const entry of trace.pages ?? []) {
    const page = entry.page ?? entry
    if (!page) continue
    const value = page.pageText ?? (Array.isArray(page.lines) ? page.lines.join('\n') : '')
    const current = String(value).split('\n').map(normalizeText).filter(Boolean)
    if (!current.length) continue
    const instance =
        page.instance ??
        `${page.dialogueId ?? 'page'}:${page.cueIndex ?? ''}:${page.pageIndex ?? ''}`,
      previous = previousByInstance.get(instance) ?? []
    const grows = previous.every((line, index) => current[index] === line),
      appended = grows ? current.slice(previous.length) : current
    previousByInstance.set(instance, current)
    for (const line of appended) lines.push(line)
  }
  return compactChanges(lines)
}

function snapshotsBefore(trace, targetOrder) {
  const actors = new Map()
  for (const event of (trace.events ?? []).slice().sort((a, b) => a.order - b.order)) {
    if (event.order >= targetOrder) break
    if (event.kind === 'scene') actors.clear()
    if (event.kind === 'actor' && event.state) actors.set(event.id, event.state)
  }
  return actors
}

/** Infer contact from observed party displacement and an adjacent visible NPC. */
export function tracePartyContactEvents(trace) {
  let clusterScene = null,
    clusterAtMs = -Infinity
  return (trace.events ?? [])
    .filter((event) => event.kind === 'actor' && event.id === 'party' && event.state?.position)
    .sort((a, b) => a.order - b.order)
    .flatMap((event) => {
      const from = canonicalPosition(event.before?.position),
        to = canonicalPosition(event.state.position)
      if (!from || !to || JSON.stringify(from) === JSON.stringify(to)) return []
      const delta = [to[0] - from[0], to[1] - from[1]],
        distance = Math.hypot(...delta)
      if (distance > 2.5) return []
      const previousPartyObservations = (trace.events ?? []).filter(
          (candidate) =>
            candidate.kind === 'actor' &&
            candidate.id === 'party' &&
            candidate.state?.position &&
            candidate.order < event.order &&
            candidate.before?.position,
        ),
        previousPartyObservation = previousPartyObservations.at(-1),
        // Walking past an NPC produces the same small displacement. A contact
        // candidate needs a quiet second since the previous party observation,
        // except for repeat pushes within an existing cluster.
        dwellMs = previousPartyObservation ? event.atMs - previousPartyObservation.atMs : Infinity
      const continuesCluster = clusterScene === event.scene && event.atMs - clusterAtMs <= 1000
      if (dwellMs < 1000 && !continuesCluster) return []
      const candidates = [...snapshotsBefore(trace, event.order).entries()]
        .filter(
          ([id, state]) =>
            ['e54', 'e55', 'e56', 'e59', 'e60', 'e61', 'e73', 'e74'].includes(id) &&
            state.visible !== false &&
            state.position,
        )
        .map(([id, state]) => {
          const position = canonicalPosition(state.position)
          return position
            ? { id, position, distance: Math.hypot(position[0] - from[0], position[1] - from[1]) }
            : null
        })
        .filter(Boolean)
        .sort((a, b) => a.distance - b.distance)
      const nearest = candidates[0]
      if (!nearest || nearest.distance > 1.75) return []
      clusterScene = event.scene
      clusterAtMs = event.atMs
      return [
        {
          order: event.order,
          atMs: event.atMs,
          source: event.source,
          npc: nearest.id,
          npcDistance: nearest.distance,
          from,
          to,
          delta,
        },
      ]
    })
}

export function observeNpcState(trace, ids, sceneByActor = {}) {
  const actors = Object.fromEntries(
    ids.map((id) => {
      const onlyScene = sceneByActor[id],
        transitions = actorTransitions(trace, id, onlyScene),
        states = stateTimeline(transitions)
      return [
        id,
        {
          observed: transitions.length > 0,
          transitions,
          fields: Object.fromEntries(
            ACTOR_FIELDS.map((field) => [field, compactChanges(defined(states[field]))]),
          ),
          movement: movementSummary(movementsFrom(transitions)),
        },
      ]
    }),
  )
  return {
    actors,
    control: controlSequence(trace),
    dialogue: dialogueLines(trace),
    partyContacts: tracePartyContactEvents(trace),
  }
}
