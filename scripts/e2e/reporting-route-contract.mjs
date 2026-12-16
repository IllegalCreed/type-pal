import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import source from '../../data/extracted/events/all.json' with { type: 'json' }
import { canonicalPosition } from './coordinate-evidence.mjs'
import { canonicalScenes } from './entity-action-contract.mjs'
import { foregroundRouteSelection, latestRouteActor } from './route-event-proof.mjs'

const leaf = (event) => event.occurrence?.command?.command
const primary = source.segments[0].commands
const target = { scene: 's004', entity: 'e83' }

function verifyReportApproachSchedule(game, wait, end, batches, calls) {
  const inWait = (event) =>
    event.scene === wait.scene &&
    event.sceneVisit === wait.sceneVisit &&
    event.order > wait.order &&
    event.order < end.order
  const decisions = game.causes.filter(
    (event) => event.phase === 'auto-event-decision' && inWait(event),
  )
  const clocks = game.causes.filter((event) => event.phase === 'clock' && inWait(event))
  const actualBatches = batches.filter((batch) => inWait(batch.start))
  assert(
    end.scene === wait.scene &&
      end.sceneVisit === wait.sceneVisit &&
      Number.isSafeInteger(wait.tick) &&
      Number.isSafeInteger(end.tick) &&
      wait.clock?.frameId === wait.tick &&
      end.clock?.frameId === end.tick &&
      decisions.length === end.tick - wait.tick &&
      clocks.length === decisions.length,
    'report source approach lacks every native frame of its wait',
  )
  const eligibleTicks = [],
    fadeTicks = [],
    expectedCalls = []
  let remaining = wait.frames,
    batchIndex = 0
  for (const [index, gate] of decisions.entries()) {
    const clock = clocks[index],
      tick = wait.tick + index + 1
    assert(
      gate.tick === tick &&
        clock.tick === tick &&
        clock.clock?.frameId === tick &&
        gate.order < clock.order &&
        (index === 0 || clocks[index - 1].order < gate.order),
      'report source approach lost or reordered a native decision',
    )
    assert(
      gate.schedulerVersion === 2 &&
        gate.mode === 'event' &&
        gate.sceneLoading === false &&
        gate.firstTrigger === false &&
        gate.battleContact === false &&
        gate.waiting === 'frame-wait' &&
        gate.waitFramesRemaining === remaining &&
        remaining > 0 &&
        typeof gate.paletteWasFading === 'boolean',
      'report source approach left its twelve-frame wait gate',
    )
    // Game's 0x09 caller only consumes the wait and runs the eligible NPC batch
    // when a preceding palette fade has stopped blocking the event update.
    const owed = !gate.paletteWasFading
    assert.equal(clock.clock.autoEligible, owed, 'report source wait gate differs from its clock')
    const batch = actualBatches[batchIndex]
    if (!owed) {
      assert.notEqual(batch?.start.tick, tick, 'report source approach moved during palette fade')
      fadeTicks.push(tick)
      continue
    }
    assert(
      batch?.start.tick === tick &&
        batch.start.clock?.frameId === tick &&
        batch.end.tick === tick &&
        inWait(batch.end) &&
        clock.order < batch.start.order &&
        batch.end.order < (decisions[index + 1]?.order ?? end.order),
      'report source approach skipped an eligible update',
    )
    const actorCalls = batch.calls.filter((call) => call.start.actor === 83)
    assert.equal(actorCalls.length, 1, 'report source approach skipped an eligible e83 update')
    const [{ start, end: finish }] = actorCalls
    assert(
      inWait(start) &&
        inWait(finish) &&
        start.tick === tick &&
        finish.tick === tick &&
        finish.actor === 83 &&
        batch.start.order < start.order &&
        start.order < finish.order &&
        finish.order < batch.end.order,
      'report source approach borrowed a scheduler invocation',
    )
    expectedCalls.push(finish.order)
    eligibleTicks.push(tick)
    batchIndex++
    remaining--
  }
  assert.equal(remaining, 0, 'report source twelve-frame wait did not finish')
  assert.equal(batchIndex, actualBatches.length, 'report source approach added an unowed batch')
  assert.deepEqual(
    calls.map((call) => call.order),
    expectedCalls,
    'report source approach lost an actual eligible e83 update',
  )
  return { eligibleTicks, fadeTicks }
}

