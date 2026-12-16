import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import original from '../../data/extracted/events/all.json' with { type: 'json' }
import {
  authoredAutomaticLanguage,
  compareAutomaticLanguages,
  sourceAutomaticLanguage,
} from './automatic-language-contract.mjs'
import { verifyAutomaticBindings } from './automatic-language-receipts.mjs'
import { verifyAmbientGift } from './captured-ambient-gift.mjs'
import { canonicalScenes } from './entity-action-contract.mjs'
import { readMealPredecessor } from './meal-contract.mjs'
import {
  actorTransitions,
  canonicalPosition,
  compareNpcStateTraces,
} from './npc-transition-contract.mjs'
import { storyProofPrefix } from './story-presentation-intent.mjs'

const binding = { scene: 's003', entity: 'e62', channel: 'auto', behavior: 'default' },
  leaf = (event) => event.occurrence?.command?.command

/** Real predecessor bytes and independently reread raw; no reported pass flag
 * substitutes for the current ancestor's actual cycle/take/draw contracts. */
export async function readCapturedAmbientAncestors(reports, readTrace, frameCounts) {
  const predecessors = await Promise.all(
    reports.map((report, index) =>
      readMealPredecessor(report.predecessor.report, ['game', 'reforge'][index]),
    ),
  )
  for (const [index, predecessor] of predecessors.entries())
    assert.equal(
      predecessor.sha256,
      reports[index].predecessor.sha256,
      'ambient ancestor saved bytes differ from actual loaded predecessor',
    )
  const evidence = await Promise.all(
      predecessors.map((predecessor) => readTrace(predecessor.reportPath)),
    ),
    comparison = compareNpcStateTraces(evidence[0].trace, evidence[1].trace, '003', {
      rawGame: evidence[0].rawTrace,
      rawReforge: evidence[1].rawTrace,
      frameCounts,
    })
  assert.deepEqual(comparison.findings, [], 'ambient ancestor actual comparison failed')
  assert.equal(
    comparison.kitchenTiming.status,
    'passed',
    'ambient ancestor actual cycle/take/draw failed',
  )
  return { predecessors, evidence }
}

function ambientLanguage() {
  const stage = canonicalScenes.s003.entities
      .find((entity) => entity.id === 'e62')
      .behaviors.auto.default.flow.stages.find((stage) => stage.id === 'initial'),
    [birth, loop] = stage.body
  assert.equal(stage.body.length, 2, 'ambient birth/cycle shape changed')
  assert.deepEqual(birth, { kind: 'wait', ms: 200 }, 'ambient birth delay changed')
  assert.equal(loop.kind, 'loop')
  assert.equal(loop.mode, 'forever')
  const source = sourceAutomaticLanguage(original.segments[0].commands, 735, { self: 63 }),
    authored = authoredAutomaticLanguage([loop], { scene: 's003', entity: 'e62' })
  return {
    source,
    authored,
    label: 'L_734',
    stage: stage.id,
    loopIndex: stage.body.indexOf(loop),
    loopBody: loop.body,
    proof: compareAutomaticLanguages(source, authored),
  }
}

function savedAmbientOrigin(ancestors, reforge) {
  for (const predecessor of ancestors.predecessors) {
    assert.deepEqual(
      predecessor.payload,
      JSON.parse(predecessor.bytes),
      'ambient payload detached from actual saved bytes',
    )
    assert.equal(
      createHash('sha256').update(predecessor.bytes).digest('hex'),
      predecessor.sha256,
      'ambient saved byte hash differs',
    )
  }
  const [savedGame, savedReforge] = ancestors.predecessors.map((p) => p.payload),
    cached = savedReforge.sceneRuntime.s003
  const loaded = reforge.causes.filter((e) => e.phase === 'runtime-loaded' && e.scene === 's003')
  assert.equal(loaded.length, 1, 'ambient lacks unique real saved runtime load')
  assert.deepEqual(
    loaded[0].saved.entities.e62,
    cached.entities.e62,
    'ambient restored pose differs from saved bytes',
  )
  assert.deepEqual(
    loaded[0].saved.automatic.e62,
    cached.automatic.e62,
    'ambient restored cursor/wait differs from saved bytes',
  )
  return {
    gameWorld: savedGame,
    cached,
    snapshotId: loaded[0].snapshotId,
    previous: ancestors.evidence.map((e) => storyProofPrefix(e.trace, e.rawTrace)),
    receipts: ancestors.evidence.map((e, index) => ({
      engine: ['game', 'reforge'][index],
      reportSha256: e.reportSha256,
      traceSha256: e.traceSha256,
      saveSha256: ancestors.predecessors[index].sha256,
    })),
  }
}

