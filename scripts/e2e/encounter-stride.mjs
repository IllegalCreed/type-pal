import assert from 'node:assert/strict'
import { continuousGrid } from './continuous-route.mjs'

const settlement = 'confirm the displayed cave victory settlement'

// Call after verifySuzhouWalk. It binds each route to native movement,
// checks the control interval around the actual menu and rejects idle beats.
// The encounter comparator still authenticates the owner, menu and rewards.
export function withEncounterStride(report, trace, source, steps) {
  if (!report.encounters?.length) return steps
  assert.equal(steps.stride, undefined, 'duplicate battle stride owner')
  const settledSteps = new Set(),
    settlementEdges = new Set()
  const commits = new Map(
    trace.events.filter((q) => q.kind === 'actor' && q.id === 'party').map((q) => [q.order, q]),
  )
  const presses = [...steps.delivered].filter(([a]) => a.reason === settlement)
  let cursor = 0,
    previous = 0
  for (const battle of report.encounters) {
    const { id, scene, leg, menu, screens } = battle
    const index = report.route.legs.findIndex((l) => l.context === 'story' && l.phase === leg)
    assert(index >= 0, `unbound encounter leg ${leg}`)
    const walk = steps.walks[index]
    const at = walk.findLastIndex((q) => commits.get(q.order).atMs < menu)
    assert(at >= 0 && at + 1 < walk.length, `encounter outside movement ${id}`)
    const from = commits.get(walk[at].order),
      to = commits.get(walk[at + 1].order)
    assert(previous <= from.order && from.atMs < menu && menu < to.atMs && screens.length)
    assert.deepEqual(
      [from.scene, to.scene, to.sceneVisit, continuousGrid(from.state.position, report.engine)],
      [scene, scene, from.sceneVisit, battle.position],
    )
    const owner = source.scenes[scene].eventObjects.find((v) => `e${v.id}` === id)
    assert(
      Number.isSafeInteger(owner?.nSpriteFrames) && owner.nSpriteFrames >= 0,
      `missing native layout ${id}`,
    )
    const retired = trace.events.filter(
      (q) =>
        q.kind === 'actor' &&
        q.id === id &&
        q.scene === scene &&
        q.sceneVisit === from.sceneVisit &&
        q.atMs >= menu &&
        q.order < to.order &&
        q.before?.visible &&
        !q.state.visible,
    )
    assert.equal(retired.length, 1, `unbound encounter exit ${id}`)
    // PAL settles exactly once on a directional contact, even if the
    // selected pose was already a stand. A static sprite does not turn.
    if (owner.nSpriteFrames > 0) {
      const stops = [...commits.values()].filter(
        (q) =>
          q.order > from.order &&
          q.order < to.order &&
          q.atMs < menu &&
          q.before?.walking === true &&
          q.state.walking === false,
      )
      assert.equal(stops.length, 1, `directional stop ${id}`)
      const [stop] = stops
      assert.deepEqual(
        [
          stop.scene,
          stop.sceneVisit,
          stop.before.position,
          stop.state.position,
          stop.before.facing,
          stop.state.facing,
        ],
        [
          scene,
          from.sceneVisit,
          from.state.position,
          from.state.position,
          from.state.facing,
          from.state.facing,
        ],
      )
      settledSteps.add(to.order)
    }
    previous = to.order
    for (const [i, screen] of screens.entries()) {
      const [action, down] = presses[cursor++] ?? []
      assert(action && down, `missing settlement input ${id}`)
      assert.deepEqual(
        [screen.id, screen.index, action.phase, action.scene, action.key],
        [id, i, leg, scene, 'Enter'],
      )
      const edge = trace.inputs.indexOf(down)
      assert(edge >= 0)
      const up = trace.inputs[edge + 1]
      assert(
        up &&
          down.order > from.order &&
          down.order < up.order &&
          up.order < to.order &&
          menu < screen.atMs &&
          screen.atMs <= down.atMs,
      )
      assert.deepEqual(
        [down, up].map((e) => [e.type, e.key, e.trusted, e.repeat]),
        [
          ['keydown', 'Enter', true, false],
          ['keyup', 'Enter', true, false],
        ],
      )
      settlementEdges.add(down)
      settlementEdges.add(up)
    }
  }
  assert.equal(cursor, presses.length, 'extra settlement input')
  return { ...steps, stride: { settledSteps, settlementEdges } }
}
