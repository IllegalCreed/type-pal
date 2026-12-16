import { isDeepStrictEqual as same } from 'node:util'
import { checkTransitionTrace, requireTrace } from './trace-refinement.mjs'

// Identity only in the authority domain. These still have motion/persistent/presentation duties.
const authorityIdentity = new Set([
  'animEntity',
  'clearDialog',
  'dialog',
  'faceEntityToParty',
  'giveMoney',
  'giveItem',
  'loseItem',
  'playMusic',
  'stopMusic',
  'playSound',
  'wait',
  'fade',
  'ditherScreen',
  'setActorSprite',
  'setActorAppearance',
  'setParty',
  'setPartyFacing',
  'setEntityFacing',
  'setEntityFrame',
  'setEntityPos',
  'setEntityPosRelParty',
  'selectEntityBehavior',
  'selectEntityPage',
  'selectSceneHooks',
  'setEntityTriggerActivation',
])

// Entity ids are authored keys. A released id can also name an Object property.
function own(table, id) {
  return Object.hasOwn(table, id) ? table[id] : undefined
}

function withAuthority(authority, actor, owner) {
  if (owner !== null) return { ...authority, [actor]: owner }
  const remaining = { ...authority }
  delete remaining[actor]
  return remaining
}

/** Expected ownership is separate from the actual mutation fold below. Child runs and
 * scene replacement are verified by their invocation/session contracts, not guessed releases. */
export function authoredOwnership(command, start) {
  const before = start.lifecycle?.authority
  requireTrace(before, 'authority-command-input', 'actual authority snapshot', before, 'unknown')
  const expected = new Map()
  if (
    authorityIdentity.has(command.kind) ||
    ['loadScene', 'runEntityTrigger'].includes(command.kind)
  )
    return {}
  const detach = (parent) => {
    for (const [id, owner] of Object.entries(before))
      if (owner.kind === 'mount' && owner.parent === parent) expected.set(id, null)
  }
  if (['teleportParty', 'moveParty', 'nudgeParty'].includes(command.kind)) {
    if (before.party?.kind === 'mount') detach(before.party.parent)
    expected.set('party', { kind: 'script' })
    return Object.fromEntries(expected)
  }
  if (command.kind === 'releaseEntity' && !command.target) {
    for (const id of Object.keys(before)) expected.set(id, null)
    return Object.fromEntries(expected)
  }
  const target = command.kind === 'chasePlayer' ? start.occurrence.self : command.target
  if (
    [
      'takeEntity',
      'releaseEntity',
      'moveEntity',
      'stepEntity',
      'nudgeEntity',
      'chasePlayer',
      'mountParty',
      'ride',
      'setEntityState',
    ].includes(command.kind)
  ) {
    requireTrace(
      target?.scene && target?.entity,
      'authority-target',
      'entity address',
      target,
      'unknown',
    )
    if (target.scene !== start.scene) return {}
    const id = target.entity
    if (command.kind === 'releaseEntity') expected.set(id, null)
    else if (command.kind === 'setEntityState') {
      if (command.state <= 0) detach(id)
    } else if (command.kind === 'mountParty' || command.kind === 'ride') {
      requireTrace(
        start.poses?.[id]?.state?.visible === true,
        'mount-target-evidence',
        'visible carrier',
        start.poses?.[id],
        'unknown',
      )
      if (
        command.kind === 'mountParty' ||
        before.party?.kind !== 'mount' ||
        before.party.parent !== id
      ) {
        expected.set('party', {
          kind: 'mount',
          parent: id,
          dx: command.dx ?? 0,
          dy: command.dy ?? 0,
        })
        for (const rider of command.riders ?? []) {
          requireTrace(
            start.poses?.[rider.target.entity]?.state?.visible === true,
            'mount-rider-evidence',
            'visible rider',
            rider,
            'unknown',
          )
          expected.set(rider.target.entity, {
            kind: 'mount',
            parent: id,
            dx: rider.dx ?? 0,
            dy: rider.dy ?? 0,
          })
        }
      }
      if (command.kind === 'ride') expected.set(id, { kind: 'script' })
    } else expected.set(id, { kind: 'script' })
    return Object.fromEntries(expected)
  }
  requireTrace(
    false,
    'unclassified-authority-command',
    'audited authority effect',
    command,
    'unknown',
  )
}