function continuousAmbientOrigin(ancestors, reforge, handoffs) {
  const { game, reforge: history } = ancestors.continuousHistory
  const { previous } = history
  const projection = handoffs.projections.find(
    (event) => event.scene === 's003' && event.order > reforge.renderScope.afterOrder,
  )
  const origin = handoffs.snapshots.find((event) => event.snapshotId === projection?.snapshotId)
  const captured = previous.raw.causes.find(
    (event) =>
      event.phase === 'runtime-captured' && event.chapterCauseOrder === origin?.chapterCauseOrder,
  )
  assert(
    origin?.phase === 'runtime-captured' &&
      origin.order < 0 &&
      origin.scene === 's003' &&
      captured &&
      previous.trace.causes.some((event) => event.chapterCauseOrder === captured.chapterCauseOrder),
    'ambient projection lacks its real 003 runtime capture',
  )
  const stores = previous.trace.causes.filter(
    (event) =>
      event.phase === 'runtime-stored' &&
      event.destination === 'cache' &&
      event.scene === 's003' &&
      event.snapshotId === origin.snapshotId &&
      event.chapterCauseOrder > origin.chapterCauseOrder,
  )
  assert.equal(stores.length, 1, 'ambient lacks its unique 003 cache commit')
  assert.deepEqual(stores[0].saved, origin.saved, 'ambient 003 cache changed after capture')
  assert(projection.poses.includes('e62'), 'ambient projection lacks its actual entity pose')
  const hasWait = origin.saved.automatic.e62.wait !== undefined
  assert.equal(
    projection.waits.includes('e62'),
    hasWait,
    'ambient projection changed its saved wait',
  )
  let settled
  if (!hasWait) {
    const candidates = ancestors.comparison.kitchenTiming.automaticWaits.filter(
      ({ actor, exitGate }) =>
        actor === 'e62' &&
        exitGate &&
        exitGate.order < captured.order &&
        captured.order < exitGate.rejected,
    )
    assert.equal(
      candidates.length,
      1,
      'untimed ambient 003 origin lacks its verified departure wait',
    )
    const nativeOrder = (order) => {
      const event = previous.raw.causes.find((row) => row.order === order)
      const recorded = history.causes[event?.chapterCauseOrder]
      assert(
        recorded && recorded.chapterCauseOrder === event.chapterCauseOrder,
        'untimed ambient 003 event is detached from the chapter order',
      )
      return recorded
    }
    const [verified] = candidates
    const registration = nativeOrder(verified.start)
    settled = {
      start: registration.order,
      waitId: registration.waitId,
      end: nativeOrder(verified.end).order,
      next: nativeOrder(verified.next).order,
    }
  }
  const source = game.previous.trace.causes.findLast(
    (event) => event.phase === 'auto-before' && event.scene === 's003' && event.actor === 62,
  )
  assert(source?.runId, 'ambient 003 lacks a live Game cursor owner')
  return {
    gameWorld: game.previous.report.world,
    gameRunId: source.runId,
    cached: origin.saved,
    snapshotId: projection.snapshotId,
    projection,
    origin,
    settled,
    previous: [game.previous, previous].map((stage) => storyProofPrefix(stage.trace, stage.raw)),
    receipts: [game.previous, previous].map(({ report, artifacts }) => ({
      engine: report.engine,
      reportSha256: artifacts.report.sha256,
      traceSha256: artifacts.trace.sha256,
      ...(report.engine === 'reforge' && {
        captured: origin.chapterCauseOrder,
        stored: stores[0].chapterCauseOrder,
        snapshotId: origin.snapshotId,
      }),
    })),
  }
}

