import assert from 'node:assert/strict'
import { committedRouteReceipt, replayCommittedRoute } from './committed-route.mjs'

// Present finalizes the palette after input dispatch using performance.now().
// The rAF timestamp can already be at the deadline. Require an actual draw
// before the deadline and a draw crossing it on the seventh blocked beat.
function fadeBoundary(causes, release, enter, leave) {
  const sameVisit = (q) =>
    q.engine === 'game' && q.scene === release.scene && q.sceneVisit === release.sceneVisit
  const painted = (q) => q.phase === 'dialogue-presentation' && q.source === 'draw' && sameVisit(q)
  const prior = causes.findLast((q) => q.order < enter.order && painted(q))
  const reveal = causes.find((q) => q.order > leave.order && painted(q))
  const clock = causes.find((q) => q.tick === enter.tick && q.phase === 'clock' && sameVisit(q))
  return (
    release.source === 'tick:tickEventSystem' &&
    prior?.tick === enter.tick - 1 &&
    reveal?.tick === enter.tick &&
    prior.renderId + 1 === reveal.renderId &&
    clock?.order > prior.order &&
    clock.order < enter.order &&
    clock.clock.now === enter.clock.now &&
    reveal.clock.now === enter.clock.now &&
    prior.atMs >= release.atMs &&
    prior.atMs - release.atMs < 600 &&
    prior.atMs <= enter.atMs &&
    enter.atMs <= leave.atMs &&
    leave.atMs <= reveal.atMs &&
    reveal.atMs - release.atMs >= 600
  )
}

// A render callback can straddle the world tick which releases control.
// Only continuous native fade brackets with no auto batch can own the
// extra tick. Reject an idle beat after the palette has already cleared.
function gameAfterBattle(causes, release, commit) {
  const rows = (causes ?? []).filter(
    (e) =>
      e.order > release.order &&
      e.order < commit.order &&
      e.tick > release.tick &&
      e.tick <= release.tick + 8 &&
      ['auto-explore-start', 'auto-explore-end', 'auto-batch-start'].includes(e.phase),
  )
  if (
    !rows.some(
      (e) => e.tick === release.tick + 7 && e.phase === 'auto-explore-start' && e.paletteFade,
    )
  )
    return 7
  const first = rows[0]?.clock.now
  let order = release.order
  let now = -Infinity
  let index = 0
  for (let offset = 1; offset <= 8; offset++) {
    const fading = offset <= 7
    const phases = fading
      ? ['auto-explore-start', 'auto-explore-end']
      : ['auto-explore-start', 'auto-batch-start', 'auto-explore-end']
    const start = rows[index]?.clock.now
    assert(
      Number.isFinite(start) &&
        start > now &&
        (fading
          ? start - first < 600 ||
            (offset === 7 && fadeBoundary(causes, release, rows[index], rows[index + 1]))
          : start - first >= 600),
      'battle fade duration',
    )
    now = start
    for (const phase of phases) {
      const e = rows[index++]
      assert(
        e?.phase === phase &&
          e.engine === 'game' &&
          e.order > order &&
          e.tick === release.tick + offset &&
          e.sceneVisit === commit.sceneVisit &&
          e.scene === commit.scene &&
          e.clock.now === start &&
          (phase === 'auto-batch-start' || e.paletteFade === fading),
        'battle fade clock',
      )
      order = e.order
    }
  }
  assert.equal(index, rows.length, 'extra battle fade events')
  return 8
}

