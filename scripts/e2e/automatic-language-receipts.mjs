import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import objects from '../../data/extracted/data/event-objects.json' with { type: 'json' }
import original from '../../data/extracted/events/all.json' with { type: 'json' }
import {
  authoredAutomaticLanguage,
  compareAutomaticLanguages,
  sourceAutomaticLanguage,
} from './automatic-language-contract.mjs'
import { canonicalScenes } from './entity-action-contract.mjs'
import { checkLoopControl } from './loop-control-contract.mjs'
import { verifyCommandOrigin } from './script-command-origin.mjs'

// Explicit source/canonical correspondences, not exemptions from any observed field.
// Initial source entries come from the original EventObject table. e88 is installed
// by e87's source 0x24; that actual setter is separately required by gameCycles.
export const AUTOMATIC_LANGUAGE_BINDINGS = Object.freeze([
  ...[85, 86, 87, 89, 90, 91, 92, 93].map((id) => ({
    scene: 's004',
    entity: `e${id}`,
    channel: 'auto',
    behavior: 'default',
  })),
  { scene: 's004', entity: 'e88', channel: 'auto', behavior: 'legacy-001' },
  ...[121, 122].map((id) => ({
    scene: 's005',
    entity: `e${id}`,
    channel: 'auto',
    behavior: 'default',
  })),
])

const PAGE_CYCLE_BINDINGS = [{ scene: 's005', entity: 'e116' }]

export function automaticLanguageGraphs(binding) {
  const commands = original.segments[0].commands,
    installed = commands.filter(
      (command) =>
        command.op === 'raw' &&
        command.opcode === 0x24 &&
        command.operands[0] === 89 &&
        command.operands[1] === 840,
    )
  assert(installed.length, 'dynamic automatic entry has no original setter')
  const selections = [
      {
        actor: 88,
        label: 840,
        behavior: 'legacy-001',
        target: { scene: 's004', entity: 'e88' },
      },
    ],
    id = Number(binding.entity.slice(1)),
    label =
      id === 88 ? 'L_840' : objects.eventObjects.find((object) => object.id === id)?.autoLabel,
    entry = commands.findIndex((command) => command.label === label),
    flow = canonicalScenes[binding.scene]?.entities.find((entity) => entity.id === binding.entity)
      ?.behaviors?.auto?.[binding.behavior]?.flow,
    stage = flow?.stages.find((stage) => stage.id === flow.initial),
    self = { scene: binding.scene, entity: binding.entity },
    inputs = { self: id + 1, selections }
  assert(entry >= 0 && stage, 'automatic language lacks primary entry/canonical initial stage')
  const source = sourceAutomaticLanguage(commands, entry, inputs),
    authored = authoredAutomaticLanguage(stage.body, self, inputs)
  return {
    source,
    authored,
    label,
    stage: stage.id,
    proof: compareAutomaticLanguages(source, authored),
  }
}

function matchesAuthor(author, binding) {
  return (
    author?.kind === 'entity-behavior' &&
    author.scene === binding.scene &&
    author.entity === binding.entity &&
    author.channel === binding.channel &&
    author.behavior === binding.behavior
  )
}

export function verifyBoundAutomaticRuns(trace, bindings, scenes = canonicalScenes) {
  const starts = []
  for (const event of trace.causes) {
    if (event.phase !== 'run-started') continue
    const binding = bindings.find((b) => matchesAuthor(event.author, b))
    if (!binding) continue
    assert.equal(event.stage, binding.stage, 'automatic language run uses an unproved stage')
    starts.push(event)
  }
  const control = checkLoopControl(trace, scenes, { requiredAuthors: bindings })
  assert.equal(control.status, 'proved', `automatic language control: ${control.witness?.rule}`)
  return { starts, control }
}

// Each NPC can issue many calls in the same prefix. Index only the
// source boundaries and actual selection changes, once per binding.
function indexSource(causes) {
  const boundaries = new Map()
  const installations = []
  for (const event of causes) {
    if (event.phase === 'auto-selection-committed') installations.push(event)
    if (event.phase === 'auto-before' || event.phase === 'auto-step')
      boundaries.set(event.order, event)
  }
  return { boundaries, installations }
}

