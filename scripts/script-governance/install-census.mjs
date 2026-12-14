import { tsImport } from 'tsx/esm/api'
import {
  digest,
  indexSource,
  SELF_INSTALL_OPERAND,
  sourceSegment,
  traceInstallEdges,
} from './install-source.mjs'

const { expandAuthorScriptTree } = await tsImport(
  '../../packages/content/src/author-script.ts',
  import.meta.url,
)
const { flowCanComplete } = await tsImport(
  '../../packages/content/src/author-script-core.ts',
  import.meta.url,
)

function visitTaggedValues(value, visit, path = '') {
  if (!value || typeof value !== 'object') return
  if (!Array.isArray(value) && typeof value.kind === 'string') visit(value, path)
  for (const [key, child] of Object.entries(value))
    visitTaggedValues(child, visit, `${path}/${key}`)
}

function initialStage({ flow }) {
  return flow?.kind === 'stages'
    ? flow.stages?.find((stage) => stage.id === flow.initial)
    : undefined
}

function hasEntityTarget({ target }, { scene, entity }) {
  return target?.scene === scene && target.entity === entity
}

function authoredFingerprintTokens(body, identity, owner) {
  const tokens = []
  visitTaggedValues(body, (command) => {
    if (command.kind === 'dialog') {
      for (const row of command.cue?.rows ?? []) {
        const match = /^dlg\.(\d+)$/.exec(row.text)
        if (match) tokens.push(`dialog:${match[1]}`)
      }
    } else if (command.kind === 'giveItem')
      tokens.push(`item:${command.itemId}:${command.count ?? 1}`)
    else if (command.kind === 'setEntityFrame' && hasEntityTarget(command, identity))
      tokens.push(`frame:${owner}:${command.frame}`)
    else if (command.kind === 'loadScene') tokens.push(`scene:${command.scene}`)
  })
  return tokens
}

function canonicalIndex(scenes, items) {
  const entities = new Map()
  const selectors = []
  for (const scene of scenes) {
    for (const entity of scene.entities ?? []) {
      const key = `${scene.id}/${entity.id}`
      if (entities.has(key)) throw new Error(`Duplicate canonical identity: ${key}`)
      entities.set(key, {
        authored: entity,
        expanded: expandAuthorScriptTree(entity, key, {
          items,
          self: { scene: scene.id, entity: entity.id },
        }),
      })
    }
    // Recipes cannot select other schemes. Keep selection locations in the author tree,
    // because expanding a reward changes later executable command indices.
    visitTaggedValues(scene, (command, path) => {
      if (command.kind === 'selectEntityBehavior')
        selectors.push({
          scene: scene.id,
          path,
          target: command.target,
          channel: command.channel,
          selection: command.selection,
        })
    })
  }
  return { entities, selectors }
}

const sameTokens = (left, right) =>
  left.length === right.length && left.every((value, index) => value === right[index])