/** Require one native move per world beat on a route authored without pauses. */
export function assertConsecutiveRouteSteps(trace, steps, battles = []) {
  const commits = new Map(
    trace.events
      .filter(({ kind, id }) => kind === 'actor' && id === 'party')
      .map((row) => [row.order, row]),
  )
  // Offline callers supply the receipt separately from the native trace.
  // Bind the clock to the actual endpoints before comparing successive beats.
  const pending = [...battles]
  let previous
  for (const [index, step] of steps.entries()) {
    const commit = commits.get(step.order)
    assert(
      Number.isSafeInteger(commit?.tick) &&
        Number.isSafeInteger(commit.sceneVisit) &&
        commit.sceneVisit > 0 &&
        commit.source === step.source &&
        commit.scene === step.scene &&
        (!previous || previous.sceneVisit === commit.sceneVisit),
      `route step ${index + 1} lacks its native movement clock`,
    )
    assert.deepEqual(commit.before?.position, step.from, `route step ${index + 1} start position`)
    assert.deepEqual(commit.state?.position, step.to, `route step ${index + 1} end position`)
    // Only a native loss of control at this exact landing can interrupt the
    // beat clock. The caller binds the menu to the independently drawn fight.
    const next = pending[0]
    if (previous && next && next.menu < commit.atMs) {
      assert.equal(next.scene, previous.scene)
      assert(next.menu > previous.atMs && next.screens.length)
      const edges = trace.events.filter(
        (e) => e.kind === 'control' && e.order > previous.order && e.order < commit.order,
      )
      assert.deepEqual(
        edges.map((e) => [e.sceneVisit, e.state]),
        [
          [previous.sceneVisit, false],
          [previous.sceneVisit, true],
        ],
        'missing battle control interval',
      )
      assert(edges[0].tick >= previous.tick && edges[0].tick <= previous.tick + 1)
      assert(edges[0].atMs < next.menu && next.menu < edges[1].atMs)
      assert(next.screens.at(-1).atMs < commit.atMs)
      // Reforge releases after the fade. No idle beat may follow.
      const afterRelease =
        commit.source === 'commit:tickSceneInput'
          ? gameAfterBattle(trace.causes, edges[1], commit)
          : 1
      assert.equal(commit.tick, edges[1].tick + afterRelease, 'first movement after battle')
      pending.shift()
    } else if (previous) {
      assert.equal(
        commit.tick,
        previous.tick + 1,
        `route step ${index}→${index + 1} used an extra world beat (${previous.tick}→${commit.tick})`,
      )
    }
    previous = commit
  }
  assert.equal(pending.length, 0, 'battle outside movement window')
}

/** Expand an authored hold plan, never a path derived from the world being tested. */
export function fixedRoutePlan(engine, { id, scene, start, holds, completion }) {
  assert(['game', 'reforge'].includes(engine), 'unknown input-plan engine')
  const position = ([col, row]) => {
    assert(
      Number.isInteger(col) && Number.isInteger(row),
      'fixed route requires exact grid coordinates',
    )
    return engine === 'game' ? [16 * (col - row), 8 * (col + row)] : [col, row, 0]
  }
  const deltas = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
  let cursor = [...start]
  const steps = []
  for (const [key, count] of holds) {
    assert(Object.hasOwn(deltas, key) && Number.isInteger(count) && count > 0, 'invalid fixed hold')
    for (let n = 0; n < count; n++) {
      const next = cursor.map((value, axis) => value + deltas[key][axis])
      steps.push({
        scene,
        key,
        from: position(cursor),
        to: position(next),
        source: engine === 'game' ? 'commit:tickSceneInput' : 'commit:player.input',
      })
      cursor = next
    }
  }
  return { id, steps, completion: { ...completion, position: position(completion.position) } }
}

/** Persist the expanded authored plan with the exact native actions that fulfilled it. */
export function recordFixedRouteLeg(report, leg, inputPlan) {
  assert(
    Array.isArray(inputPlan?.steps) && inputPlan.completion,
    'route receipt requires an expanded authored input plan',
  )
  assert.deepEqual(
    leg.replay.steps.map(({ order: _order, ...step }) => step),
    inputPlan.steps,
    'recorded input commits differ from fixed plan',
  )
  assert.deepEqual(
    leg.replay.completion,
    inputPlan.completion,
    'recorded final boundary differs from fixed plan',
  )
  report.route.legs.push({ ...leg, inputPlan })
}

const lastEvidenceOrder = (trace) =>
  trace.throughOrder ??
  Math.max(
    -1,
    ...Object.values(trace)
      .filter(Array.isArray)
      .map((records) => records.at(-1)?.order ?? -1),
  )

function recordFixedInput(report, { phase, scene, id, context }, input) {
  const action = {
    phase,
    scene,
    routeId: id,
    ...(context ? { context } : {}),
    atMs: Date.now(),
    scope: 'story',
    ...input,
  }
  report.route.inputs.push(action)
  report.actions.push(action)
}

function recordFixedRouteResult(
  report,
  {
    engine,
    phase,
    id,
    context,
    scene,
    startOrder,
    endOrder,
    trace,
    end,
    ready,
    inputCount,
    plan,
    consecutiveSteps,
    battles,
  },
) {
  const replay = committedRouteReceipt({
    id,
    engine,
    trace,
    startOrder,
    endOrder,
    scene,
    end,
    ready,
    blockedWorld: plan.completion.mode === 'blocked-world',
    inputCount,
  })
  if (consecutiveSteps) assertConsecutiveRouteSteps(trace, replay.steps, battles)
  recordFixedRouteLeg(
    report,
    {
      phase,
      scene,
      ...(context ? { context } : {}),
      startOrder,
      endOrder,
      replay,
      moveSources: [engine === 'game' ? 'commit:tickSceneInput' : 'commit:player.input'],
    },
    plan,
  )
}