/** A retained cursor between leaves must have completed its previous hold in the outgoing visit. */
function proveUntimedAmbientRevisit(causes, timer, resumed, projection, origin, graph) {
  assert.deepEqual(
    origin.waits?.e62,
    { value: null, origin: null },
    'untimed ambient revisit lacks captured proof that no timer remained',
  )
  assert(!projection.waits.includes('e62'), 'untimed ambient revisit projected an unexpected wait')
  const find = (order) => causes.find((row) => row.order === order)
  const registration = find(timer?.start)
  const deadline = find(timer?.end)
  const ended = find(timer?.next)
  const ownWait = (row) =>
    row.runId === registration?.runId &&
    row.occurrence?.id === registration?.occurrence?.id &&
    row.scene === binding.scene &&
    row.sceneVisit === origin.sceneVisit &&
    row.occurrence?.timing === 'auto' &&
    row.occurrence.self?.entity === binding.entity
  const commands = causes.filter((row) => row.phase === 'command' && ownWait(row))
  const completions = causes.filter((row) => row.phase === 'leaf-completed' && ownWait(row))
  assert(
    commands.length === 1 && completions.length === 1,
    'untimed ambient source wait lacks unique command and completion',
  )
  const [command] = commands
  const [completion] = completions
  assert(
    command &&
      leaf(command)?.kind === 'wait' &&
      registration?.phase === 'wait-start' &&
      deadline?.phase === 'wait-end' &&
      deadline.reason === 'deadline' &&
      timer.waitId === deadline.waitId &&
      registration.waitId === deadline.waitId &&
      ownWait(deadline) &&
      completion?.phase === 'leaf-completed' &&
      completion.source === 'script-runner-core' &&
      command.order < registration.order &&
      registration.order < deadline.order &&
      deadline.order < completion.order &&
      completion.order < origin.order &&
      ended?.phase === 'run-ended' &&
      ended.runId === registration.runId &&
      ended.aborted === true,
    'untimed ambient revisit lacks its preceding settled native timer and leaf',
  )
  const path = command.occurrence.path
  const index = path.at(-1)
  const loopPath = [graph.stage, graph.loopIndex, 'body']
  assert.deepEqual(path.slice(0, -1), loopPath, 'untimed ambient departure used a different loop')
  assert(Number.isSafeInteger(index) && graph.loopBody[index]?.kind === 'wait')
  const next = (index + 1) % graph.loopBody.length
  assert.deepEqual(
    resumed.resume.frames,
    [{ index: graph.loopIndex, control: { kind: 'loop', phase: 'body' } }, { index: next }],
    'untimed ambient revisit did not resume the next canonical leaf',
  )
  const firstCommand = causes.find(
    (row) =>
      row.phase === 'command' &&
      row.runId === resumed.runId &&
      row.occurrence?.command?.kind === 'leaf',
  )
  assert.deepEqual(
    firstCommand?.occurrence.path,
    [...loopPath, next],
    'untimed ambient revisit did not actually execute the next leaf',
  )
  const ownGate = (row) =>
    ownWait(row) &&
    row.activityId === command.activityId &&
    row.runnerId === command.runnerId &&
    row.signalActivityId === command.activityId
  const gates = causes.filter(
    (row) =>
      row.phase === 'gate-wait' &&
      ownGate(row) &&
      completion.order < row.order &&
      row.order < origin.order,
  )
  assert.equal(
    gates.length,
    1,
    'untimed ambient departure lacks its actual pending continuation gate',
  )
  const [gate] = gates
  assert(Number.isSafeInteger(gate.gateId))
  const settlement = causes.filter(
    (row) => ['gate-ready', 'gate-rejected'].includes(row.phase) && row.gateId === gate.gateId,
  )
  assert.equal(settlement.length, 1, 'untimed ambient continuation gate lost unique settlement')
  const [aborted] = settlement
  assert(
    ownGate(aborted) &&
      aborted.phase === 'gate-rejected' &&
      aborted.aborted === true &&
      origin.order < aborted.order &&
      aborted.order < ended.order &&
      ended.order < resumed.order,
    'untimed ambient continuation escaped source-scene cancellation',
  )
  return {
    captured: origin.order,
    previousWait: deadline.order,
    gate: gate.order,
    resumed: resumed.order,
    firstCommand: firstCommand.order,
    restoredWait: null,
  }
}

function verifyAncestorPose(inherited) {
  const { cached } = inherited,
    [g, r] = inherited.previous,
    npc = inherited.gameWorld.gs.allEventObjects.find((e) => e.id === 62),
    previousGame = actorTransitions(g, 'e62', 's003').at(-1).state,
    previousReforge = actorTransitions(r, 'e62', 's003').at(-1).state
  assert.deepEqual(
    npc && {
      position: [npc.x, npc.y],
      facing: npc.facing,
      frame: npc.scriptedFrame,
      auto: npc.autoLabel,
      ip: npc.autoCursor.ip,
    },
    {
      position: previousGame.position,
      facing: previousGame.facing,
      frame: previousGame.localFrame ?? previousGame.frame,
      auto: previousGame.auto,
      ip: previousGame.autoIp,
    },
    'ambient saved Game pose/cursor loses its actual ancestor',
  )
  assert.equal(
    cached.entities.e62.fixedFrame,
    previousReforge.frameDebug.override,
    'ambient saved fixed frame loses its actual ancestor',
  )
  assert.equal(
    cached.entities.e62.motion.explicitAnimation,
    previousReforge.frameDebug.explicit,
    'ambient saved explicit frame loses its actual ancestor',
  )
  assert.equal(cached.entities.e62.facing, previousReforge.facing)

  return npc
}

