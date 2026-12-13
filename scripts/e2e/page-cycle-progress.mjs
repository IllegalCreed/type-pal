import assert from 'node:assert/strict'
import objects from '../../data/extracted/data/event-objects.json' with { type: 'json' }
import original from '../../data/extracted/events/all.json' with { type: 'json' }
import sprites from '../../projects/pal/content/sprites.json' with { type: 'json' }
import { assertBoatRouteTerminal } from './boat-terminal-contract.mjs'
import { canonicalPosition } from './coordinate-evidence.mjs'
import { canonicalScenes } from './entity-action-contract.mjs'
import { verifyGameAutoBatches, verifyGameAutoCycles } from './game-auto-contract.mjs'
import { originalSpriteNumber } from './game-pose-semantics.mjs'
import { scopeNpcStoryTrace } from './npc-story-scope.mjs'
import { proveReforgeEventCull } from './reforge-viewport-evidence.mjs'

const commands = original.segments[0].commands
const directions = ['down', 'left', 'up', 'right']
const leaf = (event) => event.occurrence?.command?.command

/** A finite, self-only static frame loop. No movement, branching, entry/exit,
 * cross-target effects or unknown instructions can obtain this certificate.
 * The first eligible/reset tick supplies the 100ms initial idle interval.
 */
function sourcePageSteps(meta) {
  const entry = commands.findIndex((command) => command.label === meta.autoLabel)
  assert(entry >= 0 && meta.nSpriteFrames === 0 && meta.direction === 0)
  const steps = [{ frame: meta.currentFrameNum, durationMs: 100 }],
    domain = new Set()
  for (let ip = entry; ip < entry + 256; ip++) {
    const command = commands[ip]
    assert(command, 'page cycle source instruction missing')
    domain.add(ip)
    if (command.op === 'end') {
      assert(command.reset && command.resetTo === entry && !command.idleFrames)
      assert(steps.length > 1, 'page cycle lacks changing frames')
      assert.equal(steps.at(-1).frame, steps[0].frame, 'page cycle does not close its seed')
      return { entry, domain, steps }
    }
    assert.equal(command.op, 'raw', 'page cycle source control unsupported')
    const [a, b, c] = command.operands
    assert.equal(b, 0)
    assert.equal(c, 0)
    if (command.opcode === 9) steps.at(-1).durationMs += Math.max(1, a) * 100
    else {
      assert.equal(command.opcode, 20, 'page cycle is not a self frame/wait loop')
      assert(Number.isSafeInteger(a) && a >= 0)
      steps.push({ frame: a, durationMs: 100 })
    }
  }
  assert.fail('page cycle exceeds finite source budget')
}

function savedPagePhase(actor, meta, source) {
  assert(!actor || actor.autoLabel === meta.autoLabel, 'page cycle saved a foreign source label')
  return {
    ip: actor?.autoCursor?.ip ?? source.entry,
    frame: actor?.scriptedFrame ?? meta.currentFrameNum,
    idle: actor?.autoCursor?.idleFrameCount ?? 0,
  }
}

function materializedSaveOrigin(trace, seed, meta, source) {
  const restored = trace.gameRestores?.findLast((event) => event.order < seed.order)
  const actor = restored?.payload.gs.allEventObjects.find((entry) => entry.id === meta.id)
  return { phase: savedPagePhase(actor, meta, source), saveOrder: restored?.order ?? null }
}

