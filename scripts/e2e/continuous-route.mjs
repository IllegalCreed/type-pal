import assert from 'node:assert/strict'

/** Only the first local segment may restore. Later segments inherit a live page. */
export function assertDiagnosticPair(sides, from, to) {
  assert.equal(sides.length, 2)
  for (const [i, side] of sides.entries()) {
    const { previousReport: prior, report, trace } = side
    const engine = ['game', 'reforge'][i]
    assert.equal(side.mode, 'continuous-diagnostic')
    for (const [step, id] of [
      [prior, from],
      [report, to],
    ]) {
      assert.deepEqual(
        [step.engine, step.fragment, step.status, step.profile],
        [engine, id, 'passed', side.mode],
      )
      assert(Number.isFinite(step.first.document))
      assert.equal(step.first.document, step.last.document)
    }
    assert.equal(prior.last.document, report.first.document)
    assert(!report.restoredHandoff)
    assert(
      prior.world && typeof prior.world === 'object' && !Array.isArray(prior.world),
      'missing predecessor world',
    )
    assert.deepEqual(side.predecessor, prior.world)
    for (const key of ['gameRestores', 'restoreCommits', 'saveCaptures', 'saveCompletions'])
      assert.deepEqual(trace[key], [], `unexpected ${key} during local handoff`)
  }
}

export const continuousScene = (state, engine) =>
  engine === 'game' ? `s${String(state.scene - 1).padStart(3, '0')}` : state.scene

export function continuousGrid(position, engine) {
  if (!Array.isArray(position) || position.length < 2) return null
  return engine === 'game'
    ? [(position[0] / 16 + position[1] / 8) / 2, (position[1] / 8 - position[0] / 16) / 2]
    : position.slice(0, 2)
}

/** Compare the same footpoint in both coordinate systems; height is not a shape discriminator. */
export function continuousRouteReached(state, target, engine) {
  assert(['game', 'reforge'].includes(engine), 'unknown route engine')
  if (continuousScene(state, engine) !== target.scene) return false
  if (!target.position) return true
  const actual = continuousGrid(state.position, engine)
  const expected = continuousGrid(target.position, engine)
  return !!actual && !!expected && actual[0] === expected[0] && actual[1] === expected[1]
}
