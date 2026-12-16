import { checkTransitionTrace, requireTrace } from './trace-refinement.mjs'

// ScriptRunner emits these control instructions directly. Even lifecycle
// effects such as wait and loadScene arrive wrapped in a leaf.
const controls = [
  'branch',
  'repeat',
  'loop',
  'breakLoop',
  'continueLoop',
  'finishStep',
  'returnScript',
]

// Coverage assigns each observed instruction to a domain. The surrounding
// NPC comparison checks individual effects and the required story runs.
const groups = {
  persistent: [
    'giveItem',
    'loseItem',
    'giveMoney',
    'playMusic',
    'stopMusic',
    'setActorAppearance',
    'setParty',
    'selectSceneHooks',
    'selectEntityBehavior',
    'selectEntityPage',
    'setEntityTriggerActivation',
    'setEntityState',
    'setEntityPos',
    'setEntityPosRelParty',
  ],
  motion: [
    'animEntity',
    'faceEntityToParty',
    'setActorSprite',
    'setEntityFacing',
    'setEntityFrame',
    'setPartyFacing',
    'moveEntity',
    'moveParty',
    'nudgeEntity',
    'nudgeParty',
    'stepEntity',
    'teleportParty',
    'mountParty',
    'ride',
    'chasePlayer',
  ],
  authority: ['takeEntity', 'releaseEntity'],
  dialogue: ['dialog', 'clearDialog'],
  presentation: ['fade', 'ditherScreen'],
  lifecycle: ['wait', 'loadScene', 'runEntityTrigger', ...controls],
  // Only authored request identity/order: neither hardware audio output nor audible equivalence is claimed.
  'sound-request': ['playSound'],
}
export const COMMAND_DOMAINS = Object.freeze(
  Object.fromEntries(
    Object.entries(groups).flatMap(([domain, kinds]) => kinds.map((kind) => [kind, domain])),
  ),
)
export function commandDomain(command) {
  const leaf = command?.kind === 'leaf'
  const kind = leaf ? command.command?.kind : command?.kind
  requireTrace(
    typeof kind === 'string' &&
      Object.hasOwn(COMMAND_DOMAINS, kind) &&
      (leaf ? !controls.includes(kind) : controls.includes(kind)),
    'unclassified-effect-domain',
    'audited command domain',
    kind,
    'unknown',
  )
  return COMMAND_DOMAINS[kind]
}

/** Actual extra effects cannot disappear just because no finite expected run mentions them. */
export function checkCommandCoverage(trace) {
  const commands = Array.isArray(trace?.causes)
    ? trace.causes
        .filter((event) => event.phase === 'command')
        .map((event) => ({ type: 'command', event }))
    : undefined
  return checkTransitionTrace(
    {
      id: 'actual-command-domain-coverage/v1',
      initial: { domains: {}, commands: 0 },
      transitions: {
        command: (s, { event }) => {
          const domain = commandDomain(event.occurrence?.command)
          s.domains[domain] = (s.domains[domain] ?? 0) + 1
          s.commands++
          return s
        },
      },
      accept: () => {},
    },
    commands,
  )
}