function reportSourceApproach(game, setter, { gameBatches, gameCycles }, moves) {
  assert.deepEqual(setter.command, primary[903], 'report reset differs from primary')
  assert.deepEqual(primary[903].operands, [84, 65408, 56])
  const sourceParty = latestRouteActor(game, setter, 'party').position
  const resetPixel = [sourceParty[0] - 128, sourceParty[1] + 56]
  const origin = canonicalPosition(resetPixel)
  assert.deepEqual(origin, [139.5, 38.5], 'report reset is not the actual relative-party origin')
  const next = game.causes.find(
    (event) =>
      event.phase === 'command' && event.runId === setter.runId && event.order > setter.order,
  )
  assert.equal(next?.ip, 904, 'report source reset lacks its primary successor')
  const movements = moves(game, 'e83', 's004')
  const sourceReset = movements.filter(
    (movement) =>
      movement.order > setter.order &&
      movement.order < next.order &&
      movement.sceneVisit === setter.sceneVisit,
  )
  assert.equal(sourceReset.length, 1, 'report source reset has no unique actual position effect')
  assert.deepEqual(
    sourceReset[0].from,
    canonicalPosition(latestRouteActor(game, setter, 'e83').position),
  )
  assert.deepEqual(sourceReset[0].to, origin, 'report source reset borrowed its target')
  assert.deepEqual(latestRouteActor(game, next, 'e83').position, resetPixel)
  const installed = foregroundRouteSelection(game, next, 905)
  assert.equal(installed.entity, 83, 'report selected another source actor')
  assert.equal(installed.entry, 886, 'report selected another approach')
  const command = game.causes.find(
    (event) => event.phase === 'command' && event.runId === setter.runId && event.ip === 907,
  )
  const wait = game.causes.find(
    (event) =>
      event.phase === 'wait-start' && event.runId === setter.runId && event.occurrence?.ip === 907,
  )
  const end = game.causes.find(
    (event) => event.phase === 'wait-end' && event.waitId === wait?.waitId,
  )
  assert(
    command &&
      wait &&
      end &&
      command.order > installed.order &&
      command.order < wait.order &&
      command.scene === setter.scene &&
      command.sceneVisit === setter.sceneVisit &&
      wait.scene === setter.scene &&
      wait.sceneVisit === setter.sceneVisit &&
      same(command.command, primary[907]) &&
      same(command.occurrence, wait.occurrence) &&
      Number.isSafeInteger(wait.waitId) &&
      wait.waitId > 0 &&
      wait.frames === 12 &&
      end.runId === setter.runId &&
      same(end.occurrence, wait.occurrence),
    'report approach lacks actual twelve-frame primary wait',
  )
  const calls = game.causes.filter(
    (event) =>
      event.phase === 'auto-step' &&
      event.actor === 83 &&
      event.sceneVisit === setter.sceneVisit &&
      event.order > wait.order &&
      event.order < end.order,
  )
  const sourceSchedule = verifyReportApproachSchedule(game, wait, end, gameBatches, calls)
  const sourceMoveOrders = []
  for (const [index, call] of calls.entries()) {
    assert(
      call.before.ip === 886 &&
        call.after.ip === 886 &&
        gameCycles.some((cycle) => cycle.to === call.order && cycle.commands.includes(886)),
      'report approach escaped its proved primary call',
    )
    assert.deepEqual(call.before.position, [resetPixel[0] + index * 6, resetPixel[1] - index * 3])
    assert.deepEqual(
      call.after.position,
      [resetPixel[0] + (index + 1) * 6, resetPixel[1] - (index + 1) * 3],
      'report source approach changed exact stride',
    )
    assert.deepEqual(latestRouteActor(game, call, 'e83').position, call.after.position)
    const cycle = gameCycles.find((value) => value.to === call.order)
    const movement = movements.filter((value) => value.order > cycle.from && value.order < cycle.to)
    assert.equal(movement.length, 1, 'report source call lost its actual position transition')
    sourceMoveOrders.push(movement[0].order)
  }
  const stop = canonicalPosition(calls.at(-1).after.position)
  assert.deepEqual(stop, [139.5, 34], 'report stop differs from approved actual prefix')
  return { origin, stop, sourceSchedule, sourceReset: sourceReset[0], sourceMoveOrders }
}