export function checkAuthoredOwnership(trace) {
  const causes = [...(trace.initialCauses ?? []), ...(trace.causes ?? [])].sort(
    (a, b) => a.order - b.order,
  )
  const interactiveLeaf = (event) =>
    event.phase === 'command' &&
    event.occurrence?.timing === 'interactive' &&
    event.occurrence.command?.kind === 'leaf'
  const commands = (trace.causes ?? []).filter(interactiveLeaf)
  const contenders = causes.filter(interactiveLeaf)
  const boundaries = new Map()
  for (const event of causes) {
    if (!['command', 'stage-settled', 'run-ended'].includes(event.phase)) continue
    if (!boundaries.has(event.runId)) boundaries.set(event.runId, [])
    boundaries.get(event.runId).push(event)
  }
  const nextBoundary = (start) =>
    boundaries.get(start.runId)?.find((event) => event.order > start.order)
  return checkTransitionTrace(
    {
      id: 'authored-ownership/v1',
      initial: { commands: 0, witnesses: [] },
      transitions: {
        command: (state, { start }) => {
          const c = start.occurrence.command.command,
            expected = authoredOwnership(c, start)
          state.commands++
          if (!Object.keys(expected).length && !(c.kind === 'releaseEntity' && !c.target))
            return state
          const end = nextBoundary(start)
          requireTrace(
            end?.lifecycle?.authority,
            'authority-own-deadline',
            'next own command/settlement snapshot',
            end,
            'unknown',
          )
          requireTrace(
            end.sceneVisit === start.sceneVisit,
            'authority-same-visit',
            start.sceneVisit,
            end.sceneVisit,
            'unknown',
          )
          if (c.kind === 'releaseEntity' && !c.target)
            requireTrace(
              Object.keys(end.lifecycle.authority).length === 0,
              'authored-release-all',
              {},
              end.lifecycle.authority,
            )
          for (const [actor, owner] of Object.entries(expected)) {
            const competing = contenders.find(
              (e) =>
                e.runId !== start.runId &&
                e.order < end.order &&
                e.sceneVisit === start.sceneVisit &&
                (nextBoundary(e)?.order ?? Infinity) > start.order &&
                Object.hasOwn(authoredOwnership(e.occurrence.command.command, e), actor),
            )
            requireTrace(
              !competing,
              'authority-competing-command',
              'unambiguous own effect',
              competing?.order,
              'unknown',
            )
            requireTrace(
              same(own(end.lifecycle.authority, actor) ?? null, owner),
              'authored-ownership-deadline',
              { actor, owner, command: start.order, deadline: end.order },
              own(end.lifecycle.authority, actor) ?? null,
            )
            state.witnesses.push({ actor, owner, command: start.order, deadline: end.order })
          }
          return state
        },
      },
      accept: (s) =>
        requireTrace(
          s.commands > 0,
          'authority-command-coverage',
          'actual commands',
          s.commands,
          'unknown',
        ),
    },
    commands.map((start) => ({ type: 'command', start })),
  )
}

function sameLiveActivation(owner, actual) {
  return (
    owner &&
    actual &&
    !owner.aborted &&
    !owner.ended &&
    !actual.aborted &&
    actual.entity === owner.entity &&
    actual.epoch === owner.epoch &&
    actual.sceneSession === owner.sceneSession
  )
}

function observeSession(state, event) {
  const snapshot = event.lifecycle
  requireTrace(
    snapshot?.authority &&
      snapshot?.epochs &&
      Array.isArray(snapshot.activations) &&
      Array.isArray(snapshot.restored),
    'actual-lifecycle-snapshot',
    'authority/epochs/activations/restored',
    snapshot,
    'unknown',
  )
  const epoch = Number(snapshot.sceneSession?.split(':').at(-1))
  requireTrace(
    Number.isSafeInteger(epoch) && epoch > 0,
    'scene-session-identity',
    'positive session epoch',
    snapshot.sceneSession,
    'unknown',
  )
  if (state.sessionEpoch === null)
    state.sessionEpoch = event.phase === 'session-invalidated' ? epoch - 1 : epoch
  if (event.phase === 'session-invalidated') {
    requireTrace(
      event.epoch === state.sessionEpoch + 1 && epoch === event.epoch,
      'session-invalidation',
      state.sessionEpoch + 1,
      { receipt: event.epoch, snapshot: epoch },
    )
    state.sessionEpoch = event.epoch
  }
  requireTrace(
    epoch === state.sessionEpoch,
    'session-transition-observed',
    state.sessionEpoch,
    epoch,
  )
  state.lastActivations = snapshot.activations
}

