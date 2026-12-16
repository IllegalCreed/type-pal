import assert from 'node:assert/strict'
import original from '../../data/extracted/events/all.json' with { type: 'json' }
import { verifyGameAutoBatches, verifyGameAutoCycles } from './game-auto-contract.mjs'
import { scopeNpcStoryTrace } from './npc-story-scope.mjs'

const commands = original.segments[0].commands

/** Decode one period of a self-only frame loop. Movement of the dock carrier
 * during a ride is checked separately and never supplies an animation step.
 * The first eligible/reset tick supplies the 100ms initial idle interval.
 */
export function sourcePageSteps(meta) {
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
  gameCycles,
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
  const calls = gameCycles.filter((event) => sameVisit(event) && event.actor === id)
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
    gameCycles.filter(({ to }) => to < leave.order),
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

export function verifySourcePage(trace, gameCycles, context, access) {
  const origin = sourcePageOrigin(trace, context, access)
  return verifySourcePageExecution(trace, gameCycles, context, origin)
}