function authoredApproach(reforge, motion, moves, origin, stop) {
  const entity = canonicalScenes.s004.entities.find((actor) => actor.id === 'e83')
  const stage = entity.behaviors.trigger['report-aunt-illness'].flow.stages.find(
    (value) => value.id === 'report',
  )
  const starts = reforge.causes.filter(
    (event) =>
      event.phase === 'run-started' &&
      event.author?.entity === 'e83' &&
      event.author.behavior === 'report-aunt-illness' &&
      event.stage === 'report',
  )
  assert.equal(starts.length, 1, 'report lacks one actual canonical report run')
  const run = starts[0]
  const commands = reforge.causes.filter(
    (event) =>
      event.phase === 'command' &&
      event.runId === run.runId &&
      event.occurrence?.command?.kind === 'leaf',
  )
  const commandAt = (index) => {
    const matches = commands.filter((event) => same(event.occurrence.path, ['report', index]))
    assert.equal(matches.length, 1, 'report lacks unique actual authored occurrence')
    assert.deepEqual(
      leaf(matches[0]),
      stage.body[index],
      'report occurrence differs from canonical author',
    )
    assert.equal(matches[0].sceneVisit, run.sceneVisit, 'report occurrence borrowed another visit')
    return matches[0]
  }
  const disabled = commandAt(0),
    relative = commandAt(1),
    walk = commandAt(5)
  assert.deepEqual(leaf(disabled), {
    kind: 'selectEntityBehavior',
    target,
    channel: 'auto',
    selection: { kind: 'disabled' },
  })
  assert.deepEqual(leaf(relative), { dcol: -0.5, drow: 7.5, kind: 'setEntityPosRelParty', target })
  const party = canonicalPosition(latestRouteActor(reforge, relative, 'party').position)
  assert.deepEqual(
    [party[0] - 0.5, party[1] + 7.5],
    origin,
    'report author reset differs from actual party',
  )
  const relativeEnd = reforge.causes.find(
    (event) =>
      event.phase === 'leaf-completed' &&
      event.runId === run.runId &&
      event.occurrence?.id === relative.occurrence.id,
  )
  assert(relativeEnd, 'report relative placement never completed')
  const authoredReset = moves(reforge, 'e83', 's004').filter(
    (movement) =>
      movement.order > relative.order &&
      movement.order < relativeEnd.order &&
      movement.sceneVisit === run.sceneVisit,
  )
  assert.equal(authoredReset.length, 1, 'report author reset has no unique actual effect')
  assert.deepEqual(
    authoredReset[0].from,
    canonicalPosition(latestRouteActor(reforge, relative, 'e83').position),
  )
  assert.deepEqual(authoredReset[0].to, origin, 'report author reset borrowed its target')
  assert.deepEqual(
    leaf(walk),
    { kind: 'moveEntity', target, to: { col: stop[0], row: stop[1], height: 0 }, speed: 'normal' },
    'report author approach differs from approved source prefix',
  )
  const routes = motion.filter(
    (route) =>
      route.registration.runId === run.runId &&
      route.registration.occurrence.id === walk.occurrence.id,
  )
  assert.equal(routes.length, 1, 'report approach lacks its own actual slot')
  const route = routes[0]
  assert.equal(route.terminal, 'motion-slot-settled', 'report approach did not actually arrive')
  assert.equal(route.commits.length, 12, 'report author approach changed actual step count')
  for (const [index, commit] of route.commits.entries()) {
    assert.deepEqual(commit.from, [origin[0], origin[1] - index * 0.375])
    assert.deepEqual(
      commit.to.slice(0, 2),
      [origin[0], origin[1] - (index + 1) * 0.375],
      'report author changed exact normal stride',
    )
    assert.equal(commit.arrived, index === 11, 'report author arrived at a different step')
  }
  return { reset: authoredReset[0], visit: run.sceneVisit, route, stage }
}