function verifyAmbientEntry(reforge, inherited, history, start, graph) {
  const { cached, snapshotId } = inherited
  if (inherited.projection)
    assert(
      inherited.projection.sceneVisit === start.sceneVisit &&
        inherited.projection.endOrder < start.order,
      'ambient activation lacks its own preceding 004 projection',
    )
  assert.deepEqual(
    start.resume,
    cached.automatic.e62.cursor.resume,
    'ambient resumed a different saved word',
  )
  const consumed = reforge.causes.filter(
    (e) => e.phase === 'runtime-wait-consumed' && e.runId === start.runId && e.origin !== null,
  )
  const capturedWait = cached.automatic.e62.wait
  let untimedEntry
  if (capturedWait === undefined) {
    assert.equal(consumed.length, 0, 'untimed ambient entry consumed a borrowed wait')
    assert(inherited.settled, 'untimed ambient entry lacks the verified 003 source gate')
    untimedEntry = proveUntimedAmbientRevisit(
      [...history.reforge.causes, ...reforge.causes],
      inherited.settled,
      start,
      inherited.projection,
      inherited.origin,
      graph,
    )
  } else {
    assert.equal(consumed.length, 1, 'ambient needs its unique real saved wait consumption')
    assert.deepEqual(
      consumed[0].origin && [consumed[0].origin.snapshotId, consumed[0].origin.entity],
      [snapshotId, 'e62'],
      'ambient consumed a different captured timer',
    )
    for (const field of ['kind', 'durationMs', 'remainingMs'])
      assert.equal(consumed[0][field], capturedWait[field], `ambient saved wait ${field} differs`)
  }

  return { restoredWait: consumed[0]?.order ?? null, ...(untimedEntry ? { untimedEntry } : {}) }
}

function verifyAmbientRevisits(reforge, { handoffs, waits }, runs, start, graph) {
  const visits = []
  for (const [index, run] of runs.slice(1).entries()) {
    const previous = runs[index]
    const resumed = reforge.causes.find((e) => e.phase === 'run-started' && e.runId === run.runId),
      projection = handoffs.projections.find(
        (e) => e.scene === 's003' && e.sceneVisit === run.sceneVisit && e.endOrder < resumed.order,
      ),
      origin = handoffs.snapshots.find((e) => e.snapshotId === projection?.snapshotId)
    assert(
      origin?.phase === 'runtime-captured' &&
        origin.scene === binding.scene &&
        origin.sceneVisit === previous.sceneVisit &&
        origin.sceneVisit !== run.sceneVisit,
      'ambient revisit lacks its own captured ancestor',
    )
    assert(
      origin.order > start.order &&
        origin.order < projection.order &&
        projection.endOrder < resumed.order,
      'ambient revisit borrows an earlier snapshot',
    )
    assert.deepEqual(
      resumed.resume,
      origin.saved.automatic.e62.cursor.resume,
      'ambient revisit resumes a different captured word',
    )
    assert.equal(
      resumed.poses.e62.state.frameDebug.override,
      origin.saved.entities.e62.fixedFrame,
      'ambient revisit loses its own captured pose',
    )
    const restored = reforge.causes.filter(
      (e) => e.phase === 'runtime-wait-consumed' && e.runId === run.runId && e.origin !== null,
    )
    const wait = origin.saved.automatic.e62.wait
    if (wait === undefined) {
      assert.deepEqual(
        restored.map(({ order }) => order),
        [],
        'untimed ambient revisit consumed a borrowed wait',
      )
      const prior = previous.leaves.at(-1)
      const timer = waits.find(
        (row) =>
          row.runId === previous.runId &&
          row.occurrence === prior?.occurrence &&
          row.start === prior?.wait,
      )
      visits.push(
        proveUntimedAmbientRevisit(reforge.causes, timer, resumed, projection, origin, graph),
      )
      continue
    }
    assert.equal(restored.length, 1, 'ambient revisit lacks unique own captured wait')
    const [actualWait] = restored
    assert(
      projection.waits.includes('e62') &&
        actualWait.scene === binding.scene &&
        actualWait.sceneVisit === run.sceneVisit &&
        actualWait.order > resumed.order &&
        actualWait.origin?.snapshotId === origin.snapshotId &&
        actualWait.origin.entity === 'e62',
      'ambient revisit consumed another snapshot or visit',
    )
    for (const field of ['kind', 'durationMs', 'remainingMs'])
      assert.equal(actualWait[field], wait[field], 'ambient revisit loses its own captured wait')
    visits.push({ captured: origin.order, resumed: resumed.order, restoredWait: actualWait.order })
  }

  return visits
}