function verifySourcePageExecution(
  trace,
  proof,
  { scene, id, visit, source, meta, seed, draws },
  origin,
) {
  assert.equal(seed.source, 'commit:scene-materialized')
  assert.equal(seed.state.auto, meta.autoLabel)
  const { ip, frame, idle } = origin.phase
  assert(source.domain.has(ip), 'page cycle starts outside its source loop')
  assert.equal(seed.state.autoIp, ip, 'page cycle materialized the wrong source cursor')
  assert.equal(seed.state.frame, frame, 'page cycle materialized the wrong source frame')
  const sameVisit = (event) => event.scene === scene && event.sceneVisit === visit
  const calls = proof.gameCycles.filter((event) => sameVisit(event) && event.actor === id)
  const dispatched = trace.causes.filter(
    (event) => sameVisit(event) && event.phase === 'auto-before' && event.actor === meta.id,
  )
  assert.deepEqual(
    calls.map((call) => call.from),
    dispatched.map((call) => call.order),
    'page cycle lost a source invocation',
  )
  let expected = { ip, frame, idle }
  for (const [index, call] of calls.entries()) {
    const { before, after } = call
    assert(
      source.domain.has(after.ip) && call.commands.every((value) => source.domain.has(value)),
      'page cycle escaped its source loop',
    )
    assert.equal(dispatched[index].poses?.[id]?.state?.auto, meta.autoLabel)
    assert.deepEqual(
      { ip: before.ip, frame: before.frame, idle: before.idle },
      expected,
      'page cycle lost its source phase',
    )
    expected = { ip: after.ip, frame: after.frame, idle: after.idle }
  }
  assert(
    !trace.causes.some(
      (event) =>
        sameVisit(event) && event.phase === 'auto-selection-committed' && event.entity === meta.id,
    ),
    'page cycle has another source writer',
  )
  for (const draw of draws) {
    const phase = calls.findLast((call) => call.to < draw.order)?.after.frame ?? frame
    if (draw.drawStatus === 'drawn')
      assert.equal(draw.frame, phase, 'page cycle source draw has the wrong frame')
  }
  return {
    entry: ip,
    initialFrame: frame,
    initialIdle: idle,
    saveOrder: origin.saveOrder,
    calls: calls.length,
    through: calls.at(-1)?.to ?? null,
    terminal: expected,
    ...(origin.predecessor && { predecessor: origin.predecessor }),
  }
}

/** Consume the previous actual visit before accepting a materialized cursor on re-entry. */
function sourcePageOrigin(trace, context, { renders, states }) {
  const { scene, id, meta, source, seed } = context
  const initial = materializedSaveOrigin(trace, seed, meta, source)
  const history = trace.precedingRuntime
  if (initial.saveOrder !== null || !history) return initial
  const { previous, document, address, causes } = history
  const { report, raw } = previous
  assert(
    report.engine === 'game' &&
      report.status === 'passed' &&
      report.last?.document === document &&
      report.last?.address === address &&
      causes.at(-1)?.chapterCauseOrder + 1 === trace.causes[0]?.chapterCauseOrder,
    'page cycle predecessor belongs to another native document or interval',
  )
  const actor = report.world?.gs?.allEventObjects.find((entry) => entry.id === meta.id)
  assert(actor, 'page cycle lacks the preceding native event object')
  const phase = savedPagePhase(actor, meta, source)
  const ready = raw.events.findLast(
    (row) => row.kind === 'scene-lifecycle' && row.phase === 'ready' && row.scene === scene,
  )
  if (!ready) {
    assert.deepEqual(phase, initial.phase, 'page cycle lacks the previous visited source')
    return initial
  }
  const lastCause = raw.causes.at(-1)
  assert(
    report.causalRange?.last === lastCause?.chapterCauseOrder &&
      causes.some(
        (row) =>
          row.chapterCauseOrder === lastCause.chapterCauseOrder && row.atMs === lastCause.atMs,
      ),
    'page cycle predecessor lost its original causal boundary',
  )
  const leave = raw.events.find(
    (row) => row.kind === 'scene' && ready.order < row.order && row.scene !== scene,
  )
  assert(
    leave && leave.order < report.storyScope?.end?.afterOrder && leave.atMs < seed.atMs,
    'page cycle preceding scene did not leave before the source re-entry',
  )
  const before = states(raw, id, scene).findLast(
    (row) => row.sceneVisit === ready.sceneVisit && row.order < ready.order,
  )
  assert(before, 'page cycle preceding visit lacks materialization')
  const visit = scopeNpcStoryTrace(raw, {
    start: { afterOrder: ready.order },
    end: { afterOrder: leave.order - 1 },
  })
  const draws = renders(visit, id, scene)
  assert.deepEqual(
    draws.map(({ renderId }) => renderId),
    raw.worldRenders
      .filter((draw) => ready.order < draw.order && draw.order < leave.order)
      .map(({ renderId }) => renderId),
    'page cycle preceding visit lost an actual draw',
  )
  assert(draws.length, 'page cycle preceding visit did not draw')
  const gameCycles = verifyGameAutoCycles(raw, [{ scene, entity: id }], verifyGameAutoBatches(raw))
  const witness = verifySourcePageExecution(
    { ...raw, causes: raw.causes.filter(({ order }) => order < leave.order) },
    { gameCycles: gameCycles.filter(({ to }) => to < leave.order) },
    { ...context, seed: before, visit: ready.sceneVisit, draws },
    materializedSaveOrigin(raw, before, meta, source),
  )
  assert(
    witness.calls > 0 && witness.through < leave.order,
    'page cycle preceding visit did not run',
  )
  assert.deepEqual(
    phase,
    witness.terminal,
    'page cycle previous snapshot lost the last source phase',
  )
  assert(
    [
      ...raw.causes.filter((row) => row.order >= leave.order),
      ...trace.causes.filter((row) => row.order < seed.order),
    ].every((row) => row.actor !== meta.id && row.entity !== meta.id),
    'page cycle has an off-scene writer before re-entry',
  )
  return {
    phase,
    saveOrder: null,
    predecessor: {
      fragment: report.fragment,
      visit: ready.sceneVisit,
      ready: ready.order,
      leave: leave.order,
      terminalCall: witness.through,
      calls: witness.calls,
      draws: draws.length,
    },
  }
}