function observeAuthority(state, event) {
  const snapshot = event.lifecycle
  if (state.authority === null) {
    state.authority = structuredClone(snapshot.authority)
    state.epochs = structuredClone(snapshot.epochs)
    if (event.phase === 'authority-changed') {
      state.authority = withAuthority(state.authority, event.actor, event.before)
      state.epochs = { ...state.epochs, [event.actor]: event.epochBefore }
    }
  }
  if (event.phase === 'authority-changed') {
    requireTrace(
      event.source === 'motion-runtime-coordinator',
      'authority-producer',
      'motion-runtime-coordinator',
      event.source,
      'unknown',
    )
    const before = own(state.authority, event.actor) ?? null
    const epoch = own(state.epochs, event.actor) ?? 0
    requireTrace(same(before, event.before), 'authority-before', before, event.before)
    requireTrace(
      event.epochBefore === epoch && event.epochAfter === event.epochBefore + 1,
      'authority-epoch',
      { before: epoch, after: epoch + 1 },
      { before: event.epochBefore, after: event.epochAfter },
    )
    state.authority = withAuthority(state.authority, event.actor, event.after)
    state.epochs = { ...state.epochs, [event.actor]: event.epochAfter }
    state.commits++
  }
  if (
    ['command', 'run-started', 'run-ended', 'stage-settled', 'authority-changed'].includes(
      event.phase,
    )
  ) {
    requireTrace(
      same(state.authority, snapshot.authority) && same(state.epochs, snapshot.epochs),
      'authority-mutations-complete',
      { authority: state.authority, epochs: state.epochs },
      { authority: snapshot.authority, epochs: snapshot.epochs },
    )
  }
}

function observeActivation(state, event) {
  // A snapshot can confirm an active runner but cannot replace its start record.
  const snapshot = event.lifecycle
  if (event.phase === 'auto-started') {
    requireTrace(
      Number.isSafeInteger(event.activationId) && !state.activations[event.activationId],
      'fresh-activation',
      'new signal identity',
      event.activationId,
    )
    const actual = snapshot.activations.find(
      (activation) => activation.activityId === event.activationId,
    )
    requireTrace(
      actual &&
        !actual.aborted &&
        actual.entity === event.entity &&
        actual.epoch === event.epoch &&
        actual.sceneSession === event.sceneSession,
      'activation-registration',
      { entity: event.entity, epoch: event.epoch, sceneSession: event.sceneSession },
      actual,
    )
    state.activations = {
      ...state.activations,
      [event.activationId]: {
        entity: event.entity,
        epoch: event.epoch,
        sceneSession: event.sceneSession,
        aborted: false,
        ended: false,
      },
    }
  }
  if (['auto-aborted', 'auto-error', 'auto-ended'].includes(event.phase)) {
    const activation = state.activations[event.activationId]
    requireTrace(
      activation &&
        !activation.ended &&
        activation.entity === event.entity &&
        activation.epoch === event.epoch &&
        activation.sceneSession === event.sceneSession,
      'activation-lifetime',
      'observed live activation',
      event,
      'unknown',
    )
    if (event.phase === 'auto-aborted') {
      requireTrace(!activation.aborted, 'single-abort', false, activation.aborted)
      state.activations = {
        ...state.activations,
        [event.activationId]: { ...activation, aborted: true },
      }
    }
    if (event.phase === 'auto-ended') {
      requireTrace(
        activation.aborted === event.aborted,
        'abort-observed',
        event.aborted,
        activation.aborted,
      )
      requireTrace(
        !event.error || event.error.aborted,
        'automatic-completed-without-error',
        null,
        event.error,
      )
      state.activations = {
        ...state.activations,
        [event.activationId]: { ...activation, ended: true },
      }
    }
  }
}

