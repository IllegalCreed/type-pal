import assert from 'node:assert/strict'
import { withDeadline } from './browser-watchdog.mjs'
import { continuousGrid, continuousScene } from './continuous-route.mjs'
import { assertInputLedger, createRecordedHold, withRecordedKey } from './input-ledger.mjs'

/** Record the real facing hold too; replay must not invent unrecorded interaction inputs. */
export async function recordFacingInput({ id, page, key, facing, onInput }) {
  // Capture the starting pose and register its guard in the same browser turn.
  // A separate read/arm pair could silently anchor a later visit or position.
  const target = await page.evaluate(
    (facing) => window.__routeArm({ kind: 'face', target: { facing } }),
    facing,
  )
  await withRouteGuard(page, async () => {
    await withRecordedKey({
      keyboard: page.keyboard,
      key,
      metadata: { holdId: id, holdTarget: target, reason: 'face actor' },
      onInput,
      body: () => waitForRoute(page),
    })
    await finalizeRoute(page)
  })
}

/** Input commits and the caller's finished state are separate evidence, never progress samples. */
export function committedRouteReceipt({
  id,
  engine,
  trace,
  startOrder,
  endOrder,
  scene,
  end,
  ready,
  blockedWorld = false,
  inputCount,
}) {
  assert.equal(trace.overflow, false, 'route evidence overflow')
  assert.deepEqual(trace.errors, [], 'route evidence errors')
  const source = engine === 'game' ? 'commit:tickSceneInput' : 'commit:player.input'
  const steps = trace.events
    .filter(
      (event) =>
        event.order > startOrder &&
        event.order <= endOrder &&
        event.scene === scene &&
        event.kind === 'actor' &&
        event.id === 'party' &&
        event.source === source &&
        event.before &&
        JSON.stringify(event.before.position) !== JSON.stringify(event.state.position),
    )
    .map((event) => {
      const from = event.before.position,
        to = event.state.position
      const a = continuousGrid(from, engine),
        b = continuousGrid(to, engine)
      const delta = [b[0] - a[0], b[1] - a[1]]
      const key = new Map([
        ['-1,0', 'ArrowLeft'],
        ['1,0', 'ArrowRight'],
        ['0,-1', 'ArrowUp'],
        ['0,1', 'ArrowDown'],
      ]).get(delta.join(','))
      assert(key, `non-unit player input commit at order ${event.order}: ${delta}`)
      return { scene, key, from, to, order: event.order, source }
    })
  if (!steps.length) assert.equal(inputCount, 0, 'route inputs have no player position commits')
  const dialogue = engine === 'game' ? !!end.dialog : !!end.runtime?.dialogue
  if (blockedWorld) {
    // A scripted encounter can take control on the last step, before
    // either combat or a line of dialogue. Never accept a stalled walk.
    assert(!ready && !dialogue && steps.length && scene === continuousScene(end, engine))
    const last = steps.at(-1)
    assert.deepEqual(last.to, end.position)
    const touch = trace.events.find((e) => e.order === last.order)
    const control = trace.events.findLast(
      (e) => e.kind === 'control' && e.order > startOrder && e.order <= endOrder,
    )
    assert(
      control &&
        control.order >= last.order &&
        control.scene === scene &&
        Number.isInteger(touch.sceneVisit) &&
        control.sceneVisit === touch.sceneVisit &&
        control.state === false,
      'missing control transfer on scripted landing',
    )
  } else assert(ready || dialogue, 'route ended without caller completion evidence')
  return {
    id,
    steps,
    completion: {
      scene: continuousScene(end, engine),
      position: end.position,
      mode: blockedWorld ? 'blocked-world' : dialogue ? 'dialogue' : 'ready',
    },
  }
}

