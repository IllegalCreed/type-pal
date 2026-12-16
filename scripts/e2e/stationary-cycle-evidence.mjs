import assert from 'node:assert/strict'

function verifyDraws(trace, scene, proofs) {
  const actual = trace.worldRenders.filter(
    (draw) =>
      draw.scene === scene &&
      draw.order > trace.renderScope.afterOrder &&
      draw.order <= trace.renderScope.throughOrder,
  )
  assert(proofs.length, 'stationary actual draw proof missing')
  assert.equal(
    new Set(proofs.map((proof) => proof.order)).size,
    proofs.length,
    'stationary draw proof repeats a frame',
  )
  assert.equal(proofs.length, actual.length, 'stationary draw proof omits a frame')
  for (const [index, draw] of actual.entries())
    assert(
      ['order', 'renderId', 'sceneVisit'].every((key) => proofs[index][key] === draw[key]),
      'stationary draw proof detached from actual frame',
    )
}

// Counts alone cannot distinguish a lost activation from the same-size
// observation of another run. e88 can restart within a single visit.
export function verifyCycleEvidence(game, reforge, binding, sourceCalls, runs, label) {
  assert.equal(binding.runs.length, runs.length, 'stationary run count differs')
  for (const [index, run] of runs.entries()) {
    const proof = binding.runs[index]
    assert(
      proof.runId === run.runId &&
        proof.sceneVisit === run.sceneVisit &&
        run.scene === binding.scene,
      'stationary run binding changed',
    )
    const leaves = reforge.causes.filter(
      (event) =>
        event.phase === 'command' &&
        event.runId === run.runId &&
        event.occurrence?.command?.kind === 'leaf',
    )
    assert.equal(
      new Set(proof.leaves.map((leaf) => leaf.command)).size,
      proof.leaves.length,
      'stationary authored proof repeats a leaf',
    )
    assert.equal(leaves.length, proof.leaves.length, 'stationary authored proof omits a leaf')
    for (const [offset, event] of leaves.entries()) {
      const leaf = proof.leaves[offset]
      assert(
        leaf.command === event.order &&
          leaf.occurrence === event.occurrence.id &&
          event.scene === binding.scene &&
          event.sceneVisit === run.sceneVisit,
        'stationary authored proof detached from actual leaf',
      )
    }
  }
  assert.equal(
    new Set(binding.sourceCalls.map((call) => call.from)).size,
    binding.sourceCalls.length,
    'stationary source proof repeats a call',
  )
  assert.equal(binding.sourceCalls.length, sourceCalls.length, 'stationary source call omitted')
  const ends = game.causes.filter(
    (event) =>
      event.phase === 'auto-step' &&
      event.scene === binding.scene &&
      `e${event.actor}` === binding.entity,
  )
  assert.equal(ends.length, sourceCalls.length, 'stationary source returns incomplete')
  for (const [index, call] of sourceCalls.entries()) {
    const proof = binding.sourceCalls[index]
    const end = ends[index]
    assert(
      proof.from === call.order &&
        proof.to === end.order &&
        call.order < end.order &&
        call.sceneVisit === proof.sceneVisit &&
        end.sceneVisit === proof.sceneVisit &&
        call.autoCallId === end.autoCallId &&
        call.batchId === end.batchId &&
        call.runId === end.runId &&
        call.poses[binding.entity].state.auto === label,
      'stationary source call detached',
    )
  }
  verifyDraws(game, binding.scene, binding.gameDraws)
  verifyDraws(reforge, binding.scene, binding.draws)
}
