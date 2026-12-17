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
  for (const { atMs, execution } of actions) {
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
    previous = completed
  }
}