/** The same executor is used by every frozen-route caller; business completion stays outside it. */
export async function executeFixedRoute({
  page,
  engine,
  plan,
  scene,
  id,
  phase,
  context,
  report,
  snapshot,
  evidence,
  ready,
  finished,
  health,
  beforeFirstInput,
  beforeEnd,
  battles,
  consecutiveSteps = false,
  releaseOnCommit = true,
}) {
  const startOrder = lastEvidenceOrder(await evidence())
  if (plan.steps.length) assert.equal(plan.steps[0].scene, scene, 'fixed route scene mismatch')
  let inputCount = 0
  const arrival = await replayCommittedRoute({
    beforeFirstInput,
    beforeEnd: beforeEnd && (() => beforeEnd(startOrder)),
    page,
    route: plan,
    health,
    consecutiveSteps,
    // Another world tick can precede delivery of the position to Node.
    // Empty legs only check completion and never need a keyboard binding.
    releaseOnCommit: plan.steps.length > 0 && releaseOnCommit,
    onInput: (input) => {
      inputCount++
      recordFixedInput(report, { phase, scene, id, context }, input)
    },
  })
  if (plan.completion.mode === 'blocked-world') {
    assert(!arrival.ready && !arrival.dialogue && arrival.scene === scene)
    assert.deepEqual(arrival.position, plan.completion.position)
  }
  const end = await snapshot(),
    trace = await evidence(startOrder),
    endOrder = lastEvidenceOrder(trace)
  assert(finished(end), `${plan.id}: fixed inputs ended before the independent story condition`)
  recordFixedRouteResult(report, {
    id,
    engine,
    phase,
    context,
    scene,
    startOrder,
    endOrder,
    trace,
    end,
    ready: ready(end),
    inputCount,
    plan,
    consecutiveSteps,
    battles,
  })
  return end
}

/** Queue a normal key while the incoming paint is still blocked. Store the first ready
 * pose from the same native commit that consumes that already-held key. */
export async function executeFixedRouteHandoff({
  page,
  engine,
  entering,
  departing,
  phase,
  context,
  report,
  snapshot,
  evidence,
  ready,
  finished,
  health,
  beforeFirstInput,
  beforeDepartureInput,
  arrivalActor,
  observeNativeKeyups = false,
  consecutiveSteps = false,
  routeIdentities,
}) {
  const startOrder = lastEvidenceOrder(await evidence())
  const legs = [entering, departing].map((plan, index) => ({
    plan,
    id: routeIdentities?.[index]?.id ?? report.route.legs.length + index,
    phase: routeIdentities?.[index]?.phase ?? phase,
    context,
    scene: plan.steps[0].scene,
    inputCount: 0,
  }))
  const [first, next] = legs
  const onInput = (leg) => (input) => {
    leg.inputCount++
    recordFixedInput(report, leg, input)
  }
  const arrived = await replayCommittedRoute({
    page,
    route: { ...entering, completion: { ...entering.completion, mode: 'blocked-world' } },
    health,
    beforeFirstInput,
    // Establish the page binding on approach. Connecting inside the blocked
    // arrival paint would spend the window for the first queued departure key.
    releaseOnCommit: consecutiveSteps,
    onInput: onInput(first),
  })
  const { readyStart } = await replayCommittedRoute({
    page,
    route: departing,
    health,
    beforeFirstInput: beforeDepartureInput,
    fromBlockedWorld: arrived,
    arrivalActor,
    observeNativeKeyups,
    consecutiveSteps,
    // A one-step turn can cross another world tick while its receipt travels.
    // Send the real keyup on commit and still require the native keyup receipt.
    releaseOnCommit: consecutiveSteps,
    onInput: onInput(next),
  })
  assert(readyStart?.ready, 'missing native first controllable pose at the handoff')
  const end = await snapshot()
  assert(
    finished(end),
    `${departing.id}: fixed inputs ended before the independent story condition`,
  )
  const trace = await evidence(startOrder)
  const exit = trace.events.findLast(
    ({ kind, id, scene, source }) =>
      kind === 'actor' &&
      id === 'party' &&
      scene === first.scene &&
      source === entering.steps[0].source,
  )
  assert(exit, 'missing actual input commit that entered the handoff')
  const arrivalEndpoint = {
    scene: engine === 'game' ? Number(readyStart.scene.slice(1)) + 1 : readyStart.scene,
    position: readyStart.position,
  }
  recordFixedRouteResult(report, {
    ...first,
    engine,
    trace,
    startOrder,
    endOrder: exit.order,
    end: arrivalEndpoint,
    ready: readyStart.ready,
  })
  recordFixedRouteResult(report, {
    ...next,
    engine,
    trace,
    startOrder: exit.order,
    endOrder: lastEvidenceOrder(trace),
    end,
    ready: ready(end),
    consecutiveSteps,
  })
  return end
}