function observeGate(state, event) {
  if (event.phase === 'gate-wait') {
    requireTrace(
      Number.isSafeInteger(event.gateId) && !state.gates[event.gateId],
      'fresh-gate',
      'new waiter',
      event.gateId,
    )
    state.gates = {
      ...state.gates,
      [event.gateId]: {
        activity: event.signalActivityId,
        run: event.runId,
        occurrence: event.occurrence,
        order: event.order,
        settled: false,
      },
    }
  }
  if (['gate-ready', 'gate-rejected'].includes(event.phase)) {
    const gate = state.gates[event.gateId]
    requireTrace(
      gate &&
        !gate.settled &&
        gate.activity === event.signalActivityId &&
        gate.run === event.runId &&
        same(gate.occurrence, event.occurrence),
      'gate-settlement-owner',
      'same pending waiter and registered owner',
      event,
    )
    state.gates = { ...state.gates, [event.gateId]: { ...gate, settled: true } }
  }
}

function checkDispatch(state, event) {
  const snapshot = event.lifecycle
  state.commands++
  const occurrence = event.occurrence
  if (occurrence?.timing === 'auto') {
    const activation = state.activations[event.activityId],
      actual = snapshot.activations.find((x) => x.activityId === event.activityId)
    requireTrace(
      sameLiveActivation(activation, actual) &&
        activation.entity === occurrence.self?.entity &&
        activation.sceneSession === snapshot.sceneSession,
      'live-automatic-owner',
      'live activation in current scene session',
      { owner: activation, actual, self: occurrence.self, sceneSession: snapshot.sceneSession },
      'unknown',
    )
    requireTrace(
      occurrence.self.scene === event.scene && snapshot.scene === event.scene,
      'automatic-scene',
      event.scene,
      { self: occurrence.self, actual: snapshot.scene },
    )
    requireTrace(
      own(snapshot.authority, occurrence.self.entity)?.kind !== 'script',
      'taken-owner-cannot-dispatch',
      'not script-owned',
      own(snapshot.authority, occurrence.self.entity),
    )
  }
  for (const gate of Object.values(state.gates))
    requireTrace(
      gate.settled || gate.run !== event.runId || gate.occurrence?.id === occurrence?.id,
      'gate-before-next-command',
      'settled waiter',
      { gate, command: event.order },
    )
}

function checkActivationBoundary(state) {
  requireTrace(
    state.commands > 0,
    'lifecycle-evidence',
    'observed commands',
    state.commands,
    'unknown',
  )
  for (const [id, activation] of Object.entries(state.activations)) {
    const actual = state.lastActivations.find((x) => x.activityId === Number(id))
    requireTrace(
      activation.ended ? !actual : sameLiveActivation(activation, actual),
      'activation-end-observed',
      'ended or still live at the boundary',
      { id, recorded: activation, actual },
      'unknown',
    )
  }
  for (const activation of state.lastActivations)
    requireTrace(
      state.activations[activation.activityId] && !state.activations[activation.activityId].ended,
      'activation-start-observed',
      'observed live activation',
      activation,
      'unknown',
    )
}

/** Validate executed mutations and actual activation/gate lifetimes, not command names.
 * Open background work at a story boundary is legal; completion is not fabricated there.
 * The actor's authority map is checkpointed independently by the real host snapshot.
 */
export function checkAutomaticLifecycle(trace) {
  const records = [...(trace.initialCauses ?? []), ...(trace.causes ?? [])]
    .filter((event) => event.engine === 'reforge')
    // Cache input and candidate action preparation precede live scene commit.
    // Their source identities are checked by restore/action contracts; any old
    // lifecycle attached there is not a new observation of the active session.
    .filter(
      (event) =>
        !['runtime-loaded', 'action-preparing'].includes(event.phase) &&
        !(event.phase === 'action-track' && event.origin?.kind === 'restored'),
    )
    .sort((a, b) => a.order - b.order)
  return checkTransitionTrace(
    {
      id: 'automatic-lifecycle/v1',
      initial: {
        authority: null,
        epochs: null,
        activations: {},
        gates: {},
        commits: 0,
        commands: 0,
        sessionEpoch: null,
        lastActivations: [],
      },
      // Lifecycle records can share their read-only evidence. Copy a state map
      // only before changing it so a rejected transition still reports its pre-state.
      copyState: (state) => ({ ...state }),
      transitions: {
        cause(state, event) {
          observeSession(state, event)
          observeAuthority(state, event)
          observeActivation(state, event)
          observeGate(state, event)
          if (event.phase === 'command') checkDispatch(state, event)
          return state
        },
      },
      accept: checkActivationBoundary,
    },
    records.map((e) => ({ ...e, type: 'cause' })),
  )
}