export function verifyBoundSourceCalls(
  trace,
  binding,
  graphs,
  cycles,
  commands = original.segments[0].commands,
) {
  const { boundaries, installations } = indexSource(trace.causes)
  const domain = new Set(graphs.source.nodes.map((node) => node.ip).filter(Number.isInteger)),
    result = []
  for (const call of cycles.filter(
    (call) => call.scene === binding.scene && call.actor === binding.entity,
  )) {
    const before = boundaries.get(call.from),
      after = boundaries.get(call.to)
    assert(
      before?.phase === 'auto-before' &&
        after?.phase === 'auto-step' &&
        before.order < after.order &&
        before.autoCallId === after.autoCallId &&
        [before, after].every(
          (event) =>
            event.engine === 'game' &&
            event.scene === call.scene &&
            event.sceneVisit === call.sceneVisit &&
            `e${event.actor}` === call.actor,
        ) &&
        same(before.before, call.before) &&
        same(after.after, call.after),
      'automatic language source proof is detached from actual call',
    )
    const label = before.poses?.[binding.entity]?.state?.auto
    if (label !== graphs.label) {
      const installed = installations.findLast(
        (event) => event.entity === Number(binding.entity.slice(1)) && event.order < before.order,
      )
      assert(
        label && installed?.label === label && installed.cursor,
        'automatic language source selection lacks actual installation',
      )
      const entry = commands.findIndex((command) => command.label === label),
        target = Number(binding.entity.slice(1))
      assert(entry >= 0, 'automatic language installation has no primary entry')
      assert.equal(
        installed.entry,
        Number(label.slice(2)),
        'automatic language installation entry differs',
      )
      assert.equal(installed.operand, target + 1, 'automatic language installation operand differs')
      assert.deepEqual(
        installed.cursor,
        { ip: entry },
        'automatic language installation cursor differs',
      )
      // A proven different installation is outside THIS source/canonical binding.
      // It keeps the enclosing source-cycle and pose duties; an escaped ip is not one.
      continue
    }
    assert(
      domain.has(call.before.ip) && call.commands.every((ip) => domain.has(ip)),
      'automatic call escapes proved source graph',
    )
    result.push({
      sceneVisit: call.sceneVisit,
      from: call.from,
      to: call.to,
      commands: call.commands,
    })
  }
  return result
}

function immediateWaitOrder(event, trace, handoffs) {
  const matches = (handoffs?.consumed ?? []).filter(
    (receipt) =>
      receipt.runId === event.runId &&
      receipt.occurrence?.id === event.occurrence.id &&
      receipt.scene === event.scene &&
      receipt.sceneVisit === event.sceneVisit &&
      receipt.entity === event.occurrence.self.entity &&
      receipt.kind === 'command' &&
      receipt.durationMs === event.occurrence.command.command.ms &&
      receipt.remainingMs === 0 &&
      receipt.waitId === null &&
      Number.isSafeInteger(receipt.immediateId) &&
      receipt.order > event.order,
  )
  assert.equal(matches.length, 1, 'automatic language wait lacks own verified zero remainder')
  // The handoff supplies the verified remainder, and the recorded event
  // binds its consumption to the same invocation as the actual command.
  const [handoff] = matches
  const consumed = trace.causes.find((receipt) => receipt.order === handoff.order)
  assert(
    consumed?.phase === 'runtime-wait-consumed' && consumed.engine === 'reforge',
    'zero remainder lacks actual consumption',
  )
  verifyCommandOrigin(event, consumed)
  assert.deepEqual(consumed, handoff, 'zero remainder handoff changed the consumption record')
  const completions = trace.causes.filter(
    (receipt) =>
      receipt.phase === 'leaf-completed' &&
      receipt.runId === event.runId &&
      receipt.occurrence?.id === event.occurrence.id &&
      receipt.sceneVisit === event.sceneVisit &&
      receipt.order > consumed.order,
  )
  assert.equal(completions.length, 1, 'zero remainder lacks actual completion')
  verifyCommandOrigin(event, completions[0])
  assert(
    !(trace.worldRenders ?? []).some(
      (draw) => draw.order > consumed.order && draw.order < completions[0].order,
    ),
    'zero remainder bought an unexplained draw',
  )
  return consumed.order
}

