import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

// Checking the walked path and battle list separately misses a confirmation
// moving across a direction change. Keep their order on each engine.
function sequence(report) {
  const actions = []
  for (const action of report.actions) {
    assert.equal(action.execution.status, 'completed')
    if (action.scope !== 'story' || action.context === 'terminal-restore') continue
    const { key, kind, phase, scene, routeId, reason, context } = action
    actions.push({ key, kind, phase, scene, routeId, reason, context })
  }
  if (report.engine === 'game' && report.mode !== 'continuous') {
    const last = actions.pop()
    assert.equal(last.key, 'F5')
    assert.equal(last.kind, 'press')
    assert.equal(last.phase, 'terminal-save')
  }
  assert(!actions.some(({ key, phase }) => key === 'F5' || phase === 'terminal-save'))
  const route = []
  for (const leg of report.route.legs) {
    if (leg.context === 'terminal-restore') continue
    assert.equal(leg.context, 'story')
    const steps = leg.replay.steps.map(({ scene, from, to, key, source }) => ({
      scene,
      from,
      to,
      key,
      source,
    }))
    route.push({ phase: leg.phase, scene: leg.scene, steps })
  }
  return { actions, route }
}

export function checkStoryOrder(verified, actual) {
  assert.equal(actual.fragment, verified.fragment)
  assert.equal(actual.engine, verified.engine)
  const expected = sequence(verified)
  const observed = sequence(actual)
  assert.deepEqual(observed.route, expected.route)
  assert.deepEqual(observed.actions, expected.actions)
}

export async function checkSplitOrder(fragment, paths) {
  const read = async (path) => JSON.parse(await readFile(path, 'utf8'))
  for (const [i, engine] of ['game', 'reforge'].entries()) {
    const verified = await read(paths[i])
    const capture = await read(paths[i + 2])
    assert.equal(verified.fragment, fragment)
    assert.equal(verified.engine, engine)
    assert.equal(verified.profile, 'verify')
    assert.equal(capture.profile, 'capture')
    checkStoryOrder(verified, capture)
  }
}