function verifyActivationSeeds(game, start, npc, { gameRunId, cached }) {
  const firstGame = game.causes.find(
      (e) => e.phase === 'auto-before' && e.actor === 62 && e.scene === 's003',
    ),
    firstReforge = start.poses.e62.state
  assert.deepEqual(
    firstGame.before,
    {
      ip: npc.autoCursor.ip,
      idle: npc.autoCursor.idleFrameCount ?? 0,
      frame: npc.scriptedFrame,
      facing: npc.facing,
      position: [npc.x, npc.y],
      layout: npc.nSpriteFrames,
      autoFrames: npc.nSpriteFramesAuto,
    },
    'ambient actual Game seed differs from saved ancestor',
  )
  if (gameRunId)
    assert.equal(firstGame.runId, gameRunId, 'ambient Game changed active cursor owner')
  for (const event of game.causes.filter((e) => e.phase === 'auto-before' && e.actor === 62))
    assert.equal(
      event.runId,
      firstGame.runId,
      'ambient source revisit lost its actual cursor identity',
    )
  assert.equal(
    firstReforge.frameDebug.override,
    cached.entities.e62.fixedFrame,
    'ambient actual Reforge seed differs from saved ancestor',
  )
  assert.equal(firstReforge.frameDebug.explicit, cached.entities.e62.motion.explicitAnimation)
  assert.equal(firstReforge.frameDebug.gait, null)
  assert.equal(firstReforge.frameDebug.action, null)
  assert.equal(firstReforge.frameDebug.authority, 'world')
  assert.deepEqual(
    canonicalPosition(firstGame.before.position),
    canonicalPosition(firstReforge.position),
  )
}
/** A stationary cycle and its real antecedent before the verified gift trigger. */
export function verifyCapturedAmbientCycle(game, reforge, receipts, ancestors) {
  assert(ancestors, 'ambient cycle lacks real predecessor evidence')
  if (ancestors.continuousHistory) {
    assert.equal(
      ancestors.comparison?.kitchenTiming?.status,
      'passed',
      'ambient 003 timing unproved',
    )
    assert.deepEqual(ancestors.comparison.findings, [], 'ambient 003 comparison unresolved')
  }
  const inherited = ancestors.continuousHistory
    ? continuousAmbientOrigin(ancestors, reforge, receipts.handoffs)
    : savedAmbientOrigin(ancestors, reforge)
  const npc = verifyAncestorPose(inherited)
  const graph = ambientLanguage()
  const actual = verifyAutomaticBindings(game, reforge, [binding], receipts, () => graph)
    .bindings[0]
  assert(actual?.runs.length, 'ambient lacks actual restored automatic runs')
  const start = reforge.causes.find(
    (e) => e.phase === 'run-started' && e.runId === actual.runs[0].runId,
  )

  const entry = verifyAmbientEntry(reforge, inherited, ancestors.continuousHistory, start, graph)
  const visits = verifyAmbientRevisits(reforge, receipts, actual.runs, start, graph)
  verifyActivationSeeds(game, start, npc, inherited)
  const gift = verifyAmbientGift(
    game,
    reforge,
    actual.runs,
    inherited.cached.entities.e62.fixedFrame,
  )
  return {
    scene: 's003',
    entity: 'e62',
    sourceCycle: gift.sourceCycle,
    ancestral: inherited.receipts,
    ...entry,
    revisitReceipts: visits,
    sourceSetter: gift.sourceSetter,
    authoredSetter: gift.authoredSetter,
    gameDraws: actual.gameDraws.length,
    reforgeDraws: actual.draws.length,
  }
}