/** The dock page keeps its clock when the same entity becomes the carrier.
 * Admit only the already proved ride footpoints and actual boarding authority.
 */
function pageVoyage(trace, proof, engine, scene, id, visit) {
  if (scene !== 's005' || id !== 'e116') return null
  const events = trace.causes.filter((event) => event.scene === scene && event.sceneVisit === visit)
  if (engine === 'game') {
    const firstRide = events.find((event) => event.phase === 'command' && event.ip === 1516)
    if (!firstRide) return null
    const voyage = assertBoatRouteTerminal(trace, 'game', {
      startOrder: firstRide.order - 1,
      endOrder: trace.renderScope.throughOrder,
    })
    return { runId: firstRide.runId, positions: voyage.steps }
  }
  const run = events.find(
    (event) =>
      event.phase === 'run-started' &&
      event.author?.kind === 'entity-behavior' &&
      event.author.entity === id &&
      event.author.channel === 'trigger' &&
      event.author.behavior === 'legacy-001',
  )
  if (!run) return null
  const routes = proof.motion.filter(
    (route) =>
      route.scene === scene &&
      route.sceneVisit === visit &&
      route.actor === id &&
      route.registration.runId === run.runId &&
      leaf(route.registration)?.kind === 'ride',
  )
  assert(routes.length, 'dock carrier lacks independently checked ride positions')
  const first = routes[0].registration
  const firstRide = events.find(
    (event) =>
      event.phase === 'command' &&
      event.runId === run.runId &&
      event.occurrence?.id === first.occurrence.id,
  )
  assert(firstRide, 'dock carrier lacks the physical ride command')
  const claim = events.find(
    (event) =>
      event.phase === 'authority-changed' &&
      event.actor === id &&
      event.after?.kind === 'script' &&
      event.before === null &&
      event.order > firstRide.order &&
      event.order < first.order,
  )
  assert(
    claim && claim.clock?.frameId === firstRide.clock?.frameId,
    'dock carrier lacks its boarding authority',
  )
  const release = events.find(
    (event) =>
      event.phase === 'authority-changed' &&
      event.actor === id &&
      event.after === null &&
      event.order > routes.at(-1).end,
  )
  assert(release, 'dock carrier did not release boarding authority')
  const positions = routes.flatMap((route) =>
    route.commits.map((commit) => ({
      order: commit.order,
      position: canonicalPosition(commit.to),
    })),
  )
  assert(positions.length, 'dock carrier lacks independently checked ride positions')
  return { runId: run.runId, positions, claim: firstRide.order, release: release.order }
}