/** Approved report stop is the native twelve-step prefix and actual nine lines,
 * not L886's unexecuted eventual target. This proves only reset + foreground
 * approach. Default patrol prefixes still require the separate authored-route
 * leg/stride proof; neither proof may borrow the other's endpoint or phase. */
export function verifyReportingRoute(game, reforge, receipts, { moves, renders }) {
  const setters = game.causes.filter(
    (event) => event.phase === 'command' && event.ip === 903 && event.scene === 's004',
  )
  if (!setters.length) return null
  assert.equal(setters.length, 1, 'report route mixes primary invocations')
  const setter = setters[0]
  const { origin, stop, sourceSchedule, sourceReset, sourceMoveOrders } = reportSourceApproach(
    game,
    setter,
    receipts,
    moves,
  )
  const {
    reset: authoredReset,
    visit: authoredVisit,
    route,
    stage,
  } = authoredApproach(reforge, receipts.motion, moves, origin, stop)
  const rows = [282, 283, 284, 286, 288, 289, 290, 292, 293]
  const sourcePages = stage.body
    .filter((command) => command.kind === 'dialog')
    .flatMap((command) => {
      const texts = command.cue.rows.map((row) => {
        const line = primary.find(
          (value) => value.op === 'showDialog' && `dlg.${value.messageIndex}` === row.text,
        )
        assert(line, `report line ${row.text} is absent from primary dialogue`)
        return line.text
      })
      return texts.map((_, index) => texts.slice(0, index + 1))
    })
  const result = {
    status: 'proved',
    entity: 'e83',
    scene: 's004',
    stop,
    sourceSchedule,
    resets: { game: sourceReset.order, reforge: authoredReset.order },
    report: { game: [], reforge: [] },
  }
  for (const [engine, trace, reset, approach, visit] of [
    ['game', game, sourceReset, sourceMoveOrders, setter.sceneVisit],
    ['reforge', reforge, authoredReset, route.commits.map((commit) => commit.order), authoredVisit],
  ]) {
    const movement = moves(trace, 'e83', 's004').filter((value) => value.order > reset.order)
    assert.deepEqual(
      movement.map((value) => value.order),
      approach,
      'report contains an unproved movement after relative reset',
    )
    const pages = trace.pages.filter(
      (page) =>
        page.scene === 's004' &&
        page.sceneVisit === visit &&
        page.page &&
        page.order > reset.order &&
        page.order <= trace.renderScope.throughOrder,
    )
    assert(pages.length, 'report lacks actual dialogue pages')
    assert.deepEqual(
      engine === 'game'
        ? pages.map((page) => page.page.lines)
        : pages.flatMap((page) => page.page.pageTextIds),
      engine === 'game' ? sourcePages : rows.map((id) => `dlg.${id}`),
      'report lacks the complete approved dialogue',
    )
    for (const page of pages) {
      const actor = trace.events.findLast(
        (event) =>
          event.kind === 'actor' &&
          event.id === 'e83' &&
          event.scene === page.scene &&
          event.sceneVisit === visit &&
          event.order < page.order,
      )
      assert(
        actor?.state.visible === true &&
          page.actors?.e83?.visible === true &&
          same(canonicalPosition(actor.state.position), stop) &&
          same(page.actors.e83.position, actor.state.position) &&
          page.actors.e83.facing === actor.state.facing &&
          actor.state.facing === 'up',
        'report page borrowed its standing actor',
      )
    }
    const draws = renders(trace, 'e83', 's004').length
    const coverage = engine === 'game' ? receipts.gamePresentation : receipts.presentation.actors
    assert(
      coverage.some((proof) => proof.id === 'e83' && proof.draws === draws),
      'report lacks complete actual draw coverage',
    )
    result[`${engine}Draws`] = draws
    result.report[engine] = approach
  }
  return result
}
