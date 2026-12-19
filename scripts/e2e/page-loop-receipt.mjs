import assert from 'node:assert/strict'

// The caller owns the recording's frame boundaries and advance numbering.
export function readPageLoop(entry, take) {
  const { entity, base } = entry
  assert(
    base &&
      !entry.override &&
      !base.state.finished &&
      base.state.source === 'automatic' &&
      base.state.owner === null &&
      base.state.binding.loop,
    `expected base action for ${entity}`,
  )
  const next = (phase) => {
    const e = take(phase)
    assert.equal(e.entity, entity, 'action entity changed')
    assert.equal(e.trackId, base.trackId, 'action track changed')
    return e
  }
  const gate = next('action-gate')
  const input = gate.inputs
  assert(
    input?.entity === entity && input.source === 'automatic' && input.owner === null,
    'action gate inputs changed',
  )
  // A transfer can pause all page loops. A local presentation or script
  // can hold one entity independently of the rest of the scene.
  const paused =
    input.entryHeld ||
    input.sourceExitHeld ||
    input.battle ||
    !input.present ||
    !input.visible ||
    input.fixed ||
    input.gait ||
    input.explicit ||
    input.held ||
    input.ownerHeld
  assert.equal(gate.paused, paused, 'page action eligibility')
  if (paused) return null
  const begin = next('action-advance-start')
  const end = next('action-advance-end')
  assert.equal(end.advanceId, begin.advanceId, 'action completion identity')
  assert.equal(end.failed, false, 'failed action advance')
  assert.deepEqual(begin.state, base.state, 'wrong initial action state')
  assert.deepEqual(end.state.binding, base.state.binding, 'action binding changed')
  return { begin, end }
}