export function verifyAutomaticWaitReceipt(event, trace, receipts) {
  const matches = receipts.waits.filter(
    (receipt) => receipt.runId === event.runId && receipt.occurrence === event.occurrence.id,
  )
  assert(matches.length <= 1, 'automatic language wait has multiple receipts')
  const [wait] = matches
  if (!wait) return immediateWaitOrder(event, trace, receipts.handoffs)
  // A restored timer can be shorter than the authored command. Compare
  // the verified remainder with the actual registration, not the script.
  const start = trace.causes.find((receipt) => receipt.order === wait.start)
  assert(
    start?.phase === 'wait-start' &&
      start.engine === 'reforge' &&
      start.order > event.order &&
      Number.isSafeInteger(start.waitId) &&
      start.waitId > 0 &&
      start.waitId === wait.waitId &&
      start.ms === wait.ms,
    'automatic language wait lacks own receipt',
  )
  verifyCommandOrigin(event, start)
  return wait.start
}

export function verifyAutomaticSourceDraws(game, binding, proofs) {
  const draws = game.worldRenders.filter(
    (draw) =>
      draw.scene === binding.scene &&
      draw.order > game.renderScope.afterOrder &&
      draw.order <= game.renderScope.throughOrder,
  )
  const matches = proofs.filter(
    (proof) =>
      proof.id === binding.entity &&
      proof.scene === binding.scene &&
      proof.draws === draws.length &&
      proof.drawBindings?.length === draws.length &&
      proof.first === (proof.drawBindings[0]?.actorOrder ?? null) &&
      proof.last === (proof.drawBindings.at(-1)?.actorOrder ?? null) &&
      draws.every((draw, index) =>
        ['order', 'renderId', 'sceneVisit'].every(
          (key) => draw[key] === proof.drawBindings[index][key],
        ),
      ),
  )
  assert.equal(matches.length, 1, 'automatic language lacks source actual draw proof')
  return draws.map(({ order, renderId, sceneVisit }) => ({ order, renderId, sceneVisit }))
}

export function verifyAutomaticLanguageReceipts(game, reforge, participants, receipts) {
  const participates = ({ scene, entity }) =>
    participants.some((actor) => actor.scene === scene && actor.entity === entity)
  const bindings = AUTOMATIC_LANGUAGE_BINDINGS.filter(participates)
  const pageCycles = PAGE_CYCLE_BINDINGS.filter(participates).map(({ scene, entity }) => {
    const matches = (entry) => entry.scene === scene && entry.entity === entity
    const receipt = receipts.pageCycles?.proved.find(matches)
    const failed = receipts.pageCycles?.declined.find(matches)
    assert(receipt, `${scene}/${entity} page cycle: ${failed?.reason ?? 'no actual proof'}`)
    return receipt
  })
  return {
    ...verifyAutomaticBindings(game, reforge, bindings, receipts, automaticLanguageGraphs),
    pageCycles,
  }
}

function indexRuns(causes) {
  const runs = new Map()
  for (const event of causes) {
    if (!['command', 'leaf-completed'].includes(event.phase)) continue
    if (!runs.has(event.runId)) runs.set(event.runId, { leaves: [], completions: new Map() })
    const run = runs.get(event.runId)
    if (event.phase === 'leaf-completed') run.completions.set(event.occurrence?.id, event)
    else if (event.occurrence?.command?.kind === 'leaf') run.leaves.push(event)
  }
  return runs
}

function stepReceipt(event, receipts) {
  const motion = receipts.motion.find(
    (route) =>
      route.registration.runId === event.runId &&
      route.registration.occurrence.id === event.occurrence.id &&
      route.sceneVisit === event.sceneVisit,
  )
  const drop = receipts.slots.dropped.find(
    (receipt) =>
      receipt.runId === event.runId &&
      receipt.occurrence.id === event.occurrence.id &&
      receipt.sceneVisit === event.sceneVisit,
  )
  const resumed = receipts.motion.resumedOneShots?.find(
    (receipt) =>
      receipt.runId === event.runId &&
      receipt.occurrence === event.occurrence.id &&
      receipt.sceneVisit === event.sceneVisit,
  )
  assert(motion || drop || resumed, 'automatic language step lacks actual motion receipt')
  return motion?.slotId ?? (resumed ? { resumedOneShot: resumed } : 'droppedByAuthority')
}