/** Browser-local event subscription. Arming acknowledges registration before keydown. */
export function installCommittedRoutePlayback() {
  globalThis.__routeGameReadiness = (gs) => ({
    routeReady:
      gs.mode === 'explore' &&
      !gs.eventCursor &&
      !gs.dialogBox &&
      !gs.sceneLoading &&
      !gs.menuStack?.length &&
      !gs.needToFadeIn &&
      !gs.paletteFadeState &&
      !gs.fadeState &&
      !gs.blackScreenHold,
    routeDialogue: !!gs.dialogBox,
  })
  let standingInput = null
  let standingInputEvent
  let standingAttempt
  let cancelStandingWait
  const gaitPoint = (game) => {
    const native = game ? globalThis.__tpgs?.walkingFrame : globalThis.__readNativePartyGait?.()
    return native
      ? { walking: native.walking, stepFrame: native.stepFrame, atMs: performance.now() }
      : null
  }
  globalThis.__routeStandingInput = (event) =>
    event === undefined || event === standingInputEvent ? standingInput : null
  let latest = null,
    actors,
    pending = null,
    currentPositionPainted = false
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  function armStandingAttempt({ game, stepFrame, key, handoff }, ready) {
    const route = pending
    const start = latest
    const first = route?.steps?.[0]
    const atStart = () =>
      pending === route &&
      route?.kind === 'moves' &&
      route.index === 0 &&
      !route.result &&
      latest?.ready &&
      latest.sceneVisit === start.sceneVisit &&
      latest.scene === first.scene &&
      same(latest.position, first.from)
    if (standingAttempt || first?.key !== key || !atStart())
      throw new Error('standing input requires an armed and controllable first step')
    standingInput = null
    standingInputEvent = undefined
    const down = Promise.withResolvers()
    const up = Promise.withResolvers()
    const capture = { capture: true }
    let rejected
    const matches = (event) => event.isTrusted && event.key === key && event.code === key
    const stop = (event) => {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    const onDown = (event) => {
      if (!matches(event)) return
      // An unmatched keyup itself changes Game's direction state. Keep the
      // entire rejected pair, including repeats, out of both input sources.
      if (rejected) return stop(event)
      if (event.repeat) return
      const input = { key, ...gaitPoint(game) }
      if (atStart() && input.walking === false && input.stepFrame === stepFrame) {
        if (route.rejectedPairs) input.rejectedPairs = route.rejectedPairs
        standingInput = input
        standingInputEvent = event
        if (handoff) globalThis.__routeWatchNativeKeyup(handoff)
        cleanup()
        down.resolve({ accepted: true, input })
        return
      }
      stop(event)
      rejected = {
        accepted: false,
        input,
        retryable: atStart() && input.walking === false && input.stepFrame === (stepFrame ^ 2),
      }
      down.resolve(rejected)
    }
    const onUp = (event) => {
      if (!rejected || !matches(event)) return
      stop(event)
      cleanup()
      const release = { key, atMs: performance.now() }
      route.rejectedPairs ??= []
      route.rejectedPairs.push({ ready, input: rejected.input, up: release })
      up.resolve(release)
    }
    const cleanup = () => {
      globalThis.removeEventListener('keydown', onDown, capture)
      globalThis.removeEventListener('keyup', onUp, capture)
    }
    standingAttempt = {
      down: down.promise,
      up: up.promise,
      cancel: () => {
        cleanup()
        down.resolve(null)
        up.resolve(null)
      },
    }
    globalThis.addEventListener('keydown', onDown, capture)
    globalThis.addEventListener('keyup', onUp, capture)
  }
  globalThis.__routeWaitStandingPhase = ({ game, stepFrame, key, handoff }) =>
    new Promise((resolve, reject) => {
      let frame
      let sawOtherPhase = false
      const finish = (error, value) => {
        clearTimeout(timeout)
        globalThis.cancelAnimationFrame(frame)
        cancelStandingWait = undefined
        if (error) reject(error)
        else resolve(value)
      }
      const timeout = setTimeout(
        () => finish(new Error('standing gait did not enter the requested native phase')),
        3000,
      )
      cancelStandingWait = () => finish(new Error('standing gait wait cancelled'))
      const observe = () => {
        const value = gaitPoint(game)
        if (value?.walking === false) {
          if (value.stepFrame === (stepFrame ^ 2)) sawOtherPhase = true
          if (sawOtherPhase && value.stepFrame === stepFrame) {
            try {
              if (key) armStandingAttempt({ game, stepFrame, key, handoff }, value)
              finish(null, value)
            } catch (error) {
              finish(error)
            }
            return
          }
        }
        frame = globalThis.requestAnimationFrame(observe)
      }
      observe()
    })
  globalThis.__routeReadStandingDown = async () => {
    const result = await standingAttempt?.down
    if (result?.accepted) standingAttempt = undefined
    return result
  }
  globalThis.__routeReadRejectedStandingUp = async () => {
    const result = await standingAttempt?.up
    standingAttempt = undefined
    return result
  }
  const finish = (error, value) => {
    const route = pending
    if (!route || route.result?.error || (route.result && !error)) return
    route.result = error ? { error } : { value: structuredClone(value) }
    clearTimeout(route.timer)
    if (!error && route.releaseId !== undefined)
      globalThis.__releaseCommittedRouteKey(String(route.releaseId))
    route.resolve?.(route.result)
  }
  // The movement stream ends on overflow. Reject the active wait so the
  // normal input cleanup releases the key, and refuse to arm on stale facts.
  let recorderFailure
  globalThis.__routeRecorderOverflow = (details) => {
    recorderFailure ??= `route recorder overflow: ${JSON.stringify(details)}`
    finish(recorderFailure)
  }
  // One uninterrupted key can cross several complete battle settlements.
  // Only the next verified landing earns a new deadline. Repaints, time
  // spent in menus and unrelated actor movement cannot keep a stall alive.
  const watchProgress = (request, index) =>
    setTimeout(() => {
      if (pending?.request === request && pending.index === index)
        finish(`route event timeout: ${JSON.stringify({ request, index, latest })}`)
    }, 15_000)
  const checkEnd = () => {
    if (!['end', 'face'].includes(pending?.kind) || !latest) return
    const target = pending.target
    const matches =
      latest.scene === target.scene &&
      same(latest.position, target.position) &&
      (pending.kind === 'face'
        ? latest.facing === target.facing
        : target.mode === 'dialogue'
          ? latest.dialogue
          : target.mode === 'blocked-world'
            ? currentPositionPainted && !latest.ready && !latest.dialogue
            : latest.ready)
    if (matches) finish(null, latest)
    else if (pending.result)
      finish(`${pending.kind} target no longer holds: ${JSON.stringify({ target, latest })}`)
  }
  globalThis.__routeObserve = (source, state) => {
    const before = latest
    actors = state.actors
    latest = {
      scene: state.scene,
      sceneVisit: state.sceneVisit,
      position: state.actors.party.position,
      facing: state.actors.party.facing,
      ready: state.routeReady,
      dialogue: state.routeDialogue,
      source,
    }
    const changed =
      before &&
      (!same(before.position, latest.position) ||
        before.scene !== latest.scene ||
        before.sceneVisit !== latest.sceneVisit)
    if (changed) currentPositionPainted = false
    if (source === 'render:world') currentPositionPainted = true
    if (pending?.kind === 'face' && changed)
      finish(`facing input moved or changed scene visit: ${JSON.stringify({ before, ...latest })}`)
    if (
      pending?.kind === 'moves' &&
      pending.result &&
      changed &&
      source === pending.steps.at(-1).source
    )
      finish(`extra player commit before release: ${JSON.stringify({ before, ...latest })}`)
    if (pending?.kind === 'moves' && !pending.result && changed) {
      const expected = pending.steps[pending.index]
      if (
        source !== expected.source ||
        (pending.requireReady && !before.ready) ||
        before.sceneVisit !== latest.sceneVisit ||
        latest.scene !== expected.scene ||
        !same(before.position, expected.from) ||
        !same(latest.position, expected.to)
      ) {
        finish(
          `route first divergence: expected ${JSON.stringify(expected)}, observed ${JSON.stringify({ before, ...latest })}`,
        )
      } else {
        if (pending.requireReady && pending.index === 0) pending.readyStart = before
        if (++pending.index === pending.steps.length) {
          finish(null, pending.readyStart ? { ...latest, readyStart: pending.readyStart } : latest)
        } else {
          clearTimeout(pending.timer)
          pending.timer = watchProgress(pending.request, pending.index)
        }
      }
    }
    checkEnd()
  }
  globalThis.__routeReadActor = (scene, id) =>
    latest && latest.scene === scene && Object.hasOwn(actors, id) ? actors[id] : undefined
  globalThis.__routeArm = (request) => {
    if (recorderFailure) throw new Error(recorderFailure)
    if (pending) throw new Error('route waiter already armed')
    if (request.kind === 'face') {
      if (!latest) throw new Error('facing observation missing')
      request = {
        ...request,
        target: {
          scene: latest.scene,
          position: structuredClone(latest.position),
          facing: request.target.facing,
        },
      }
    }
    if (request.kind === 'moves') {
      const first = request.steps[0]
      if (!latest || latest.scene !== first.scene || !same(latest.position, first.from))
        throw new Error(
          `route start mismatch: expected ${JSON.stringify(first)}, observed ${JSON.stringify(latest)}`,
        )
      if (
        request.fromBlockedWorld &&
        (latest.sceneVisit !== request.fromBlockedWorld.sceneVisit ||
          !currentPositionPainted ||
          latest.ready ||
          latest.dialogue)
      )
        throw new Error('arrival is no longer the observed blocked world')
    }
    pending = {
      ...request,
      request,
      index: 0,
      result: null,
      timer: watchProgress(request, 0),
    }
    checkEnd()
    return request.target
  }
  globalThis.__routeWait = (releaseId) => {
    if (!pending) throw new Error('route waiter not armed')
    if (pending.result) return Promise.resolve(pending.result)
    if (releaseId !== undefined) pending.releaseId = releaseId
    return new Promise((resolve) => {
      pending.resolve = resolve
    })
  }
  let nativeKeyup
  globalThis.__routeCancel = () => {
    cancelStandingWait?.()
    standingAttempt?.cancel()
    standingAttempt = undefined
    nativeKeyup?.cancel()
    nativeKeyup = undefined
    if (pending) {
      clearTimeout(pending.timer)
      pending.resolve?.({ error: 'route waiter cancelled' })
      pending = null
    }
  }
  globalThis.__routeFinalize = () => {
    if (!pending?.result) throw new Error('route finalized before completion')
    checkEnd()
    // Consume the post-release result and remove the guard atomically, not in
    // two RPCs that could drop a divergence arriving between check and cancel.
    const result = pending.result
    clearTimeout(pending.timer)
    pending = null
    return result
  }
  globalThis.__routeWatchNativeKeyup = ({ key, steps }) => {
    if (nativeKeyup) throw new Error('route keyup handoff already armed')
    const { promise, resolve } = Promise.withResolvers()
    const phase = { capture: true }
    const finish = (outcome) => {
      globalThis.removeEventListener('keyup', released, phase)
      resolve(outcome)
    }
    const released = (event) => {
      if (!event.isTrusted || event.key !== key) return
      try {
        const result = globalThis.__routeFinalize()
        if (!result.error && steps) globalThis.__routeArm({ kind: 'moves', steps })
        finish(result)
      } catch (error) {
        finish({ error: String(error) })
      }
    }
    nativeKeyup = { promise, cancel: () => finish({ error: 'route keyup handoff cancelled' }) }
    globalThis.addEventListener('keyup', released, phase)
  }
  globalThis.__routeWaitNativeKeyup = async () => {
    const observed = nativeKeyup
    if (!observed) throw new Error('route keyup handoff was never armed')
    try {
      return await observed.promise
    } finally {
      if (nativeKeyup === observed) nativeKeyup = undefined
    }
  }
}

/** Wait for a newly observed native standing phase before ordinary keyboard input. */
export function waitForStandingPartyGait(page, engine, stepFrame, key, handoff) {
  assert([0, 2].includes(stepFrame), 'a standing phase is either zero or two')
  return page.evaluate((request) => window.__routeWaitStandingPhase(request), {
    game: engine === 'game',
    stepFrame,
    key,
    handoff,
  })
}

const standingStart = Symbol('standing route input')

/** Start a route on the observed idle phase and bind it to the physical key accepted by that route. */
export async function recordStandingPartyInput(page, engine, stepFrame, key, walk) {
  let witness
  await walk(() => ({
    [standingStart]: {
      page,
      engine,
      stepFrame,
      key,
      onAccepted: (value) => {
        witness = value
      },
    },
  }))
  assert(witness, 'route did not consume the requested standing input')
  return witness
}

async function startStandingHold(
  page,
  { engine, stepFrame, key, onAccepted },
  handoff,
  makeHold,
  onInput,
) {
  const rejected = []
  for (let attempt = 0; attempt < 3; attempt++) {
    const ready = await waitForStandingPartyGait(page, engine, stepFrame, key, handoff)
    const actions = []
    let admitted = false
    const hold = makeHold((input) => {
      if (admitted) onInput(input)
      else actions.push(input)
    })
    const down = hold.down()
    void down.catch(() => {}) // Observed alongside the real DOM keydown below.
    try {
      const observed = await withDeadline(
        'native standing keydown',
        () => {
          const press = page.evaluate(() => window.__routeReadStandingDown())
          return Promise.race([press, down.then(() => press)])
        },
        3000,
      )
      assert(observed?.input.key === key, 'missing native standing keydown')
      if (observed.accepted) {
        admitted = true
        actions.forEach(onInput)
        onAccepted({
          ready,
          input: observed.input,
          ...(rejected.length ? { rejected } : {}),
        })
        return { down }
      }
      const release = withDeadline(
        'native rejected standing keyup',
        () => page.evaluate(() => window.__routeReadRejectedStandingUp()),
        3000,
      )
      const [, , up] = await Promise.all([down, hold.up(), release])
      assert(up?.key === key && up.atMs >= observed.input.atMs, 'missing rejected standing keyup')
      assertInputLedger(actions, { requireReceipts: true })
      rejected.push({ ready, input: observed.input, up, actions })
      assert(
        observed.retryable,
        `standing input lost the actual route start: ${JSON.stringify(rejected)}`,
      )
    } catch (error) {
      try {
        await hold.up()
      } catch (releaseError) {
        if (error !== releaseError)
          throw new AggregateError([error, releaseError], 'standing input cleanup failed', {
            cause: error,
          })
      }
      throw error
    }
  }
  throw new Error(`standing input missed three native windows: ${JSON.stringify(rejected)}`)
}

async function finalizeRoute(page, nextSteps) {
  const result = await page.evaluate((nextSteps) => {
    const completed = window.__routeFinalize()
    if (!completed.error && nextSteps) window.__routeArm({ kind: 'moves', steps: nextSteps })
    return completed
  }, nextSteps)
  assert(!result.error, result.error)
  return result.value
}

async function waitForRoute(page, handoff, releaseId) {
  const result = await page.evaluate(
    ({ handoff, releaseId } = {}) => {
      if (handoff) window.__routeWatchNativeKeyup(handoff)
      return window.__routeWait(releaseId)
    },
    { handoff, releaseId },
  )
  assert(!result.error, result.error)
}

const routeReleaseBindings = new WeakMap()

async function connectRouteRelease(page, state) {
  const session = await page.context().newCDPSession(page)
  try {
    const { frameTree } = await session.send('Page.getFrameTree')
    let mainContext
    session.on('Runtime.executionContextCreated', ({ context }) => {
      if (context.auxData?.isDefault && context.auxData.frameId === frameTree.frame.id)
        mainContext = context.id
    })
    session.on('Runtime.executionContextsCleared', () => {
      mainContext = undefined
    })
    session.on('Runtime.bindingCalled', ({ name, payload, executionContextId }) => {
      if (
        executionContextId === mainContext &&
        name === '__releaseCommittedRouteKey' &&
        state.pending &&
        payload === String(state.pending.id)
      )
        state.pending.release()
    })
    // Chromium can notify the receiver directly without the page binding's
    // JavaScript argument encoding and promise response. The input still uses
    // the page keyboard and the same physical ledger as every other hold.
    await session.send('Runtime.enable')
    assert(mainContext !== undefined, 'route release cannot identify the main world')
    await session.send('Runtime.addBinding', { name: '__releaseCommittedRouteKey' })
  } catch (error) {
    await session.detach().catch(() => {})
    throw error
  }
}

async function routeReleaseBinding(page) {
  let binding = routeReleaseBindings.get(page)
  if (!binding) {
    binding = { nextId: 0, pending: undefined }
    binding.ready = connectRouteRelease(page, binding)
    routeReleaseBindings.set(page, binding)
  }
  try {
    await binding.ready
  } catch (error) {
    if (routeReleaseBindings.get(page) === binding) routeReleaseBindings.delete(page)
    throw error
  }
  return binding
}

export function executeArmedMove(page, key, onInput, nextSteps) {
  const hold = createRecordedHold({ keyboard: page.keyboard, key, onInput })
  return executeRouteHold(page, { key, hold }, { nextSteps })
}

async function executeRouteHold(
  page,
  { key, hold, heldDown },
  { nextSteps, beginNext, binding, standing, onInput },
) {
  // A turn is one ordered pair of trusted inputs. Commit notification
  // and the normal route response may race. Only the first dispatches it.
  let advanced = false
  const turn = () => {
    if (advanced) return
    advanced = true
    beginNext?.()
  }
  let releaseId
  if (binding) {
    releaseId = ++binding.nextId
    binding.pending = {
      id: releaseId,
      release: () => {
        if (!hold) return
        void hold.up().catch(() => {}) // The shared up promise is checked below.
        turn()
      },
    }
  }
  const handoff = binding || nextSteps ? { key, steps: nextSteps } : undefined
  // Observe the armed commit while the real keydown acknowledgement is in flight.
  const arrival = waitForRoute(page, standing ? undefined : handoff, releaseId)
  void arrival.catch(() => {}) // A standing attempt can fail before it starts the route.
  let down
  let observationFailure
  try {
    if (standing) {
      const makeHold = (record) => {
        hold = createRecordedHold({ keyboard: page.keyboard, key, onInput: record })
        return hold
      }
      const started = await startStandingHold(page, standing, handoff, makeHold, onInput)
      down = started.down
    } else down = heldDown ?? hold.down()
    // A dispatch failure also releases the key without waiting for the route timeout.
    await Promise.race([arrival, down.then(() => arrival)])
  } catch (reason) {
    if (!down) throw reason
    observationFailure = { status: 'rejected', reason }
  } finally {
    if (binding) binding.pending = undefined
  }

  // The movement receipt means the browser listener is installed. Read its retained
  // result concurrently with the actual up, whether the event or this read arrives first.
  const keyupHandoff =
    handoff && !observationFailure
      ? withDeadline(
          'native route keyup receipt',
          () => page.evaluate(() => window.__routeWaitNativeKeyup()),
          15_000,
        ).then(
          (receipt) => ({ receipt }),
          (error) => ({ error }),
        )
      : null
  const up = hold.up()
  // Both trusted inputs use the same page connection. Native keyup arms
  // the next receipt before the newly held direction can move the party.
  if (!observationFailure) turn()
  const [keydown, keyup] = await Promise.allSettled([down, up])
  const failures = new Set()
  for (const result of [keydown, observationFailure, keyup]) {
    if (result?.status === 'rejected') failures.add(result.reason)
  }
  const [cause] = failures
  if (failures.size === 1) throw cause
  if (failures.size > 1) throw new AggregateError(failures, 'real keyboard input failed', { cause })
  if (keyupHandoff) {
    const result = await keyupHandoff
    if ('error' in result) throw result.error
    const { receipt } = result
    assert(!receipt.error, receipt.error)
    return receipt.value
  }
}

/** Cleanup failure must not erase the original divergence/dispatch failure. */
async function withRouteGuard(page, body, releaseQueuedKey) {
  let result
  const errors = []
  try {
    result = await body()
  } catch (error) {
    errors.push(error)
  }
  const failed = errors.length > 0
  const cleanup = await Promise.allSettled([
    (async () => releaseQueuedKey?.())(),
    (async () => page.evaluate(() => window.__routeCancel()))(),
  ])
  for (const attempt of cleanup) {
    if (attempt.status === 'rejected') errors.push(attempt.reason)
  }
  if (errors.length === 1) throw errors[0]
  if (errors.length) {
    const message = failed
      ? `route failed: ${errors[0]}; cleanup failed: ${errors.slice(1).join(', ')}`
      : 'route cleanup failed'
    throw new AggregateError(errors, message, { cause: errors[0] })
  }
  return result
}

export async function replayCommittedRoute({
  page,
  route,
  health = () => {},
  onInput = () => {},
  beforeFirstInput,
  beforeEnd,
  fromBlockedWorld,
  arrivalActor,
  observeNativeKeyups = false,
  consecutiveSteps = false,
  releaseOnCommit = false,
}) {
  const binding = releaseOnCommit ? await routeReleaseBinding(page) : undefined
  const groups = []
  for (const step of route.steps) {
    if (groups.at(-1)?.key === step.key) groups.at(-1).steps.push(step)
    else groups.push({ key: step.key, steps: [step] })
  }
  let queued
  const newHold = (key) => createRecordedHold({ keyboard: page.keyboard, key, onInput })
  return withRouteGuard(
    page,
    async () => {
      let readyStart
      for (const [index, group] of groups.entries()) {
        health()
        let standing
        if (index === 0) {
          await page.evaluate(
            ({ steps, fromBlockedWorld, arrivalActor }) => {
              if (arrivalActor && !window.__routeReadActor(steps[0].scene, arrivalActor)?.visible)
                throw new Error(`missing handoff touch target ${steps[0].scene}/${arrivalActor}`)
              window.__routeArm({
                kind: 'moves',
                steps,
                ...(fromBlockedWorld ? { requireReady: true, fromBlockedWorld } : {}),
              })
            },
            { steps: group.steps, fromBlockedWorld, arrivalActor },
          )
          const firstInput = await beforeFirstInput?.()
          standing = firstInput?.[standingStart]
          if (standing)
            assert(
              standing.page === page && standing.key === group.key,
              'standing input refers to a different route',
            )
        }
        const next = groups[index + 1]
        const beginNext =
          consecutiveSteps && next
            ? () => {
                const hold = newHold(next.key)
                const heldDown = hold.down()
                void heldDown.catch(() => {}) // Observed by the next group or guard cleanup.
                queued = { key: next.key, hold, heldDown }
              }
            : undefined
        const current = queued ?? {
          key: group.key,
          hold: standing ? undefined : newHold(group.key),
        }
        queued = undefined
        const routeBinding = standing ? await routeReleaseBinding(page) : binding
        const released = await executeRouteHold(page, current, {
          nextSteps:
            routeBinding || observeNativeKeyups || consecutiveSteps ? next?.steps : undefined,
          beginNext,
          binding: routeBinding,
          standing,
          onInput,
        })
        // The opt-in native release already finalized and armed; other callers retain the original guard.
        const completed = released ?? (await finalizeRoute(page, next?.steps))
        if (index === 0) readyStart = completed.readyStart
      }
      if (beforeEnd) await beforeEnd()
      await page.evaluate((target) => window.__routeArm({ kind: 'end', target }), route.completion)
      await waitForRoute(page)
      const completed = await finalizeRoute(page)
      return readyStart ? { ...completed, readyStart } : completed
    },
    async () => {
      if (!queued) return
      // A turn can fail after dispatching the next key but before its group runs.
      // Release immediately, then account for both in-flight operations.
      const results = await Promise.allSettled([queued.heldDown, queued.hold.up()])
      const errors = results.flatMap((result) =>
        result.status === 'rejected' ? [result.reason] : [],
      )
      if (errors.length === 1) throw errors[0]
      if (errors.length)
        throw new AggregateError(errors, 'queued route input failed', { cause: errors[0] })
    },
  )
}
