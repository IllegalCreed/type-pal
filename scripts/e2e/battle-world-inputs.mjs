import assert from 'node:assert/strict'

// The scripted battle routes load Game slot one through the title menu. Reforge opens
// its checkpoint by URL. Story lengths are specific to the route.
export function assertWorldBattleInputs(actions, { engine, context, origin, storyLength }) {
  assert(
    actions.length >= storyLength && actions.every((a) => a.context === context),
    'world battle input context',
  )
  assertPageInputTimes(actions, origin)
  const restore = actions.slice(0, -storyLength)
  assert(
    actions.slice(-storyLength).every((a) => a.scope === 'story'),
    'world battle story scope',
  )
  if (engine === 'reforge') {
    assert.equal(restore.length, 0, 'unexpected input before URL checkpoint')
    return
  }
  assertSlotOne(restore)
}

export function assertSlotOne(restore) {
  assert(
    restore.every((a) => a.kind === 'press' && a.scope === 'boundary' && a.phase === 'restore'),
    'world battle restore inputs',
  )
  const keys = restore.map((a) => a.key)
  assert(
    keys.slice(0, -3).every((k) => k === 'Enter'),
    'world battle title prelude',
  )
  assert.deepEqual(keys.slice(-3), ['ArrowDown', 'Enter', 'Enter'], 'load slot one')
}

// The browser supplies a fractional time origin. Host key receipts use Date.now().
export function assertPageInputTimes(actions, origin) {
  assert(Number.isFinite(origin) && origin > 0, 'missing page time origin')
  let previous = origin - 2
  for (const action of actions) previous = assertInputInterval(action, previous)
}

export function assertInputInterval({ atMs, execution }, previous) {
  assert(Number.isSafeInteger(atMs) && atMs >= previous, 'world battle input order')
  const completed = execution.completedAtMs
  assert(Number.isSafeInteger(completed) && completed >= atMs, 'world battle input completion')
  let latest = atMs
  for (const edge of execution.dispatches ?? []) {
    assert(Number.isSafeInteger(edge.atMs) && latest <= edge.atMs, 'world battle key edge order')
    latest = edge.execution.completedAtMs
    assert(
      Number.isSafeInteger(latest) && latest >= edge.atMs && latest <= completed,
      'world battle key edge completion',
    )
  }
  return completed
}

export function checkLogicAdvances(actions, engine) {
  let prior = 0
  for (const { gameLogic, phase, kind } of actions) {
    if (engine !== 'game' || kind !== 'press') {
      assert.equal(gameLogic, undefined, 'unexpected Game frame')
      continue
    }
    // The title movie can run before the Game clock exists. A restore can
    // also reset it, so only compare successive frames within the story.
    if (phase === 'restore' && !gameLogic) continue
    const { dispatchedFrame, observedFrame } = gameLogic ?? {}
    assert(
      Number.isSafeInteger(dispatchedFrame) &&
        dispatchedFrame >= prior &&
        Number.isSafeInteger(observedFrame) &&
        observedFrame > dispatchedFrame,
      'missing Game logic advance',
    )
    if (phase !== 'restore') prior = observedFrame
  }
}