function verifyPageCycle(game, reforge, scene, id, proof, { renders, states }) {
  const entity = canonicalScenes[scene].entities.find((entry) => entry.id === id),
    meta = objects.eventObjects.find((entry) => `e${entry.id}` === id),
    sprite = entity && sprites.find((entry) => entry.id === entity.sprite),
    page = entity?.pages?.[0],
    binding = page?.animation,
    action = binding && sprite?.poses?.[binding.action]
  assert(entity && meta && sprite && page && binding && action, 'page cycle definition unsupported')
  const source = sourcePageSteps(meta)
  assert.equal(entity.pages.length, 1, 'page cycle has unproved page transitions')
  assert.equal(page.id, entity.initialPage)
  assert(!entity.behaviors?.auto, 'page cycle also has a behavior writer')
  assert.equal(sprite.layout.kind, 'static')
  assert.equal(originalSpriteNumber(entity.sprite), meta.spriteNum)
  assert.equal(binding.sprite, entity.sprite)
  assert.equal(binding.loop, true)
  assert.equal(binding.startAtMs ?? 0, 0)
  assert.equal(action.loopFrom, 0)
  assert.deepEqual(action.steps, source.steps, 'page cycle source/action steps differ')
  const gameDraws = renders(game, id, scene),
    reforgeDraws = renders(reforge, id, scene)
  let sourceExecution
  const voyageMovements = {}
  for (const [index, trace] of [game, reforge].entries()) {
    const draws = [gameDraws, reforgeDraws][index],
      coverage = [proof.gamePresentation, proof.presentation.actors][index].find(
        (actor) => actor.id === id,
      ),
      visits = [...new Set(draws.map((draw) => draw.sceneVisit))],
      visit = visits[0],
      observations = states(trace, id, scene).filter((event) => event.sceneVisit === visit),
      ready = trace.events.find(
        (event) =>
          event.kind === 'scene-lifecycle' &&
          event.phase === 'ready' &&
          event.scene === scene &&
          event.sceneVisit === visit &&
          event.order < draws[0].order,
      ),
      seed = ready && observations.findLast((event) => event.order < ready.order),
      expected = {
        position: canonicalPosition([meta.x, meta.y]),
        facing: directions[meta.direction],
        visible: true,
        state: meta.sState,
        sprite: meta.spriteNum,
      }
    assert(draws.length && visits.length === 1, 'page cycle needs a complete single visit')
    assert.equal(coverage?.draws, draws.length, 'page cycle draw coverage incomplete')
    assert(ready && seed, 'page cycle initial state lacks real ready commit and latest observation')
    assert.deepEqual([entity.pos.col, entity.pos.row], expected.position)
    assert.equal(entity.facing ?? 'down', expected.facing)
    const engine = index === 0 ? 'game' : 'reforge'
    const voyage = pageVoyage(trace, proof, engine, scene, id, visit)
    if (voyage) voyageMovements[engine] = voyage.positions.map((step) => step.order)
    const boarding = (event) => voyage?.claim < event.order && event.order < voyage.release
    for (const event of observations) {
      assert.deepEqual(
        {
          position: canonicalPosition(event.state.position),
          facing: event.state.facing,
          visible: event.state.visible,
          state: event.state.state,
          sprite: event.state.sprite,
        },
        {
          ...expected,
          position:
            voyage?.positions.findLast((step) => step.order <= event.order)?.position ??
            expected.position,
        },
        'page cycle changed non-frame state',
      )
      if (index === 1) {
        const debug = event.state.frameDebug
        assert(
          debug &&
            (debug.authority === 'world' || (boarding(event) && debug.authority === 'script')),
          'page cycle has an unrelated authority writer',
        )
        for (const field of ['override', 'gait', 'explicit']) assert.equal(debug[field], null)
      }
    }
    const world = trace.worldRenders.filter(
      (event) => event.scene === scene && event.sceneVisit === visit && event.order > ready.order,
    )
    assert.deepEqual(
      draws.map(({ renderId }) => renderId),
      world.map(({ renderId }) => renderId),
      'page cycle omitted or duplicated a world draw',
    )
    for (const event of trace.causes.filter(
      (event) => event.scene === scene && event.sceneVisit === visit && event.order > ready.order,
    )) {
      if (event.phase === 'authority-changed' && event.actor === id)
        assert(
          voyage && (boarding(event) || [voyage.claim, voyage.release].includes(event.order)),
          'page cycle has an unrelated authority change',
        )
      if (event.phase !== 'command') continue
      if (index === 0 && event.actor === meta.id) {
        assert.deepEqual(event.command, commands[event.ip])
        assert(
          (source.domain.has(event.ip) && event.channel === 'auto') ||
            (voyage && event.runId === voyage.runId && event.channel === 'trigger'),
          'page cycle has a foreground source writer',
        )
      } else if (index === 1) {
        const command = leaf(event),
          addressed = [command?.target, ...(command?.riders ?? []).map((rider) => rider.target)]
        const editsPagePose =
          ['setEntityFrame', 'setEntityFacing', 'animEntity', 'selectEntityPage'].includes(
            command?.kind,
          ) &&
          !(
            command.target?.scene &&
            command.target?.entity &&
            (command.target.scene !== scene || command.target.entity !== id)
          )
        const enablesBoarding =
          voyage &&
          event.order < voyage.claim &&
          event.occurrence?.self?.entity === 'e123' &&
          (command?.kind === 'setEntityTriggerActivation' ||
            (command?.kind === 'selectEntityBehavior' &&
              command.channel === 'trigger' &&
              command.selection?.kind === 'use' &&
              command.selection.value === 'legacy-001'))
        assert(
          (!addressed.some((target) => target?.scene === scene && target.entity === id) &&
            event.occurrence?.self?.entity !== id) ||
            enablesBoarding ||
            (voyage && event.runId === voyage.runId && !editsPagePose),
          'page cycle has an authored script writer',
        )
      }
    }
    if (index === 0) {
      const context = { scene, id, visit, source, meta, seed, draws }
      sourceExecution = verifySourcePageExecution(
        trace,
        proof,
        context,
        sourcePageOrigin(trace, context, { renders, states }),
      )
      continue
    }
    const installation = trace.causes.findLast(
        (event) =>
          event.phase === 'action-installed' &&
          event.scene === scene &&
          event.sceneVisit === visit &&
          event.order < draws[0].order &&
          event.installed.some((entry) => entry.entity === id),
      ),
      installedAction = installation?.installed.find((entry) => entry.entity === id).base,
      trackId = installedAction?.trackId,
      selection = proof.actions.outputs.find(
        (event) =>
          event.phase === 'action-selected' &&
          event.trackId === trackId &&
          event.sceneVisit === visit,
      ),
      gates = trace.causes.filter(
        (event) => event.phase === 'action-gate' && event.trackId === trackId,
      ),
      advances = proof.actions.outputs.filter((event) => event.trackId === trackId && event.state)
    assert(installation && trackId && selection, 'page cycle lacks actual install/selection')
    assert.equal(selection.trackId, trackId)
    assert.equal(selection.slot, 'base')
    assert(selection.order < draws[0].order)
    assert.deepEqual(proof.actions.tracks.get(trackId).state.binding, binding)
    assert.equal(
      seed.state.frameDebug.action,
      action.steps[installedAction.state.stepIndex].frame,
      'page cycle materialized the wrong authored frame',
    )
    assert(
      gates.length && advances.length === gates.filter((gate) => !gate.paused).length,
      'page cycle advance coverage missing',
    )
    for (const gate of gates) {
      assert.equal(gate.sceneVisit, visit)
      assert.equal(gate.scene, scene)
      assert.equal(gate.entity, id)
      assert(!gate.inputs.held || boarding(gate), 'unrelated page cycle lost world authority')
      assert.equal(gate.inputs.ownerHeld, false)
      assert.equal(
        gate.paused,
        gate.inputs.sourceExitHeld === true || gate.inputs.entryHeld === true || gate.inputs.held,
        'unrelated page cycle was frozen',
      )
    }
    for (const [index, draw] of draws.entries()) {
      assert.equal(draw.renderId, world[index].renderId)
      const input = proof.actions.frames.find((frame) => frame.order === world[index].order)
      assert(input && input.scene === scene && input.sceneVisit === visit)
      const expectedFrame = input.frames[id],
        observation = observations.findLast((event) => event.order < draw.order)
      assert.equal(
        observation?.state.frameDebug.action,
        expectedFrame,
        'page cycle action input differs from the actual clock',
      )
      // Before the render call the actor cache can still hold the previous selection.
      // The current draw or its verified renderer rejection proves this pass's selected frame.
      if (draw.drawStatus === 'drawn')
        assert.equal(draw.frame, expectedFrame, 'page cycle has the wrong actual drawn frame')
      else
        assert(
          proveReforgeEventCull(draw, world[index], expectedFrame),
          'page cycle lacks its actual selected frame and viewport rejection',
        )
    }
    return {
      scene,
      entity: id,
      sourceEntry: source.entry,
      steps: source.steps,
      gameDraws: gameDraws.length,
      reforgeDraws: reforgeDraws.length,
      sceneVisit: visit,
      installation: installation.order,
      selection: selection.order,
      trackId,
      advances: advances.length,
      sourceExecution,
      ...(voyageMovements.game && voyageMovements.reforge ? { voyageMovements } : {}),
    }
  }
}

/** Each engine's full pose/action oracle is a prerequisite, never a frame-domain waiver. */
export function pageCycleProgressCertificates(game, reforge, participants, proof, access) {
  const proved = [],
    declined = []
  for (const { scene, entity } of participants) {
    const definition = canonicalScenes[scene]?.entities.find((entry) => entry.id === entity)
    if (!definition?.pages?.some((page) => page.animation)) continue
    try {
      proved.push(verifyPageCycle(game, reforge, scene, entity, proof, access))
    } catch (error) {
      if (error?.code !== 'ERR_ASSERTION') throw error
      declined.push({ scene, entity, reason: error.message })
    }
  }
  return { proved, declined }
}