function linkLeaves(start, binding, run, reforge, receipts) {
  if (!run) return []
  const { leaves, completions } = run
  return leaves.map((event) => {
    const command = event.occurrence.command.command,
      completed = completions.get(event.occurrence.id)
    assert(
      event.sceneVisit === start.sceneVisit && event.scene === binding.scene,
      'automatic language command borrowed another scene visit',
    )
    if (completed)
      assert(
        completed.sceneVisit === event.sceneVisit,
        'automatic language completion borrowed another scene visit',
      )
    let slot = null,
      wait = null
    if (command.kind === 'stepEntity') {
      slot = stepReceipt(event, receipts)
    } else if (command.kind === 'wait') {
      wait = verifyAutomaticWaitReceipt(event, reforge, receipts)
    }
    return {
      command: event.order,
      occurrence: event.occurrence.id,
      completed: completed?.order ?? null,
      slot,
      wait,
    }
  })
}

/** Compose proofs made from this same raw prefix in the formal presentation caller.
 * Static language equality cannot substitute for actual run words, first eligible
 * motion slots, waits, source commits or each world draw. Persistent/ownership effects
 * remain mandatory in the enclosing acceptance, including disabled->use restart.
 */
export function verifyAutomaticBindings(game, reforge, bindings, receipts, graphsForBinding) {
  if (!bindings.length) return { status: 'proved', bindings: [] }
  const graphsByBinding = bindings.map((binding) => ({
      binding,
      graphs: graphsForBinding(binding),
    })),
    { starts: allStarts, control } = verifyBoundAutomaticRuns(
      reforge,
      graphsByBinding.map(({ binding, graphs }) => ({ ...binding, stage: graphs.stage })),
    )
  for (const field of ['motion', 'waits', 'gameCycles', 'gamePresentation'])
    assert(Array.isArray(receipts[field]), `automatic language lacks actual ${field} proof`)
  assert(
    receipts.slots?.slots instanceof Map && receipts.presentation?.draws,
    'automatic language lacks actual slot/draw proof',
  )
  const runsById = indexRuns(reforge.causes)
  const result = []
  for (const { binding, graphs } of graphsByBinding) {
    const sourceCalls = verifyBoundSourceCalls(game, binding, graphs, receipts.gameCycles)
    const starts = allStarts.filter((event) => matchesAuthor(event.author, binding))
    // A different selected behavior is outside this correspondence; its normal
    // caller/pose/execution contracts still apply. No unobserved run gets credit.
    if (!sourceCalls.length && !starts.length) continue
    assert(sourceCalls.length && starts.length, 'automatic language lacks one engine execution')
    const runs = starts.map((start) => {
      const word = control.final.runs.find((run) => run.runId === start.runId)
      assert(word, 'automatic language run lacks canonical control word')
      return {
        runId: start.runId,
        sceneVisit: start.sceneVisit,
        outcome: word.outcome,
        leaves: linkLeaves(start, binding, runsById.get(start.runId), reforge, receipts),
      }
    })
    const draws = reforge.worldRenders.filter(
      (draw) =>
        draw.scene === binding.scene &&
        draw.order > reforge.renderScope.afterOrder &&
        draw.order <= reforge.renderScope.throughOrder,
    )
    for (const draw of draws)
      assert(
        receipts.presentation.draws.some(
          (proof) =>
            proof.order === draw.order &&
            proof.renderId === draw.renderId &&
            proof.actors.includes(binding.entity),
        ),
        'automatic language lacks same-window actual draw proof',
      )
    const gameDraws = verifyAutomaticSourceDraws(game, binding, receipts.gamePresentation)
    result.push({
      ...binding,
      source: graphs.label,
      stage: graphs.stage,
      pairs: graphs.proof.pairs,
      sourceCalls,
      gameDraws,
      runs,
      draws: draws.map(({ order, renderId, sceneVisit }) => ({ order, renderId, sceneVisit })),
    })
  }
  return { status: 'proved', bindings: result }
}