function classifyBinding({ edge, owner, source, canonical, competingTargets, protectedScenes }) {
  const identity = source.entities.get(owner)
  if (!identity) return { owner, status: 'unknown', reason: 'source-identity-not-found' }
  const entity = canonical.entities.get(`${identity.scene}/${identity.entity}`)
  if (!entity)
    return { owner, ...identity, status: 'unknown', reason: 'canonical-identity-not-found' }
  const first = sourceSegment(source.commands, edge.target, owner)
  const base = { owner, ...identity, source: first }
  if (protectedScenes.has(identity.scene)) {
    return {
      ...base,
      status: 'author-protected',
      reason: '001-005-author-content-no-automatic-verdict',
    }
  }
  const channelBehaviors = entity.expanded.behaviors?.[edge.channel] ?? {}
  if (!first.tokens.length || first.terminal.kind === 'nonlinear' || first.unknownOpcodes.length) {
    return {
      ...base,
      status: 'unknown',
      reason: !first.tokens.length ? 'no-distinctive-body-evidence' : 'nonlinear-or-unknown-source',
    }
  }
  const matches = Object.entries(channelBehaviors).filter(([, behavior]) =>
    sameTokens(
      first.tokens,
      authoredFingerprintTokens(initialStage(behavior)?.body, identity, owner),
    ),
  )
  const competitors = [...competingTargets].filter(
    (target) =>
      target !== edge.target &&
      sameTokens(first.tokens, sourceSegment(source.commands, target, owner).tokens),
  )
  if (matches.length !== 1 || competitors.length) {
    return {
      ...base,
      status: matches.length > 1 || competitors.length ? 'multicontext' : 'unknown',
      reason: competitors.length
        ? 'source-target-body-collision'
        : matches.length > 1
          ? 'canonical-body-collision'
          : 'author-body-different-or-unmapped',
      candidates: matches.map(([id]) => id),
      competingSourceEntries: competitors,
    }
  }
  const [behaviorId, behavior] = matches[0]
  const authoredBehaviors = entity.authored.behaviors[edge.channel]
  const callers = canonical.selectors.filter(
    (selector) =>
      hasEntityTarget(selector, identity) &&
      selector.channel === edge.channel &&
      selector.selection?.kind === 'use' &&
      selector.selection.value === behaviorId,
  )
  const result = {
    ...base,
    behavior: behaviorId,
    behaviorHash: digest(authoredBehaviors[behaviorId]),
    mapping: 'unique-owner-channel-initial-body-and-unique-source-target',
    canonicalCallers: callers.map(({ scene, path }) => ({ scene, path })),
    status: 'mapped',
    reason: 'continuation-not-reviewed',
  }
  return addContinuationFindings({
    binding: result,
    edge,
    sourceCommands: source.commands,
    flow: behavior.flow,
    channelBehaviors,
    authoredBehaviors,
  })
}

function addContinuationFindings({
  binding,
  edge,
  sourceCommands,
  flow,
  channelBehaviors,
  authoredBehaviors,
}) {
  const { source: first, owner, behavior: behaviorId } = binding
  const successor = first.terminal.successor
  if (successor === undefined || successor === edge.target)
    return { ...binding, reason: 'no-different-source-successor' }
  const next = sourceSegment(sourceCommands, successor, owner)
  const result = { ...binding, successor: next }
  const initial = initialStage({ flow })
  const sourceHandoff = first.addresses.some((address) => {
    const command = sourceCommands[address]
    return (
      command.op === 'raw' &&
      command.opcode === edge.opcode &&
      [owner + 1, SELF_INSTALL_OPERAND].includes(command.operands[0]) &&
      command.operands[1] === successor
    )
  })
  const selectsOwnBinding = (command) =>
    command.kind === 'selectEntityBehavior' &&
    hasEntityTarget(command, result) &&
    command.channel === edge.channel
  const directHandoffs = (initial?.body ?? []).filter(
    (command) =>
      selectsOwnBinding(command) &&
      command.selection?.kind === 'use' &&
      command.selection.value !== behaviorId,
  )
  if (
    sourceHandoff &&
    directHandoffs.length === 1 &&
    next.tokens.length &&
    next.terminal.kind !== 'nonlinear'
  ) {
    const handoffBehavior = directHandoffs[0].selection.value
    const targetBehavior = channelBehaviors[handoffBehavior]
    if (
      targetBehavior &&
      sameTokens(
        next.tokens,
        authoredFingerprintTokens(initialStage(targetBehavior)?.body, result, owner),
      )
    ) {
      return {
        ...result,
        reviewType: 'selection-handoff',
        reason: 'explicit-successor-handoff-content-present-cursor-unverified',
        handoffBehavior,
        handoffBehaviorHash: digest(authoredBehaviors[handoffBehavior]),
      }
    }
  }
  let rewritesOwnBinding = false
  visitTaggedValues(initial?.body, (command) => {
    if (selectsOwnBinding(command)) rewritesOwnBinding = true
  })
  const repeatsReward =
    first.tokens.some((token) => token.startsWith('item:')) &&
    flow.kind === 'stages' &&
    flow.stages.length === 1 &&
    initial?.next === undefined &&
    !flowCanComplete(flow) &&
    !rewritesOwnBinding
  if (repeatsReward) {
    result.risk = 'repeat-reward-candidate'
    result.reason = 'source-advances-but-current-single-stage-repeats-reward'
  }
  const allTokens = authoredFingerprintTokens(flow, result, owner)
  const novel = next.tokens.filter((token) => !first.tokens.includes(token))
  result.missingSuccessorTokens = novel.filter((token) => !allTokens.includes(token))
  if (result.missingSuccessorTokens.length) {
    result.risk = repeatsReward
      ? 'repeat-reward-and-missing-successor'
      : 'missing-successor-candidate'
    result.reason = 'successor-distinctive-content-absent-from-installed-behavior'
  } else if (novel.length) {
    result.reason = 'successor-content-present-cursor-not-proven'
  }
  // Presence anywhere is never "already-fixed". Those dispositions require reviewed runtime
  // evidence and exact content hashes in a separate ledger; this scanner cannot assign them.
  return result
}

export function buildCensus({
  events,
  sourceScenes,
  canonicalScenes,
  canonicalItems = [],
  externalTables = [],
  protectedSceneIds = ['s000', 's001', 's002', 's003', 's004', 's005'],
}) {
  const source = indexSource(events, sourceScenes, externalTables)
  const resolved = traceInstallEdges(source)
  const canonical = canonicalIndex(canonicalScenes, canonicalItems)
  const protectedScenes = new Set(protectedSceneIds)
  const ownerEntries = new Map()
  for (const edge of resolved) {
    if (edge.effect !== 'install') continue
    for (const owner of edge.owners) {
      const key = `${owner}:${edge.channel}`
      if (!ownerEntries.has(key)) ownerEntries.set(key, new Set())
      ownerEntries.get(key).add(edge.target)
    }
  }
  const edges = resolved.map((edge) => {
    if (edge.effect !== 'install') return { ...edge, status: edge.effect, bindings: [] }
    const bindings = edge.owners.map((owner) =>
      classifyBinding({
        edge,
        owner,
        source,
        canonical,
        competingTargets: ownerEntries.get(`${owner}:${edge.channel}`) ?? new Set(),
        protectedScenes,
      }),
    )
    const status =
      edge.unknownSelfContext || !bindings.length
        ? 'unknown'
        : bindings.length > 1
          ? 'multicontext'
          : bindings[0].status
    return { ...edge, status, bindings }
  })
  const count = (key) =>
    Object.fromEntries(
      [...new Set(edges.map((edge) => edge[key]))]
        .sort()
        .map((value) => [value, edges.filter((edge) => edge[key] === value).length]),
    )
  const candidates = edges.flatMap((edge) =>
    edge.bindings
      .filter((binding) => binding.risk)
      .map((binding) => ({
        address: edge.address,
        target: edge.target,
        channel: edge.channel,
        edgeStatus: edge.status,
        ...binding,
      })),
  )
  candidates.sort(
    (a, b) =>
      Number(b.risk.startsWith('repeat')) - Number(a.risk.startsWith('repeat')) ||
      a.address - b.address,
  )
  return {
    reportVersion: 1,
    scope:
      'Read-only full raw 0x24/0x25 instruction-edge census; fingerprints and structural reachability are not defect or gameplay proofs.',
    inputHashes: {
      events: digest(events),
      sourceScenes: digest(sourceScenes),
      canonicalScenes: digest(canonicalScenes),
      externalTables: digest(externalTables),
    },
    totals: {
      sourceCommands: source.commands.length,
      sourceScenes: sourceScenes.length,
      sourceEntities: source.entities.size,
      staticRoots: source.roots.length,
      canonicalScenes: canonicalScenes.length,
      rawEdges: edges.length,
      byChannel: count('channel'),
      byEffect: count('effect'),
      byStatus: count('status'),
      byReachability: count('rootReachability'),
      selfEdges: edges.filter((edge) => edge.operand === SELF_INSTALL_OPERAND).length,
      uniqueNonzeroBindings: new Set(
        edges
          .filter((edge) => edge.effect === 'install')
          .map((edge) => `${edge.channel}:${edge.operand}:${edge.target}`),
      ).size,
      riskCandidates: candidates.length,
      handoffReviewCases: edges
        .flatMap((edge) => edge.bindings)
        .filter((binding) => binding.reviewType === 'selection-handoff').length,
      provenMissing: 0,
      alreadyFixed: 0,
    },
    topRiskCandidates: candidates.slice(0, 10),
    edges,
  }
}
